// The Food insecurity lens's card, loaded with the lens (a chunk of its own, so the first load does not carry it).
// Its strings come with it (./strings), and with the data (data/food.ts), for the map's tip and the state's file.

import { atlas } from '../../app/store';
import { FOOD_BREAKS, FOOD_MEASURES, foodClass, foodFigure, foodRanked, foodValue, type FoodMeasure } from '../../data/food';
import { HUBS_SHOWN, foodFill } from '../map/engine/scene';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchFood, useFood } from './useFood';
import './strings';

/**
 * Acute food insecurity (IPC), each state's latest analysis read for today: what the figure is and is not first, the
 * measure chips, the classes with their counts, the hatched key for a period that has ended, the states with the
 * largest figures, a selected state's phases, and the source with its licence.
 */
export default function FoodCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = useFood();
  if (!M) {
    return failed
      ? <div data-k="fd-state" data-state="failed"><Note text={t('map.fd.failed')} /><button type="button" className="btn ghost" data-act="fd-retry" onClick={fetchFood}>{t('map.pt.retry')}</button></div>
      : <div data-k="fd-state" data-state="loading"><Note text={t('map.fd.loading')} /></div>;
  }
  const m = S.filters.foodMeasure as FoodMeasure, src = M.meta.source, breaks = FOOD_BREAKS[m];
  const ranked = foodRanked(M, m).filter((x) => DB.countries.has(x.iso3)), top = ranked.slice(0, HUBS_SHOWN), max = top[0] ? foodValue(top[0].f, m) || 1 : 1;
  const counts = Array.from({ length: breaks.length + 1 }, (_, i) => ranked.filter((x) => foodClass(m, foodValue(x.f, m)) === i).length);
  const lab = (v: number) => (m === 'share' ? fmt.pct(v, 0) : fmt.compact(v));
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: lab(breaks[0]!) }) : i === breaks.length ? t('map.ml.over', { v: lab(breaks[i - 1]!) }) : t('map.ml.range', { a: lab(breaks[i - 1]!), b: lab(breaks[i]!) }));
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const all = Object.keys(M.states).filter((iso) => DB.countries.has(iso)).map((iso) => foodFigure(M, iso)!);
  const now = all.filter((f) => f.age === 'now').length, ended = all.filter((f) => f.age === 'ended').length, old = all.filter((f) => f.age === 'old').length;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? foodFigure(M, picked) : null;
  const span = (f: { from: string; to: string }) => t('map.fd.span', { a: fmt.date(f.from), b: fmt.date(f.to) });
  return (
    <div data-k="fd-state" data-state="ready" data-retrieved={M.meta.retrieved}>
      <Caveat text={t('map.fd.scope')} />
      <Sec k="map.fd.measure">
        <Chips label={t('map.fd.measure')}>
          {FOOD_MEASURES.map((x) => <Chip key={x} act="set" k="foodMeasure" val={x} pressed={m === x} label={t('map.fd.m.' + x)} onClick={() => atlas.setFilter('foodMeasure', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.fd.def.' + m)} />
      <Sec k="map.fd.key">
        <Keys>
          {counts.map((c, i) => <KeyRow key={i} lead={<Sw bg={foodFill(P, i)} cls="sw-land" />} label={range(i)} n={c} />)}
          <KeyRow lead={<Sw bg={foodFill(P, 2)} cls="sw-land sw-overhatch" />} label={t('map.fd.endedKey')} n={ended} />
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.fd.noneKey')} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="fd-sum">{t('map.fd.sum', { now: fmt.num(now), ended: fmt.num(ended), old: fmt.num(old) })}</p>
      {top.length ? <Sec k={'map.fd.top.' + m}>
        <ol className="lc-hubs lc-hubs-wide" data-k="fd-top">{top.map(({ iso3, f }) => {
          const sel = picked === iso3, v = foodValue(f, m);
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(v / max) * 100}%` }}><i style={{ flexGrow: 1, background: foodFill(P, foodClass(m, v)) }} /></span></span>
                <span className="num lc-hub-v">{lab(v)}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec> : null}
      {picked ? <div role="status" data-k="fd-in">
        {mine ? <>
          <p className="lc-note lc-picked">{t('map.fd.in', { name: name(picked), n: fmt.num(mine.people), p: fmt.pct(mine.share, 0) })}</p>
          <p className="lc-note">{t('map.fd.inAge.' + mine.age, { k: t('map.fd.k.' + mine.period.k), span: span(mine.period), a: M.states[picked]!.a })}</p>
          <ol className="lc-src" data-k="fd-phases">{mine.period.n.map((n, i) => <li key={i}>{t('map.fd.ph.' + (i + 1))}: <span className="num">{fmt.num(n)}</span></li>)}</ol>
          {mine.coverage != null && mine.coverage < 90 ? <p className="lc-note">{t('map.fd.partial', { p: fmt.pct(mine.coverage, 0) })}</p> : null}
        </> : <p className="lc-note lc-picked">{t('map.fd.in0', { name: name(picked) })}</p>}
      </div> : null}
      <About notes={[t('map.fd.what'), t('map.fd.phase5'), t('map.fd.latest'), t('map.fd.update')]} />
      <p className="lc-note" data-k="fd-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
