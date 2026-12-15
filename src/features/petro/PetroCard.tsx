// The Oil and gas production lens's card, loaded with the lens (a chunk of its own, so the first load does not carry
// it). Its strings come with it (./strings), and with the data (data/petro.ts), for the map's tip and the file.

import { atlas } from '../../app/store';
import { PETRO_MEASURES, type PetroMeasure } from '../../data/petro';
import { HUBS_SHOWN } from '../map/engine/scene';
import { PETRO_BREAKS, fmtPetro, fmtPetroChange, fmtPetroShare, petroClass, petroFigure, petroFill, petroRank, petroRanked, petroWorld } from './model';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchPetro, usePetro } from './usePetro';
import './strings';

/** The month twelve months before a "YYYY-MM" month. */
export const yearBefore = (month: string) => `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;

/**
 * Crude oil in the file's latest month, or natural gas in its latest year, by the state that produces it: what the
 * figure is and is not first, the measure chips, the classes with their counts, the world's figure and its change, the
 * largest producers, a selected state's figure, and the source.
 */
export default function PetroCard({ DB, S, P, T: { t, lang, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = usePetro();
  if (!M) {
    return failed
      ? <div data-k="og-state" data-state="failed"><Note text={t('map.og.failed')} /><button type="button" className="btn ghost" data-act="og-retry" onClick={fetchPetro}>{t('map.pt.retry')}</button></div>
      : <div data-k="og-state" data-state="loading"><Note text={t('map.og.loading')} /></div>;
  }
  const m = S.filters.petroMeasure as PetroMeasure, src = M.meta.source, breaks = PETRO_BREAKS[m];
  const d = fmt.date(M.month), d0 = fmt.date(yearBefore(M.month)), y = M.gasYear;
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
  return (
    <div data-k="og-state" data-state="ready" data-retrieved={M.meta.retrieved} data-month={M.month}>
      <Caveat text={t('map.og.scope')} />
      <Sec k="map.og.measure">
        <Chips label={t('map.og.measure')}>
          {PETRO_MEASURES.map((x) => <Chip key={x} act="set" k="petroMeasure" val={x} pressed={m === x} label={t('map.og.m.' + x)} onClick={() => atlas.setFilter('petroMeasure', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.og.def.' + m, { d, y })} />
      <Sec k="map.og.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={petroFill(P, m, i)} cls="sw-land" />} label={range(i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.og.noneKey.' + m)} />
        </Keys>
      </Sec>
      {m === 'oil'
        ? <>
          <p className="lc-note lc-picked" role="status" data-k="og-sum">{t('map.og.sum.oil', { d, v: full(W.oil ?? 0), n: fmt.num(c.oil) })}</p>
          {W.oilBefore != null && W.oilChange != null ? <p className="lc-note" data-k="og-change">{t('map.og.sumChange', { b: full(W.oilBefore), d0, c: fmtPetroChange(W.oilChange, lang) })}</p> : null}
          {W.oilYear != null ? <p className="lc-note" data-k="og-year">{t('map.og.sumYear', { y: M.year, v: full(W.oilYear) })}</p> : null}
        </>
        : <>
          <p className="lc-note lc-picked" role="status" data-k="og-sum">{t('map.og.sum.gas', { y, v: full(W.gas ?? 0), n: fmt.num(c.gas) })}</p>
          {W.gasBefore != null && W.gasChange != null ? <p className="lc-note" data-k="og-change">{t('map.og.sumChange', { b: full(W.gasBefore), d0: String(y - 1), c: fmtPetroChange(W.gasChange, lang) })}</p> : null}
        </>}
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
        {m === 'oil'
          ? (mine?.oil ? <>
            <p className="lc-note lc-picked">{t('map.og.in.oil', { name: name(picked), d, v: full(mine.oil), p: fmtPetroShare(mine.oilShare ?? 0, lang), r: fmt.num(rank ?? 0) })}</p>
            {mine.oilBefore != null && mine.oilChange != null ? <p className="lc-note">{t('map.og.inChange', { b: full(mine.oilBefore), d0, c: fmtPetroChange(mine.oilChange, lang) })}</p> : null}
          </> : <p className="lc-note lc-picked">{t('map.og.in0.oil', { name: name(picked), d })}</p>)
          : (mine?.gas ? <>
            <p className="lc-note lc-picked">{t('map.og.in.gas', { name: name(picked), y, v: full(mine.gas), p: fmtPetroShare(mine.gasShare ?? 0, lang), r: fmt.num(rank ?? 0) })}</p>
            {mine.gasBefore != null && mine.gasChange != null ? <p className="lc-note">{t('map.og.inChangeGas', { b: full(mine.gasBefore), y0: y - 1, c: fmtPetroChange(mine.gasChange, lang) })}</p> : null}
          </> : <p className="lc-note lc-picked">{t('map.og.in0.gas', { name: name(picked), y })}</p>)}
      </div> : null}
      <About notes={[t('map.og.what'), t('map.og.left'), t('map.og.est'), t('map.og.update')]} />
      <p className="lc-note" data-k="og-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{t('map.og.asOf', { credit: src.credit, d: fmt.date(M.meta.sourceUpdated.slice(0, 7)) })}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
