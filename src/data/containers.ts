// Container port traffic by state: the World Bank indicator IS.SHP.GOOD.TU (World Development Indicators), whose
// figures come from the UN Conference on Trade and Development (UNCTAD). Licence CC BY-4.0. Built by
// scripts/build-containers.py and loaded on demand (ports/containers.json, containers-meta.json).
//
// What this is, and is not. ONE FIGURE PER STATE AND YEAR: the containers handled in all of a state's ports together,
// in twenty-foot equivalent units (TEU). It is not a figure for any single port. The source counts a transshipped
// container twice (off the ship, on again) and includes empty ones, so a transshipment hub's figure is not its own
// trade. A year without a figure stays without one: nothing is filled or carried forward.

export interface CtSource { name: string; code: string; publisher: string; origin: string; url: string; license: string; licenseUrl: string; credit: string }
export interface CtMeta {
  source: CtSource; retrieved: string; sourceUpdated: string;
  counts: { economies: number; figures: number; firstYear: number; lastYear: number; withLastYear: number };
}
/** The file: the years the columns stand for, then per economy the World Bank's code, its name there, and its figures. */
export interface RawContainers { years: number[]; iso: string[]; n: string[]; v: (number | null)[][] }
export interface CtFigure { year: number; teu: number }
export interface CtState {
  iso3: string;
  /** The economy's name as the World Bank writes it. */
  name: string;
  /** Its figures, oldest first; only the years the source gives one for. */
  series: CtFigure[];
}
export interface Containers { states: CtState[]; byIso: Map<string, CtState>; years: number[]; meta: CtMeta }

/** The lower bounds of the classes above the first, in TEU a year. */
export const CT_BREAKS = [100_000, 1_000_000, 5_000_000, 20_000_000, 50_000_000] as const;
export const ctClass = (teu: number) => CT_BREAKS.filter((b) => teu >= b).length;

/** Build the model (pure; exported for tests). */
export function buildContainers(raw: RawContainers, meta: CtMeta): Containers {
  const states = raw.iso.map((iso3, i): CtState => ({
    iso3, name: raw.n[i]!,
    series: raw.v[i]!.flatMap((teu, j) => (teu == null ? [] : [{ year: raw.years[j]!, teu }])),
  }));
  return { states, byIso: new Map(states.map((s) => [s.iso3, s])), years: raw.years, meta };
}

/** A state's figure: for the year asked when one is, else its latest. Null where the source gives none. */
export function ctFigure(s: CtState | undefined, year: number | null): CtFigure | null {
  if (!s) return null;
  if (year != null) return s.series.find((f) => f.year === year) ?? null;
  return s.series[s.series.length - 1] ?? null;
}
/** The year the lens reads: the timeline's year while the filter is on, else none (each state's latest figure). */
export const ctYear = (S: { year: number; yearFilter: boolean }) => (S.yearFilter ? S.year : null);
/** The states with a figure (for the year asked, or their latest), the largest first. */
export function ctRanked(M: Containers, year: number | null): { s: CtState; f: CtFigure }[] {
  return M.states.flatMap((s) => { const f = ctFigure(s, year); return f ? [{ s, f }] : []; }).sort((a, b) => b.f.teu - a.f.teu);
}

// ---- on-demand loading, shared by the map, the lens card, the layer and the state's file

let state: Containers | null = null;
let loading: Promise<Containers> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getContainers = () => state;
export const containersFailed = () => failed;
export function subscribeContainers(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setContainers(m: Containers | null) { state = m; loading = null; failed = false; notify(); }

export function loadContainers(base = import.meta.env.BASE_URL + 'data/'): Promise<Containers> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    loading = Promise.all([get<RawContainers>('ports/containers.json'), get<CtMeta>('ports/containers-meta.json')])
      .then(([raw, meta]) => { state = buildContainers(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
