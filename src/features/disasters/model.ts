// The Disasters lens's model: how the file is read (a state's events in the window, its class, the list), the map's
// fill, points and tip. Fetched with the data (data/disasters.ts loadDisasters) and with the card, so the first load
// does not carry it; it hands the map its part when it loads.

import { getDisasters, setDisMap, type DisEvent, type DisType, type Disasters } from '../../data/disasters';
import { fmtDate, fmtFixed, fmtNum } from '../../i18n/format';
import { translate } from '../../i18n/strings';
import './strings';

/** The kinds whose place is a point worth drawing: a cyclone is a track and a drought a region, so they get none. */
export const DIS_POINT_TYPES = ['EQ', 'FL', 'VO', 'WF'];
/** The radius of an event's point by level (Orange, Red). */
export const DIS_R = [3.2, 4.6] as const;
/** The lower bounds of the classes above the first: a state's events in the window. */
export const DIS_BREAKS = [2, 3, 5, 8] as const;
export const disClass = (n: number) => DIS_BREAKS.filter((b) => n >= b).length;

export const disKind = (M: Disasters, e: DisEvent) => M.types[e[0]] ?? '';
/** The window's events of the kind shown, newest first (the file's order). */
export const disEvents = (M: Disasters, type: DisType): DisEvent[] => (type === 'all' ? M.events : M.events.filter((e) => disKind(M, e) === type));
/** A state's events of the kind shown in the window, newest first. */
export const disOf = (M: Disasters, iso3: string, type: DisType): DisEvent[] => disEvents(M, type).filter((e) => e[6].includes(iso3));

export interface DisFigure { n: number; red: number }
/** How many events of the kind shown touched each state in the window, and how many of them were Red. */
export function disCounts(M: Disasters, type: DisType): Map<string, DisFigure> {
  const out = new Map<string, DisFigure>();
  for (const e of disEvents(M, type)) for (const iso of e[6]) {
    const f = out.get(iso) ?? { n: 0, red: 0 };
    f.n++; if (e[1] === 2) f.red++;
    out.set(iso, f);
  }
  return out;
}
/** The states with an event of the kind shown, the most first (ties by Red alerts, then by code). */
export function disRanked(M: Disasters, type: DisType): { iso3: string; f: DisFigure }[] {
  return [...disCounts(M, type)].map(([iso3, f]) => ({ iso3, f })).sort((a, b) => b.f.n - a.f.n || b.f.red - a.f.red || a.iso3.localeCompare(b.iso3));
}
/** A state's events that started in each year the file covers, of the kind shown (all kinds added up for 'all'). */
export function disYears(M: Disasters, iso3: string, type: DisType): [number, number][] {
  const i = M.types.indexOf(type), by = new Map(M.states[iso3] ?? []);
  return M.world.map(([y]) => { const r = by.get(y); return [y, r ? (i < 0 ? r.reduce((a, b) => a + b, 0) : r[i] ?? 0) : 0]; });
}
/** The source's size figure as text: a magnitude, a wind speed, an area; '' when the source gives none. */
export function disSize(M: Disasters, e: DisEvent, lang: 'ar' | 'en'): string {
  const k = disKind(M, e), u = M.units[k];
  if (!u || !e[7]) return '';
  return translate(lang, 'map.dx.size.' + k, { v: k === 'EQ' ? fmtFixed(e[7], lang, 1) : fmtNum(e[7], lang) });
}
/** An event in one line: its kind (with the storm's or volcano's name), level, size and start. */
export function disLine(M: Disasters, e: DisEvent, lang: 'ar' | 'en'): string {
  const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const kind = t('map.dx.t.' + disKind(M, e)), size = disSize(M, e, lang);
  return t('map.dx.line', { k: e[5] ? t('map.dx.named', { k: kind, n: `⁨${e[5]}⁩` }) : kind, l: t('map.dx.l.' + e[1]), d: fmtDate(e[2], lang) }) + (size ? t('map.sep') + size : '');
}

/** A state's fill by the class of its events in the window. `seq` is the palette's sequential ramp. */
export const disFill = (P: { seq: (t: number) => string }, cls: number) => P.seq(0.1 + 0.85 * (cls / DIS_BREAKS.length));
export const disPointColor = (P: { status: { warn: string; critical: string } }, level: number) => (level === 2 ? P.status.critical : P.status.warn);

setDisMap({
  // a state with no event of the kind keeps the land's colour; the timeline does not move the lens
  paint(sc, has, type, P) {
    const M = getDisasters();
    if (!M) return;
    for (const [iso, f] of disCounts(M, type)) if (has(iso)) sc.fill.set(iso, disFill(P, disClass(f.n)));
    // Orange under Red; a point answers for the first affected state the atlas knows
    for (const e of [...disEvents(M, type)].sort((a, b) => a[1] - b[1])) {
      const iso = e[6].find(has);
      if (!iso || !DIS_POINT_TYPES.includes(disKind(M, e))) continue;
      const col = disPointColor(P, e[1]), r = DIS_R[e[1] - 1]!;
      sc.points.push({ lonlat: e[4], kind: 'country', id: iso, color: col, r, rp: r, picto: '', pictoColor: col, big: e[1] === 2, dot: true, core: e[1] === 2, keep: true, v: e[1] });
    }
  },
  tip(iso3, type, lang) {
    const M = getDisasters();
    if (!M) return [];
    const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
    const mine = disOf(M, iso3, type), d = fmtDate(M.since, lang), k = t('map.dx.of.' + type);
    if (!mine.length) return [t('map.dx.tip0', { d, k })];
    return [
      t('map.dx.tip', { d, k, n: fmtNum(mine.length, lang), r: fmtNum(mine.filter((e) => e[1] === 2).length, lang) }),
      ...mine.slice(0, 3).map((e) => disLine(M, e, lang)),
      ...(mine.length > 3 ? [t('map.dx.tipMore', { n: fmtNum(mine.length - 3, lang) })] : []),
    ];
  },
});
