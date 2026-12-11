#!/usr/bin/env python3
"""Builds public/data/ports/traffic.json and traffic-meta.json: the ports table of IMF PortWatch (the International
Monetary Fund with the University of Oxford), used with the IMF's permission as the owner reported it on 2026-12-11.
Not part of the site's build. Needs only Python's standard library.

  python3 scripts/build-portwatch.py --refresh       the monthly job: download, and rewrite the files when the data changed
  python3 scripts/build-portwatch.py --rows rows.json    build from rows saved before (a list of the table's records)

Where the data comes from: the table "PortWatch_ports_database" on the IMF's ArcGIS service (API), one record per
port. Only that table is read: the daily series are not downloaded.

What it keeps: every port with its PortWatch id, name, position, the country as the source writes it and its ISO
code, its UN/LOCODE, the yearly average number of ships calling (all, and by the source's five ship categories), its
three dominant traded industries, and its share of its country's maritime imports and exports. Every value is the
source's, and all of them are the source's ESTIMATES from ship tracking signals (AIS), not official statistics.

One thing is worked out here: which port of the World Port Index (ports.json, built by build-ports.py) is the same
place. A match is made only two ways and the file says which: the two sources give the same UN/LOCODE (and the ports
are within 100 km), or the ports are each other's nearest in the other source, in the same state, within 15 km. A
port with no such match has none; nothing is matched by name.

The refresh never guesses: it stops with exit code 3, writing nothing, when the service cannot be read, a field is
missing, an industry appears that this script does not know, or the number of ports moved by more than a third.
"""
import argparse, datetime, json, math, os, re, sys, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'ports')
API = 'https://services9.arcgis.com/weJ1QsnbMYJlCHdG/ArcGIS/rest/services/PortWatch_ports_database/FeatureServer/0/query'
# The source's ship categories, in the lens's order: the file's column, and the source's field.
SHIPS = [('total', 'vessel_count_total'), ('container', 'vessel_count_container'), ('dryBulk', 'vessel_count_dry_bulk'),
         ('general', 'vessel_count_general_cargo'), ('roro', 'vessel_count_RoRo'), ('tanker', 'vessel_count_tanker')]
# The source's thirteen industries (groups of HS sections), in its own order; the index of each is what the file stores.
INDUSTRIES = ['Animal & Animal Products', 'Vegetable Products', 'Prepared Foodstuffs & Beverages', 'Mineral Products',
              'Chemical & Allied Industries', 'Plastics, Rubber, Leather', 'Wood & Wood Products', 'Textiles & Footwear',
              'Stone & Glass', 'Metals', 'Machinery & Electrical Equipment', 'Vehicles & Equipment', 'Miscellaneous']
NEEDED = ['portid', 'portname', 'country', 'ISO3', 'lat', 'lon', 'industry_top1', 'industry_top2', 'industry_top3',
          'share_country_maritime_import', 'share_country_maritime_export', 'LOCODE'] + [f for _, f in SHIPS]
NEAR_KM, LOCODE_KM = 15, 100


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def download():
    rows, off = [], 0
    while True:
        q = urllib.parse.urlencode({'where': '1=1', 'outFields': '*', 'orderByFields': 'ObjectId', 'resultOffset': off,
                                    'resultRecordCount': 1000, 'returnGeometry': 'false', 'f': 'json'})
        try:
            req = urllib.request.Request(API + '?' + q, headers={'User-Agent': 'atlas-data-refresh'})
            with urllib.request.urlopen(req, timeout=180) as r: d = json.load(r)
        except Exception as e: raise Stop(f'PortWatch could not be read: {e}')
        if 'features' not in d: raise Stop(f'PortWatch did not answer with records: {str(d)[:200]}')
        got = [f['attributes'] for f in d['features']]
        rows += got; off += len(got)
        if not got or not d.get('exceededTransferLimit'): break
        if off > 50000: raise Stop('PortWatch returned far more records than a table of ports should hold')
    return rows


def km(a, b):
    """Great-circle distance between two [lon, lat] points."""
    (x1, y1), (x2, y2) = a, b
    p1, p2, dl = math.radians(y1), math.radians(y2), math.radians(x2 - x1)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 6371 * 2 * math.asin(min(1, math.sqrt(h)))


def index_ports():
    """The World Port Index as the atlas holds it: id, position, UN/LOCODE and the atlas's state of each port."""
    f = os.path.join(OUT, 'ports.json')
    if not os.path.exists(f): raise Stop('public/data/ports/ports.json is missing: run build-ports.py first')
    w = json.load(open(f, encoding='utf8'))
    return [{'id': w['id'][i], 'at': (w['x'][i] / 10000, w['y'][i] / 10000), 'lo': w['lo'][i].replace(' ', ''), 'iso': w['iso'][w['l'][i]]} for i in range(len(w['id']))]


def match(ports, wpi):
    """For each PortWatch port: (World Port Index id, basis, km) or None. Basis 0: same UN/LOCODE; 1: mutual nearest."""
    by_code = {}
    for p in wpi:
        if p['lo']: by_code.setdefault(p['lo'], []).append(p)
    out, taken = [None] * len(ports), set()
    for i, p in enumerate(ports):
        cands = [(km(p['at'], q['at']), q) for q in by_code.get(p['lo'].replace(' ', ''), [])] if p['lo'] else []
        cands = [c for c in cands if c[0] <= LOCODE_KM]
        if len(cands) == 1 and cands[0][1]['id'] not in taken:
            out[i] = (cands[0][1]['id'], 0, cands[0][0]); taken.add(cands[0][1]['id'])
    # mutual nearest within NEAR_KM, same state, among the ports still unmatched on both sides
    free_w = [q for q in wpi if q['id'] not in taken]
    free_p = [i for i in range(len(ports)) if out[i] is None]
    def nearest(at, pool, key):
        best = None
        for x in pool:
            o = key(x)
            if abs(o[1] - at[1]) > 0.3: continue
            d = km(at, o)
            if d <= NEAR_KM and (best is None or d < best[0]): best = (d, x)
        return best
    for i in free_p:
        p = ports[i]
        a = nearest(p['at'], [q for q in free_w if q['iso'] and q['iso'] == p['iso']], lambda q: q['at'])
        if not a: continue
        back = nearest(a[1]['at'], [j for j in free_p if ports[j]['iso'] == p['iso']], lambda j: ports[j]['at'])
        if back and back[1] == i: out[i] = (a[1]['id'], 1, a[0])
    return out


def assemble(rows):
    if not rows: raise Stop('PortWatch returned no ports')
    missing = [c for c in NEEDED if c not in rows[0]]
    if missing: raise Stop(f'the table\'s fields changed; missing: {missing}')
    def ident_key(r):
        m = re.fullmatch(r'([a-z]+)(\d+)', str(r['portid'] or ''))
        if not m: raise Stop(f'unexpected port id: {r["portid"]} {r["portname"]}')
        return (m.group(1) != 'port', m.group(1), int(m.group(2)))
    rows = sorted(rows, key=ident_key)
    ports, lands, seen = [], [], set()
    for r in rows:
        ident, name = str(r['portid'] or ''), (r['portname'] or '').strip()
        if not name: raise Stop(f'port {ident} has no name')
        if ident in seen: raise Stop(f'port {ident} is listed twice')
        seen.add(ident)
        lat, lon = r['lat'], r['lon']
        if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)) or not (-180 <= lon <= 180 and -90 <= lat <= 90): raise Stop(f'implausible position for {name}')
        land = ((r['country'] or '').strip(), (r['ISO3'] or '').strip())
        if not land[0] or len(land[1]) != 3: raise Stop(f'no country or ISO code for {name}')
        if land not in lands: lands.append(land)
        p = {'id': ident, 'n': name, 'at': (lon, lat), 'l': lands.index(land), 'iso': land[1], 'lo': (r['LOCODE'] or '').strip()}
        for key, field in SHIPS:
            v = r[field]
            if not isinstance(v, int) or v < 0: raise Stop(f'{field} of {name} is not a count: {v}')
            p[key] = v
        if p['total'] != sum(p[k] for k, _ in SHIPS[1:]): raise Stop(f'the total of {name} is not the sum of its ship categories')
        p['ind'] = []
        for k in ('industry_top1', 'industry_top2', 'industry_top3'):
            v = (r[k] or '').strip()
            if v and v not in INDUSTRIES: raise Stop(f'unknown industry "{v}" for {name}: add it to the script and to the lens')
            p['ind'].append(INDUSTRIES.index(v) if v else -1)
        for key, field in (('si', 'share_country_maritime_import'), ('se', 'share_country_maritime_export')):
            v = r[field]
            if v is None: p[key] = -1
            elif isinstance(v, (int, float)) and 0 <= v <= 100.0001: p[key] = round(v * 100)
            else: raise Stop(f'{field} of {name} is not a share: {v}')
        ports.append(p)
    wpi = index_ports()
    m = match(ports, wpi)
    data = {
        # the lists the columns point into: the source's country names with its ISO code for each, and its industries
        'lands': [l[0] for l in lands], 'iso': [l[1] for l in lands], 'industries': INDUSTRIES, 'ships': [k for k, _ in SHIPS],
        # one entry per port, column by column: positions in ten-thousandths of a degree; the yearly average number of
        # ships calling (all, then by category); the three dominant industries (-1: none given); the shares of the
        # country's maritime imports and exports in hundredths of a per cent (-1: none given); and the port of the
        # World Port Index matched to it ('' none), how (0 the same UN/LOCODE, 1 each other's nearest) and how far (km x 10)
        'id': [p['id'] for p in ports], 'n': [p['n'] for p in ports], 'lo': [p['lo'] for p in ports],
        'x': [round(p['at'][0] * 10000) for p in ports], 'y': [round(p['at'][1] * 10000) for p in ports], 'l': [p['l'] for p in ports],
        **{k: [p[k] for p in ports] for k, _ in SHIPS},
        'i1': [p['ind'][0] for p in ports], 'i2': [p['ind'][1] for p in ports], 'i3': [p['ind'][2] for p in ports],
        'si': [p['si'] for p in ports], 'se': [p['se'] for p in ports],
        'w': [x[0] if x else '' for x in m], 'wb': [x[1] if x else -1 for x in m], 'wk': [round(x[2] * 10) if x else -1 for x in m],
    }
    counts = {'ports': len(ports), 'lands': len(lands), 'matchedByLocode': sum(1 for x in m if x and x[1] == 0),
              'matchedByPosition': sum(1 for x in m if x and x[1] == 1), 'unmatched': sum(1 for x in m if not x),
              'callsTotal': sum(p['total'] for p in ports)}
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--rows')
    a = ap.parse_args()
    if not a.refresh and not a.rows: ap.error('give --refresh or --rows')
    rows = json.load(open(a.rows, encoding='utf8')) if a.rows else download()
    data, counts = assemble(rows)
    data_file, meta_file = os.path.join(OUT, 'traffic.json'), os.path.join(OUT, 'traffic-meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    before = held.get('counts', {}).get('ports')
    if a.refresh and before and not (before * 2 / 3 <= counts['ports'] <= before * 4 / 3):
        raise Stop(f'the number of ports moved from {before} to {counts["ports"]}: more than a third, look before publishing')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('PortWatch\'s ports table is unchanged: nothing to do.'); return
    os.makedirs(OUT, exist_ok=True)
    meta = {**held, 'retrieved': datetime.date.today().isoformat(), 'counts': counts}
    json.dump(data, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', counts)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
