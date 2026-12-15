// Humanitarian response plans by state: what the plans ask for and what they received (OCHA's Financial Tracking
// Service), and the people in need and targeted (OCHA's Humanitarian Programme Cycle needs file), as published on the
// Humanitarian Data Exchange under CC BY-IGO. Built by scripts/build-aid.py and loaded on demand (aid/aid.json,
// aid/meta.json).
//
// What this is, and is not. Only the plans that ask for an amount for the state are counted, with the funding those
// plans received for it; funding outside a plan, and a regional plan's funding where it gives no amount for the state,
// are left out. So this is how far the UN-coordinated appeals are funded, not all the aid a state receives. A state
// without a plan is not thereby without need. The funded share and the gap are worked out here from the source's two
// amounts. The year shown is set by the build (this year from April on, last year before that).

export const AID_MEASURES = ['gap', 'funded', 'need'] as const;
export type AidMeasure = (typeof AID_MEASURES)[number];

export interface AidSource { name: string; publisher: string; url: string; needsUrl: string; site: string; license: string; licenseUrl: string; credit: string }
export interface AidMeta {
  source: AidSource; retrieved: string;
  counts: { states: number; withPlan: number; withNeeds: number; firstYear: number; requirements: number; funding: number; inNeed: number };
}
/** A year's plans for a state: [year, requirements, funding, plans], in US dollars. */
export type AidYear = [number, number, number, number];
/** A state: its plan years, oldest first, and [population, people in need, people targeted] when the needs file has it. */
export interface AidState { y: AidYear[]; n?: [number, number, number] }
export interface RawAid { year: number; needYear: number | null; states: Record<string, AidState> }
export interface Aid extends RawAid { meta: AidMeta }

export interface AidFigure {
  /** The year shown's requirements and funding, and how many plans they add up; null when the state has no plan that year. */
  req: number | null; fund: number; plans: number;
  /** Funding as a share of the requirements, in percent (worked out here); null without a plan. */
  funded: number | null;
  /** The requirements not funded, never under 0 (worked out here); null without a plan. */
  gap: number | null;
  /** People in need and targeted, and the population the needs file gives; null when the state is not in it. */
  need: number | null; targeted: number | null; pop: number | null;
}

/** The lower bounds of the classes above the first. For "funded" a higher class is a LESS funded plan (see aidClass). */
export const AID_BREAKS: Record<AidMeasure, readonly number[]> = {
  gap: [50e6, 200e6, 500e6, 1e9, 2e9], funded: [20, 40, 60, 80], need: [1e6, 3e6, 5e6, 10e6, 20e6],
};
/** The class of a value: darker is worse, so for "funded" the class counts the breaks the share falls short of. */
export const aidClass = (m: AidMeasure, v: number) => AID_BREAKS[m].filter((b) => (m === 'funded' ? v < b : v >= b)).length;
export const aidValue = (f: AidFigure, m: AidMeasure) => (m === 'need' ? f.need : f[m]);

export const buildAid = (raw: RawAid, meta: AidMeta): Aid => ({ ...raw, meta });

/** A state's figure for the year shown. Null when the state has neither a plan that year nor a row in the needs file. */
export function aidFigure(M: Aid, iso3: string): AidFigure | null {
  const s = M.states[iso3];
  if (!s) return null;
  const r = s.y.find((x) => x[0] === M.year), n = s.n;
  if (!r && !n) return null;
  return {
    req: r ? r[1] : null, fund: r ? r[2] : 0, plans: r ? r[3] : 0,
    funded: r ? (r[2] / r[1]) * 100 : null, gap: r ? Math.max(0, r[1] - r[2]) : null,
    need: n ? n[1] : null, targeted: n ? n[2] : null, pop: n ? n[0] : null,
  };
}
/** The plans under this many dollars are left out of the "least funded" list (not off the map): small shares of a
 *  regional plan would otherwise fill it. */
export const AID_RANK_FLOOR = 100e6;
/** The states with a value in the measure, the worst first: the largest gap or need, the least funded (ties by code). */
export function aidRanked(M: Aid, m: AidMeasure): { iso3: string; f: AidFigure; v: number }[] {
  return Object.keys(M.states).flatMap((iso3) => { const f = aidFigure(M, iso3), v = f ? aidValue(f, m) : null; return f && v != null ? [{ iso3, f, v }] : []; })
    .sort((a, b) => (m === 'funded' ? a.v - b.v : b.v - a.v) || a.iso3.localeCompare(b.iso3));
}

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Aid | null = null;
let loading: Promise<Aid> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getAid = () => state;
export const aidFailed = () => failed;
export function subscribeAid(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setAid(m: Aid | null) { state = m; loading = null; failed = false; notify(); }

export function loadAid(base = import.meta.env.BASE_URL + 'data/'): Promise<Aid> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the lens's strings come with the data, for the map's tip and the state's file
    loading = Promise.all([get<RawAid>('aid/aid.json'), get<AidMeta>('aid/meta.json'), import('../features/aid/strings')])
      .then(([raw, meta]) => { state = buildAid(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
