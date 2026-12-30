#!/usr/bin/env python3
"""Builds public/data/chokepoints/transits.json and meta.json: daily ship transits through the atlas's chokepoints, from
IMF PortWatch's "Daily Chokepoints Data" (ship positions from AIS, processed by the IMF and the University of Oxford),
used with the IMF's permission as the atlas's owner reported (see the dataset imf-portwatch). Not part of the site's
build. Needs only Python's standard library.

  python3 scripts/build-transits.py --refresh             the monthly job: download, rewrite when the data changed
  python3 scripts/build-transits.py --csv FILE            build from the CSV saved before

The data comes from the dataset's cached CSV file on ArcGIS Hub, not from the live query service, whose shared quota is
often used up by other readers (HTTP 429). What it keeps, per chokepoint of the atlas that PortWatch covers:
  - the newest day in the file, and the average transits a day (all ships, and tankers) over the seven days to it;
  - the same averages over 2019-2023, the reference the site compares with (a long-run average, not a forecast);
  - the average transits a day for every month since January 2019 (a month counts only when all its days are in).
Every average is worked out here from the source's daily counts and rounded to one decimal; the counts themselves are
the source's estimates. Every chokepoint PortWatch tracks (28) is in the mapping. The Middle Corridor (Trans-Caspian) has no PortWatch counterpart and stays out; the Danish
Straits are matched to PortWatch's Oresund Strait only (the Great Belt is not counted).

The refresh never guesses: it stops with exit code 3, writing nothing, when the file cannot be read, a column is
missing, a count is not a non-negative whole number, a chokepoint of the mapping is missing, or its newest day is more
than 45 days old.
"""
import argparse, csv, datetime, io, json, os, sys, urllib.request
from collections import defaultdict

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'chokepoints')
ITEM = '3da2b9ca97684916b75c4013f95d18ab'
CSV_URL = f'https://hub.arcgis.com/api/v3/datasets/{ITEM}_0/downloads/data?format=csv&spatialRefId=4326&where=1%3D1'
# the atlas's chokepoint id -> PortWatch's id and name
MAP = {
    'hormuz': ('chokepoint6', 'Strait of Hormuz'),
    'bab-al-mandab': ('chokepoint4', 'Bab el-Mandeb Strait'),
    'suez': ('chokepoint1', 'Suez Canal'),
    'malacca': ('chokepoint5', 'Malacca Strait'),
    'taiwan-strait': ('chokepoint11', 'Taiwan Strait'),
    'bosphorus': ('chokepoint3', 'Bosporus Strait'),
    'panama': ('chokepoint2', 'Panama Canal'),
    'danish-straits': ('chokepoint10', 'Oresund Strait'),
    'gibraltar': ('chokepoint8', 'Gibraltar Strait'),
    'cape-of-good-hope': ('chokepoint7', 'Cape of Good Hope'),
    # the rest of PortWatch's 28 chokepoints, added 2026-12-30: with these the atlas carries every one the source tracks
    'lombok': ('chokepoint15', 'Lombok Strait'),
    'sunda': ('chokepoint19', 'Sunda Strait'),
    'makassar': ('chokepoint20', 'Makassar Strait'),
    'ombai': ('chokepoint16', 'Ombai Strait'),
    'torres': ('chokepoint18', 'Torres Strait'),
    'balabac': ('chokepoint25', 'Balabac Strait'),
    'mindoro': ('chokepoint27', 'Mindoro Strait'),
    'luzon': ('chokepoint14', 'Luzon Strait'),
    'korea-strait': ('chokepoint12', 'Korea Strait'),
    'tsugaru': ('chokepoint13', 'Tsugaru Strait'),
    'bohai': ('chokepoint17', 'Bohai Strait'),
    'dover': ('chokepoint9', 'Dover Strait'),
    'kerch': ('chokepoint28', 'Kerch Strait'),
    'magellan': ('chokepoint21', 'Magellan Strait'),
    'yucatan': ('chokepoint22', 'Yucatan Channel'),
    'windward': ('chokepoint23', 'Windward Passage'),
    'mona': ('chokepoint24', 'Mona Passage'),
    'bering': ('chokepoint26', 'Bering Strait'),
}
BASE = (2019, 2023)
COLS = ('date', 'portid', 'portname', 'n_total', 'n_tanker')


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def download():
    try:
        req = urllib.request.Request(CSV_URL, headers={'User-Agent': 'atlas-data-refresh'})
        with urllib.request.urlopen(req, timeout=300) as r: return r.read().decode('utf-8-sig')
    except Exception as e: raise Stop(f'the PortWatch file could not be read: {e}')


def avg(xs):
    return round(sum(xs) / len(xs), 1) if xs else None


def assemble(text, today):
    rows = csv.DictReader(io.StringIO(text))
    if not rows.fieldnames or any(c not in rows.fieldnames for c in COLS): raise Stop(f'a column is missing: {rows.fieldnames}')
    days = defaultdict(dict)  # portid -> date -> (total, tanker)
    for r in rows:
        try: d = datetime.datetime.strptime(r['date'][:10], '%Y/%m/%d').date()
        except ValueError: raise Stop(f'not a date: {r["date"]!r}')
        try: tot, tank = int(r['n_total']), int(r['n_tanker'])
        except ValueError: raise Stop(f'{r["portid"]} {d}: not a whole number: {r["n_total"]!r} {r["n_tanker"]!r}')
        if tot < 0 or tank < 0 or tank > tot: raise Stop(f'{r["portid"]} {d}: counts that do not hold: {tot} {tank}')
        days[r['portid']][d] = (tot, tank)
    mapped = [days[pid] for pid, _ in MAP.values() if days.get(pid)]
    if not mapped: raise Stop('none of the chokepoints is in the file')
    first, end = min(min(D) for D in mapped), max(max(D) for D in mapped)
    months, y, m = [], first.year, first.month
    while (y, m) <= (end.year, end.month):
        months.append((y, m)); y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    out = {}
    for atlas_id, (pid, pname) in MAP.items():
        D = days.get(pid)
        if not D: raise Stop(f'{pname} ({pid}) is not in the file')
        last = max(D)
        if (today - last).days > 45: raise Stop(f'{pname}: the newest day is {last}, more than 45 days old')
        week = [D[d] for d in (last - datetime.timedelta(days=i) for i in range(7)) if d in D]
        base = [v for d, v in D.items() if BASE[0] <= d.year <= BASE[1]]
        by_month = defaultdict(list)
        for d, v in D.items(): by_month[(d.year, d.month)].append(v)
        def month_avg(k, i):
            y, m = k
            n_days = ((datetime.date(y + (m == 12), m % 12 + 1, 1)) - datetime.date(y, m, 1)).days
            vs = by_month.get(k, [])
            return avg([v[i] for v in vs]) if len(vs) == n_days else None
        out[atlas_id] = {
            'pw': pid, 'pwName': pname, 'last': last.isoformat(),
            'week': [avg([v[0] for v in week]), avg([v[1] for v in week])], 'weekDays': len(week),
            'base': [avg([v[0] for v in base]), avg([v[1] for v in base])],
            'm': [month_avg(k, 0) for k in months], 'mt': [month_avg(k, 1) for k in months],
        }
    data = {
        # the months the monthly averages stand for ("YYYY-MM"), the reference years, then per atlas chokepoint:
        # PortWatch's id and name, the newest day, the average transits a day over the seven days to it [all, tankers]
        # and over the reference years, and the monthly averages (all; tankers), null for a month not wholly in the file
        'months': [f'{y}-{m:02d}' for y, m in months], 'base': list(BASE), 'chokepoints': out,
    }
    newest = max(v['last'] for v in out.values())
    counts = {'chokepoints': len(out), 'newestDay': newest, 'firstMonth': data['months'][0], 'lastMonth': data['months'][-1]}
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--csv')
    a = ap.parse_args()
    if not a.refresh and not a.csv: ap.error('give --refresh or --csv FILE')
    text = open(a.csv, encoding='utf-8-sig').read() if a.csv else download()
    data, counts = assemble(text, datetime.date.today())
    data_file, meta_file = os.path.join(OUT, 'transits.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('The PortWatch chokepoint transits are unchanged: nothing to do.'); return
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
