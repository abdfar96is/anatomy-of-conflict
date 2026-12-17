// Builds public/data/geo/admin1/: the borders between the first-order divisions (provinces, governorates, states,
// regions) inside each state, and the divisions' names, from Natural Earth's 1:10m "Admin 1 – States, Provinces"
// (public domain). Not part of the site build; by hand:
//
//   curl -L -o admin1.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson   (41 MB)
//   npx tsx scripts/build-admin1.ts admin1.geojson
//
// What it keeps, and nothing else:
// - Lines only, no areas: an edge is kept when two divisions of the SAME state share it. A state's outer border and
//   its coast are not written, because the map already draws them from its own (coarser) country shapes and the two
//   would not sit on each other.
// - Which state a division belongs to is the atlas's, not the source's: the state of the atlas's map that the
//   division's label point lies in (so a division of Somaliland goes with Somaliland as the atlas draws it); when the
//   point is in no shape (small islands), the source's own code, where the atlas has that state.
// - Each line is thinned (Douglas-Peucker, TOL degrees) between the points where three borders meet, which stay where
//   they are, and written in thousandths of a degree: its first point, then the step to each next one.
// - Names: the source's English name and its Arabic name (Natural Earth takes it from Wikidata), with the label point.
//   The generic first word of an Arabic name ("محافظة إربد", "ولاية الخرطوم") is dropped so the names read alike on
//   the map, and a few names are corrected by hand (FIX_AR); nothing else is changed. The largest divisions come first.
// The source is not current everywhere (Sudan has 17 states in it, Morocco its regions of before 2015): the file
// shows what Natural Earth holds.
// One file per state (admin1/<ISO3>.json) and admin1/index.json: the states that have a file, the counts and the source.

import fs from 'node:fs';
import path from 'node:path';
import { geoContains } from 'd3';

type Pt = [number, number];
interface NeFeature {
  properties: Record<string, unknown>;
  geometry: { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] } | null;
}
interface CountryFeature { type: 'Feature'; properties: { iso3: string }; geometry: { type: string; coordinates: unknown } }

export const PER = 1000;
/** Thinning tolerance in degrees (about 300 m): below what the map can show at its closest zoom. */
export const TOL = 0.003;
/** Natural Earth codes that differ from the atlas's, for divisions whose label point is in no atlas shape. */
const CODE: Record<string, string> = { PSX: 'PSE', SDS: 'SSD', SAH: 'ESH', KAB: 'KAZ', ALD: 'ALA' };
/** Generic first words of the source's Arabic names, dropped on the map. */
const GENERIC = ['محافظة', 'ولاية', 'مقاطعة', 'إقليم', 'منطقة', 'مديرية', 'أوبلاست', 'جهة', 'كانتون', 'شعبية', 'بلدية', 'إمارة'];
/** Arabic names of the source corrected by hand (the source's name: the name shown). */
const FIX_AR: Record<string, string> = {
  'غرب دارفور،اقليم المساليت': 'غرب دارفور', 'العاصمة في الكويت': 'العاصمة', 'جنوبية': 'الجنوبية', 'شمالية': 'الشمالية',
  'قوة الأمم المتحدة لمراقبة فض الاشتباك': 'منطقة فض الاشتباك',
};

export function shortAr(name: string): string {
  let s = name.trim().replace(/\s+/g, ' ');
  const fixed = FIX_AR[s];
  if (fixed) return fixed;
  const i = s.indexOf(' ');
  if (i > 0 && GENERIC.includes(s.slice(0, i))) s = s.slice(i + 1);
  if (s.endsWith(' أوبلاست')) s = s.slice(0, -' أوبلاست'.length);
  return s;
}

const q = (v: number) => Math.round(v * PER);
const rings = (g: NonNullable<NeFeature['geometry']>): number[][][] => (g.type === 'Polygon' ? g.coordinates : g.coordinates.flat());

/** Douglas-Peucker on whole-number points; the two ends stay. */
export function thin(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a]!, [bx, by] = pts[b]!;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    let far = -1, max = tol;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i]!;
      const d = len ? Math.abs(dy * (px - ax) - dx * (py - ay)) / len : Math.hypot(px - ax, py - ay);
      if (d > max) { max = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * The borders the divisions of one state share with each other, as lines cut where three or more meet.
 * `units` are the divisions' rings in whole-number points.
 */
export function sharedLines(units: Pt[][][]): Pt[][] {
  const key = (p: Pt) => p[0] + ',' + p[1];
  // every edge with the divisions on it
  const edges = new Map<string, { a: Pt; b: Pt; units: Set<number> }>();
  units.forEach((unit, u) => {
    for (const ring of unit) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1]!, b = ring[i]!;
        if (a[0] === b[0] && a[1] === b[1]) continue;
        const ka = key(a), kb = key(b), k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
        let e = edges.get(k);
        if (!e) edges.set(k, (e = { a, b, units: new Set() }));
        e.units.add(u);
      }
    }
  });
  const shared = [...edges.values()].filter((e) => e.units.size > 1);
  // chain the edges into lines between the points where the number of edges is not two
  const at = new Map<string, number[]>();
  shared.forEach((e, i) => { for (const p of [e.a, e.b]) { const k = key(p); let l = at.get(k); if (!l) at.set(k, (l = [])); l.push(i); } });
  const used = new Uint8Array(shared.length);
  const lines: Pt[][] = [];
  const walk = (start: Pt, first: number) => {
    const line: Pt[] = [start];
    let p = start, i = first;
    for (;;) {
      used[i] = 1;
      const e = shared[i]!;
      p = e.a[0] === p[0] && e.a[1] === p[1] ? e.b : e.a;
      line.push(p);
      const next = at.get(key(p))!;
      if (next.length !== 2) break;
      const n = next[0] === i ? next[1]! : next[0]!;
      if (used[n]) break;
      i = n;
    }
    lines.push(line);
  };
  for (const [k, list] of at) {
    if (list.length === 2) continue;
    const p = k.split(',').map(Number) as Pt;
    for (const i of list) if (!used[i]) walk(p, i);
  }
  // what is left are closed loops (a division wholly inside another)
  shared.forEach((e, i) => { if (!used[i]) walk(e.a, i); });
  return lines;
}

const main = () => {
  const src = process.argv[2];
  if (!src) { console.error('usage: tsx scripts/build-admin1.ts <ne_10m_admin_1_states_provinces.geojson>'); process.exit(1); }
  const dir = path.resolve(import.meta.dirname, '../public/data/geo');
  const out = path.join(dir, 'admin1');
  const countries = (JSON.parse(fs.readFileSync(path.join(dir, 'countries.json'), 'utf8')) as { features: CountryFeature[] }).features;
  const known = new Set(countries.map((c) => c.properties.iso3));
  const boxes = countries.map((c) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const scan = (v: unknown): void => {
      if (typeof (v as number[])[0] === 'number') { const [x, y] = v as Pt; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else for (const w of v as unknown[]) scan(w);
    };
    scan(c.geometry.coordinates);
    return [x0, y0, x1, y1] as const;
  });
  const stateAt = (lon: number, lat: number): string | null => {
    for (let i = 0; i < countries.length; i++) {
      const b = boxes[i]!;
      if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
      if (geoContains(countries[i] as never, [lon, lat])) return countries[i]!.properties.iso3;
    }
    return null;
  };

  const features = (JSON.parse(fs.readFileSync(src, 'utf8')) as { features: NeFeature[] }).features;
  const by = new Map<string, { units: Pt[][][]; names: [string, string, number, number, number][] }>();
  let skipped = 0, moved = 0;
  for (const f of features) {
    const p = f.properties, g = f.geometry;
    if (!g) { skipped++; continue; }
    const lon = Number(p.longitude), lat = Number(p.latitude), own = String(p.adm0_a3);
    const code = CODE[own] ?? own;
    const iso = (Number.isFinite(lon) && Number.isFinite(lat) ? stateAt(lon, lat) : null) ?? (known.has(code) ? code : null);
    if (!iso) { skipped++; continue; }
    if (iso !== code) moved++;
    const rs = rings(g);
    let area = 0;
    for (const r of rs) { let s = 0; for (let i = 1; i < r.length; i++) s += r[i - 1]![0]! * r[i]![1]! - r[i]![0]! * r[i - 1]![1]!; area += Math.abs(s) / 2; }
    let rec = by.get(iso);
    if (!rec) by.set(iso, (rec = { units: [], names: [] }));
    rec.units.push(rs.map((r) => r.map((c): Pt => [q(c[0]!), q(c[1]!)])));
    const en = String(p.name_en ?? p.name ?? '').trim(), ar = shortAr(String(p.name_ar ?? ''));
    if (en && Number.isFinite(lon) && Number.isFinite(lat)) rec.names.push([ar, en, Math.round(lon * 100) / 100, Math.round(lat * 100) / 100, area]);
  }

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const states: Record<string, number> = {};
  let bytes = 0, nLines = 0, nNames = 0;
  for (const [iso, rec] of [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const lines = sharedLines(rec.units).map((l) => thin(l, TOL * PER)).filter((l) => l.length > 1);
    // a state of one division, or of islands that never touch, has no line to draw
    if (!lines.length) continue;
    const names = rec.names.sort((a, b) => b[4] - a[4] || (a[1] < b[1] ? -1 : 1)).map(([ar, en, lon, lat]) => [ar, en, lon, lat]);
    const text = JSON.stringify({ per: PER, lines: lines.map((l) => l.flatMap((p, i) => (i ? [p[0] - l[i - 1]![0], p[1] - l[i - 1]![1]] : p))), names }) + '\n';
    fs.writeFileSync(path.join(out, iso + '.json'), text);
    states[iso] = names.length;
    bytes += text.length; nLines += lines.length; nNames += names.length;
  }
  const index = {
    source: {
      name: 'Natural Earth, 1:10m Admin 1 – States, Provinces',
      url: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/',
      license: 'Public domain',
    },
    tolerance: TOL,
    counts: { states: Object.keys(states).length, divisions: nNames, lines: nLines },
    states,
  };
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index) + '\n');
  console.log(`admin1: ${index.counts.states} states, ${nNames} divisions, ${nLines} lines, ${(bytes / 1024).toFixed(0)} KB; ${moved} divisions placed by the atlas's map, ${skipped} left out`);
};
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
