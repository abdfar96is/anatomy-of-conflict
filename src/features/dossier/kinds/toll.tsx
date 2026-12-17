// A war's toll since it began (curated/tolls.json), in the files of the states, disputed areas and conflicts it names:
// each reported figure with who reported it and its date, then the atlas's own UCDP count for the same years, which is
// lower because UCDP counts only deaths it can tie to an event.

import { Fragment } from 'react';
import { tollsOf, type Toll, type TollKind } from '../../../data/tolls';
import { getViolence, isProvisional, violSeries, type Violence } from '../../../data/violence';
import '../../violence/strings';
import type { Kit } from '../parts';

/** UCDP's best estimate of deaths in the toll's state from its first year to the data's last (pure; for tests too). */
export function ucdpSince(M: Violence, w: Toll): { deaths: number; from: number; to: number } | null {
  if (!w.ucdp) return null;
  const s = violSeries(M, w.ucdp.iso3, 'all'), from = w.ucdp.from;
  const deaths = M.years.reduce((n, y, j) => (y >= from ? n + (s[j] ?? 0) : n), 0);
  return deaths ? { deaths, from, to: M.years[M.years.length - 1]! } : null;
}

export function tollSec(kind: TollKind, id: string, k: Kit) {
  const { t, pick: L, fmt } = k;
  const tolls = tollsOf(kind, id);
  if (!tolls.length) return null;
  const M = getViolence();
  return <>{tolls.map((w) => {
    const u = M ? ucdpSince(M, w) : null, src = M?.meta.source, uc = w.ucdp ? k.db.countries.get(w.ucdp.iso3) : undefined;
    return (
      <Fragment key={w.id}>
        {k.sec(L(w.name), [
          k.facts(w.figures.map((g) => k.fact(L(g.label), <span className="data" data-k={'toll-' + g.id}>{g.atLeast ? t('dz.tl.atLeast', { n: fmt.num(g.value) }) : fmt.num(g.value)}</span>, {
            year: fmt.date(g.asOf), source: { label: L(g.by), url: w.sources[0], tip: t('dz.tl.byTip') },
          }))),
          u && M && src ? k.facts([k.fact(t('dz.tl.ucdp', { c: uc ? k.pickKey(uc, 'name') : w.ucdp!.iso3 }), <span className="data" data-k="toll-ucdp">{fmt.num(u.deaths)}</span>, {
            wide: true, year: `${u.from}–${isProvisional(M, u.to) ? t('map.vi.prov', { y: u.to }) : u.to}`, source: { label: 'UCDP', url: src.url, tip: src.credit },
          })]) : null,
          u ? k.note(t('dz.tl.ucdpNote', { y: u.from })) : null,
          k.caveat(L(w.caveat)),
          k.provenance({ sources: w.sources, lastChecked: w.lastChecked }),
        ], { id: 'toll' })}
      </Fragment>
    );
  })}</>;
}
