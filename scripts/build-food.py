#!/usr/bin/env python3
"""Builds public/data/food/food.json and meta.json: acute food insecurity by state, from the IPC's global country file
(Integrated Food Security Phase Classification; figures produced by the National IPC Technical Working Groups), as
published on the Humanitarian Data Exchange (HDX), where its licence is given as CC0. Not part of the site's build.
Needs only Python's standard library.

  python3 scripts/build-food.py --refresh             the monthly job: download, rewrite when the data changed
  python3 scripts/build-food.py --csv FILE            build from the CSV saved before

The file holds each state's LATEST analysis only (it is not a history): the month of the analysis, the state's
population as the analysis gives it, and up to three periods (current, first projection, second projection), each with
its dates and the people the analysis puts in each of the five phases (1 minimal, 2 stressed, 3 crisis, 4 emergency,
5 catastrophe). Every number is the source's. Two things are worked out here and labelled so on the site: the people
analysed (the five phases added up, since an analysis does not always cover the whole population) and the people in
phase 3 or worse as a share of them. The source's own "3+" figure is checked against phases 3 to 5.

The refresh never guesses: it stops with exit code 3, writing nothing, when the file cannot be read, a column or a
phase row is missing, a figure is not a non-negative whole number, the "3+" figure differs from phases 3 to 5 by more
than rounding, a period's dates do not hold, or the number of states is under 20 or moved by more than a third.
"""
import argparse, csv, datetime, io, json, os, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'food')
DATASET = 'global-acute-food-insecurity-country-data'
SHOW = f'https://data.humdata.org/api/3/action/package_show?id={DATASET}'
RESOURCE = 'ipc_global_national_long_latest.csv'
COLS = ('Date of analysis', 'Country', 'Total country population', 'Validity period', 'From', 'To', 'Phase', 'Number')
PERIODS = {'current': 'current', 'first projection': 'first', 'second projection': 'second'}
PHASES = ('1', '2', '3', '4', '5')
MONTHS = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=120) as r: return r.read()


def download():
    try:
        pkg = json.loads(fetch(SHOW))['result']
        url = next((r['url'] for r in pkg['resources'] if r['name'] == RESOURCE), None)
        if not url: raise Stop(f'HDX no longer lists {RESOURCE} in {DATASET}')
        if pkg.get('license_id') != 'other-pd-nr': raise Stop(f'the licence on HDX changed: {pkg.get("license_title")!r}')
        return fetch(url).decode('utf-8-sig')
    except Stop: raise
    except Exception as e: raise Stop(f'the IPC file could not be read from HDX: {e}')


def whole(x, what):
    try: v = float(x)
    except ValueError: raise Stop(f'{what}: not a number: {x!r}')
    if v < 0 or v != int(v): raise Stop(f'{what}: not a non-negative whole number: {x!r}')
    return int(v)


def assemble(text):
    rows = csv.DictReader(io.StringIO(text))
    if not rows.fieldnames or any(c not in rows.fieldnames for c in COLS): raise Stop(f'a column is missing: {rows.fieldnames}')
    got = {}  # iso -> {'a', 'pop', periods: {key: {'from', 'to', phase: n}}}
    for r in rows:
        iso, per = r['Country'].strip(), PERIODS.get(r['Validity period'].strip())
        if len(iso) != 3 or not iso.isalpha() or not iso.isupper(): raise Stop(f'not a three-letter code: {iso!r}')
        if per is None: raise Stop(f'{iso}: an unknown period: {r["Validity period"]!r}')
        try:
            mon, year = r['Date of analysis'].split(); a = f'{int(year):04d}-{MONTHS[mon]:02d}'
            f, t = datetime.date.fromisoformat(r['From']), datetime.date.fromisoformat(r['To'])
        except (ValueError, KeyError): raise Stop(f'{iso}: dates that cannot be read: {r["Date of analysis"]!r} {r["From"]!r} {r["To"]!r}')
        if f > t: raise Stop(f'{iso} {per}: the period ends before it starts')
        s = got.setdefault(iso, {'a': a, 'pop': whole(r['Total country population'], f'{iso} population'), 'periods': {}})
        if s['a'] != a: raise Stop(f'{iso}: two analyses in a file of latest analyses: {s["a"]} and {a}')
        p = s['periods'].setdefault(per, {'from': f.isoformat(), 'to': t.isoformat()})
        if (p['from'], p['to']) != (f.isoformat(), t.isoformat()): raise Stop(f'{iso} {per}: two sets of dates')
        if r['Phase'] in p: raise Stop(f'{iso} {per}: phase {r["Phase"]} given twice')
        p[r['Phase']] = whole(r['Number'], f'{iso} {per} phase {r["Phase"]}')
    states = {}
    for iso in sorted(got):
        s, periods = got[iso], []
        for key in ('current', 'first', 'second'):
            p = s['periods'].get(key)
            if not p: continue
            if any(ph not in p for ph in PHASES + ('3+',)): raise Stop(f'{iso} {key}: a phase row is missing')
            n = [p[ph] for ph in PHASES]
            # the source rounds each phase by itself, so its "3+" can differ from the sum by a few people
            if abs(p['3+'] - sum(n[2:])) > max(5, 0.001 * p['3+']): raise Stop(f'{iso} {key}: "3+" is {p["3+"]}, phases 3 to 5 add up to {sum(n[2:])}')
            if sum(n) == 0: raise Stop(f'{iso} {key}: nobody analysed')
            periods.append({'k': key, 'from': p['from'], 'to': p['to'], 'n': n, 'c': p['3+']})
        if not periods: raise Stop(f'{iso}: no period')
        states[iso] = {'a': s['a'], 'pop': s['pop'], 'p': periods}
    if len(states) < 20: raise Stop(f'only {len(states)} states in the file')
    # per state: the month of its latest analysis, its population there, and its periods in order, each with its
    # dates, the people in phases 1 to 5 (n) and the source's count of people in phase 3 or worse (c)
    data = {'states': states}
    counts = {
        'states': len(states), 'periods': sum(len(s['p']) for s in states.values()),
        'oldestAnalysis': min(s['a'] for s in states.values()), 'newestAnalysis': max(s['a'] for s in states.values()),
        'lastPeriodEnd': max(p['to'] for s in states.values() for p in s['p']),
    }
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--csv')
    a = ap.parse_args()
    if not a.refresh and not a.csv: ap.error('give --refresh or --csv FILE')
    text = open(a.csv, encoding='utf-8-sig').read() if a.csv else download()
    data, counts = assemble(text)
    data_file, meta_file = os.path.join(OUT, 'food.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    was = held.get('counts', {}).get('states')
    if was and abs(counts['states'] - was) > was / 3: raise Stop(f'the number of states moved from {was} to {counts["states"]}')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('The IPC country file is unchanged: nothing to do.'); return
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
