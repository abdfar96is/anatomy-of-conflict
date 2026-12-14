// The World Bank's Worldwide Governance Indicators (WGI): six dimensions of governance per economy, each an absolute
// score from 0 to 100 (larger is better) with the source's 90% range around it. Licence CC BY-4.0. Built by
// scripts/build-governance.py and loaded on demand (governance/wgi.json, governance/meta.json).
//
// What this is, and is not. A composite estimate drawn from surveys and expert assessments, not a measurement: two
// states whose ranges overlap are not told apart by the source. The score is not a percentile rank. Only the newest
// year the source gives for each dimension is kept; the file does not follow the timeline.

export const WGI_DIMS = ['VA', 'PV', 'GE', 'RQ', 'RL', 'CC'] as const;
export type WgiDim = (typeof WGI_DIMS)[number];

export interface WgiSource { name: string; publisher: string; url: string; api: string; license: string; licenseUrl: string; credit: string }
export interface WgiMeta {
  source: WgiSource; retrieved: string; sourceUpdated: string;
  counts: { economies: number; year: number; withYear: number };
}
/** The file: per economy the World Bank's name, and per dimension [score, lower bound, upper bound, year]. */
export interface RawWgi { dims: WgiDim[]; year: number; n: Record<string, string>; v: Record<string, Partial<Record<WgiDim, [number, number, number, number]>>> }
export interface WgiScore { score: number; lo: number; hi: number; year: number }
export interface WgiState { iso3: string; name: string; scores: Partial<Record<WgiDim, WgiScore>> }
export interface Governance { year: number; byIso: Map<string, WgiState>; meta: WgiMeta }

/** Build the model (pure; exported for tests). */
export function buildGovernance(raw: RawWgi, meta: WgiMeta): Governance {
  const byIso = new Map<string, WgiState>();
  for (const [iso3, dims] of Object.entries(raw.v)) {
    const scores: WgiState['scores'] = {};
    for (const d of WGI_DIMS) { const x = dims[d]; if (x) scores[d] = { score: x[0], lo: x[1], hi: x[2], year: x[3] }; }
    byIso.set(iso3, { iso3, name: raw.n[iso3] ?? iso3, scores });
  }
  return { year: raw.year, byIso, meta };
}

/** Where a score stands among the economies with one for the same dimension: how many score higher, of how many. */
export function wgiRank(M: Governance, iso3: string, d: WgiDim): { above: number; of: number } | null {
  const mine = M.byIso.get(iso3)?.scores[d];
  if (!mine) return null;
  let above = 0, of = 0;
  for (const s of M.byIso.values()) { const x = s.scores[d]; if (!x) continue; of++; if (x.score > mine.score) above++; }
  return { above, of };
}

// ---- on-demand loading, for the state's file

let state: Governance | null = null;
let loading: Promise<Governance> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getGovernance = () => state;
export const governanceFailed = () => failed;
export function subscribeGovernance(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setGovernance(m: Governance | null) { state = m; loading = null; failed = false; notify(); }

export function loadGovernance(base = import.meta.env.BASE_URL + 'data/'): Promise<Governance> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    loading = Promise.all([get<RawWgi>('governance/wgi.json'), get<WgiMeta>('governance/meta.json')])
      .then(([raw, meta]) => { state = buildGovernance(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
