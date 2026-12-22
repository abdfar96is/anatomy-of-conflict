// Organized violence by state and year: UCDP's Georeferenced Event Dataset (final, 1989 to its last year) and its
// Candidate Events Dataset (provisional, monthly, for the year after). Licence CC BY 4.0. Built by
// scripts/build-violence.ts and loaded on demand (violence/violence.json and violence/meta.json for the figures,
// violence/cells.json for the places, which only the map needs).
//
// What this is, and is not. UCDP records an event when organized violence killed at least one person, in a conflict
// that reached 25 deaths in a year: fighting between a state and an organized group or another state (state-based),
// between two organized groups where no state is a party (non-state), and by an organized group or a state against
// civilians (one-sided). Each state's figures are sums of UCDP's events, worked out here: the number of events and the
// sum of UCDP's best, low and high estimates of deaths, the best estimate split by the three types, and the civilians.
// A year with no event recorded in a state is 0. Violence below UCDP's thresholds (crime, riots, a dispute that never
// reached 25 deaths) is not in it. The newest year is provisional (Candidate) when `provisional` names it.

export const VIOL_TYPES = ['all', 'sb', 'ns', 'os'] as const;
export type ViolType = (typeof VIOL_TYPES)[number];
/** What the lens colours the states by: the deaths, or the deaths per 100,000 people (violence/population.json). */
export const VIOL_MEASURES = ['count', 'rate'] as const;
export type ViolMeasure = (typeof VIOL_MEASURES)[number];

export interface ViolSource { name: string; publisher: string; url: string; license: string; licenseUrl: string; credit: string; gedVersion: string; candidateFiles: string[]; citations: string[] }
export interface ViolMeta {
  source: ViolSource; retrieved: string; finalLast: number; moved: Record<string, number>;
  provisional: { year: number; through: string } | null;
  counts: { states: number; firstYear: number; lastYear: number; events: number; candidateEvents: number; eventsDrawn: number; eventsCoarse: number; provinceEvents?: number; provinceUnplaced?: number; provinces?: number; cells: number; deathsBest: number; withLastFinal: number };
}
const MEASURES = ['events', 'best', 'low', 'high', 'sb', 'ns', 'os', 'civ'] as const;
type Measure = (typeof MEASURES)[number];
export type RawViolence = { years: number[]; iso: string[] } & Record<Measure, number[][]>;
/** Per year, six numbers per cell: PRIO-GRID cell, index of its state in `iso`, events, deaths state-based, non-state, one-sided. */
export type RawCells = Record<string, number[]>;

export interface ViolState { iso3: string; v: Record<Measure, number[]> }
export interface Violence { years: number[]; states: ViolState[]; byIso: Map<string, ViolState>; meta: ViolMeta; iso: string[] }
export interface ViolFigure { year: number; events: number; deaths: number; low: number; high: number; sb: number; ns: number; os: number; civ: number }
export interface ViolCell { lon: number; lat: number; iso3: string; events: number; deaths: number }

/** The lower bounds of the classes above the first, in deaths (UCDP's own thresholds: 25 a year for a conflict, 1,000 for a war). */
export const VIOL_BREAKS = [25, 100, 1000, 10_000] as const;
export const violClass = (v: number) => VIOL_BREAKS.filter((b) => v >= b).length;
/** The lower bounds of the classes above the first, in deaths per 100,000 people in the year. */
export const RATE_BREAKS = [0.1, 1, 10, 100] as const;
export const rateClass = (v: number) => RATE_BREAKS.filter((b) => v >= b).length;
/** The deaths of one cell, by size class: none, 1 to 24, 25 to 99, 100 to 999, 1,000 or more. */
export const CELL_BREAKS = [1, 25, 100, 1000] as const;
export const cellClass = (v: number) => CELL_BREAKS.filter((b) => v >= b).length;

/** Build the model (pure; exported for tests). */
export function buildViolence(raw: RawViolence, meta: ViolMeta): Violence {
  const states = raw.iso.map((iso3, i): ViolState => ({ iso3, v: Object.fromEntries(MEASURES.map((m) => [m, raw[m][i]!])) as Record<Measure, number[]> }));
  return { years: raw.years, states, byIso: new Map(states.map((s) => [s.iso3, s])), meta, iso: raw.iso };
}

/** The year the lens reads: the timeline's year while the filter is on, else the last final (not provisional) year. */
export const violYear = (M: Violence, S: { year: number; yearFilter: boolean }) => (S.yearFilter ? S.year : M.meta.finalLast);
export const isProvisional = (M: Violence, y: number) => M.meta.provisional?.year === y;
/** The deaths a type stands for in a figure. */
export const deathsOf = (f: ViolFigure, ty: ViolType) => (ty === 'all' ? f.deaths : f[ty]);

/** Whether the low and high sums bracket the best one (a few of the source's events do not, and their sums keep that). */
export const hasRange = (f: ViolFigure) => f.low <= f.deaths && f.deaths <= f.high && f.low < f.high;
/** A state's figures for a year (none outside the data's years; zeros when the state had no event). */
export function violFigure(M: Violence, iso3: string, year: number): ViolFigure | null {
  const j = M.years.indexOf(year);
  if (j < 0) return null;
  const s = M.byIso.get(iso3);
  const g = (m: Measure) => s?.v[m][j] ?? 0;
  return { year, events: g('events'), deaths: g('best'), low: g('low'), high: g('high'), sb: g('sb'), ns: g('ns'), os: g('os'), civ: g('civ') };
}
/** The states with deaths of the type in the year, the most first. */
export function violRanked(M: Violence, ty: ViolType, year: number): { iso3: string; f: ViolFigure }[] {
  if (!M.years.includes(year)) return [];
  return M.states.flatMap((s) => { const f = violFigure(M, s.iso3, year)!; return deathsOf(f, ty) > 0 ? [{ iso3: s.iso3, f }] : []; }).sort((a, b) => deathsOf(b.f, ty) - deathsOf(a.f, ty));
}
/** The world's sums for a year (the states' figures added). */
export function violWorld(M: Violence, year: number): ViolFigure | null {
  const j = M.years.indexOf(year);
  if (j < 0) return null;
  const sum = (m: Measure) => M.states.reduce((a, s) => a + s.v[m][j]!, 0);
  return { year, events: sum('events'), deaths: sum('best'), low: sum('low'), high: sum('high'), sb: sum('sb'), ns: sum('ns'), os: sum('os'), civ: sum('civ') };
}
/** A state's deaths of the type for every year, aligned with `years`. */
export const violSeries = (M: Violence, iso3: string, ty: ViolType) => {
  const s = M.byIso.get(iso3);
  return M.years.map((_, j) => (s ? (ty === 'all' ? s.v.best[j]! : s.v[ty][j]!) : 0));
};

/** The centre of a PRIO-GRID cell (0.5 degrees, numbered from 1 at the south-west corner, row by row eastwards). */
export const cellCentre = (gid: number): [number, number] => {
  const r = Math.floor((gid - 1) / 720), c = (gid - 1) % 720;
  return [-180 + (c + 0.5) * 0.5, -90 + (r + 0.5) * 0.5];
};
/** The cells of a year with events of the type (all: every cell with an event, deaths or not). */
export function violCells(M: Violence, C: RawCells, year: number, ty: ViolType): ViolCell[] {
  const flat = C[String(year)] ?? [], out: ViolCell[] = [];
  for (let i = 0; i + 5 < flat.length; i += 6) {
    const sb = flat[i + 3]!, ns = flat[i + 4]!, os = flat[i + 5]!;
    const deaths = ty === 'all' ? sb + ns + os : ty === 'sb' ? sb : ty === 'ns' ? ns : os;
    if (ty !== 'all' && deaths === 0) continue;
    const [lon, lat] = cellCentre(flat[i]!);
    out.push({ lon, lat, iso3: M.iso[flat[i + 1]!]!, events: flat[i + 2]!, deaths });
  }
  return out;
}

// ---- population (violence/population.json, built by scripts/build-violence-pop.py): the UN's estimates as the World
// Bank serves them, in thousands, one row per state of `iso` and one number per year; null where the series has none.

export interface RawViolPop { source: { name: string; publisher: string; url: string; license: string; licenseUrl: string; updated?: string }; retrieved: string; unit: 'thousands'; years: number[]; iso: string[]; pop: (number | null)[][] }
/** A state's population for a year, in people, and the year it is of: the year itself, else the nearest year that has a value. */
export function violPop(Pp: RawViolPop, iso3: string, year: number): { pop: number; year: number } | null {
  const row = Pp.pop[Pp.iso.indexOf(iso3)], j = Pp.years.indexOf(year);
  if (!row || j < 0) return null;
  for (let d = 0; d < row.length; d++) {
    for (const k of d ? [j - d, j + d] : [j]) { const v = row[k]; if (v != null) return { pop: v * 1000, year: Pp.years[k]! }; }
  }
  return null;
}
/** Deaths per 100,000 people; null when the state has no population figure. */
export function violRate(Pp: RawViolPop, iso3: string, year: number, deaths: number): number | null {
  const p = violPop(Pp, iso3, year);
  return p ? (deaths / p.pop) * 1e5 : null;
}
/** The states with deaths of the type in the year and a population figure, the highest rate first. */
export function violRankedRate(M: Violence, Pp: RawViolPop, ty: ViolType, year: number): { iso3: string; f: ViolFigure; rate: number }[] {
  return violRanked(M, ty, year).flatMap((x) => { const rate = violRate(Pp, x.iso3, year, deathsOf(x.f, ty)); return rate == null ? [] : [{ ...x, rate }]; }).sort((a, b) => b.rate - a.rate);
}

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Violence | null = null;
let loading: Promise<Violence> | null = null;
let failed = false;
let cells: RawCells | null = null;
let cellsLoading: Promise<RawCells> | null = null;
let cellsFailed = false;
let popData: RawViolPop | null = null;
let popLoading: Promise<RawViolPop> | null = null;
let popFailed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getViolence = () => state;
export const violenceFailed = () => failed;
export const getViolCells = () => cells;
export const violCellsFailed = () => cellsFailed;
export function subscribeViolence(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model, and cells. */
export function setViolence(m: Violence | null, c: RawCells | null = null, pp: RawViolPop | null = null) { state = m; loading = null; failed = false; cells = c; cellsLoading = null; cellsFailed = false; popData = pp; popLoading = null; popFailed = false; notify(); }
export const getViolPop = () => popData;
export const violPopFailed = () => popFailed;

const get = <T>(base: string, f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });

export function loadViolence(base = import.meta.env.BASE_URL + 'data/'): Promise<Violence> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    loading = Promise.all([get<RawViolence>(base, 'violence/violence.json'), get<ViolMeta>(base, 'violence/meta.json')])
      .then(([raw, meta]) => { state = buildViolence(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
/** The places (about 230 KB compressed): only the map's lens asks for them. */
export function loadViolCells(base = import.meta.env.BASE_URL + 'data/'): Promise<RawCells> {
  if (cells) return Promise.resolve(cells);
  if (!cellsLoading) {
    cellsFailed = false;
    cellsLoading = get<RawCells>(base, 'violence/cells.json')
      .then((c) => { cells = c; notify(); return c; })
      .catch((err) => { cellsLoading = null; cellsFailed = true; notify(); throw err; });
  }
  return cellsLoading;
}
/** The populations (about 15 KB compressed): asked only when the lens shows deaths per 100,000 people. */
export function loadViolPop(base = import.meta.env.BASE_URL + 'data/'): Promise<RawViolPop> {
  if (popData) return Promise.resolve(popData);
  if (!popLoading) {
    popFailed = false;
    popLoading = get<RawViolPop>(base, 'violence/population.json')
      .then((c) => { popData = c; notify(); return c; })
      .catch((err) => { popLoading = null; popFailed = true; notify(); throw err; });
  }
  return popLoading;
}
