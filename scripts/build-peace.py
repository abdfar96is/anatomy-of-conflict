#!/usr/bin/env python3
"""Builds public/data/peace/peace.json and meta.json: the uniformed personnel (troops, staff officers, experts on
mission, police) each state contributes to United Nations peace operations, from the UN Peace and Security Data Hub's
"Historical Uniformed Personnel Contribution" file as published on the Humanitarian Data Exchange (HDX) under CC BY-IGO.
Not part of the site's build. Needs only Python's standard library.

  python3 scripts/build-peace.py --refresh       the weekly job: download, rewrite when the data changed
  python3 scripts/build-peace.py --file FILE     build from the CSV saved before

Per contributing state, for the file's latest month: its personnel by the source's five types and the women among them,
and the missions it serves in, largest first. And for every year since 2010: its personnel in that year's last reported
month (December, and the latest month for the year under way). Per mission, the latest month's personnel. Every number
is the source's, added up; the share of women is worked out on the site.

The refresh never guesses: it stops with exit code 3, writing nothing, when the file cannot be read, HDX no longer lists
it or states another licence, a column is missing, a count is not a whole non-negative number, a personnel type is not
one of the five known, a row is given twice, a month is missing between the first and the last, the latest month is
older than the one held, it has under 60 contributing states, or the world's total moved by more than a third.
"""
import argparse, csv, datetime, io, json, os, re, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'peace')
SHOW = 'https://data.humdata.org/api/3/action/package_show?id='
SET, FILE = 'peacekeeping-uniformed-contributions-by-gender', 'dpo-uchistorical.csv'
LICENCE = 'cc-by-igo'
COLS = ('isocode3', 'mission_acronym', 'personnel_type', 'male_personnel', 'female_personnel', 'last_reporting_date')
# the source's five personnel types, in the order the data file keeps them
TYPES = ('Troops', 'Staff Officer', 'Experts on Mission', 'Formed Police Units', 'Individual Police')


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=600) as r: return r.read()


def download():
    try:
        pkg = json.loads(fetch(SHOW + SET))['result']
        if pkg.get('license_id') != LICENCE: raise Stop(f'the licence of {SET} on HDX changed: {pkg.get("license_title")!r}')
        url = next((r['url'] for r in pkg['resources'] if r['name'] == FILE), None)
        if not url: raise Stop(f'HDX no longer lists {FILE} in {SET}')
        return fetch(url).decode('utf-8-sig')
    except Stop: raise
    except Exception as e: raise Stop(f'the peacekeeping file could not be read from HDX: {e}')


def count(x, what):
    """A head count: blank is none (the source leaves a few cells empty)."""
    if x.strip() == '': return 0
    try: v = float(x)
    except ValueError: raise Stop(f'{what}: not a number: {x!r}')
    if v < 0 or v != int(v): raise Stop(f'{what}: not a whole non-negative number: {x!r}')
    return int(v)


def assemble(text):
    rows = csv.DictReader(io.StringIO(text))
    if not rows.fieldnames or any(c not in rows.fieldnames for c in COLS): raise Stop(f'a column is missing: {rows.fieldnames}')
    by, seen = {}, set()  # month -> iso -> mission -> type index -> [all, women]
    for r in rows:
        iso, mission, kind, day = r['isocode3'].strip(), r['mission_acronym'].strip(), r['personnel_type'].strip(), r['last_reporting_date'].strip()
        what = f'{iso} {mission} {kind} {day}'
        if not re.fullmatch(r'[A-Z]{3}', iso): raise Stop(f'{what}: not a three-letter code')
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', day): raise Stop(f'{what}: a date that cannot be read')
        if kind not in TYPES: raise Stop(f'{what}: a personnel type this script does not know')
        if not mission: raise Stop(f'{what}: no mission')
        key = (iso, mission, kind, day[:7])
        if key in seen: raise Stop(f'{what}: given twice')
        seen.add(key)
        men, women = count(r['male_personnel'], what), count(r['female_personnel'], what)
        if not men + women: continue
        cell = by.setdefault(day[:7], {}).setdefault(iso, {}).setdefault(mission, {}).setdefault(TYPES.index(kind), [0, 0])
        cell[0] += men + women; cell[1] += women
    if not by: raise Stop('the file has no rows')
    months = sorted(by)
    first, last = months[0], months[-1]
    y, m, want = int(first[:4]), int(first[5:]), []
    while f'{y}-{m:02d}' <= last:
        want.append(f'{y}-{m:02d}'); y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    gone = [x for x in want if x not in by]
    if gone: raise Stop(f'months missing between {first} and {last}: {gone[:6]}')
    total = lambda iso, month: sum(c[0] for ms in by[month].get(iso, {}).values() for c in ms.values())
    # the month read for each year: its last reported one
    year_month = {}
    for x in months: year_month[int(x[:4])] = x
    now = by[last]
    states = {}
    for iso in sorted({iso for month in year_month.values() for iso in by[month]}):
        n, f = [0] * len(TYPES), [0] * len(TYPES)
        for ms in now.get(iso, {}).values():
            for i, c in ms.items(): n[i] += c[0]; f[i] += c[1]
        missions = sorted(([k, sum(c[0] for c in ms.values())] for k, ms in now.get(iso, {}).items()), key=lambda p: (-p[1], p[0]))
        states[iso] = {'n': n, 'f': f, 'm': missions, 'y': [[yr, total(iso, mo)] for yr, mo in sorted(year_month.items()) if total(iso, mo)]}
    missions = {}
    for ms in now.values():
        for k, cells in ms.items(): missions[k] = missions.get(k, 0) + sum(c[0] for c in cells.values())
    contributing = sum(1 for s in states.values() if sum(s['n']))
    if contributing < 60: raise Stop(f'only {contributing} states contribute in {last}')
    # month = the latest month, read for every state; types = the order of n and f
    # per state: n = personnel by type in that month, f = the women among them, m = [mission, personnel] largest first,
    # y = [year, personnel in that year's last reported month], the years with none left out
    # missions = personnel per mission in that month; world = [year, personnel of all states] as in y
    data = {
        'month': last, 'first': int(first[:4]), 'types': list(TYPES), 'states': states,
        'missions': dict(sorted(missions.items(), key=lambda p: (-p[1], p[0]))),
        'world': [[yr, sum(total(iso, mo) for iso in by[mo])] for yr, mo in sorted(year_month.items())],
    }
    counts = {
        'states': len(states), 'contributing': contributing, 'missions': len(missions),
        'personnel': sum(sum(s['n']) for s in states.values()), 'women': sum(sum(s['f']) for s in states.values()),
    }
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--file')
    a = ap.parse_args()
    if not a.refresh and not a.file: ap.error('give --refresh or --file FILE')
    text = open(a.file, encoding='utf-8-sig').read() if a.file else download()
    data, counts = assemble(text)
    data_file, meta_file = os.path.join(OUT, 'peace.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    old = json.load(open(data_file, encoding='utf8')) if os.path.exists(data_file) else None
    if old == data:
        print('The peacekeeping file is unchanged: nothing to do.'); return
    if old and data['month'] < old['month']: raise Stop(f'the latest month went back from {old["month"]} to {data["month"]}')
    was = held.get('counts', {}).get('personnel')
    if was and abs(counts['personnel'] - was) > was / 3: raise Stop(f'the world\'s personnel moved from {was} to {counts["personnel"]}')
    os.makedirs(OUT, exist_ok=True)
    meta = {**held, 'retrieved': datetime.date.today().isoformat(), 'counts': counts}
    json.dump(data, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', data['month'], counts)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
