// The provinces inside each state: the borders they share with each other and their names, from Natural Earth's
// 1:10m admin-1 layer (geo/admin1/<ISO3>.json and geo/admin1/index.json, built by scripts/build-admin1.ts). Nothing
// here is in the first load: the map's provinces layer (features/map/provinces.ts) brings this module with it, then
// the list of states that have a file, then a state's file the first time the map shows that state up close.

import type { Position } from 'geojson';

/** A state's provinces: the borders they share with each other, and their names, the largest first. */
export interface Provinces { lines: Position[][]; names: { ar: string; en: string; lon: number; lat: number }[] }
export type RawProvinces = { per: number; lines: number[][]; names: [string, string, number, number][] };

export const buildProvinces = (raw: RawProvinces): Provinces => ({
  // each line: its first point, then the step to each next one, in 1/per of a degree
  lines: raw.lines.map((a) => steps(a, raw.per)),
  names: raw.names.map(([ar, en, lon, lat]) => ({ ar, en, lon, lat })),
});

let index: Record<string, number> | null = null;
const provinces = new Map<string, Provinces>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };
export function subscribeProvinces(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

function load<T>(file: string, done: (raw: T) => void) {
  if (loading.has(file)) return;
  loading.add(file);
  fetch(import.meta.env.BASE_URL + 'data/geo/admin1/' + file)
    .then((r) => { if (!r.ok) throw new Error(`geo/admin1/${file}: HTTP ${r.status}`); return r.json() as Promise<T>; })
    .then((raw) => { done(raw); notify(); })
    .catch((err) => { console.warn('[atlas]', err); loading.delete(file); });
}

/** A state's provinces if loaded; unless `fetch` is false, a call starts loading the list of states that have a
 *  file, then the state's file. */
export function getProvinces(iso3: string, fetch = true): Provinces | null {
  const p = provinces.get(iso3) ?? null;
  if (p || !fetch) return p;
  if (!index) load<{ states: Record<string, number> }>('index.json', (raw) => { index = raw.states; });
  else if (Object.hasOwn(index, iso3)) load<RawProvinces>(iso3 + '.json', (raw) => { provinces.set(iso3, buildProvinces(raw)); });
  return null;
}
/** A state's province areas: Natural Earth's code of each province, in the order of the names, and its rings. */
export interface ProvinceAreas { ids: string[]; rings: Position[][][] }
export type RawAreas = { per: number; ids: string[]; outer: number[][]; rings: number[][][] };
const steps = (a: number[], per: number): Position[] => { let x = 0, y = 0; const out: Position[] = []; for (let i = 0; i < a.length; i += 2) out.push([(x += a[i]!) / per, (y += a[i + 1]!) / per]); return out; };
/** The areas from a state's two files: a ring is a list of edges, n for lines[n], lines.length + n for outer[n], and
 *  -1 - n for edge n backwards (scripts/build-admin1.ts). */
export function buildAreas(raw: RawAreas, lines: Position[][]): ProvinceAreas {
  const outer = raw.outer.map((a) => steps(a, raw.per));
  const edge = (n: number) => { const m = n < 0 ? -1 - n : n, e = m < lines.length ? lines[m]! : outer[m - lines.length]!; return n < 0 ? [...e].reverse() : e; };
  return { ids: raw.ids, rings: raw.rings.map((u) => u.map((r) => r.flatMap((n, i) => (i ? edge(n).slice(1) : edge(n))))) };
}
const areas = new Map<string, ProvinceAreas>();
/** A state's province areas if loaded (for what shades a province); a call starts loading them unless `fetch` is false. */
export function getProvinceAreas(iso3: string, fetch = true): ProvinceAreas | null {
  const a = areas.get(iso3) ?? null;
  if (a) return a;
  const p = getProvinces(iso3, fetch);
  if (p && fetch) load<RawAreas>(`areas/${iso3}.json`, (raw) => { areas.set(iso3, buildAreas(raw, p.lines)); });
  return null;
}
/** For tests: install the provinces of states, which become the list (null clears). */
export function setProvinces(by: Record<string, Provinces> | null, withAreas: Record<string, ProvinceAreas> = {}) {
  provinces.clear();
  areas.clear();
  for (const [k, v] of Object.entries(withAreas)) areas.set(k, v);
  loading.clear();
  index = by && Object.fromEntries(Object.keys(by).map((k) => [k, by[k]!.names.length]));
  if (by) { loading.add('index.json'); for (const [k, v] of Object.entries(by)) { provinces.set(k, v); loading.add(k + '.json'); } }
  notify();
}
