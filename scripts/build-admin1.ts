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
//
// The areas of the divisions are written apart, for what shades a division (admin1/areas/<ISO3>.json; the Organized
// violence lens): `ids`, the source's own code of each division (adm1_code) in the order of the names, the `outer`
// edges that only one division has (coasts and the state's border, thinned more, OUTER_TOL: the map clips a shaded
// division to its own country shape, so these never show), and `rings`, each division's rings as lists of edges: n for
// lines[n], -1 - n for it backwards, and lines.length + n for outer[n]. A ring thinner than the tolerance is dropped.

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
/** Thinning tolerance of the edges only one division has (about 2 km). */
export const OUTER_TOL = 0.02;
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

export interface Topology {
  /** The edges two divisions share, cut where three or more meet. */
  lines: Pt[][];
  /** The edges only one division has. */
  outer: Pt[][];
  /** Each division's rings as edge numbers: n for lines[n], lines.length + n for outer[n], and -1 - n for edge n backwards. */
  rings: number[][][];
}

/**
 * The divisions of one state as edges stored once: every ring is cut where the divisions on its two sides change or
 * where another edge joins, and an edge two rings run along (in either direction) is the same edge.
 * `units` are the divisions' rings in whole-number points.
 */
export function topology(units: Pt[][][]): Topology {
  const key = (p: Pt) => p[0] + ',' + p[1];
  const edgeKey = (a: Pt, b: Pt) => { const ka = key(a), kb = key(b); return ka < kb ? ka + '|' + kb : kb + '|' + ka; };
  // every edge with the divisions on it, and for every point the edges that touch it
  const on = new Map<string, Set<number>>();
  const at = new Map<string, Set<string>>();
  const clean = units.map((unit) => unit.map((ring) => ring.filter((p, i) => !i || p[0] !== ring[i - 1]![0] || p[1] !== ring[i - 1]![1])).filter((ring) => ring.length >= 4));
  clean.forEach((unit, u) => {
    for (const ring of unit) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1]!, b = ring[i]!, k = edgeKey(a, b);
        let e = on.get(k);
        if (!e) on.set(k, (e = new Set()));
        e.add(u);
        for (const p of [a, b]) { const kp = key(p); let l = at.get(kp); if (!l) at.set(kp, (l = new Set())); l.add(k); }
      }
    }
  });
  const sig = (k: string) => [...on.get(k)!].sort((a, b) => a - b).join(',');
  // a junction: a point where more or fewer than two edges meet, or where the divisions on the two edges differ
  const junction = (p: Pt) => {
    const es = [...at.get(key(p))!];
    return es.length !== 2 || sig(es[0]!) !== sig(es[1]!);
  };
  const lines: Pt[][] = [], outer: Pt[][] = [];
  const index = new Map<string, number>(); // an edge's points as text → its number over lines and outer (outer: ~n)
  const arc = (pts: Pt[]): { shared: boolean; n: number; back: boolean } => {
    const shared = on.get(edgeKey(pts[0]!, pts[1]!))!.size > 1, list = shared ? lines : outer;
    const fwd = pts.map(key).join(' '), back = [...pts].reverse().map(key).join(' ');
    let n = index.get(fwd), rev = false;
    if (n === undefined) { n = index.get(back); rev = n !== undefined; }
    // a closed edge (a division wholly inside another) can start anywhere on the other ring: match it as a set of points
    if (n === undefined && key(pts[0]!) === key(pts.at(-1)!)) {
      const loop = [...pts.slice(1).map(key)].sort().join(' ');
      n = index.get('o ' + loop);
      if (n === undefined) index.set('o ' + loop, list.length);
    }
    if (n === undefined) { n = list.length; list.push(pts); index.set(fwd, n); }
    return { shared, n, back: rev };
  };
  const cut = clean.map((unit) => unit.map((ring) => {
    const body = ring.slice(0, -1), n = body.length;
    const start = body.findIndex(junction);
    const from = start < 0 ? 0 : start;
    const out: { shared: boolean; n: number; back: boolean }[] = [];
    let run: Pt[] = [body[from]!];
    for (let s = 1; s <= n; s++) {
      const p = body[(from + s) % n]!;
      run.push(p);
      if (s === n || junction(p)) { out.push(arc(run)); run = [p]; }
    }
    return out;
  }));
  return {
    lines, outer,
    rings: cut.map((unit) => unit.map((ring) => ring.map((a) => { const n = a.shared ? a.n : lines.length + a.n; return a.back ? -1 - n : n; }))),
  };
}

/** The borders the divisions of one state share with each other, as lines cut where three or more meet. */
export const sharedLines = (units: Pt[][][]): Pt[][] => topology(units).lines;

/** Whether a point (whole numbers) is inside rings (even-odd, so holes count out). */
export function inRings(rings: Pt[][], x: number, y: number): boolean {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i]!, [xj, yj] = r[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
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
  const by = new Map<string, { units: Pt[][][]; names: [string, string, number, number, number, string][] }>();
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
    const en = String(p.name_en ?? p.name ?? '').trim(), ar = shortAr(String(p.name_ar ?? '')), id = String(p.adm1_code ?? '');
    // a division without a name or a label point is left out whole, so the names and the areas stay in step
    if (!en || !id || !Number.isFinite(lon) || !Number.isFinite(lat)) { skipped++; continue; }
    rec.units.push(rs.map((r) => r.map((c): Pt => [q(c[0]!), q(c[1]!)])));
    rec.names.push([ar, en, Math.round(lon * 100) / 100, Math.round(lat * 100) / 100, area, id]);
  }

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'areas'), { recursive: true });
  const states: Record<string, number> = {};
  let bytes = 0, nLines = 0, nNames = 0;
  const delta = (l: Pt[]) => l.flatMap((p, i) => (i ? [p[0] - l[i - 1]![0], p[1] - l[i - 1]![1]] : p));
  let areaBytes = 0;
  for (const [iso, rec] of [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    // the largest division first; the units keep step with the names
    const order = rec.names.map((_, i) => i).sort((a, b) => rec.names[b]![4] - rec.names[a]![4] || (rec.names[a]![1] < rec.names[b]![1] ? -1 : 1));
    const names = order.map((i) => rec.names[i]!);
    if (new Set(names.map((n) => n[5])).size !== names.length) throw new Error(`${iso}: two divisions with the same code`);
    const T = topology(order.map((i) => rec.units[i]!));
    const lines = T.lines.map((l) => thin(l, TOL * PER)), outer = T.outer.map((l) => thin(l, OUTER_TOL * PER));
    // a state of one division, or of islands that never touch, has no line to draw
    if (!lines.length) continue;
    const text = JSON.stringify({ per: PER, lines: lines.map(delta), names: names.map(([ar, en, lon, lat]) => [ar, en, lon, lat]) }) + '\n';
    fs.writeFileSync(path.join(out, iso + '.json'), text);
    // the areas: a ring that thinning left with fewer than three corners is dropped
    const edge = (n: number) => { const m = n < 0 ? -1 - n : n; return m < lines.length ? lines[m]! : outer[m - lines.length]!; };
    const rings = T.rings.map((unit) => unit.filter((ring) => ring.reduce((a, n) => a + edge(n).length - 1, 0) >= 3));
    const areas = JSON.stringify({ per: PER, ids: names.map((n) => n[5]), outer: outer.map(delta), rings }) + '\n';
    fs.writeFileSync(path.join(out, 'areas', iso + '.json'), areas);
    states[iso] = names.length;
    bytes += text.length; areaBytes += areas.length; nLines += lines.length; nNames += names.length;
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
  console.log(`admin1: ${index.counts.states} states, ${nNames} divisions, ${nLines} lines, ${(bytes / 1024).toFixed(0)} KB and ${(areaBytes / 1024).toFixed(0)} KB of areas; ${moved} divisions placed by the atlas's map, ${skipped} left out`);
};
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
