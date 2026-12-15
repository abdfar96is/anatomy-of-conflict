// The Peacekeeping contributions lens's model: how the file is read (a state's figure, its class, its rank), the map's
// fill and tip. Fetched with the data (data/peace.ts loadPeace) and with the card, so the first load does not carry it;
// it hands the map its part when it loads.

import { getPeace, setPeaceMap, type Peace, type PeaceMeasure } from '../../data/peace';
import { fmtDate, fmtNum, fmtPct } from '../../i18n/format';
import { translate } from '../../i18n/strings';
import './strings';

/** The source's types that are police; the other three are military. */
export const PEACE_POLICE = ['Formed Police Units', 'Individual Police'];
/** The keys the types are named by in the strings (map.pk.t.*), by the source's name. */
export const PEACE_TYPE_KEY: Record<string, string> = { Troops: 'troops', 'Staff Officer': 'staff', 'Experts on Mission': 'experts', 'Formed Police Units': 'fpu', 'Individual Police': 'ipo' };

export interface PeaceFigure {
  /** All uniformed personnel in the latest month, the military and the police among them, and the women. */
  total: number; military: number; police: number; womenN: number;
  /** Women as a share of the personnel, in percent (worked out here); null when the state has none serving. */
  women: number | null;
  /** How many missions the state serves in. */
  missions: number;
}

/** The lower bounds of the classes above the first. */
export const PEACE_BREAKS: Record<PeaceMeasure, readonly number[]> = {
  total: [10, 100, 500, 1000, 3000], police: [10, 50, 200, 500], women: [5, 10, 15, 20, 30],
};
export const peaceClass = (m: PeaceMeasure, v: number) => PEACE_BREAKS[m].filter((b) => v >= b).length;
/** A state's value in the measure; null when it has nothing to show there (nobody serving, or no police). */
export const peaceValue = (f: PeaceFigure, m: PeaceMeasure) => (m === 'women' ? f.women : f[m] || null);

/** A state's figure for the latest month. Null when the state has never been in the file since its first year. */
export function peaceFigure(M: Peace, iso3: string): PeaceFigure | null {
  const s = M.states[iso3];
  if (!s) return null;
  let total = 0, police = 0, womenN = 0;
  M.types.forEach((t, i) => { total += s.n[i] ?? 0; womenN += s.f[i] ?? 0; if (PEACE_POLICE.includes(t)) police += s.n[i] ?? 0; });
  return { total, military: total - police, police, womenN, women: total ? (womenN / total) * 100 : null, missions: s.m.length };
}
/** The share-of-women list leaves out states with fewer personnel than this (not off the map): two women among three
 *  observers would otherwise lead it. */
export const PEACE_RANK_FLOOR = 100;
/** The states with a value in the measure, the largest first (ties by code). */
export function peaceRanked(M: Peace, m: PeaceMeasure): { iso3: string; f: PeaceFigure; v: number }[] {
  return Object.keys(M.states).flatMap((iso3) => { const f = peaceFigure(M, iso3), v = f ? peaceValue(f, m) : null; return f && v != null ? [{ iso3, f, v }] : []; })
    .sort((a, b) => b.v - a.v || a.iso3.localeCompare(b.iso3));
}
/** A state's place among the contributors by all personnel, from 1; null when it has none serving. */
export function peaceRank(M: Peace, iso3: string): number | null {
  const i = peaceRanked(M, 'total').findIndex((x) => x.iso3 === iso3);
  return i < 0 ? null : i + 1;
}

/** A state's fill by the class of its figure in the measure shown. `seq` is the palette's sequential ramp. */
export const peaceFill = (P: { seq: (t: number) => string }, m: PeaceMeasure, cls: number) => P.seq(0.08 + 0.87 * (cls / PEACE_BREAKS[m].length));

setPeaceMap({
  // a state with no figure in the measure keeps the land's colour; the timeline does not move the lens
  paint(fill, has, m, seq) {
    const M = getPeace();
    if (!M) return;
    for (const iso of Object.keys(M.states)) {
      const f = peaceFigure(M, iso), v = f ? peaceValue(f, m) : null;
      if (v != null && has(iso)) fill.set(iso, peaceFill({ seq }, m, peaceClass(m, v)));
    }
  },
  tip(iso3, lang) {
    const M = getPeace();
    if (!M) return [];
    const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
    const fig = peaceFigure(M, iso3), d = fmtDate(M.month, lang);
    if (!fig?.total) return [t('map.pk.tip0', { d })];
    return [
      t('map.pk.tip', { d, n: fmtNum(fig.total, lang) }),
      t('map.pk.tipSplit', { mil: fmtNum(fig.military, lang), pol: fmtNum(fig.police, lang) }),
      t('map.pk.tipWomen', { n: fmtNum(fig.womenN, lang), p: fmtPct(fig.women ?? 0, lang, 1) }),
      t('map.pk.tipMissions', { list: M.states[iso3]!.m.slice(0, 3).map((x) => `\u2068${x[0]}\u2069`).join(t('map.sep')) }),
    ];
  },
});
