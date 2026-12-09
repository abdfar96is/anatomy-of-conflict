#!/usr/bin/env python3
"""Builds public/data/milsites/sites.json and meta.json: the NAMED military land-use areas of OpenStreetMap, as
distributed by the Overture Maps Foundation (base theme, land_use, subtype "military"; ODbL 1.0). Not part of the
site's build. Needs duckdb (a helper of this script, not a dependency of the site): pip install duckdb==2.0.1 (the version it was tested with).

  python3 scripts/build-milsites.py --refresh             the monthly job: rebuild when Overture has a newer release
  python3 scripts/build-milsites.py --release 2026-11-18.0     build one release (about ten minutes: 19 GB are scanned)
  python3 scripts/build-milsites.py --rows rows.parquet --release 2026-11-18.0     rebuild from rows extracted before

What it keeps, and nothing else: every area with subtype "military" that carries a name, with its OpenStreetMap
identity, its name as mapped, a point inside it, its area and its class. Classes that mark a feature and not a site
(trench, obstacle_course, nuclear_explosion_site) are left out. The source's classes are folded into seven (CLASSES);
a class this script does not know goes to "other". Unnamed areas and areas under one hectare are left out and
counted in the meta file.

One thing is worked out here: the state each site lies in, by its point against the atlas's own country outlines
(public/data/geo/countries.json). It says where the site is, NOT who operates it: OpenStreetMap has no reliable
field for the operating state. The outlines are simplified, so a site just off its coast is given the one state
found within about 20 km of it, and none where two states are that near or none is.

The refresh never guesses: it stops with exit code 3, writing nothing, when the release list cannot be read, the
query fails, or the number of sites moved by more than a third against the file it would replace.
"""
import argparse, datetime, json, os, re, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'milsites')
STAC = 'https://stac.overturemaps.org/catalog.json'
S3 = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
# The lens's classes, in key order, and the source classes folded into each; anything else is "other".
CLASSES = ['base', 'airfield', 'naval', 'barracks', 'range', 'training', 'other']
FOLD = {'base': 'base', 'airfield': 'airfield', 'naval_base': 'naval', 'barracks': 'barracks', 'range': 'range',
        'danger_area': 'range', 'training_area': 'training'}
SKIP = {'trench', 'obstacle_course', 'nuclear_explosion_site'}
# Areas smaller than this (one hectare) are left out: single buildings and posts, invisible on a world map.
MIN_KM2 = 0.01


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def extract(release, cache):
    """Every military land-use area of a release, as rows (name may be null), saved to a parquet file."""
    import duckdb
    xml = get(S3 + f'?list-type=2&prefix=release/{release}/theme=base/type=land_use/').decode()
    urls = [S3 + k for k in re.findall(r'<Key>([^<]+\.parquet)</Key>', xml)]
    if not urls: raise Stop(f'no land_use files listed for release {release}')
    con = duckdb.connect(config={'memory_limit': '3GB', 'temp_directory': cache + '.tmp'})
    con.execute('INSTALL httpfs; INSTALL spatial; LOAD httpfs; LOAD spatial; SET enable_progress_bar=false; SET geometry_always_xy=true;')
    con.execute("""CREATE TABLE mil AS SELECT names.primary AS name, class, sources[1].record_id AS rec, sources[1].dataset AS ds,
      ST_X(ST_PointOnSurface(geometry)) AS lon, ST_Y(ST_PointOnSurface(geometry)) AS lat, ST_Area_Spheroid(geometry) AS area
      FROM read_parquet(?) WHERE subtype = 'military'""", [urls])
    con.execute(f"COPY mil TO '{cache}' (FORMAT parquet)")
    return cache


class Outlines:
    """The atlas's country outlines, for "which state does this point lie in" (ray casting, with a bounding-box grid)."""
    def __init__(self):
        geo = json.load(open(os.path.join(ROOT, 'public', 'data', 'geo', 'countries.json'), encoding='utf8'))
        self.polys = []
        for f in geo['features']:
            g = f['geometry']
            for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
                xs = [p[0] for p in poly[0]]; ys = [p[1] for p in poly[0]]
                self.polys.append((min(xs), min(ys), max(xs), max(ys), poly, f['properties']['iso3']))
        self.grid = {}
        for i, (x0, y0, x1, y1, _, _) in enumerate(self.polys):
            for gx in range(int(x0 // 5), int(x1 // 5) + 1):
                for gy in range(int(y0 // 5), int(y1 // 5) + 1): self.grid.setdefault((gx, gy), []).append(i)

    @staticmethod
    def inside(ring, x, y):
        hit, j = False, len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i][0], ring[i][1]; xj, yj = ring[j][0], ring[j][1]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: hit = not hit
            j = i
        return hit

    def state(self, x, y):
        hit = self.exact(x, y)
        if hit: return hit
        # The outlines are simplified, so a site on the coast can fall just outside its state. Look a short way around
        # it (up to 0.2 degrees, about 20 km): a state is taken only when every outline found at that distance is the
        # same one; where two states are that near, the site keeps no state.
        for d in (0.05, 0.1, 0.2):
            found = {self.exact(x + dx * d, y + dy * d) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy} - {None}
            if len(found) == 1: return found.pop()
            if found: return None
        return None

    def exact(self, x, y):
        for i in self.grid.get((int(x // 5), int(y // 5)), []):
            x0, y0, x1, y1, poly, iso = self.polys[i]
            if x0 <= x <= x1 and y0 <= y <= y1 and self.inside(poly[0], x, y) and not any(self.inside(h, x, y) for h in poly[1:]): return iso
        return None


def assemble(rows_file, release):
    import duckdb
    rows = duckdb.connect().execute(f"SELECT name, class, rec, ds, lon, lat, area FROM '{rows_file}'").fetchall()
    out, seen, unnamed, skipped, small, by_class = [], set(), 0, 0, 0, {}
    outlines = Outlines()
    for name, cls, rec, ds, lon, lat, area in rows:
        if cls in SKIP: skipped += 1; continue
        name = re.sub(r'\s+', ' ', name or '').strip()
        if not name: unnamed += 1; continue
        m = re.fullmatch(r'([nwr])(\d+)@\d+', rec or '')
        if ds != 'OpenStreetMap' or not m: raise Stop(f'a row is not an OpenStreetMap object: {ds} {rec}')
        ident = m[1] + m[2]
        if ident in seen: raise Stop(f'OpenStreetMap object listed twice: {ident}')
        seen.add(ident)
        if area / 1e6 < MIN_KM2: small += 1; continue
        if not (-180 <= lon <= 180 and -90 <= lat <= 90): raise Stop(f'implausible point for {ident}')
        k = FOLD.get(cls, 'other')
        by_class[k] = by_class.get(k, 0) + 1
        out.append((ident, name, round(lon, 3), round(lat, 3), k, max(0.0, area) / 1e6, outlines.state(lon, lat)))
    out.sort(key=lambda r: (r[0][0], int(r[0][1:])))
    isos = sorted({r[6] for r in out if r[6]})
    data = {
        'release': release, 'classes': CLASSES, 'iso': isos,
        # one entry per site, column by column: OpenStreetMap id (n/w/r + number), name as mapped, longitude and
        # latitude in thousandths of a degree, class index, area in hundredths of a square kilometre, state index (-1: none)
        'id': [r[0] for r in out], 'n': [r[1] for r in out], 'x': [round(r[2] * 1000) for r in out], 'y': [round(r[3] * 1000) for r in out],
        't': [CLASSES.index(r[4]) for r in out], 'a': [round(r[5] * 100) for r in out], 'c': [isos.index(r[6]) if r[6] else -1 for r in out],
    }
    counts = {'sites': len(out), 'states': len(isos), 'noState': sum(1 for r in out if not r[6]), 'unnamedLeftOut': unnamed, 'featureClassesLeftOut': skipped, 'underOneHectareLeftOut': small,
              'byClass': {k: by_class.get(k, 0) for k in CLASSES}}
    return data, counts


def write(data, counts, release):
    os.makedirs(OUT, exist_ok=True)
    meta_file = os.path.join(OUT, 'meta.json')
    old = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    meta = {**old, 'release': release, 'retrieved': datetime.date.today().isoformat(), 'counts': counts}
    json.dump(data, open(os.path.join(OUT, 'sites.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', release, counts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--release'); ap.add_argument('--rows')
    ap.add_argument('--cache', default=os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), 'milsites-rows.parquet'))
    a = ap.parse_args()
    meta_file = os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    release = a.release
    if a.refresh:
        try: release = json.loads(get(STAC))['latest']
        except Exception as e: raise Stop(f'Overture\'s release catalogue could not be read: {e}')
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+', release or ''): raise Stop(f'unexpected release name: {release}')
        if release <= held.get('release', ''): print(f'Overture release {release} is the one the atlas holds: nothing to do.'); return
        print(f'Overture {release} is published (the atlas holds {held.get("release")}): rebuilding.')
    if not release: ap.error('give --refresh or --release')
    try: rows = a.rows or extract(release, a.cache)
    except Stop: raise
    except Exception as e: raise Stop(f'the query of release {release} failed: {e}')
    data, counts = assemble(rows, release)
    before = held.get('counts', {}).get('sites')
    if a.refresh and before and not (before * 2 / 3 <= counts['sites'] <= before * 4 / 3):
        raise Stop(f'the number of sites moved from {before} to {counts["sites"]}: more than a third, look before publishing')
    write(data, counts, release)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
