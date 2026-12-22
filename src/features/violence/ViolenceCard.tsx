// The Organized violence lens's card (UCDP). Loaded with the lens (React.lazy in Legend.tsx), with its long strings, so
// neither is in the first script.

import { atlas } from '../../app/store';
import { CELL_BREAKS, RATE_BREAKS, VIOL_BREAKS, VIOL_MEASURES, VIOL_TYPES, deathsOf, hasRange, rateClass, violClass, violFigure, violPop, violRanked, violRankedRate, violRate, violWorld, violYear, type ViolType } from '../../data/violence';
import { HUBS_SHOWN, VIOL_R, rateText, violFill, violPointColor, violYearLabel } from '../map/engine/scene';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, PortGlyph, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchViolPop, fetchViolenceAll, useViolence } from './useViolence';
import { ProvinceEvents } from './ProvinceEvents';
import './strings';

/**
 * Organized violence (UCDP), for the timeline's year or the last final year: what UCDP counts first, the type of
 * violence, the classes with their counts and the circles' sizes, the world's sums for the year, the states with the
 * most deaths, a selected state's figures, then how the figures are made, and the source with its citations.
 */
export default function ViolenceCard({ DB, S, P, T }: Ctx) {
  const { t, pickKey: Lk, fmt } = T;
  const { M, failed, C, cellsFailed, Pp, popFailed } = useViolence();
  if (!M) {
    return failed
      ? <div data-k="vi-state" data-state="failed"><Note text={t('map.vi.failed')} /><button type="button" className="btn ghost" data-act="vi-retry" onClick={fetchViolenceAll}>{t('map.pt.retry')}</button></div>
      : <div data-k="vi-state" data-state="loading"><Note text={t('map.vi.loading')} /></div>;
  }
  const ty = S.filters.violType as ViolType, y = violYear(M, S), src = M.meta.source, n = M.meta.counts, prov = M.meta.provisional;
  const last = M.years[M.years.length - 1]!, yl = (yy: number) => violYearLabel(M, yy, t);
  const outside = !M.years.includes(y);
  // deaths per 100,000 people, once the populations have arrived (until then the card, like the map, keeps the counts)
  const wantRate = S.filters.violMeasure === 'rate', R = wantRate ? Pp : null;
  const ranked = outside ? [] : violRanked(M, ty, y).filter((x) => DB.countries.has(x.iso3));
  const rated = R && !outside ? violRankedRate(M, R, ty, y).filter((x) => DB.countries.has(x.iso3)) : [];
  const top = R ? rated.slice(0, HUBS_SHOWN).map((x) => ({ iso3: x.iso3, v: x.rate, cls: rateClass(x.rate), text: rateText(x.rate, fmt.num) }))
    : ranked.slice(0, HUBS_SHOWN).map((x) => { const v = deathsOf(x.f, ty); return { iso3: x.iso3, v, cls: violClass(v), text: fmt.compact(v) }; });
  const max = top[0]?.v || 1;
  const breaks: readonly number[] = R ? RATE_BREAKS : VIOL_BREAKS;
  const counts = Array.from({ length: breaks.length + 1 }, (_, i) => (R ? rated.filter((x) => rateClass(x.rate) === i).length : ranked.filter((x) => violClass(deathsOf(x.f, ty)) === i).length));
  const lab = (v: number) => fmt.num(v, 1);
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: lab(breaks[0]!) }) : i === breaks.length ? t('map.ml.over', { v: lab(breaks[i - 1]!) }) : t('map.ml.range', { a: lab(breaks[i - 1]!), b: lab(breaks[i]!) }));
  const noPop = R ? ranked.length - rated.length : 0;
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked && !outside ? violFigure(M, picked, y) : null;
  const w = outside ? null : violWorld(M, y);
  const pickedPop = R && picked ? violPop(R, picked, y) : null, pickedRate = R && picked && mine ? violRate(R, picked, y, deathsOf(mine, ty)) : null;
  const col = violPointColor(P);
  return (
    <div data-k="vi-state" data-state="ready" data-retrieved={M.meta.retrieved} data-year={y}>
      <Caveat text={t('map.vi.scope')} />
      <Sec k="map.vi.type">
        <Chips label={t('map.vi.type')}>
          {VIOL_TYPES.map((x) => <Chip key={x} act="set" k="violType" val={x} pressed={ty === x} label={t('map.vi.t.' + x)} onClick={() => atlas.setFilter('violType', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.vi.def.' + ty)} />
      <Sec k="map.vi.measure">
        <Chips label={t('map.vi.measure')}>
          {VIOL_MEASURES.map((x) => <Chip key={x} act="set" k="violMeasure" val={x} pressed={S.filters.violMeasure === x} label={t('map.vi.m.' + x)} onClick={() => atlas.setFilter('violMeasure', x)} />)}
        </Chips>
      </Sec>
      {wantRate && !Pp ? (popFailed
        ? <p className="lc-note" data-k="vi-pop" data-state="failed">{t('map.vi.rate.failed')} <button type="button" className="btn ghost" data-act="vi-pop-retry" onClick={fetchViolPop}>{t('map.pt.retry')}</button></p>
        : <p className="lc-note" data-k="vi-pop" data-state="loading">{t('map.vi.rate.loading')}</p>) : null}
      {R ? <Note text={t('map.vi.rate.def')} /> : null}
      <Sec k={R ? 'map.vi.rate.key' : 'map.vi.key'}>
        <Keys>
          {counts.map((c, i) => <KeyRow key={i} lead={<Sw bg={violFill(P, i)} cls="sw-land" />} label={range(i)} n={c} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.vi.noneKey')} />
          {noPop ? <KeyRow lead={<Sw bg={P.landMuted} cls="sw-land sw-hatch" />} label={t('map.vi.rate.noneKey')} n={noPop} /> : null}
          {C ? <KeyRow lead={<span className="sizes" aria-hidden="true"><PortGlyph color={col} r={VIOL_R[1]} mark="bubble" /><PortGlyph color={col} r={VIOL_R[VIOL_R.length - 1]!} mark="bubbleCore" /></span>} label={t('map.vi.size', { a: fmt.num(CELL_BREAKS[0]), b: fmt.num(CELL_BREAKS[CELL_BREAKS.length - 1]!) })} /> : null}
        </Keys>
      </Sec>
      {!C ? (cellsFailed
        ? <p className="lc-note" data-k="vi-cells" data-state="failed">{t('map.vi.cellsFailed')} <button type="button" className="btn ghost" data-act="vi-cells-retry" onClick={fetchViolenceAll}>{t('map.pt.retry')}</button></p>
        : <p className="lc-note" data-k="vi-cells" data-state="loading">{t('map.vi.cellsLoading')}</p>) : null}
      {outside ? null : <ProvinceEvents S={S} T={T} year={y} yearLabel={yl(y)} placed={n.provinceEvents ?? 0} unplaced={n.provinceUnplaced ?? 0} picked={picked} color={col} land={P.land} />}
      <p className="lc-note lc-picked" role="status" data-k="vi-year">
        {outside ? t('map.vi.outside', { y, a: M.years[0]!, b: yl(last) }) : t(S.yearFilter ? 'map.vi.year' : 'map.vi.latest', { n: fmt.num(ranked.length), y: yl(y) })}
      </p>
      {prov && y === prov.year ? <p className="lc-note lc-picked" data-k="vi-prov">{t('map.vi.provNote', { y: prov.year, m: fmt.date(prov.through) })}</p> : null}
      {!S.yearFilter && prov ? <Note text={t('map.vi.provHint', { y: prov.year })} /> : null}
      {w ? <p className="lc-note" data-k="vi-world">{t('map.vi.world.' + (ty === 'all' && !hasRange(w) ? 'allNoRange' : ty), { v: fmt.num(deathsOf(w, ty)), n: fmt.num(w.events), y: yl(y), lo: fmt.num(w.low), hi: fmt.num(w.high) })}</p> : null}
      {top.length ? <Sec k={R ? 'map.vi.rate.top' : 'map.vi.top'}>
        <ol className="lc-hubs lc-hubs-wide" data-k="vi-top" data-measure={R ? 'rate' : 'count'}>{top.map(({ iso3, v, cls, text }) => {
          const sel = picked === iso3;
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(v / max) * 100}%` }}><i style={{ flexGrow: 1, background: violFill(P, cls) }} /></span></span>
                <span className="num lc-hub-v">{text}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec> : null}
      {picked && mine ? <div role="status" data-k="vi-in">
        <p className="lc-note lc-picked">{mine.events ? t(hasRange(mine) ? 'map.vi.in' : 'map.vi.inNoRange', { name: name(picked), v: fmt.num(mine.deaths), lo: fmt.num(mine.low), hi: fmt.num(mine.high), n: fmt.num(mine.events), y: yl(y) }) : t('map.vi.in0', { name: name(picked), y: yl(y) })}</p>
        {R && mine.events ? <p className="lc-note" data-k="vi-in-rate">{pickedRate == null ? t('map.vi.rate.none') : t('map.vi.rate.in', { v: rateText(pickedRate, fmt.num), p: fmt.compact(pickedPop!.pop), py: pickedPop!.year })}</p> : null}
        {mine.events ? <p className="lc-note">{t('map.vi.inTypes', { sb: fmt.num(mine.sb), ns: fmt.num(mine.ns), os: fmt.num(mine.os), civ: fmt.num(mine.civ) })}</p> : null}
      </div> : null}
      <About notes={[t('map.vi.what'), t('map.vi.types'), t('map.vi.state'), t('map.vi.points', { n: fmt.num(n.eventsCoarse) }), t('map.vi.far'), t('map.vi.vsTerritory'), R ? t('map.vi.rate.about', { d: R.retrieved }) : null, prov ? t('map.vi.provAbout', { y: prov.year }) : null, t('map.vi.update')]} />
      <p className="lc-note" data-k="vi-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{t('map.vi.source', { v: src.gedVersion })}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
      <ol className="lc-src" data-k="vi-cite">{src.citations.map((c) => <li key={c}><bdi dir="ltr" lang="en">{c}</bdi></li>)}</ol>
    </div>
  );
}
