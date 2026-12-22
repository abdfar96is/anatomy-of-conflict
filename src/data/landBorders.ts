// Which states share a land border, read from the atlas's own shapes: two states whose outlines have at least two
// points in common run along each other (one point in common is a corner touching). Nothing is stored for it: the
// outlines of neighbouring states already share their border points exactly (the same fact lets the packed map file
// store a shared border once), so the list is worked out the first time a state's file asks, and kept.
//
// What this is, and is not. It follows the shapes the map draws (Natural Earth): a state's overseas parts count, so
// France borders Brazil through French Guiana; a territory the atlas draws on its own (Western Sahara, Northern
// Cyprus, Somaliland) is a neighbour in its own right. It says nothing of sea borders, and it is not a legal list.

import type { Position } from 'geojson';
import type { Country } from './types';

const SCALE = 1000, SPAN = 400000;
const key = (p: Position) => Math.round((p[0]! + 180) * SCALE) * SPAN + Math.round((p[1]! + 90) * SCALE);

/** Every state's land neighbours, by ISO code. `MIN_SHARED` points in common make a border. */
export const MIN_SHARED = 2;
export function buildLandBorders(countries: Iterable<Pick<Country, 'iso3' | 'feature'>>): Map<string, string[]> {
  const list = [...countries];
  const at = new Map<number, number[]>();   // point -> the states (by index) whose outline passes through it
  list.forEach((c, i) => {
    const g = c.feature?.geometry;
    const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
    const seen = new Set<number>();
    for (const poly of polys) for (const ring of poly) for (const p of ring) {
      const k = key(p);
      if (seen.has(k)) continue;
      seen.add(k);
      const a = at.get(k);
      if (a) a.push(i); else at.set(k, [i]);
    }
  });
  const shared = new Map<number, number>();   // pair (i * n + j, i < j) -> points in common
  const n = list.length;
  for (const a of at.values()) {
    if (a.length < 2) continue;
    for (let x = 0; x < a.length; x++) for (let y = x + 1; y < a.length; y++) {
      const i = Math.min(a[x]!, a[y]!), j = Math.max(a[x]!, a[y]!), k = i * n + j;
      shared.set(k, (shared.get(k) ?? 0) + 1);
    }
  }
  const out = new Map<string, string[]>(list.map((c) => [c.iso3, []]));
  for (const [k, count] of shared) {
    if (count < MIN_SHARED) continue;
    const i = Math.floor(k / n), j = k % n;
    out.get(list[i]!.iso3)!.push(list[j]!.iso3);
    out.get(list[j]!.iso3)!.push(list[i]!.iso3);
  }
  return out;
}

const memo = new WeakMap<object, Map<string, string[]>>();
/** A state's land neighbours, worked out once per database. */
export function landBordersOf(db: { countries: Map<string, Country> }, iso3: string): string[] {
  let m = memo.get(db);
  if (!m) { m = buildLandBorders(db.countries.values()); memo.set(db, m); }
  return m.get(iso3) ?? [];
}
