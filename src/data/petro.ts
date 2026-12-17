// Each state's production of crude oil and of natural gas, from the U.S. Energy Information Administration's (EIA)
// International Energy Data bulk file: a U.S. government work in the public domain. Built by scripts/build-petro.py and
// loaded on demand (petro/petro.json, petro/meta.json).
//
// What this is, and is not. Oil is "crude oil including lease condensate" in thousand barrels a day: the latest month
// EIA has, and every year since `first`. Natural gas liquids, biofuels and refinery gains are not in it, so the figures
// are below "total liquids" numbers quoted elsewhere. Gas is "dry natural gas" in billion cubic metres a year: what is
// sold, not what is flared or pumped back. Both are what was PRODUCED, not exported, and not reserves. Many of the
// figures, the monthly ones above all, are EIA's estimates and are revised.
//
// Exports (the measures `oilx` and `gasx`) are the same two products as each state sends them abroad, per year. The gas
// exports reach the latest year. EIA stopped its crude oil exports at 2018 for most states, so those are shown for
// `expYear`, said plainly wherever they appear.
//
// Only the loader lives here, in the first load. What reads the file (a state's figure, its class and colour, the map's
// fill and tip) is features/petro/model.ts, fetched with the data, so the first load does not carry it.

export const PETRO_MEASURES = ['oil', 'gas', 'oilx', 'gasx'] as const;
export type PetroMeasure = (typeof PETRO_MEASURES)[number];

export interface PetroSource { name: string; publisher: string; url: string; site: string; license: string; licenseUrl: string; credit: string }
export interface PetroMeta {
  source: PetroSource; retrieved: string;
  /** When EIA last rebuilt its bulk file. */
  sourceUpdated: string;
  counts: { states: number; oil: number; oilYear: number; gas: number; worldOil: number; worldOilYear: number; worldGas: number; oilExp: number; gasExp: number; worldOilExp: number; worldGasExp: number };
}
/** o = crude oil and lease condensate per year from RawPetro.first to .year (thousand barrels a day); m = the same per
 *  month, the last RawPetro.months months up to .month; g = dry natural gas per year from .first to .gasYear (billion
 *  cubic metres); x = crude oil exported per year from .first to .expYear; e = dry natural gas exported per year from
 *  .first to .gasYear. Null where EIA gives no figure. */
export interface PetroSeries { o: (number | null)[]; m: (number | null)[]; g: (number | null)[]; x: (number | null)[]; e: (number | null)[] }
export interface RawPetro { month: string; months: number; year: number; gasYear: number; expYear: number; first: number; states: Record<string, PetroSeries>; world: PetroSeries }
export interface Petro extends RawPetro { meta: PetroMeta }

export const buildPetro = (raw: RawPetro, meta: PetroMeta): Petro => ({ ...raw, meta });

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Petro | null = null;
let loading: Promise<Petro> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getPetro = () => state;

/** What the map needs from the lens's model (features/petro/model.ts), which registers itself when it loads. */
export interface PetroMap {
  /** Fill each state that produces in the measure. */
  paint: (fill: Map<string, string>, has: (iso3: string) => boolean, measure: PetroMeasure, seq: (t: number) => string) => void;
  /** The lines of a state's tip. */
  tip: (iso3: string, measure: PetroMeasure, lang: 'ar' | 'en') => string[];
}
let part: PetroMap | null = null;
export function setPetroMap(p: PetroMap) { part = p; }
/** The model's part for the map, once both it and the data are here. */
export const petroMap = () => (state ? part : null);
export const petroFailed = () => failed;
export function subscribePetro(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setPetro(m: Petro | null) { state = m; loading = null; failed = false; notify(); }

export function loadPetro(base = import.meta.env.BASE_URL + 'data/'): Promise<Petro> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the lens's strings and model come with the data, for the map and the state's file
    loading = Promise.all([get<RawPetro>('petro/petro.json'), get<PetroMeta>('petro/meta.json'), import('../features/petro/strings'), import('../features/petro/model')])
      .then(([raw, meta]) => { state = buildPetro(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
