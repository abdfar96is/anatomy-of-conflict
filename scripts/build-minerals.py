#!/usr/bin/env python3
"""Builds public/data/minerals/minerals.json and meta.json: who mines the critical minerals, from the US Geological
Survey's Mineral Commodity Summaries (MCS) data release on ScienceBase. Licence: the data release is marked CC0-1.0
(public domain dedication), as its ScienceBase item states. Not part of the site's build. Needs only Python's standard
library.

  python3 scripts/build-minerals.py --refresh       the yearly job: find the newest MCS data release, rewrite when it changed
  python3 scripts/build-minerals.py --saved DIR     build from files saved before in DIR: item.json (the ScienceBase
                                                    item), data.csv (MCS<year>_Commodities_Data.csv) and controls.csv
                                                    (MCS<year>_T4_Country_Export_Control.csv)

What it keeps, for a fixed list of minerals (MINERALS below), exactly as USGS gives them (nothing estimated, filled or
carried forward):
  - per state, mine (or primary) production for the two years the edition covers, and reserves where USGS gives them;
  - the world total of each year and of reserves, with USGS's note on what the total leaves out;
  - USGS's codes where it has no figure: W (withheld to protect company data), NA (not available), "-" (USGS's dash:
    zero), "small", and ">N" (more than N), all as strings; a figure is a plain number in USGS's unit;
  - "Other countries" as `other`, never split between states;
  - the table of export bans and export licensing that states placed on minerals (table T4 of the edition).
A state's share of world production is worked out by the site (state / world total), never stored.

The refresh never guesses: it stops with exit code 3, writing nothing, when ScienceBase cannot be read, the newest
release has no commodities file or no export-control table, a mineral of the list is missing, a country name is not in
ISO below (add it by hand), a value is neither a number nor one of USGS's codes, a state has two rows for one figure, or
a world total is missing.
"""
import argparse, csv, datetime, io, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'minerals')
SB = 'https://www.sciencebase.gov/catalog/'

# The minerals the lens shows: the atlas's id, USGS's commodity name, the production line ("Statistics_detail" without
# ", rounded" / ": rounded") and the commodity whose reserves are given (platinum and palladium: all platinum-group
# metals together; gallium: none, USGS gives capacity instead).
MINERALS = [
    ('lithium', 'Lithium', 'Mine production', 'Lithium'),
    ('cobalt', 'Cobalt', 'Mine production', 'Cobalt'),
    ('rare-earths', 'Rare Earths', 'Mine production', 'Rare Earths'),
    ('graphite', 'Graphite (Natural)', 'Mine production', 'Graphite (Natural)'),
    ('nickel', 'Nickel', 'Mine production', 'Nickel'),
    ('copper', 'Copper', 'Mine production', 'Copper'),
    ('manganese', 'Manganese', 'Mine production', 'Manganese'),
    ('chromium', 'Chromium', 'Mine production', 'Chromium'),
    ('platinum', 'Platinum', 'Mine production: Platinum', 'Platinum-Group Metals'),
    ('palladium', 'Palladium', 'Mine production: Palladium', 'Platinum-Group Metals'),
    ('tungsten', 'Tungsten', 'Mine production', 'Tungsten'),
    ('bauxite', 'Bauxite', 'Bauxite, mine production', 'Bauxite'),
    ('gallium', 'Gallium', 'Primary production', None),
    ('antimony', 'Antimony', 'Mine production', 'Antimony'),
    ('tantalum', 'Tantalum', 'Mine production', 'Tantalum'),
    ('niobium', 'Niobium (Columbium)', 'Mine production', 'Niobium (Columbium)'),
    ('vanadium', 'Vanadium', 'Mine production', 'Vanadium'),
    ('tin', 'Tin', 'Mine production', 'Tin'),
]

# USGS's country names → the atlas's codes. A name missing here stops the build: add it by hand.
ISO = {
    'Afghanistan': 'AFG', 'Albania': 'ALB', 'Algeria': 'DZA', 'Angola': 'AGO', 'Argentina': 'ARG', 'Armenia': 'ARM',
    'Australia': 'AUS', 'Austria': 'AUT', 'Azerbaijan': 'AZE', 'Belgium': 'BEL', 'Bolivia': 'BOL', 'Botswana': 'BWA',
    'Brazil': 'BRA', 'Bulgaria': 'BGR', 'Burma': 'MMR', 'Burundi': 'BDI', 'Canada': 'CAN', 'Chile': 'CHL', 'China': 'CHN',
    'Colombia': 'COL', 'Congo (Brazzaville)': 'COG', 'Congo (Kinshasa)': 'COD', 'Côte d’Ivoire': 'CIV',
    "Côte d'Ivoire": 'CIV', 'Cuba': 'CUB', 'Dominican Republic': 'DOM', 'Ecuador': 'ECU', 'Egypt': 'EGY', 'Eritrea': 'ERI',
    'Ethiopia': 'ETH', 'Finland': 'FIN', 'France': 'FRA', 'Gabon': 'GAB', 'Georgia': 'GEO', 'Germany': 'DEU',
    'Ghana': 'GHA', 'Greece': 'GRC', 'Greenland': 'GRL', 'Guatemala': 'GTM', 'Guinea': 'GIN', 'Guyana': 'GUY',
    'Honduras': 'HND', 'Hungary': 'HUN', 'India': 'IND', 'Indonesia': 'IDN', 'Iran': 'IRN', 'Ireland': 'IRL',
    'Italy': 'ITA', 'Jamaica': 'JAM', 'Japan': 'JPN', 'Jordan': 'JOR', 'Kazakhstan': 'KAZ', 'Kenya': 'KEN',
    'Korea, North': 'PRK', 'Korea, Republic of': 'KOR', 'Kyrgyzstan': 'KGZ', 'Laos': 'LAO', 'Madagascar': 'MDG',
    'Malawi': 'MWI', 'Malaysia': 'MYS', 'Mali': 'MLI', 'Mauritania': 'MRT', 'Mexico': 'MEX', 'Mongolia': 'MNG',
    'Morocco': 'MAR', 'Mozambique': 'MOZ', 'Namibia': 'NAM', 'New Caledonia': 'NCL', 'Niger': 'NER', 'Nigeria': 'NGA',
    'North Macedonia': 'MKD', 'Norway': 'NOR', 'Oman': 'OMN', 'Pakistan': 'PAK', 'Panama': 'PAN',
    'Papua New Guinea': 'PNG', 'Peru': 'PER', 'Philippines': 'PHL', 'Poland': 'POL', 'Portugal': 'PRT', 'Russia': 'RUS',
    'Rwanda': 'RWA', 'Saudi Arabia': 'SAU', 'Serbia': 'SRB', 'Sierra Leone': 'SLE', 'Slovakia': 'SVK',
    'South Africa': 'ZAF', 'Spain': 'ESP', 'Sri Lanka': 'LKA', 'Sweden': 'SWE', 'Tajikistan': 'TJK', 'Tanzania': 'TZA',
    'Thailand': 'THA', 'Turkey': 'TUR', 'Türkiye': 'TUR', 'Uganda': 'UGA', 'Ukraine': 'UKR',
    'United Arab Emirates': 'ARE', 'United Kingdom': 'GBR', 'United States': 'USA', 'Uzbekistan': 'UZB',
    'Venezuela': 'VEN', 'Vietnam': 'VNM', 'Zambia': 'ZMB', 'Zimbabwe': 'ZWE',
}
OTHER, WORLD = 'Other countries', 'World total'
CODES = {'W': 'W', 'NA': 'NA', '—': '-', '–': '-', '-': '-', 's': 'small', 'Small': 'small'}


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(url, binary=False):
    """ScienceBase answers slowly and now and then with a 502: three tries, a minute apart."""
    err = None
    for attempt in range(3):
        if attempt: time.sleep(60)
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
            with urllib.request.urlopen(req, timeout=300) as r: b = r.read()
            return b if binary else b.decode('utf8')
        except Exception as e: err = e
    raise Stop(f'ScienceBase could not be read ({url}): {err}')


def newest_release(today):
    """The newest "Mineral Commodity Summaries <year> Data Release" item on ScienceBase (the whole edition, not the
    per-commodity releases): (item, year)."""
    q = urllib.parse.quote('Mineral Commodity Summaries Data Release')
    found = json.loads(fetch(f'{SB}items?q={q}&format=json&max=200&fields=title'))
    best = None
    for it in found.get('items', []):
        m = re.fullmatch(r'Mineral Commodity Summaries (\d{4}) Data Release', (it.get('title') or '').strip())
        if m and int(m.group(1)) <= today.year + 1 and (best is None or int(m.group(1)) > best[1]): best = (it['id'], int(m.group(1)))
    if not best: raise Stop('no Mineral Commodity Summaries data release found on ScienceBase')
    return json.loads(fetch(f'{SB}item/{best[0]}?format=json')), best[1]


def file_of(item, pattern):
    hits = [f for f in item.get('files', []) if re.fullmatch(pattern, f.get('name', ''))]
    if len(hits) != 1: raise Stop(f'the release has {len(hits)} files named like {pattern}')
    return hits[0]['url']


def decode(b):
    """USGS saves the CSV in Windows-1252 (sometimes UTF-8 with a byte-order mark)."""
    try: return b.decode('utf-8-sig')
    except UnicodeDecodeError: return b.decode('cp1252')


def value(v, where):
    """A figure as a number, or USGS's code for no figure (kept as a string)."""
    v = (v or '').strip()
    if v in CODES: return CODES[v]
    m = re.fullmatch(r'>\s*([\d,]+(?:\.\d+)?)', v)
    if m: return '>' + m.group(1).replace(',', '')
    if re.fullmatch(r'[\d,]+(?:\.\d+)?', v):
        n = float(v.replace(',', ''))
        return int(n) if n.is_integer() else n
    raise Stop(f'{where}: not a number nor a USGS code: {v!r}')


def basis(other_notes):
    """"(Data in metric tons, lithium content, unless otherwise specified)" -> "metric tons, lithium content"."""
    m = re.search(r'\(Data in (.+?),? unless otherwise specified\)', other_notes or '')
    return m.group(1).strip() if m else None


def clean_note(n):
    """USGS's note on a world total, without the boilerplate "Estimated." and the reserves appendix pointer."""
    parts = [p.strip() for p in (n or '').split(' -- ')]
    parts = [p for p in parts if p and p != 'Estimated.' and not p.startswith('See Appendix C')]
    return ' '.join(parts) or None


def assemble(rows, controls, edition):
    world_rows = [r for r in rows if (r.get('Section') or '').startswith('World')]
    years = sorted({int(r['Year']) for r in world_rows if r['Statistics'] == 'Production' and r['Year'].isdigit()})
    if len(years) < 2: raise Stop(f'the edition gives production for {years}, not two years')
    prev, last = years[-2], years[-1]
    names, minerals = {}, []
    for mid, commodity, line, res_of in MINERALS:
        mine = [r for r in world_rows if r['Commodity'].strip() == commodity and r['Statistics'] == 'Production']
        if not mine: raise Stop(f'{commodity}: no world production in the release')
        prod, world, wnote, crit, unit, bas = {}, {}, None, None, None, None
        for r in mine:
            d = r['Statistics_detail'].strip()
            rounded = re.sub(r'(:|,) rounded$', '', d)
            if rounded != d:
                if rounded != line: continue
                world[int(r['Year'])] = value(r['Value'], f'{commodity} world {r["Year"]}')
                if int(r['Year']) == last: wnote = clean_note(r['Notes'])
                continue
            if d != line: continue
            c = r['Country'].strip()
            y = int(r['Year'])
            if c == WORLD: raise Stop(f'{commodity}: a world row that is not the rounded total')
            iso = 'other' if c == OTHER else ISO.get(c)
            if iso is None: raise Stop(f'unknown country "{c}": add it to ISO in scripts/build-minerals.py')
            if iso != 'other': names[iso] = c
            key = (iso, y)
            if key in prod: raise Stop(f'{commodity}: {c} has two production rows for {y}')
            prod[key] = (value(r['Value'], f'{commodity} {c} {y}'), (r['Notes'] or '').startswith('Estimated'))
            unit, bas, crit = r['Unit'].strip(), basis(r['Other notes']), r.get('Is critical mineral 2025', '').strip()
        if not prod: raise Stop(f'{commodity}: no production line "{line}"')
        for y in (prev, last):
            if not isinstance(world.get(y), (int, float)): raise Stop(f'{commodity}: no world total for {y}')

        res, rworld, rmeta = {}, None, None
        if res_of:
            rr = [r for r in world_rows if r['Commodity'].strip() == res_of and r['Statistics'] == 'Reserves']
            if not rr: raise Stop(f'{res_of}: no reserves in the release')
            ry = max(int(r['Year']) for r in rr)
            rr = [r for r in rr if int(r['Year']) == ry]
            details = {re.sub(r'(:|,) rounded$', '', r['Statistics_detail'].strip()) for r in rr}
            if len(details) != 1: raise Stop(f'{res_of}: reserves given as {sorted(details)}, not one line')
            for r in rr:
                c = r['Country'].strip()
                if c == WORLD: rworld = value(r['Value'], f'{res_of} reserves world'); continue
                iso = 'other' if c == OTHER else ISO.get(c)
                if iso is None: raise Stop(f'unknown country "{c}": add it to ISO in scripts/build-minerals.py')
                if iso != 'other': names[iso] = c
                if iso in res: raise Stop(f'{res_of}: {c} has two reserve rows')
                res[iso] = value(r['Value'], f'{res_of} reserves {c}')
            rmeta = {'of': res_of, 'line': details.pop(), 'year': ry, 'unit': rr[0]['Unit'].strip(),
                     'basis': basis(rr[0]['Other notes']), 'world': rworld}

        isos = sorted({k[0] for k in prod} | set(res), key=lambda i: (i == 'other', i))
        out_rows = []
        for i in isos:
            p0, p1 = prod.get((i, prev), (None, False)), prod.get((i, last), (None, False))
            out_rows.append([i, p0[0], p1[0], res.get(i) if res_of else None, 1 if p1[1] else 0])
        minerals.append({
            'id': mid, 'usgs': commodity, 'line': line, 'unit': unit, 'basis': bas, 'critical': crit == 'Yes',
            'world': [world[prev], world[last]], 'worldNote': wnote, 'reserves': rmeta,
            # per state (or "other"): [code, production in the earlier year, in the newer year, reserves, 1 when the
            # newer year's figure is USGS's estimate]
            'rows': out_rows,
        })

    ctl = []
    for r in controls:
        c = (r.get('Country') or '').strip()
        if not c: continue
        iso = ISO.get(c)
        if iso is None: raise Stop(f'unknown country "{c}" in the export-control table: add it to ISO')
        names[iso] = c
        typ, text = re.sub(r'\s+', ' ', r.get('Control_Type') or '').strip(), re.sub(r'\s+', ' ', r.get('Commodity_Year') or '').strip()
        if not typ or not text: raise Stop(f'export-control row for {c} without a type or text')
        ctl.append({'iso': iso, 'type': typ, 'text': text, 'url': (r.get('Data_source') or '').strip() or None})
    if not ctl: raise Stop('the export-control table is empty')
    ctl_note = next((r.get('Notes').strip() for r in controls if (r.get('Notes') or '').strip()), None)
    ctl.sort(key=lambda x: (x['iso'], x['type']))
    data = {'edition': edition, 'years': [prev, last], 'minerals': minerals,
            'controls': ctl, 'controlsNote': ctl_note, 'names': dict(sorted(names.items()))}
    counts = {'edition': edition, 'year': last, 'minerals': len(minerals),
              'states': len({r[0] for m in minerals for r in m['rows'] if r[0] != 'other'}), 'controls': len(ctl)}
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--saved')
    a = ap.parse_args()
    if not a.refresh and not a.saved: ap.error('give --refresh or --saved DIR')
    today = datetime.date.today()
    if a.saved:
        item = json.load(open(os.path.join(a.saved, 'item.json'), encoding='utf8'))
        data_b, ctl_b = open(os.path.join(a.saved, 'data.csv'), 'rb').read(), open(os.path.join(a.saved, 'controls.csv'), 'rb').read()
        m = re.search(r'Mineral Commodity Summaries (\d{4}) Data Release', item.get('title', ''))
        if not m: raise Stop('item.json is not an MCS data release')
        edition = int(m.group(1))
    else:
        item, edition = newest_release(today)
        data_b = fetch(file_of(item, rf'MCS{edition}_Commodities_Data\.csv'), binary=True)
        ctl_b = fetch(file_of(item, rf'MCS{edition}_T4_Country_Export_Control\.csv'), binary=True)
    rights = item.get('rights') or ''
    if 'CC0' not in rights and 'public domain' not in rights.lower():
        raise Stop(f'the release no longer says it is public domain: {rights[:200]!r}')
    rows = list(csv.DictReader(io.StringIO(decode(data_b))))
    controls = list(csv.DictReader(io.StringIO(decode(ctl_b))))
    data, counts = assemble(rows, controls, edition)
    data_file, meta_file = os.path.join(OUT, 'minerals.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    if held.get('counts', {}).get('edition', 0) > edition:
        raise Stop(f'the newest release found ({edition}) is older than the one the site holds ({held["counts"]["edition"]})')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('USGS\'s mineral figures are unchanged: nothing to do.'); return
    os.makedirs(OUT, exist_ok=True)
    doi = next((i.get('key') for i in item.get('identifiers', []) if (i.get('type') or '').upper() == 'DOI'), None)
    src = {**held.get('source', {}),
           'release': item.get('title'), 'item': f'{SB}item/{item.get("id")}',
           'citation': item.get('citation'), 'rights': rights.strip(),
           **({'doi': 'https://doi.org/' + doi.removeprefix('doi:')} if doi else {})}
    meta = {**held, 'source': src, 'retrieved': today.isoformat(), 'counts': counts}
    json.dump(data, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', counts)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
