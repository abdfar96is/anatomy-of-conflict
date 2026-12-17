// Builds public/data/ethnic/geoepr.topo.json and geoepr.meta.json from GeoEPR 2021 (ETH Zurich, CC BY-NC-SA 4.0).
// Not part of the site build: run it by hand when the source is updated.
//
//   curl -L -o GeoEPR-2021.geojson https://icr.ethz.ch/data/epr/geoepr/GeoEPR-2021.geojson
//   npx tsx scripts/build-geoepr.ts GeoEPR-2021.geojson
//
// What it does, and nothing else: it keeps every row's group, state, settlement type and period as the dataset gives
// them; it simplifies the outlines for a world map (Douglas-Peucker, then a 0.01 degree grid) and drops rings too
// small to see at that scale; and it stores an outline once when a group's rows share it, with all their periods.
// "Statewide" rows carry their state's own outline (from CShapes) in the source and keep it here, one entry per outline
// as the state's borders change. The rows the source gives no area (urban, dispersed, migrant) are kept without one.
// A row whose source geometry is only slivers with no area (the source itself records 0 km² for it) keeps its row and is counted in `outlineLost`.

import fs from 'node:fs';
import path from 'node:path';
import { formatJson } from './format-json';

type Pt = [number, number];
interface Row { gwid: number; statename: string; from: number; to: number; group: string; groupid: number; gwgroupid: number; sqkm: number | null; type: string | null }
interface Src { features: { properties: Row; geometry: { type: 'MultiPolygon' | 'Polygon'; coordinates: Pt[][][] | Pt[][] } | null }[] }

/** Outline tolerance in degrees (about 5 km), the grid the points snap to, and the smallest ring kept (square degrees). */
const TOLERANCE = 0.05, GRID = 0.01, MIN_RING = 0.02;
/** The settlement types of the codebook, in its order; a row's type is stored as its index here. */
export const TYPES = ['Regionally based', 'Urban', 'Regional & urban', 'Migrant', 'Dispersed', 'Statewide', 'Aggregate'] as const;

function simplify(ring: Pt[], eps: number): Pt[] {
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack: [number, number][] = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = ring[a]!, [bx, by] = ring[b]!;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    let far = -1, max = eps * eps;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = ring[i]!;
      const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
      const d = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
      if (d > max) { max = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return ring.filter((_, i) => keep[i]);
}
const area = (ring: Pt[]) => Math.abs(ring.reduce((s, [x, y], i) => { const [nx, ny] = ring[(i + 1) % ring.length]!; return s + x * ny - nx * y; }, 0)) / 2;
const snap = (ring: Pt[]): Pt[] => {
  const out: Pt[] = [];
  for (const [x, y] of ring) {
    const p: Pt = [Math.round(x / GRID), Math.round(y / GRID)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
};

/** A row's outline for the map: each polygon's outer ring and its visible holes, on the grid; null when nothing is left. */
function outline(geometry: NonNullable<Src['features'][number]['geometry']>): Pt[][][] | null {
  const polys = (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) as Pt[][][];
  const sized = polys.map((rings) => ({ rings, a: area(rings[0]!) })).sort((x, y) => y.a - x.a);
  const out: Pt[][][] = [];
  for (const [i, { rings, a }] of sized.entries()) {
    // the largest polygon always stays, so no group with an area in the source loses it
    if (i && a < MIN_RING) continue;
    const kept = rings.filter((r, j) => !j || area(r) >= MIN_RING)
      .map((r) => snap(simplify(r, i || a >= MIN_RING ? TOLERANCE : TOLERANCE / 4)))// a ring that collapses to a line on the grid has no area left to draw
      .filter((r) => r.length >= 4 && area(r) > 0);
    if (kept.length && rings[0] && area(snap(rings[0])) > 0) out.push(kept);
  }
  return out.length ? out : null;
}

function main() {
  const file = process.argv[2];
  if (!file) { console.error('usage: tsx scripts/build-geoepr.ts <GeoEPR-2021.geojson>'); process.exit(1); }
  const src = JSON.parse(fs.readFileSync(file, 'utf8')) as Src;
  const arcs: Pt[][] = [];
  const geometries: unknown[] = [];
  // one entry per group and outline: rows of the same group with the same outline (or with none) share it
  const seen = new Map<string, { p: [number, number][] }>();
  let pointsIn = 0, pointsOut = 0, lost = 0;
  const counts: Record<string, number> = {};
  const nth = new Map<number, number>();
  const rows = [...src.features].sort((a, b) => a.properties.gwgroupid - b.properties.gwgroupid || a.properties.from - b.properties.from);
  for (const f of rows) {
    const r = f.properties, type = TYPES.indexOf(r.type as (typeof TYPES)[number]);
    if (type < 0) throw new Error(`unknown settlement type ${String(r.type)} (${r.statename}, ${r.group})`);
    counts[r.type!] = (counts[r.type!] ?? 0) + 1;
    // the rows the source gives no area carry an empty geometry
    const hasArea = !!f.geometry?.coordinates.length;
    if (f.geometry) pointsIn += ((f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as Pt[][][]).reduce((n, p) => n + p.reduce((m, ring) => m + ring.length, 0), 0);
    const shape = hasArea ? outline(f.geometry!) : null;
    if (hasArea && !shape) lost++;
    const key = `${r.gwgroupid}|${type}|${JSON.stringify(shape)}`;
    const old = seen.get(key);
    if (old) { old.p.push([r.from, r.to]); continue; }
    const k = nth.get(r.gwgroupid) ?? 0;
    nth.set(r.gwgroupid, k + 1);
    const properties = { id: `${r.gwgroupid}_${k}`, g: r.gwgroupid, n: r.group, s: r.statename, gw: r.gwid, t: type, p: [[r.from, r.to]] as [number, number][], ...(shape && r.sqkm ? { km: r.sqkm } : {}) };
    seen.set(key, properties);
    if (!shape) { geometries.push({ type: null, properties }); continue; }
    const refs = shape.map((rings) => rings.map((ring) => {
      pointsOut += ring.length;
      // delta-encode on the grid: the first point absolute, the rest as steps
      arcs.push(ring.map(([x, y], i) => (i ? [x - ring[i - 1]![0], y - ring[i - 1]![1]] : [x, y]) as Pt));
      return [arcs.length - 1];
    }));
    geometries.push({ type: 'MultiPolygon', arcs: refs, properties });
  }
  const topo = { type: 'Topology', transform: { scale: [GRID, GRID], translate: [0, 0] }, arcs, objects: { groups: { type: 'GeometryCollection', geometries } } };
  const dir = path.resolve(import.meta.dirname, '../public/data/ethnic');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'geoepr.topo.json'), JSON.stringify(topo));
  const years = rows.map((f) => f.properties);
  // Arabic state names: the ones the Historical borders already carry for the same Gleditsch-Ward state list
  const arabic = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public/data/history/meta.json'), 'utf8')) as { names: Record<string, string> }).names;
  const states = Object.fromEntries([...new Set(years.map((r) => r.statename))].sort().map((n) => [n, arabic[n] ?? null]));
  const meta = {
    source: {
      name: 'GeoEPR 2021', publisher: 'International Conflict Research, ETH Zurich', released: '2021-06-08',
      url: 'https://icr.ethz.ch/data/epr/geoepr/', file: 'GeoEPR-2021.geojson', codebook: 'https://icr.ethz.ch/data/epr/geoepr/EPR_2021_Codebook_GeoEPR.pdf',
      license: 'CC BY-NC-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
      citation: 'Vogt, Manuel, Nils-Christian Bormann, Seraina Rüegger, Lars-Erik Cederman, Philipp Hunziker, and Luc Girardin. 2015. “Integrating Data on Ethnicity, Geography, and Conflict: The Ethnic Power Relations Data Set Family.” Journal of Conflict Resolution 59(7): 1327–42.',
    },
    range: [Math.min(...years.map((r) => r.from)), Math.max(...years.map((r) => r.to))],
    types: TYPES,
    states,
    rows: { source: rows.length, byType: counts, entries: geometries.length, withOutline: geometries.filter((g) => (g as { type: unknown }).type).length, outlineLost: lost },
    simplification: { toleranceDeg: TOLERANCE, gridDeg: GRID, minRingSqDeg: MIN_RING, pointsSource: pointsIn, pointsKept: pointsOut },
  };
  // the meta file is in the repository's canonical layout, which check-data holds it to
  fs.writeFileSync(path.join(dir, 'geoepr.meta.json'), formatJson(meta));
  console.log(JSON.stringify(meta.rows), JSON.stringify(meta.simplification), `${(fs.statSync(path.join(dir, 'geoepr.topo.json')).size / 1024).toFixed(0)} KB`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
