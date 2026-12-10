// Packs the map's shapes for the first load: geo/countries.json, boundary_lines.json, disputed_areas.json and
// disputed_extra.json (GeoJSON, the source, which Node scripts and tests keep reading) into ONE file laid out like
// TopoJSON, geo/world.topo.json. Nothing is simplified: every coordinate is kept as it is (thousandths of a degree, as whole
// numbers), a border two shapes share is stored once, and each point is written as its step from the one before.
// The decoded file equals the sources exactly (tests/geo-pack.test.ts checks it), at well under half their size.
//
//   npm run build-geo            rewrite the file
//   npm run build-geo -- --check fail when the file is not what the sources give (after editing a source, rebuild)

import fs from 'node:fs';
import path from 'node:path';
import { PACKED } from '../src/data/files';

type Pt = [number, number];
type Path = { pts: Pt[]; ring: boolean };
interface Geometry { type: string; coordinates: unknown }
interface Feature { id?: string | number; properties: Record<string, unknown>; geometry: Geometry | null }

/** Thousandths of a degree: the precision of the sources. A coordinate that is finer would be changed, so it stops. */
const SCALE = 1000;
const q = (v: number, where: string): number => {
  const n = Math.round(v * SCALE);
  if (n / SCALE !== v) throw new Error(`${where}: ${v} is finer than 1/${SCALE} of a degree; packing would change it`);
  return n;
};

export function pack(sources: Record<string, { features: Feature[] }>) {
  // ---- every ring and line as whole-number points
  const paths: Path[] = [];
  const read = (coords: unknown, ring: boolean, where: string): number => {
    const pts = (coords as number[][]).map((p): Pt => {
      if (p.length !== 2) throw new Error(`${where}: a position with ${p.length} numbers`);
      return [q(p[0]!, where), q(p[1]!, where)];
    });
    if (ring && (pts.length < 4 || pts[0]![0] !== pts.at(-1)![0] || pts[0]![1] !== pts.at(-1)![1])) throw new Error(`${where}: a ring that is not closed`);
    if (!ring && pts.length < 2) throw new Error(`${where}: a line of one point`);
    paths.push({ pts, ring });
    return paths.length - 1;
  };
  const shapes = Object.entries(sources).map(([name, file]) => file.features.map((f, i) => {
    const g = f.geometry, where = `${name}[${i}]`;
    if (!g) return { f, type: null, refs: null };
    const c = g.coordinates as unknown[];
    switch (g.type) {
      case 'LineString': return { f, type: g.type, refs: read(c, false, where) };
      case 'MultiLineString': return { f, type: g.type, refs: c.map((l) => read(l, false, where)) };
      case 'Polygon': return { f, type: g.type, refs: c.map((r) => read(r, true, where)) };
      case 'MultiPolygon': return { f, type: g.type, refs: (c as unknown[][]).map((p) => p.map((r) => read(r, true, where))) };
      default: throw new Error(`${where}: geometry type ${g.type}`);
    }
  }));

  // ---- junctions: where a path starts or ends, and every point whose two neighbours are not the same on every path
  // through it. A ring's first point is one too, so the ring is decoded starting where the source starts it.
  const key = (p: Pt) => p[0] + ',' + p[1];
  const seen = new Map<string, string>();
  const junction = new Set<string>();
  const visit = (p: Pt, a: Pt, b: Pt) => {
    const k = key(p), ka = key(a), kb = key(b), pair = ka < kb ? ka + '|' + kb : kb + '|' + ka;
    const was = seen.get(k);
    if (was === undefined) seen.set(k, pair);
    else if (was !== pair) junction.add(k);
  };
  for (const { pts, ring } of paths) {
    junction.add(key(pts[0]!)); junction.add(key(pts.at(-1)!));
    const n = ring ? pts.length - 1 : pts.length;
    for (let i = ring ? 0 : 1; i < (ring ? n : n - 1); i++) visit(pts[i]!, pts[(i - 1 + n) % n]!, pts[(i + 1) % n]!);
  }

  // ---- arcs: each path cut at its junctions; an arc already stored (in either direction) is referred to, not repeated
  const arcs: Pt[][] = [];
  const index = new Map<string, number>();
  const arcOf = (pts: Pt[]): number => {
    const fwd = pts.map(key).join(' ');
    const hit = index.get(fwd);
    if (hit !== undefined) return hit;
    const back = index.get([...pts].reverse().map(key).join(' '));
    if (back !== undefined) return ~back;
    arcs.push(pts);
    index.set(fwd, arcs.length - 1);
    return arcs.length - 1;
  };
  const cut = paths.map(({ pts }) => {
    const out: number[] = [];
    let from = 0;
    for (let i = 1; i < pts.length; i++) {
      if (i === pts.length - 1 || junction.has(key(pts[i]!))) { out.push(arcOf(pts.slice(from, i + 1))); from = i; }
    }
    return out;
  });

  const deref = (r: unknown): unknown => (typeof r === 'number' ? cut[r] : (r as unknown[]).map(deref));
  return {
    // TopoJSON's layout with two differences, so not its type: an arc is one flat list of numbers, and positions are
    // whole numbers to divide by `per` (src/data/topo.ts unpackCollection reads it)
    type: 'PackedTopology',
    per: SCALE,
    objects: Object.fromEntries(Object.keys(sources).map((name, n) => [name, {
      type: 'GeometryCollection',
      geometries: shapes[n]!.map(({ f, type, refs }) => ({ type, ...(f.id !== undefined ? { id: f.id } : {}), properties: f.properties, ...(refs === null ? {} : { arcs: deref(refs) }) })),
    }])),
    // each arc: its first point, then the step to each next one (x, y, dx, dy, dx, dy, …)
    arcs: arcs.map((pts) => pts.flatMap((p, i) => (i ? [p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]] : p))),
  };
}

const main = () => {
  const dir = path.resolve(import.meta.dirname, '../public/data');
  const sources = Object.fromEntries(Object.entries(PACKED.sources).map(([k, f]) => [k, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { features: Feature[] }]));
  for (const [k, s] of Object.entries(sources)) {
    const extra = Object.keys(s).filter((x) => x !== 'type' && x !== 'features');
    if (extra.length) throw new Error(`${k}: the pack keeps a file's features only, and this one also has ${extra.join(', ')}`);
  }
  const text = JSON.stringify(pack(sources)) + '\n';
  const out = path.join(dir, PACKED.file);
  const was = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (process.argv.includes('--check')) {
    if (was !== text) { console.error(`${PACKED.file} is not what its sources give: run "npm run build-geo"`); process.exit(1); }
    console.log(`${PACKED.file} matches its sources`);
    return;
  }
  if (was === text) { console.log(`${PACKED.file} unchanged`); return; }
  fs.writeFileSync(out, text);
  console.log(`wrote ${PACKED.file}: ${(text.length / 1024).toFixed(0)} KB from ${(Object.values(PACKED.sources).reduce((n, f) => n + fs.statSync(path.join(dir, f)).size, 0) / 1024).toFixed(0)} KB of sources`);
};
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
