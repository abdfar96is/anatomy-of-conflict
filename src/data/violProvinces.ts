// The events of organized violence that UCDP knows only to a province (where_prec 4): per year and province, the number
// of events and the best estimate of deaths of each type (violence/provinces.json, built by scripts/build-violence.ts).
// The Organized violence lens leaves these out of its circles, because their coordinates are the province's centre and
// not where the event took place; the provinces layer shades the province instead. Loaded with that layer, on demand.
//
// The province is Natural Earth's (geo/admin1/areas/), the one UCDP's centre point falls in: UCDP's own first-order
// divisions are newer in places, so a few events sit in a neighbouring or an older province, and the events whose point
// falls in no province of the state (meta counts.provinceUnplaced) are not here.

import type { ViolType } from './violence';

/** `provinces`: [state, Natural Earth's code]; per year, five numbers per province: its index, events, deaths state-based, non-state, one-sided. */
export type RawViolProvinces = { provinces: [string, string][] } & Record<string, number[] | [string, string][]>;
export interface ProvinceFigure { events: number; deaths: number }
export interface ViolProvinces { raw: RawViolProvinces; byState: Map<string, Map<number, string>> }

export function buildViolProvinces(raw: RawViolProvinces): ViolProvinces {
  const byState = new Map<string, Map<number, string>>();
  raw.provinces.forEach(([iso, code], i) => { let m = byState.get(iso); if (!m) byState.set(iso, (m = new Map())); m.set(i, code); });
  return { raw, byState };
}
/** A state's provinces with events of the type in the year, by Natural Earth's code (all: every province with an event). */
export function provinceFigures(V: ViolProvinces, iso3: string, year: number, ty: ViolType): Map<string, ProvinceFigure> {
  const out = new Map<string, ProvinceFigure>(), mine = V.byState.get(iso3), flat = V.raw[String(year)] as number[] | undefined;
  if (!mine || !flat) return out;
  for (let i = 0; i + 4 < flat.length; i += 5) {
    const code = mine.get(flat[i]!);
    if (!code) continue;
    const sb = flat[i + 2]!, ns = flat[i + 3]!, os = flat[i + 4]!;
    const deaths = ty === 'all' ? sb + ns + os : ty === 'sb' ? sb : ty === 'ns' ? ns : os;
    if (ty === 'all' || deaths > 0) out.set(code, { events: flat[i + 1]!, deaths });
  }
  return out;
}

let state: ViolProvinces | null = null;
let loading = false;
const listeners = new Set<() => void>();
export const getViolProvinces = () => state;
export function subscribeViolProvinces(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install the figures (null clears). */
export function setViolProvinces(v: ViolProvinces | null) { state = v; loading = !!v; for (const l of listeners) l(); }
export function loadViolProvinces(base = import.meta.env.BASE_URL + 'data/') {
  if (state || loading) return;
  loading = true;
  fetch(base + 'violence/provinces.json')
    .then((r) => { if (!r.ok) throw new Error(`violence/provinces.json: HTTP ${r.status}`); return r.json() as Promise<RawViolProvinces>; })
    .then((raw) => { state = buildViolProvinces(raw); for (const l of listeners) l(); })
    .catch((err) => { console.warn('[atlas]', err); loading = false; });
}
