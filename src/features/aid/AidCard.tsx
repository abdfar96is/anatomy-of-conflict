// The Humanitarian funding lens's card, loaded with the lens (a chunk of its own, so the first load does not carry
// it). Its strings come with it (./strings), and with the data (data/aid.ts), for the map's tip and the state's file.

import { atlas } from '../../app/store';
import { AID_BREAKS, AID_MEASURES, AID_RANK_FLOOR, aidClass, aidFigure, aidRanked, type AidMeasure } from '../../data/aid';
import { HUBS_SHOWN, aidFill } from '../map/engine/scene';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchAid, useAid } from './useAid';
import './strings';

/**
 * Humanitarian response plans in the year shown: what the figure is and is not first, the measure chips (the gap, the
 * funded share, the people in need), the classes with their counts, the world's totals, the states with the worst
 * figures, a selected state's amounts, and the source with its licence.
 */
export default function AidCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = useAid();
  if (!M) {
    return failed
      ? <div data-k="hf-state" data-state="failed"><Note text={t('map.hf.failed')} /><button type="button" className="btn ghost" data-act="hf-retry" onClick={fetchAid}>{t('map.pt.retry')}</button></div>
      : <div data-k="hf-state" data-state="loading"><Note text={t('map.hf.loading')} /></div>;
  }
  const m = S.filters.aidMeasure as AidMeasure, src = M.meta.source, breaks = AID_BREAKS[m], c = M.meta.counts;
  const usd = (v: number) => t('map.hf.usd', { v: fmt.compact(v) });
  const lab = (v: number) => (m === 'funded' ? fmt.pct(v, 0) : m === 'gap' ? usd(v) : fmt.compact(v));
  const ranked = aidRanked(M, m).filter((x) => DB.countries.has(x.iso3));
  const top = ranked.filter((x) => m !== 'funded' || (x.f.req ?? 0) >= AID_RANK_FLOOR).slice(0, HUBS_SHOWN), max = Math.max(1, ...top.map((x) => x.v));
  const counts = Array.from({ length: breaks.length + 1 }, (_, i) => ranked.filter((x) => aidClass(m, x.v) === i).length);
  // "funded" runs the other way: its first class is the best funded
  const L = breaks.length;
  const range = (i: number) => {
    const lo = m === 'funded' ? breaks[L - 1 - i] : breaks[i - 1], hi = m === 'funded' ? breaks[L - i] : breaks[i];
    return hi == null ? t('map.ml.over', { v: lab(lo!) }) : lo == null ? t('map.ml.under', { v: lab(hi) }) : t('map.ml.range', { a: lab(lo), b: lab(hi) });
  };
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? aidFigure(M, picked) : null;
  const y = M.year, ny = M.needYear ?? y;
  return (
    <div data-k="hf-state" data-state="ready" data-retrieved={M.meta.retrieved} data-year={y}>
      <Caveat text={t('map.hf.scope', { y })} />
      <Sec k="map.hf.measure">
        <Chips label={t('map.hf.measure')}>
          {AID_MEASURES.map((x) => <Chip key={x} act="set" k="aidMeasure" val={x} pressed={m === x} label={t('map.hf.m.' + x)} onClick={() => atlas.setFilter('aidMeasure', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.hf.def.' + m, { y: m === 'need' ? ny : y })} />
      <Sec k="map.hf.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={aidFill(P, m, i)} cls="sw-land" />} label={range(i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t(m === 'need' ? 'map.hf.noneNeed' : 'map.hf.noneKey')} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="hf-sum">{t('map.hf.sum', { y, n: fmt.num(c.withPlan), req: usd(c.requirements), fund: usd(c.funding), p: fmt.pct(c.requirements ? (c.funding / c.requirements) * 100 : 0, 0) })}</p>
      {top.length ? <Sec k={'map.hf.top.' + m}>
        <ol className="lc-hubs lc-hubs-wide" data-k="hf-top">{top.map(({ iso3, v }) => {
          const sel = picked === iso3;
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(m === 'funded' ? Math.min(100, v) / 100 : v / max) * 100}%` }}><i style={{ flexGrow: 1, background: aidFill(P, m, aidClass(m, v)) }} /></span></span>
                <span className="num lc-hub-v">{lab(v)}</span>
              </button>
            </li>
          );
        })}</ol>
        {m === 'funded' ? <Note text={t('map.hf.floor', { v: usd(AID_RANK_FLOOR) })} /> : null}
      </Sec> : null}
      {picked ? <div role="status" data-k="hf-in">
        {mine ? <>
          {mine.req != null
            ? <p className="lc-note lc-picked">{t('map.hf.in', { name: name(picked), y, req: usd(mine.req), fund: usd(mine.fund), p: fmt.pct(mine.funded!, 0) })}</p>
            : <p className="lc-note lc-picked">{t('map.hf.inNoPlan', { name: name(picked), y })}</p>}
          {mine.req != null && mine.plans > 1 ? <p className="lc-note">{t('map.hf.plans', { n: fmt.num(mine.plans) })}</p> : null}
          {mine.need != null ? <p className="lc-note">{t('map.hf.inNeed', { y: ny, n: fmt.num(mine.need), tg: fmt.num(mine.targeted ?? 0) })}</p> : null}
        </> : <p className="lc-note lc-picked">{t('map.hf.in0', { name: name(picked), y })}</p>}
      </div> : null}
      <About notes={[t('map.hf.what'), t('map.hf.left'), t('map.hf.year'), t('map.hf.update')]} />
      <p className="lc-note" data-k="hf-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
