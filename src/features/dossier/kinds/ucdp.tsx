// A UCDP conflict over territory inside a state: the territory as the dataset names it, the state whose government
// is a party, the sides, the active years as periods with their intensity level, the events of the year shown, and
// the source with its licence. Nothing here is matched to the atlas's own conflict files.

import { atlas as store } from '../../../app/store';
import { UCDP_INTENSITY, UCDP_INTENSITY_SHORT, getUcdp, ucdpEvents, ucdpPeriods, ucdpSide, ucdpTerr, ucdpYear, type Ucdp, type UcdpConflict } from '../../../data/ucdp';
import { Icon } from '../../../ui/Icon';
import '../../map/strings';
import type { Panel } from '../model';
import type { Kit } from '../parts';

const span = (from: number, to: number) => (from === to ? String(from) : `${from}–${to}`);

export function ucdpPanel(id: string, k: Kit): Panel | null {
  const U = getUcdp(), c = U?.byId.get(id);
  if (!U || !c) return null;
  const { pick: L, lang, t } = k;
  const S = store.get(), y = ucdpYear(U, S), row = c.byYear.get(y), name = ucdpTerr(U, c, lang);
  return {
    head: {
      region: k.nameC(c.iso), title: name,
      plate: [name === c.terr ? null : <bdi key="o" className="dz-alt" lang="en">{c.terr}</bdi>, <span key="s">UCDP</span>],
      badges: [<span key="t" className="pill" data-k="tr-badge">{row ? `${y} · ${L(UCDP_INTENSITY_SHORT[row[1]]!)}` : t('dz.tr.idle', { y })}</span>],
    },
    tabs: [{ id: 'main', render: () => body(U, c, k) }],
  };
}

function body(U: Ucdp, c: UcdpConflict, k: Kit) {
  const { t, pick: L, fmt } = k;
  const S = store.get(), y = ucdpYear(U, S), row = c.byYear.get(y), ev = ucdpEvents(U, c.id, y);
  const periods = ucdpPeriods(c), src = U.meta.source, [p0, p1] = U.meta.pointsRange;
  const types = [...new Set(c.years.map((r) => r[2]))];
  return <>
    {k.sec(null, [
      k.note(t('dz.tr.what')),
      k.facts([
        k.fact(t('dz.tr.state'), <div className="chips dz-chips">{k.cchip(c.iso)}</div>, { wide: true, tipText: t('dz.tr.stateTip', { loc: c.loc }) }),
        k.fact(t('dz.tr.sideA'), <bdi dir="ltr" lang="en">{c.a}</bdi>, { text: true }),
        k.fact(t('dz.tr.sideB'), <bdi dir="ltr" lang="en">{ucdpSide(c, row ? y : undefined)}</bdi>, { text: true, year: row ? y : c.last }),
        k.fact(t('dz.tr.active'), <><span className="data">{fmt.num(c.years.length)}</span>{' '}<span className="dz-unit">{t('dz.tr.activeSpan', { a: c.first, b: c.last })}</span></>),
        k.fact(t('dz.tr.type'), types.map((ty) => t('dz.tr.type' + ty)).join(t('map.sep')), { text: true }),
      ]),
      k.note(t('dz.tr.names')),
    ], { cls: 'first' })}
    {k.sec(t('dz.tr.year', { y }), [
      row ? k.facts([
        k.fact(t('dz.tr.level'), L(UCDP_INTENSITY[row[1]]!), { text: true, year: y }),
        y >= p0 ? k.fact(t('dz.tr.events'), <span className="data">{fmt.num(ev.drawn + ev.coarse)}</span>, { year: y, tipText: t('dz.tr.eventsTip') }) : null,
        y >= p0 && ev.drawn ? k.fact(t('dz.tr.deaths'), <span className="data">{fmt.num(ev.deaths)}</span>, { year: y, tipText: t('dz.tr.deathsTip') }) : null,
      ]) : k.empty(t('dz.tr.idleLong', { y })),
      row && y < p0 ? k.note(t('dz.tr.noPoints', { a: p0, b: p1 })) : null,
      row && y >= p0 && ev.coarse ? k.note(t('dz.tr.coarse', { n: fmt.num(ev.coarse) })) : null,
    ], { id: 'year' })}
    {k.sec(t('dz.tr.periods'), (
      <ol className="dz-tl" role="list">
        {periods.map((p) => (
          <li key={p.from}>
            <button type="button" className={`dz-tl-item${p.from <= y && y <= p.to ? ' is-sel' : ''}`} data-act="ucdp-period" aria-label={`${span(p.from, p.to)} · ${t('dz.tr.show')}`}
              onClick={() => store.set({ year: Math.max(p.from, Math.min(p.to, S.year)), yearFilter: true })}>
              <bdi className="dz-date" dir="ltr">{span(p.from, p.to)}</bdi>
              <span className="dz-tl-t">{L(UCDP_INTENSITY_SHORT[p.intensity]!)}{' · '}<bdi dir="ltr" lang="en">{p.sides.join('; ')}</bdi></span>
            </button>
          </li>
        ))}
      </ol>
    ), { id: 'periods', count: periods.length })}
    {k.sec(t('dz.tr.source'), [
      <p className="dz-pv" key="s"><span className="dz-pv-s">
        <a href={src.url} target="_blank" rel="noopener">{src.name}<Icon name="external" size={11} /></a>{' · '}{src.publisher}{' · '}
        <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>
      </span></p>,
      ...src.citations.map((x, i) => <p className="dz-note" key={i} lang="en" dir="ltr">{x}</p>),
      k.note(t('dz.tr.notAtlas')),
    ], { id: 'source' })}
  </>;
}
