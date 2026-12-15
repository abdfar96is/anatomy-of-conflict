// The Peacekeeping contributions lens's card, loaded with the lens (a chunk of its own, so the first load does not
// carry it). Its strings come with it (./strings), and with the data (data/peace.ts), for the map's tip and the file.

import { atlas } from '../../app/store';
import { PEACE_MEASURES, type PeaceMeasure } from '../../data/peace';
import { HUBS_SHOWN } from '../map/engine/scene';
import { PEACE_BREAKS, PEACE_RANK_FLOOR, peaceClass, peaceFigure, peaceFill, peaceRank, peaceRanked } from './model';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchPeace, usePeace } from './usePeace';
import './strings';

/** How many missions the card lists. */
export const PEACE_MISSIONS_SHOWN = 6;

/**
 * Uniformed personnel in UN missions in the file's latest month, by the state that sends them: what the figure is and
 * is not first, the measure chips (all personnel, police, the share of women), the classes with their counts, the
 * world's total, the largest contributors, the largest missions, a selected state's figures, and the source.
 */
export default function PeaceCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = usePeace();
  if (!M) {
    return failed
      ? <div data-k="pk-state" data-state="failed"><Note text={t('map.pk.failed')} /><button type="button" className="btn ghost" data-act="pk-retry" onClick={fetchPeace}>{t('map.pt.retry')}</button></div>
      : <div data-k="pk-state" data-state="loading"><Note text={t('map.pk.loading')} /></div>;
  }
  const m = S.filters.peaceMeasure as PeaceMeasure, src = M.meta.source, breaks = PEACE_BREAKS[m], c = M.meta.counts, d = fmt.date(M.month);
  const lab = (v: number) => (m === 'women' ? fmt.pct(v, 0) : fmt.num(v));
  const ranked = peaceRanked(M, m).filter((x) => DB.countries.has(x.iso3));
  const top = ranked.filter((x) => m !== 'women' || x.f.total >= PEACE_RANK_FLOOR).slice(0, HUBS_SHOWN), max = Math.max(1, ...top.map((x) => x.v));
  const counts = Array.from({ length: breaks.length + 1 }, (_, i) => ranked.filter((x) => peaceClass(m, x.v) === i).length);
  const range = (i: number) => {
    const lo = breaks[i - 1], hi = breaks[i];
    return hi == null ? t('map.ml.over', { v: lab(lo!) }) : lo == null ? t('map.ml.under', { v: lab(hi) }) : t('map.ml.range', { a: lab(lo), b: lab(hi) });
  };
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? peaceFigure(M, picked) : null, rank = picked ? peaceRank(M, picked) : null;
  const missions = Object.entries(M.missions), peak = M.world.reduce((a, b) => (b[1] > a[1] ? b : a), M.world[0]!);
  return (
    <div data-k="pk-state" data-state="ready" data-retrieved={M.meta.retrieved} data-month={M.month}>
      <Caveat text={t('map.pk.scope', { d })} />
      <Sec k="map.pk.measure">
        <Chips label={t('map.pk.measure')}>
          {PEACE_MEASURES.map((x) => <Chip key={x} act="set" k="peaceMeasure" val={x} pressed={m === x} label={t('map.pk.m.' + x)} onClick={() => atlas.setFilter('peaceMeasure', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.pk.def.' + m, { d })} />
      <Sec k="map.pk.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={peaceFill(P, m, i)} cls="sw-land" />} label={range(i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t(m === 'police' ? 'map.pk.nonePolice' : 'map.pk.noneKey')} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="pk-sum">{t('map.pk.sum', { d, n: fmt.num(c.personnel), s: fmt.num(c.contributing), ms: fmt.num(c.missions), w: fmt.pct(c.personnel ? (c.women / c.personnel) * 100 : 0, 1) })}</p>
      {peak[1] > c.personnel ? <p className="lc-note" data-k="pk-peak">{t('map.pk.peak', { y: peak[0], n: fmt.num(peak[1]), a: M.first })}</p> : null}
      {top.length ? <Sec k={'map.pk.top.' + m}>
        <ol className="lc-hubs lc-hubs-wide" data-k="pk-top">{top.map(({ iso3, v }) => {
          const sel = picked === iso3;
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(v / max) * 100}%` }}><i style={{ flexGrow: 1, background: peaceFill(P, m, peaceClass(m, v)) }} /></span></span>
                <span className="num lc-hub-v">{lab(v)}</span>
              </button>
            </li>
          );
        })}</ol>
        {m === 'women' ? <Note text={t('map.pk.floor', { v: fmt.num(PEACE_RANK_FLOOR) })} /> : null}
      </Sec> : null}
      <Sec k="map.pk.missions">
        <ol className="lc-hubs lc-hubs-wide" data-k="pk-missions">{missions.slice(0, PEACE_MISSIONS_SHOWN).map(([id, n]) => (
          <li key={id}>
            <span className="lc-hub">
              <span className="lc-hub-n"><bdi>{id}</bdi></span>
              <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(n / missions[0]![1]) * 100}%` }}><i style={{ flexGrow: 1, background: P.seq(0.6) }} /></span></span>
              <span className="num lc-hub-v">{fmt.num(n)}</span>
            </span>
          </li>
        ))}</ol>
        <Note text={t('map.pk.missionsNote', { n: fmt.num(missions.length) })} />
      </Sec>
      {picked ? <div role="status" data-k="pk-in">
        {mine?.total ? <>
          <p className="lc-note lc-picked">{t('map.pk.in', { name: name(picked), d, n: fmt.num(mine.total), mil: fmt.num(mine.military), pol: fmt.num(mine.police), r: fmt.num(rank ?? 0) })}</p>
          <p className="lc-note">{t('map.pk.inWomen', { n: fmt.num(mine.womenN), p: fmt.pct(mine.women ?? 0, 1), ms: M.states[picked]!.m.slice(0, 3).map((x) => `⁨${x[0]}⁩`).join(t('map.sep')) })}</p>
        </> : <p className="lc-note lc-picked">{t(mine ? 'map.pk.inPast' : 'map.pk.in0', { name: name(picked), d, a: M.first })}</p>}
      </div> : null}
      <About notes={[t('map.pk.what'), t('map.pk.left'), t('map.pk.month'), t('map.pk.update')]} />
      <p className="lc-note" data-k="pk-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
