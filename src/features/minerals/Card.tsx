// The Critical minerals lens's card, loaded with the lens (its words with it, ./strings): see the comment below.

import { atlas } from '../../app/store';
import { MINERAL_IDS, MIN_BREAKS, mineralName, MIN_MEASURES, concentration, controlText, controlsFor, fmtMinValue, fmtShare, minClass, minFigure, minOther, minRanked, noteText, unitText, usesText, type MinMeasure, type Minerals, type MineralId } from '../../data/minerals';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { minFill } from '../map/engine/scene';
import './strings';

/**
 * Critical minerals (USGS), for the mineral and measure picked: what the figures are and are not first (mining, not
 * refining), the mineral and what it is used for, production or reserves, the share classes with their counts and the
 * dashed border of export controls, the world total, how concentrated mining is, every state with a share, USGS's
 * "other countries", a selected state's figures, the export controls that name the mineral, and the licence.
 */
export default function MineralsCard({ DB, S, P, M, T: { t, pickKey: Lk, fmt, lang } }: Ctx & { M: Minerals }) {
  const m = M.byId.get(S.filters.mineral) ?? M.list[0]!, id = m.id as MineralId, src = M.meta.source;
  const measure: MinMeasure = S.filters.minMeasure === 'res' && m.reserves ? 'res' : 'prod';
  const label = mineralName(id, lang), year = measure === 'res' ? m.reserves!.year : M.years[1];
  const ranked = minRanked(M, m, measure).filter((x) => DB.countries.has(x.iso)), max = ranked[0]?.f.share!.pct ?? 1;
  const counts = Array.from({ length: MIN_BREAKS.length + 1 }, (_, i) => ranked.filter((x) => minClass(x.f.share!.pct) === i).length);
  const range = (i: number) => (i === 0 ? t('map.mn.under', { v: fmt.pct(MIN_BREAKS[0]) }) : i === MIN_BREAKS.length ? t('map.mn.over', { v: fmt.pct(MIN_BREAKS[i - 1]!) }) : t('map.mn.range', { a: fmt.pct(MIN_BREAKS[i - 1]!), b: fmt.pct(MIN_BREAKS[i]!) }));
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || M.names[iso] || iso;
  const ctl = controlsFor(M, id);
  const conc = measure === 'prod' ? concentration(M, m) : null;
  const other = minOther(M, m, measure);
  const world = measure === 'res' ? m.reserves!.world : m.world[1];
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? minFigure(m, picked, measure, M.years) : null;
  const prod = picked ? minFigure(m, picked, 'prod', M.years) : null;
  const res = picked && m.reserves ? minFigure(m, picked, 'res', M.years) : null;
  const pickedCtl = picked ? ctl.filter((c) => c.iso === picked) : [];
  return (
    <div data-k="mn-state" data-state="ready" data-retrieved={M.meta.retrieved} data-mineral={id}>
      <Caveat text={t('map.mn.scope')} />
      <label className="lc-field">
        <span className="lc-label">{t('map.mn.pick')}</span>
        <select className="lc-select" data-act="mineral" value={id} onChange={(e) => atlas.setFilter('mineral', e.target.value)}>
          {MINERAL_IDS.filter((x) => M.byId.has(x)).map((x) => <option key={x} value={x}>{mineralName(x, lang)}</option>)}
        </select>
      </label>
      <p className="lc-note" data-k="mn-use">{t('map.mn.use', { use: usesText(M, id, lang) })}</p>
      <Sec k="map.mn.measure">
        <Chips label={t('map.mn.measure')}>
          {MIN_MEASURES.map((x) => <Chip key={x} act="set" k="minMeasure" val={x} pressed={measure === x} label={t('map.mn.m.' + x)} onClick={() => atlas.setFilter('minMeasure', x)} />)}
        </Chips>
      </Sec>
      {S.filters.minMeasure === 'res' && !m.reserves ? <Note text={t('map.mn.noRes', { name: label })} /> : null}
      <Note text={t('map.mn.def.' + measure)} />
      <Sec k="map.mn.key">
        <Keys>
          {counts.map((c, i) => <KeyRow key={i} lead={<Sw bg={minFill(P, i)} cls="sw-land" />} label={range(i)} n={c} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.mn.noneKey')} />
          <KeyRow lead={<Sw bg="" cls="sw-dashed-crit" />} label={t('map.mn.ctlKey')} n={new Set(ctl.map((c) => c.iso)).size} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="mn-world">
        {t('map.mn.world.' + measure, { name: label, v: fmtMinValue(world, lang), unit: unitText(M, measure === 'res' ? m.reserves! : m, lang), y: year, n: fmt.num(ranked.length), e: M.edition })}
        {measure === 'prod' && noteText(M, m.worldNote, lang) ? ' ' + noteText(M, m.worldNote, lang) : ''}
      </p>
      {conc ? <p className="lc-note" data-k="mn-conc">{t('map.mn.conc', { top: name(ranked[0]!.iso), p1: fmt.pct(conc.top1, conc.top1 < 10 ? 1 : 0), p3: fmt.pct(conc.top3, 0) })}</p> : null}
      {ranked.length ? <Sec k={'map.mn.top.' + measure}>
        <ol className="lc-hubs lc-hubs-wide" data-k="mn-top">{ranked.map(({ iso, f }) => {
          const sel = picked === iso;
          return (
            <li key={iso}>
              <button type="button" className="lc-hub" data-country={iso} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso)}>
                <span className="lc-hub-n">{name(iso)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(f.share!.pct / max) * 100}%` }}><i style={{ flexGrow: 1, background: minFill(P, minClass(f.share!.pct)) }} /></span></span>
                <span className="num lc-hub-v">{fmtShare(f.share!, lang)}</span>
              </button>
            </li>
          );
        })}</ol>
        {other && other.v != null ? <p className="lc-note" data-k="mn-other">{t('map.mn.other', { v: other.share ? fmtShare(other.share, lang) : fmtMinValue(other.v, lang) })}</p> : null}
      </Sec> : null}
      {picked ? <div role="status" data-k="mn-in">
        <p className="lc-note lc-picked">{mine?.share
          ? t('map.mn.in.' + measure, { name: name(picked), p: fmtShare(mine.share, lang), v: fmtMinValue(mine.v, lang), unit: unitText(M, measure === 'res' ? m.reserves! : m, lang), y: mine.year, m: label })
          : t('map.mn.in0', { name: name(picked), m: label, v: mine ? fmtMinValue(mine.v, lang) : t('map.mn.notListed') })}</p>
        {measure === 'prod' && prod && typeof prod.prev === 'number' && typeof prod.v === 'number' ? <p className="lc-note">{t('map.mn.prev', { y: M.years[0], v: fmtMinValue(prod.prev, lang) })}</p> : null}
        {measure === 'prod' && res?.share ? <p className="lc-note">{t('map.mn.inRes', { p: fmtShare(res.share, lang) })}</p> : null}
        {pickedCtl.map((c, i) => { const x = controlText(M, c, lang); return <p key={i} className="lc-note">{t('map.mn.inCtl', { type: x.type, text: x.text })}</p>; })}
      </div> : null}
      <Sec k="map.mn.ctl">
        {ctl.length ? <ul className="lc-src" data-k="mn-ctl">{ctl.map((c, i) => {
          const x = controlText(M, c, lang);
          return <li key={i}><button type="button" className="lc-link" data-country={c.iso} onClick={() => atlas.select('country', c.iso)}>{name(c.iso)}</button>{': '}{x.type}{t('map.sep')}{x.text}{c.url ? <>{' '}<a className="lc-link" href={c.url} target="_blank" rel="noreferrer">{t('map.mn.ctlSrc')}</a></> : null}</li>;
        })}</ul> : <Note text={t('map.mn.ctl0', { name: label })} />}
        <Note text={t('map.mn.ctlHow')} />
      </Sec>
      <About notes={[t('map.mn.what', { e: M.edition, y: M.years[1] }), t('map.mn.codes'), t('map.mn.mining'), m.reserves ? t('map.mn.resNote') : null, id === 'platinum' || id === 'palladium' ? t('map.mn.pgm') : null, t('map.mn.update')]} />
      <p className="lc-note" data-k="mn-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}{src.doi ? <><a className="lc-link" href={src.doi} target="_blank" rel="noreferrer">{src.release ?? 'DOI'}</a>{' · '}</> : null}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
