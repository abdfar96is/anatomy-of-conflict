// Ship transits through the chokepoints: IMF PortWatch's daily count of ships crossing each chokepoint, from ships'
// tracking signals (AIS), read through the UN Global Platform. Used with the IMF's permission. Built by
// scripts/build-transits.py and loaded on demand (chokepoints/transits.json, chokepoints/meta.json).
//
// What this is, and is not. A count of ships, not of cargo or oil: a tanker and a fishing boat count the same, and
// ships whose tracking is off are missed. Per chokepoint the file keeps the average over the newest seven days, the
// average over the baseline years, and the average for each complete month. The Danish Straits are the Oresund only.

export interface TrSource { name: string; publisher: string; url: string; termsUrl: string; license: string; credit: string }
export interface TrMeta {
  source: TrSource; retrieved: string;
  counts: { chokepoints: number; newestDay: string; firstMonth: string; lastMonth: string };
}
/** One chokepoint in the file: averages per day, [all ships, tankers]; `m`/`mt` per month of `months`, null when incomplete. */
export interface RawTr {
  pw: string; pwName: string; last: string;
  week: [number, number]; weekDays: number; base: [number, number];
  m: (number | null)[]; mt: (number | null)[];
}
export interface RawTransits { months: string[]; base: [number, number]; chokepoints: Record<string, RawTr> }
export interface Transits { months: string[]; base: [number, number]; byId: Map<string, RawTr>; meta: TrMeta }

/** Build the model (pure; exported for tests). */
export function buildTransits(raw: RawTransits, meta: TrMeta): Transits {
  return { months: raw.months, base: raw.base, byId: new Map(Object.entries(raw.chokepoints)), meta };
}

/** The newest week's ships a day against the baseline's, as a fraction (−0.5 is half). Null without a baseline. */
export function trChange(x: RawTr | undefined, tankers = false): number | null {
  if (!x) return null;
  const i = tankers ? 1 : 0, b = x.base[i];
  return b > 0 ? (x.week[i] - b) / b : null;
}

/** How far the newest week is from the baseline, in five steps: far below, below, about the same, above, far above. */
export const TR_STEPS = ['farBelow', 'below', 'same', 'above', 'farAbove'] as const;
export type TrStep = (typeof TR_STEPS)[number];
export function trStep(change: number): TrStep {
  if (change <= -0.5) return 'farBelow';
  if (change <= -0.15) return 'below';
  if (change < 0.15) return 'same';
  if (change < 0.5) return 'above';
  return 'farAbove';
}

// ---- on-demand loading, shared by the map tip, the lens card and the chokepoint's file

let state: Transits | null = null;
let loading: Promise<Transits> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getTransits = () => state;
export const transitsFailed = () => failed;
export function subscribeTransits(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setTransits(m: Transits | null) { state = m; loading = null; failed = false; notify(); }

export function loadTransits(base = import.meta.env.BASE_URL + 'data/'): Promise<Transits> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the strings come with the data, for the map's tip
    loading = Promise.all([get<RawTransits>('chokepoints/transits.json'), get<TrMeta>('chokepoints/meta.json'), import('../features/transits/strings')])
      .then(([raw, meta]) => { state = buildTransits(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
