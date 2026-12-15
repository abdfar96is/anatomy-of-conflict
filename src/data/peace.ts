// Uniformed personnel each state contributes to United Nations peace operations (troops, staff officers, experts on
// mission, formed police units, individual police), from the UN Peace and Security Data Hub's file on the Humanitarian
// Data Exchange under CC BY-IGO. Built by scripts/build-peace.py and loaded on demand (peace/peace.json,
// peace/meta.json).
//
// What this is, and is not. A head count of the people a state has serving in UN missions in the file's latest month:
// who SENDS them, not where they serve, and not who pays for the missions. Peacekeeping operations and the special
// political missions that have uniformed personnel are both in. Forces outside the UN (the African Union's, NATO's,
// coalitions) are not.
//
// Only the loader lives here, in the first load. What reads the file (a state's figure, its class and colour, the map's
// fill and tip) is features/peace/model.ts, fetched with the data, so the first load does not carry it.

export const PEACE_MEASURES = ['total', 'police', 'women'] as const;
export type PeaceMeasure = (typeof PEACE_MEASURES)[number];

export interface PeaceSource { name: string; publisher: string; url: string; site: string; license: string; licenseUrl: string; credit: string }
export interface PeaceMeta { source: PeaceSource; retrieved: string; counts: { states: number; contributing: number; missions: number; personnel: number; women: number } }
/** A state: personnel by type in the latest month (n) and the women among them (f), in the order of RawPeace.types;
 *  its missions [acronym, personnel], largest first; and [year, personnel in that year's last reported month]. */
export interface PeaceState { n: number[]; f: number[]; m: [string, number][]; y: [number, number][] }
export interface RawPeace { month: string; first: number; types: string[]; states: Record<string, PeaceState>; missions: Record<string, number>; world: [number, number][] }
export interface Peace extends RawPeace { meta: PeaceMeta }

export const buildPeace = (raw: RawPeace, meta: PeaceMeta): Peace => ({ ...raw, meta });

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Peace | null = null;
let loading: Promise<Peace> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getPeace = () => state;

/** What the map needs from the lens's model (features/peace/model.ts), which registers itself when it loads. */
export interface PeaceMap {
  /** Fill each state that has a figure in the measure. */
  paint: (fill: Map<string, string>, has: (iso3: string) => boolean, measure: PeaceMeasure, seq: (t: number) => string) => void;
  /** The lines of a state's tip. */
  tip: (iso3: string, lang: 'ar' | 'en') => string[];
}
let part: PeaceMap | null = null;
export function setPeaceMap(p: PeaceMap) { part = p; }
/** The model's part for the map, once both it and the data are here. */
export const peaceMap = () => (state ? part : null);
export const peaceFailed = () => failed;
export function subscribePeace(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setPeace(m: Peace | null) { state = m; loading = null; failed = false; notify(); }

export function loadPeace(base = import.meta.env.BASE_URL + 'data/'): Promise<Peace> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the lens's strings and model come with the data, for the map and the state's file
    loading = Promise.all([get<RawPeace>('peace/peace.json'), get<PeaceMeta>('peace/meta.json'), import('../features/peace/strings'), import('../features/peace/model')])
      .then(([raw, meta]) => { state = buildPeace(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
