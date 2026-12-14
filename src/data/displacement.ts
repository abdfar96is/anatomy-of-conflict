// Forced displacement by state: UNHCR's Refugee Population Statistics Database, read through its keyless public API.
// Licence CC BY 4.0. Built by scripts/build-displacement.py and loaded on demand (displacement/displacement.json,
// displacement/meta.json).
//
// What this is, and is not. Three of UNHCR's counts, each the source's own, year by year from 2000: the people FROM a
// state who are refugees, asylum-seekers or other people in need of international protection abroad (`fled`); the same
// three groups living IN a state (`hosted`); and the internally displaced people UNHCR protects or assists in a state
// (`idps`, UNHCR's count only: IDMC counts more). Palestine refugees registered with UNRWA are outside UNHCR's mandate:
// they are kept apart (`unrwa`) and never added to the three counts. The newest year is mid-year when `midYear` names
// it. A year without a row stays without a figure: nothing is filled or carried forward.

export const DISP_MEASURES = ['fled', 'hosted', 'idps'] as const;
export type DispMeasure = (typeof DISP_MEASURES)[number];

export interface DispSource { name: string; publisher: string; url: string; api: string; license: string; licenseUrl: string; credit: string }
export interface DispMeta {
  source: DispSource; retrieved: string;
  counts: { states: number; firstYear: number; lastYear: number; midYear: number | null; withLastYear: Record<DispMeasure, number>; routes: number };
}
/** A route: the other state's code and the people on it. */
export type Route = [string, number];
/** The file: the years the columns stand for, then per state (or group: UNK unknown, XXA stateless) its code, name and figures. */
export interface RawDisplacement {
  years: number[]; midYear: number | null; iso: string[]; n: string[];
  fled: (number | null)[][]; hosted: (number | null)[][]; idps: (number | null)[][];
  unrwa: Record<string, (number | null)[]>;
  routes: { year: number; out: Record<string, Route[]>; in: Record<string, Route[]> };
}
export interface DispState {
  iso3: string;
  /** The state's name as UNHCR writes it. */
  name: string;
  /** Per measure, the figure of each year (aligned with `years`; null: no row in the source). */
  v: Record<DispMeasure, (number | null)[]>;
  /** Palestine refugees registered with UNRWA who live in the state, per year (only where UNRWA works). */
  unrwa?: (number | null)[];
}
export interface Displacement {
  states: DispState[]; byIso: Map<string, DispState>; years: number[]; midYear: number | null;
  routes: RawDisplacement['routes']; meta: DispMeta;
  /** All Palestine refugees registered with UNRWA, per year: the sum of its fields (where they come from). */
  unrwaTotal: (number | null)[];
}
export interface DispFigure { year: number; v: number }

/** The lower bounds of the classes above the first, in people. */
export const DISP_BREAKS = [10_000, 100_000, 500_000, 1_000_000, 5_000_000] as const;
export const dispClass = (v: number) => DISP_BREAKS.filter((b) => v >= b).length;

/** Build the model (pure; exported for tests). */
export function buildDisplacement(raw: RawDisplacement, meta: DispMeta): Displacement {
  const states = raw.iso.map((iso3, i): DispState => ({
    iso3, name: raw.n[i]!,
    v: { fled: raw.fled[i]!, hosted: raw.hosted[i]!, idps: raw.idps[i]! },
    ...(raw.unrwa[iso3] ? { unrwa: raw.unrwa[iso3] } : {}),
  }));
  const fields = Object.values(raw.unrwa);
  const unrwaTotal = raw.years.map((_, j) => {
    const vs = fields.map((f) => f[j]).filter((x): x is number => x != null);
    return vs.length ? vs.reduce((a, b) => a + b, 0) : null;
  });
  return { states, byIso: new Map(states.map((s) => [s.iso3, s])), years: raw.years, midYear: raw.midYear, routes: raw.routes, meta, unrwaTotal };
}

/** The year the lens reads: the timeline's year while the filter is on, else none (the newest year). */
export const dispYear = (S: { year: number; yearFilter: boolean }) => (S.yearFilter ? S.year : null);

/** A state's figure in a measure: for the year asked (none outside the source's years), else the newest year's. */
export function dispFigure(M: Displacement, s: DispState | undefined, m: DispMeasure, year: number | null): DispFigure | null {
  if (!s) return null;
  const y = year ?? M.years[M.years.length - 1]!;
  const j = M.years.indexOf(y);
  const v = j < 0 ? null : s.v[m][j];
  return v == null ? null : { year: y, v };
}
/** The states with a figure above zero in the measure, for the year asked or the newest, the largest first. */
export function dispRanked(M: Displacement, m: DispMeasure, year: number | null): { s: DispState; f: DispFigure }[] {
  return M.states.flatMap((s) => { const f = dispFigure(M, s, m, year); return f && f.v > 0 ? [{ s, f }] : []; }).sort((a, b) => b.f.v - a.f.v);
}
/** A state's UNRWA figure for a year (or the newest): where they live, or for Palestine, all of them (where they come from). */
export function unrwaFigure(M: Displacement, iso3: string, m: DispMeasure, year: number | null): DispFigure | null {
  const y = year ?? M.years[M.years.length - 1]!, j = M.years.indexOf(y);
  if (j < 0) return null;
  const v = m === 'fled' ? (iso3 === 'PSE' ? M.unrwaTotal[j] : null) : m === 'hosted' ? M.byIso.get(iso3)?.unrwa?.[j] : null;
  return v == null ? null : { year: y, v };
}
/** Whether a year's figures are mid-year ones (the newest year, until UNHCR publishes its end-year statistics). */
export const isMidYear = (M: Displacement, y: number) => M.midYear === y;

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Displacement | null = null;
let loading: Promise<Displacement> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getDisplacement = () => state;
export const displacementFailed = () => failed;
export function subscribeDisplacement(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setDisplacement(m: Displacement | null) { state = m; loading = null; failed = false; notify(); }

export function loadDisplacement(base = import.meta.env.BASE_URL + 'data/'): Promise<Displacement> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    loading = Promise.all([get<RawDisplacement>('displacement/displacement.json'), get<DispMeta>('displacement/meta.json')])
      .then(([raw, meta]) => { state = buildDisplacement(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
