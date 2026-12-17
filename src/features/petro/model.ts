// The Oil and gas production lens's model: how the file is read (a state's figure, its class, its rank), how a figure
// is written, the map's fill and tip. Fetched with the data (data/petro.ts loadPetro) and with the card, so the first
// load does not carry it; it hands the map its part when it loads.

import { getPetro, setPetroMap, type Petro, type PetroMeasure, type PetroSeries } from '../../data/petro';
import { fmtDate, fmtNum, fmtPct, fmtSigned } from '../../i18n/format';
import { translate } from '../../i18n/strings';
import './strings';

type Lang = 'ar' | 'en';

export interface PetroFigure {
  /** Crude oil and lease condensate in the file's latest month, thousand barrels a day; null when EIA gives no figure. */
  oil: number | null;
  /** The same month a year earlier, and the change since in percent (worked out here); null without both figures. */
  oilBefore: number | null; oilChange: number | null;
  /** The latest month as a share of EIA's world figure, in percent (worked out here). */
  oilShare: number | null;
  /** The latest full year, thousand barrels a day. */
  oilYear: number | null;
  /** Dry natural gas in the latest year, billion cubic metres, the year before, the change in percent and the share of the world. */
  gas: number | null; gasBefore: number | null; gasChange: number | null; gasShare: number | null;
  /** Crude oil exported in the last year EIA has (Petro.expYear), thousand barrels a day, the year before, the change
   *  in percent and the share of the world's exports. */
  oilx: number | null; oilxBefore: number | null; oilxChange: number | null; oilxShare: number | null;
  /** Dry natural gas exported in the latest year, billion cubic metres, the same way. */
  gasx: number | null; gasxBefore: number | null; gasxChange: number | null; gasxShare: number | null;
}

const share = (v: number | null | undefined, w: number | null | undefined) => (v != null && w ? (v / w) * 100 : null);
const change = (now: number | null, was: number | null) => (now != null && was ? ((now - was) / was) * 100 : null);

/** The figure of one row of the file (a state's, or the world's). */
function figureOf(s: PetroSeries, w: PetroSeries): PetroFigure {
  const oil = s.m.at(-1) ?? null, oilBefore = s.m.at(-13) ?? null, gas = s.g.at(-1) ?? null, gasBefore = s.g.at(-2) ?? null;
  const oilx = s.x.at(-1) ?? null, oilxBefore = s.x.at(-2) ?? null, gasx = s.e.at(-1) ?? null, gasxBefore = s.e.at(-2) ?? null;
  return {
    oil, oilBefore, oilChange: change(oil, oilBefore), oilShare: share(oil, w.m.at(-1)), oilYear: s.o.at(-1) ?? null,
    gas, gasBefore, gasChange: change(gas, gasBefore), gasShare: share(gas, w.g.at(-1)),
    oilx, oilxBefore, oilxChange: change(oilx, oilxBefore), oilxShare: share(oilx, w.x.at(-1)),
    gasx, gasxBefore, gasxChange: change(gasx, gasxBefore), gasxShare: share(gasx, w.e.at(-1)),
  };
}
/** A state's figure. Null when the state is not in the file: it produced and exported neither since the file's first year. */
export function petroFigure(M: Petro, iso3: string): PetroFigure | null {
  const s = M.states[iso3];
  return s ? figureOf(s, M.world) : null;
}
/** The world's figure, from EIA's own world series. */
export const petroWorld = (M: Petro): PetroFigure => figureOf(M.world, M.world);

/** Whether the measure is of gas (billion cubic metres) and not of oil (thousand barrels a day). */
export const petroIsGas = (m: PetroMeasure) => m === 'gas' || m === 'gasx';
/** Whether the measure is of exports and not of production. */
export const petroIsExport = (m: PetroMeasure) => m === 'oilx' || m === 'gasx';
/** The measure of the same product on the other tab, and of the other product on the same tab. */
export const petroMeasureOf = (gas: boolean, exp: boolean): PetroMeasure => (gas ? (exp ? 'gasx' : 'gas') : exp ? 'oilx' : 'oil');

/** The lower bounds of the classes above the first: oil in thousand barrels a day, gas in billion cubic metres a year. */
export const PETRO_BREAKS: Record<PetroMeasure, readonly number[]> = {
  oil: [100, 500, 1000, 3000, 8000], gas: [5, 25, 50, 150, 500], oilx: [100, 500, 1000, 2000, 5000], gasx: [1, 10, 25, 50, 100],
};
export const petroClass = (m: PetroMeasure, v: number) => PETRO_BREAKS[m].filter((b) => v >= b).length;
/** A state's value in the measure; null when it produces or exports none (or EIA gives no figure). */
export const petroValue = (f: PetroFigure, m: PetroMeasure) => f[m] || null;
/** The value a year (for oil production: twelve months) earlier, the change since in percent, and the share of the world. */
export const petroBefore = (f: PetroFigure, m: PetroMeasure) => f[`${m}Before`];
export const petroChange = (f: PetroFigure, m: PetroMeasure) => f[`${m}Change`];
export const petroShare = (f: PetroFigure, m: PetroMeasure) => f[`${m}Share`];
/** The year a yearly measure is of (oil production is of a month: Petro.month). */
export const petroYear = (M: Petro, m: PetroMeasure) => (m === 'oilx' ? M.expYear : M.gasYear);

/** The producers (or exporters) in the measure, the largest first (ties by code). */
export function petroRanked(M: Petro, m: PetroMeasure): { iso3: string; f: PetroFigure; v: number }[] {
  return Object.keys(M.states).flatMap((iso3) => { const f = petroFigure(M, iso3), v = f ? petroValue(f, m) : null; return f && v != null ? [{ iso3, f, v }] : []; })
    .sort((a, b) => b.v - a.v || a.iso3.localeCompare(b.iso3));
}
/** A state's place among the producers (or exporters) in the measure, from 1; null when it has none. */
export function petroRank(M: Petro, iso3: string, m: PetroMeasure): number | null {
  const i = petroRanked(M, m).findIndex((x) => x.iso3 === iso3);
  return i < 0 ? null : i + 1;
}

/** A state's fill by the class of its figure in the measure shown. `seq` is the palette's sequential ramp. */
export const petroFill = (P: { seq: (t: number) => string }, m: PetroMeasure, cls: number) => P.seq(0.08 + 0.87 * (cls / PETRO_BREAKS[m].length));

/** Thousand barrels a day in words: "9.55 million barrels a day", "620 thousand barrels a day", "400 barrels a day". */
export function fmtOil(v: number, lang: Lang, short = false): string {
  const k = short ? 'map.og.s.' : 'map.og.u.';
  if (v >= 1000) return translate(lang, k + 'mbd', { v: fmtNum(v / 1000, lang, 2) });
  if (v >= 1) return translate(lang, k + 'kbd', { v: fmtNum(v, lang, v < 10 ? 1 : 0) });
  return translate(lang, k + 'bd', { v: fmtNum(v * 1000, lang) });
}
/** Billion cubic metres in words; under one, in million cubic metres. */
export function fmtGas(v: number, lang: Lang, short = false): string {
  const k = short ? 'map.og.s.' : 'map.og.u.';
  if (v >= 1) return translate(lang, k + 'bcm', { v: fmtNum(v, lang, v < 100 ? 1 : 0) });
  return translate(lang, k + 'mcm', { v: fmtNum(v * 1000, lang) });
}
export const fmtPetro = (m: PetroMeasure, v: number, lang: Lang, short = false) => (petroIsGas(m) ? fmtGas(v, lang, short) : fmtOil(v, lang, short));
/** A share of the world: one decimal, and "under 0.1%" for the smallest. */
export const fmtPetroShare = (p: number, lang: Lang) => (p < 0.1 ? translate(lang, 'map.og.under', { v: fmtPct(0.1, lang, 1) }) : fmtPct(p, lang, 1));
/** A change in percent, signed: "+3.2%". */
export const fmtPetroChange = (p: number, lang: Lang) => translate(lang, 'map.og.pct', { v: fmtSigned(p, lang, 1) });

setPetroMap({
  // a state with none in the measure keeps the land's colour; the timeline does not move the lens
  paint(fill, has, m, seq) {
    const M = getPetro();
    if (!M) return;
    for (const iso of Object.keys(M.states)) {
      const f = petroFigure(M, iso), v = f ? petroValue(f, m) : null;
      if (v != null && has(iso)) fill.set(iso, petroFill({ seq }, m, petroClass(m, v)));
    }
  },
  tip(iso3, m, lang) {
    const M = getPetro();
    if (!M) return [];
    const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
    const f = petroFigure(M, iso3), d = fmtDate(M.month, lang), y = M.gasYear;
    if (petroIsExport(m)) {
      // the exports of the product shown with their share, then those of the other, each with its year
      const line = (x: 'oilx' | 'gasx') => {
        const v = f?.[x], yx = petroYear(M, x);
        return v
          ? [t('map.og.tipX.' + x, { y: yx, v: fmtPetro(x, v, lang) }), t('map.og.tipShareX', { p: fmtPetroShare(f![`${x}Share`] ?? 0, lang) })]
          : [t('map.og.tipX0.' + x, { y: yx })];
      };
      const a = line(m as 'oilx' | 'gasx'), b = line(m === 'oilx' ? 'gasx' : 'oilx');
      return [...a, b[0]!];
    }
    const oil = f?.oil
      ? [t('map.og.tipOil', { d, v: fmtOil(f.oil, lang) }), t('map.og.tipShare', { p: fmtPetroShare(f.oilShare ?? 0, lang) }) + (f.oilChange != null ? t('map.sep') + t('map.og.tipChange', { c: fmtPetroChange(f.oilChange, lang) }) : '')]
      : [t('map.og.tipOil0', { d })];
    const gas = f?.gas
      ? [t('map.og.tipGas', { y, v: fmtGas(f.gas, lang) }), t('map.og.tipShare', { p: fmtPetroShare(f.gasShare ?? 0, lang) })]
      : [t('map.og.tipGas0', { y })];
    // the measure shown first, with its share; the other as one line
    return m === 'oil' ? [...oil, gas[0]!] : [...gas, oil[0]!];
  },
});
