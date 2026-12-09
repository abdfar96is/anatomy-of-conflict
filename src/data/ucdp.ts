// Armed conflicts over territory inside states, from two datasets of the Uppsala Conflict Data Program (UCDP, CC BY
// 4.0), built by scripts/build-ucdp.ts and loaded on demand (ucdp/territory.json and ucdp/territory-points.json):
// - the UCDP/PRIO Armed Conflict Dataset's conflict-years of intrastate conflicts whose incompatibility concerns
//   territory, 1946 onwards: each year's intensity level, type and sides, and the dataset's own territory name;
// - the UCDP Georeferenced Event Dataset's events of those conflict-years, 1989 onwards, summed by place.
//
// The rows are the datasets': their territory names (Arabic by the atlas's translation), their sides (as written),
// their state (the one whose government is a party, under today's name). UCDP's category is "incompatibility
// concerning territory" (secession or autonomy): it is not a list of separatist movements, it holds only conflicts
// with at least 25 battle-related deaths in a year, and nothing here is matched to the atlas's own conflict files.

import type { Bi, Lang } from '../i18n/format';

/** A year of a conflict: the year, UCDP's intensity level (1 minor, 2 war), its type (3 intrastate, 4 internationalized
 *  intrastate), and the index of side B's text in `sides`. */
export type UcdpYear = [year: number, intensity: number, type: number, side: number];
interface RawConflict { id: string; iso: string; loc: string; terr: string; a: string; sides: string[]; years: UcdpYear[] }
export interface UcdpSource { name: string; publisher: string; version: string; url: string; license: string; licenseUrl: string; citations: string[] }
export interface UcdpMeta {
  source: UcdpSource; retrieved: string;
  /** The years the conflict-years cover, and the years the events (and so the points) cover. */
  range: [number, number]; pointsRange: [number, number];
  counts: { conflicts: number; conflictYears: number; states: number; events: number; eventsDrawn: number; eventsCoarse: number; eventsOutsideActiveYears: number; points: number };
  /** Arabic for each territory name. */
  terr: Record<string, string>;
}
export interface UcdpFile { meta: UcdpMeta; conflicts: RawConflict[] }
export interface UcdpPointsFile { version: string; coarse: Record<string, Record<string, number>>; points: Record<string, Record<string, number[]>> }

export interface UcdpConflict extends RawConflict { byYear: Map<number, UcdpYear>; first: number; last: number }
/** Events at one coordinate pair in one year: how many, and the sum of the best estimate of deaths (summed at build). */
export interface UcdpPoint { lon: number; lat: number; n: number; deaths: number }
export interface Ucdp {
  meta: UcdpMeta; conflicts: UcdpConflict[]; byId: Map<string, UcdpConflict>;
  points: Record<string, Record<string, number[]>>; coarse: Record<string, Record<string, number>>;
}

export const UCDP_INTENSITY: Record<number, Bi> = {
  1: { ar: 'نزاع محدود (25 إلى 999 قتيلاً في السنة)', en: 'Minor (25 to 999 battle-related deaths in the year)' },
  2: { ar: 'حرب (1000 قتيل فأكثر في السنة)', en: 'War (1,000 or more battle-related deaths in the year)' },
};
export const UCDP_INTENSITY_SHORT: Record<number, Bi> = { 1: { ar: 'محدود', en: 'Minor' }, 2: { ar: 'حرب', en: 'War' } };

/** Build the model (pure; exported for tests). */
export function buildUcdp(file: UcdpFile, pts: UcdpPointsFile): Ucdp {
  const conflicts = file.conflicts.map((c): UcdpConflict => ({ ...c, byYear: new Map(c.years.map((y) => [y[0], y])), first: c.years[0]![0], last: c.years[c.years.length - 1]![0] }));
  return { meta: file.meta, conflicts, byId: new Map(conflicts.map((c) => [c.id, c])), points: pts.points, coarse: pts.coarse };
}

/** The year the data shows: the atlas's year inside the data's range when the map follows a year, else its last year. */
export const ucdpYear = (U: Ucdp, S: { year: number; yearFilter: boolean }) => (S.yearFilter ? Math.min(U.meta.range[1], Math.max(U.meta.range[0], S.year)) : U.meta.range[1]);
/** The conflicts the dataset lists as active in a year, wars first, then by territory name. */
export function ucdpActive(U: Ucdp, year: number): UcdpConflict[] {
  return U.conflicts.filter((c) => c.byYear.has(year)).sort((a, b) => b.byYear.get(year)![1] - a.byYear.get(year)![1] || a.terr.localeCompare(b.terr) || a.loc.localeCompare(b.loc));
}
/** A conflict's points in a year (none before the events begin, or where no event is located closely enough). */
export function ucdpPoints(U: Ucdp, id: string, year: number): UcdpPoint[] {
  const flat = U.points[id]?.[year] ?? [], out: UcdpPoint[] = [];
  for (let i = 0; i + 3 < flat.length; i += 4) out.push({ lon: flat[i]!, lat: flat[i + 1]!, n: flat[i + 2]!, deaths: flat[i + 3]! });
  return out;
}
/** A conflict-year's events: those drawn as points, their deaths (best estimate), and those located too coarsely to draw. */
export function ucdpEvents(U: Ucdp, id: string, year: number): { drawn: number; deaths: number; coarse: number } {
  const p = ucdpPoints(U, id, year);
  return { drawn: p.reduce((n, x) => n + x.n, 0), deaths: p.reduce((n, x) => n + x.deaths, 0), coarse: U.coarse[id]?.[year] ?? 0 };
}
/** The territory's name: the dataset's, or the atlas's Arabic for it. */
export const ucdpTerr = (U: Ucdp, c: UcdpConflict, lang: Lang) => (lang === 'ar' ? U.meta.terr[c.terr] ?? c.terr : c.terr);
/** Side B as the dataset writes it for a year (the last active year when none is given). */
export const ucdpSide = (c: UcdpConflict, year?: number) => c.sides[(c.byYear.get(year ?? c.last) ?? c.years[c.years.length - 1]!)[3]] ?? '';
/** Consecutive active years as periods, each with its highest intensity level. */
export function ucdpPeriods(c: UcdpConflict): { from: number; to: number; intensity: number; sides: string[] }[] {
  const out: { from: number; to: number; intensity: number; sides: string[] }[] = [];
  for (const [y, lvl, , s] of c.years) {
    const last = out[out.length - 1], side = c.sides[s] ?? '';
    if (last && y === last.to + 1) { last.to = y; last.intensity = Math.max(last.intensity, lvl); if (!last.sides.includes(side)) last.sides.push(side); }
    else out.push({ from: y, to: y, intensity: lvl, sides: [side] });
  }
  return out;
}
/** The size class of a point, by its number of events in the year. */
export const UCDP_SIZE = [1, 5, 20, 100] as const;
export const ucdpSize = (n: number) => UCDP_SIZE.filter((b) => n >= b).length - 1;

// ---- on-demand loading, shared by the map, the lens card, the layer and the dossier

let state: Ucdp | null = null;
let loading: Promise<Ucdp> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getUcdp = () => state;
export const ucdpFailed = () => failed;
export function subscribeUcdp(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setUcdp(u: Ucdp | null) { state = u; loading = null; failed = false; notify(); }

export function loadUcdp(base = import.meta.env.BASE_URL + 'data/'): Promise<Ucdp> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    loading = Promise.all([get<UcdpFile>('ucdp/territory.json'), get<UcdpPointsFile>('ucdp/territory-points.json')])
      .then(([file, pts]) => { state = buildUcdp(file, pts); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
