// The Oil and gas production lens's card, loaded with the lens (a chunk of its own, so the first load does not carry
// it). Its strings come with it (./strings), and with the data (data/petro.ts), for the map's tip and the file.

import { atlas } from '../../app/store';
import type { PetroMeasure } from '../../data/petro';
import { HUBS_SHOWN } from '../map/engine/scene';
import { PETRO_BREAKS, fmtPetro, fmtPetroChange, fmtPetroShare, petroBefore, petroChange, petroClass, petroFigure, petroFill, petroIsExport, petroIsGas, petroMeasureOf, petroRank, petroRanked, petroShare, petroValue, petroWorld, petroYear } from './model';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchPetro, usePetro } from './usePetro';
import './strings';

/** The month twelve months before a "YYYY-MM" month. */
export const yearBefore = (month: string) => `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;

/**
 * Crude oil in the file's latest month, or natural gas in its latest year, by the state that produces it; or, on the
 * exports tab, what each state exports of either per year: what the figure is and is not first, the tab and product
 * chips, a warning when the year shown is an old one (the oil exports), the classes with their counts, the world's
 * figure and its change, the largest producers or exporters, a selected state's figure, and the source.
 */
export default function PetroCard({ DB, S, P, T: { t, lang, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = usePetro();
  if (!M) {
    return failed
      ? <div data-k="og-state" data-state="failed"><Note text={t('map.og.failed')} /><button type="button" className="btn ghost" data-act="og-retry" onClick={fetchPetro}>{t('map.pt.retry')}</button></div>
      : <div data-k="og-state" data-state="loading"><Note text={t('map.og.loading')} /></div>;
  }
  const m = S.filters.petroMeasure as PetroMeasure, src = M.meta.source, breaks = PETRO_BREAKS[m];
  const gasM = petroIsGas(m), exp = petroIsExport(m);
  const d = fmt.date(M.month), d0 = fmt.date(yearBefore(M.month)), y = petroYear(M, m);
  const lab = (v: number) => fmtPetro(m, v, lang, true), full = (v: number) => fmtPetro(m, v, lang);
  const ranked = petroRanked(M, m).filter((x) => DB.countries.has(x.iso3));
  const top = ranked.slice(0, HUBS_SHOWN), max = Math.max(1, ...top.map((x) => x.v));
  const counts = Array.from({ length: breaks.length + 1 }, (_, i) => ranked.filter((x) => petroClass(m, x.v) === i).length);
  const range = (i: number) => {
    const lo = breaks[i - 1], hi = breaks[i];
    return hi == null ? t('map.ml.over', { v: lab(lo!) }) : lo == null ? t('map.ml.under', { v: lab(hi) }) : t('map.ml.range', { a: lab(lo), b: lab(hi) });
  };
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? petroFigure(M, picked) : null, rank = picked ? petroRank(M, picked, m) : null;
  const W = petroWorld(M), c = M.meta.counts;
  // the figure shown, the one a year (twelve months) earlier and the change, for the world and for the selected state
  const wv = petroValue(W, m) ?? 0, wb = petroBefore(W, m), wc = petroChange(W, m);
  const mv = mine ? petroValue(mine, m) : null, mb = mine ? petroBefore(mine, m) : null, mc = mine ? petroChange(mine, m) : null;
  const when = { d, y }, was = m === 'oil' ? d0 : String(y - 1);
  const n = fmt.num({ oil: c.oil, gas: c.gas, oilx: c.oilExp, gasx: c.gasExp }[m]);
  return (
    <div data-k="og-state" data-state="ready" data-retrieved={M.meta.retrieved} data-month={M.month}>
      <Caveat text={t(exp ? 'map.og.scopeX' : 'map.og.scope')} />
      <Sec k="map.og.flow">
        <Chips label={t('map.og.flow')}>
          {[false, true].map((x) => <Chip key={String(x)} act="set" k="petroFlow" val={x ? 'exp' : 'prod'} pressed={exp === x} label={t(x ? 'map.og.f.exp' : 'map.og.f.prod')} onClick={() => atlas.setFilter('petroMeasure', petroMeasureOf(gasM, x))} />)}
        </Chips>
      </Sec>
      <Sec k="map.og.measure">
        <Chips label={t('map.og.measure')}>
          {[false, true].map((g) => { const x = petroMeasureOf(g, exp); return <Chip key={x} act="set" k="petroMeasure" val={x} pressed={m === x} label={t('map.og.m.' + (g ? 'gas' : 'oil'))} onClick={() => atlas.setFilter('petroMeasure', x)} />; })}
        </Chips>
      </Sec>
      {m === 'oilx' ? <div data-k="og-old"><Caveat text={t('map.og.old', { y, y1: d })} /></div> : null}
      <Note text={t('map.og.def.' + m, when)} />
      <Sec k="map.og.key">
        <Keys>
          {counts.map((k, i) => <KeyRow key={i} lead={<Sw bg={petroFill(P, m, i)} cls="sw-land" />} label={range(i)} n={k} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.og.noneKey.' + m)} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="og-sum">{t('map.og.sum.' + m, { ...when, v: full(wv), n })}</p>
      {wb != null && wc != null ? <p className="lc-note" data-k="og-change">{t(exp ? 'map.og.sumChangeX' : 'map.og.sumChange', { b: full(wb), d0: was, c: fmtPetroChange(wc, lang) })}</p> : null}
      {m === 'oil' && W.oilYear != null ? <p className="lc-note" data-k="og-year">{t('map.og.sumYear', { y: M.year, v: full(W.oilYear) })}</p> : null}
      {top.length ? <Sec k={'map.og.top.' + m}>
        <ol className="lc-hubs lc-hubs-wide" data-k="og-top">{top.map(({ iso3, v }) => {
          const sel = picked === iso3;
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(v / max) * 100}%` }}><i style={{ flexGrow: 1, background: petroFill(P, m, petroClass(m, v)) }} /></span></span>
                <span className="num lc-hub-v">{lab(v)}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec> : null}
      {picked ? <div role="status" data-k="og-in">
        {mine && mv != null ? <>
          <p className="lc-note lc-picked">{t('map.og.in.' + m, { name: name(picked), ...when, v: full(mv), p: fmtPetroShare(petroShare(mine, m) ?? 0, lang), r: fmt.num(rank ?? 0) })}</p>
          {mb != null && mc != null ? <p className="lc-note">{t(exp ? 'map.og.inChangeX' : m === 'oil' ? 'map.og.inChange' : 'map.og.inChangeGas', { b: full(mb), d0: was, y0: was, c: fmtPetroChange(mc, lang) })}</p> : null}
        </> : <p className="lc-note lc-picked">{t('map.og.in0.' + m, { name: name(picked), ...when })}</p>}
      </div> : null}
      <About notes={[t('map.og.what'), t(exp ? 'map.og.leftX' : 'map.og.left'), t('map.og.est'), t('map.og.update')]} />
      <p className="lc-note" data-k="og-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{t('map.og.asOf', { credit: src.credit, d: fmt.date(M.meta.sourceUpdated.slice(0, 7)) })}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
