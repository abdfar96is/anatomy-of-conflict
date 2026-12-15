// The Military sites and Territorial conflicts lens cards. Loaded with their lens (React.lazy in Legend.tsx), so neither
// is in the first script.

import { atlas } from '../../app/store';
import { MIL_AREA, MIL_CLASSES, MIL_CLASS_LABEL, MIL_PICTO, visibleMilsites } from '../../data/milsites';
import { UCDP_INTENSITY, UCDP_INTENSITY_SHORT, UCDP_SIZE, ucdpActive, ucdpEvents, ucdpSide, ucdpTerr, ucdpYear } from '../../data/ucdp';
import { Picto } from '../../ui/Picto';
import { fetchMilsites, useMilsites } from '../milsites/useMilsites';
import { fetchUcdp, useUcdp } from '../territory/useUcdp';
import { MILSITE_R, MILSITE_RP, UCDP_R, milsiteColor, ucdpFill, ucdpPointColor } from './engine/scene';
import { About, Caveat, Chip, Chips, KeyRow, Keys, MilSquare, Note, PlantDot, Sec, Sw, type Ctx } from './Legend';

/**
 * Military sites as mapped in OpenStreetMap: the classes with their counts (each a switch), the size key, the sites
 * lying in a selected state, and, first and always, what the data is not: a verified list of bases, a record of who
 * operates a site, or an even picture of the world.
 */
export function MilsitesCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = useMilsites();
  if (!M) {
    return failed
      ? <div data-k="ms-state" data-state="failed"><Note text={t('map.ms.failed')} /><button type="button" className="btn ghost" data-act="ms-retry" onClick={fetchMilsites}>{t('map.ms.retry')}</button></div>
      : <div data-k="ms-state" data-state="loading"><Note text={t('map.ms.loading')} /></div>;
  }
  const on = S.filters.milsiteClasses, shown = visibleMilsites(M, on), n = M.meta.counts;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const inState = picked ? (M.byState.get(picked) ?? []).filter((s) => on.has(s.cls)) : [];
  return (
    <div data-k="ms-state" data-state="ready" data-release={M.meta.release}>
      <Caveat text={t('map.ms.scope')} />
      <Sec k="map.ms.classes">
        <Chips label={t('map.ms.classes')}>
          {MIL_CLASSES.map((c) => (
            <Chip key={c} act="toggle" k="milsiteClasses" val={c} pressed={on.has(c)} label={L(MIL_CLASS_LABEL[c])} n={M.sites.filter((s) => s.cls === c).length}
              lead={<Picto id={MIL_PICTO[c]} color={milsiteColor(P, c)} size={16} />} onClick={() => atlas.toggleInSet('milsiteClasses', c)} />
          ))}
        </Chips>
        <Keys>
          <KeyRow lead={<span className="sizes" aria-hidden="true"><Picto id="milOther" color="var(--fg-2)" size={2 * MILSITE_RP[0] + 2} /><Picto id="milOther" color="var(--fg-2)" size={2 * MILSITE_RP[MILSITE_RP.length - 1]! + 2} /></span>} label={t('map.ms.size', { a: fmt.num(MIL_AREA[1]), b: fmt.num(MIL_AREA[MIL_AREA.length - 1]!) })} />
          <KeyRow lead={<span className="sizes" aria-hidden="true"><MilSquare color="var(--fg-2)" r={MILSITE_R[1]} /><Picto id="milOther" color="var(--fg-2)" size={16} /></span>} label={t('map.ms.zoom')} />
        </Keys>
      </Sec>
      <p className="lc-note" data-k="ms-count">{t('map.ms.count', { n: fmt.num(shown.length), all: fmt.num(M.sites.length) })}</p>
      {picked ? <p className="lc-note lc-picked" role="status" data-k="ms-in">{t(inState.length ? 'map.ms.in' : 'map.ms.in0', { n: fmt.num(inState.length), name: Lk(DB.countries.get(picked), 'name') || picked })}</p> : null}
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="ms-today">{t('map.ms.today', { r: M.meta.release })}</p> : null}
      <About notes={[t('map.ms.what', { u: fmt.num(n.unnamedLeftOut), s: fmt.num(n.underOneHectareLeftOut) }), t('map.ms.state', { n: fmt.num(n.noState) }), t('map.ms.names'), t('map.ms.licence')]} />
      <p className="lc-note" data-k="ms-source">
        <a className="lc-link" href={M.meta.source.osmUrl} target="_blank" rel="noreferrer">{M.meta.source.credit}</a>{' · '}
        <a className="lc-link" href={M.meta.source.licenseUrl} target="_blank" rel="noreferrer">{M.meta.source.license}</a>{' · '}
        <a className="lc-link" href={M.meta.source.attributionUrl} target="_blank" rel="noreferrer">{t('map.ms.release', { r: M.meta.release })}</a>
      </p>
    </div>
  );
}

/**
 * Armed conflicts over territory inside states (UCDP), for the year the data shows: the states by the year's highest
 * intensity level, the places where events were recorded, and the year's conflicts, each opening its file. The card
 * says what the dataset's category is and is not, and what the points leave out.
 */
export function TerritoryCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt, lang } }: Ctx) {
  const { U, failed } = useUcdp();
  if (!U) {
    return failed
      ? <div data-k="tr-state" data-state="failed"><Note text={t('map.tr.failed')} /><button type="button" className="btn ghost" data-act="tr-retry" onClick={fetchUcdp}>{t('map.tr.retry')}</button></div>
      : <div data-k="tr-state" data-state="loading"><Note text={t('map.tr.loading')} /></div>;
  }
  const [first, last] = U.meta.range, [p0] = U.meta.pointsRange, y = ucdpYear(U, S), active = ucdpActive(U, y);
  const level = new Map<string, number>();
  for (const c of active) level.set(c.iso, Math.max(level.get(c.iso) ?? 0, c.byYear.get(y)![1]));
  const states = (lvl: number) => [...level.values()].filter((v) => v === lvl).length;
  const ev = active.map((c) => ucdpEvents(U, c.id, y)), drawn = ev.reduce((n, e) => n + e.drawn, 0), coarse = ev.reduce((n, e) => n + e.coarse, 0);
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  return (
    <div data-k="tr-state" data-state="ready" data-year={y}>
      <Sec k="map.tr.key" label={t('map.tr.key', { y })}>
        <Keys>
          {[2, 1].map((lvl) => <KeyRow key={lvl} lead={<Sw bg={ucdpFill(P, lvl)} cls="sw-land" />} label={L(UCDP_INTENSITY[lvl]!)} n={states(lvl)} />)}
          {y >= p0 ? <KeyRow lead={<span className="sizes" aria-hidden="true"><PlantDot color={ucdpPointColor(P)} r={UCDP_R[0]} /><PlantDot color={ucdpPointColor(P)} r={UCDP_R[UCDP_R.length - 1]!} /></span>} label={t('map.tr.size', { a: fmt.num(UCDP_SIZE[0]), b: fmt.num(UCDP_SIZE[UCDP_SIZE.length - 1]!) })} /> : null}
        </Keys>
      </Sec>
      {!S.yearFilter ? <Note text={t('map.tr.last', { y: last })} /> : null}
      {S.yearFilter && S.year > last ? <p className="lc-note lc-picked" role="status" data-k="tr-apart">{t('map.tr.after', { y: last })}</p> : null}
      {S.yearFilter && S.year < first ? <p className="lc-note lc-picked" role="status" data-k="tr-apart">{t('map.tr.before', { y: first })}</p> : null}
      {y < p0 ? <p className="lc-note lc-picked" role="status" data-k="tr-early">{t('map.tr.early', { y: p0 })}</p>
        : <p className="lc-note" data-k="tr-events">{t('map.tr.events', { n: fmt.num(drawn), y })}{coarse ? ' ' + t('map.tr.coarse', { n: fmt.num(coarse) }) : ''}</p>}
      <Sec k="map.tr.list" label={t('map.tr.list', { y, n: fmt.num(active.length) })}>
        {active.length ? (
          <ul className="lc-terr" data-k="tr-list">
            {active.map((c) => {
              const sel = S.selection?.kind === 'ucdp' && S.selection.id === c.id, lvl = c.byYear.get(y)![1];
              return (
                <li key={c.id}>
                  <button type="button" className="lc-terr-row" data-ucdp={c.id} data-level={lvl} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'ucdp', c.id)}>
                    <Sw bg={ucdpFill(P, lvl)} cls="sw-land" />
                    <span className="lc-terr-n">{ucdpTerr(U, c, lang)}<span className="lc-terr-s">{name(c.iso)}{' · '}<bdi dir="ltr" lang="en">{ucdpSide(c, y)}</bdi></span></span>
                    <span className="lc-terr-l">{L(UCDP_INTENSITY_SHORT[lvl]!)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <Note text={t('map.tr.none', { y })} />}
      </Sec>
      <Caveat text={t('map.tr.scope')} />
      <About notes={[t('map.tr.def'), t('map.tr.state'), t('map.tr.points'), t('map.tr.names'), t('map.tr.licence', { l: U.meta.source.license })]} />
      <p className="lc-note" data-k="tr-source">
        <a className="lc-link" href={U.meta.source.url} target="_blank" rel="noreferrer">{t('map.tr.source', { v: U.meta.source.version })}</a>{' · '}
        <a className="lc-link" href={U.meta.source.licenseUrl} target="_blank" rel="noreferrer">{U.meta.source.license}</a>
      </p>
    </div>
  );
}
