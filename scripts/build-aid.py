#!/usr/bin/env python3
"""Builds public/data/aid/aid.json and meta.json: humanitarian response plans by state, what they ask for and what they
received, from OCHA's Financial Tracking Service (FTS), and the people in need and targeted from OCHA's Humanitarian
Programme Cycle (HPC) needs file, both as published on the Humanitarian Data Exchange (HDX) under CC BY-IGO. Not part of
the site's build. Needs only Python's standard library.

  python3 scripts/build-aid.py --refresh                    the weekly job: download, rewrite when the data changed
  python3 scripts/build-aid.py --fts FILE [--hno FILE]      build from the CSVs saved before

Per state and year (the year shown and the nine before it): the requirements of the plans that ask for an amount for
that state, the funding those plans received for it, and how many plans those are. A plan row without a requirement for
the state (a regional plan that gives no country amount) is left out, with its funding, so that funding is never set
against a requirement it does not belong to; funding outside any plan is left out for the same reason. Per state, from
the needs file of the year shown (else the newest one before it): population, people in need and people targeted, the
national all-sector row only. Every number is the source's; the funded share and the gap are worked out on the site.

The year shown is this year from April on, and last year before that: in a year's first months its plans have barely
been funded yet, and last year's are the ones that can be read.

The refresh never guesses: it stops with exit code 3, writing nothing, when a file cannot be read, HDX no longer lists
it or states another licence, a column is missing, an amount is not a non-negative number, a state's plan is given
twice, the year shown has under 15 states with a plan, or the number of states moved by more than a third.
"""
import argparse, csv, datetime, io, json, os, re, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'aid')
SHOW = 'https://data.humdata.org/api/3/action/package_show?id='
FTS_SET, FTS_FILE = 'global-requirements-and-funding-data', 'fts_requirements_funding_global.csv'
HNO_SET = 'global-hpc-hno'
LICENCE = 'cc-by-igo'
FTS_COLS = ('countryCode', 'code', 'year', 'requirements', 'funding')
HNO_COLS = ('Country ISO3', 'Cluster', 'Category', 'Population', 'In Need', 'Targeted')
YEARS = 10


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=300) as r: return r.read()


def package(name):
    pkg = json.loads(fetch(SHOW + name))['result']
    if pkg.get('license_id') != LICENCE: raise Stop(f'the licence of {name} on HDX changed: {pkg.get("license_title")!r}')
    return pkg


def download(year):
    """The FTS file, and the needs file of the year shown (else the newest before it) with its year."""
    try:
        url = next((r['url'] for r in package(FTS_SET)['resources'] if r['name'] == FTS_FILE), None)
        if not url: raise Stop(f'HDX no longer lists {FTS_FILE} in {FTS_SET}')
        fts = fetch(url).decode('utf-8-sig')
        files = {}
        for r in package(HNO_SET)['resources']:
            m = re.search(r'hpc_hno_(\d{4})\.csv$', r['url'])
            if m: files[int(m.group(1))] = r['url']
        have = [y for y in files if y <= year]
        if not have: raise Stop(f'HDX lists no needs file for {year} or before in {HNO_SET}')
        return fts, fetch(files[max(have)]).decode('utf-8-sig'), max(have)
    except Stop: raise
    except Exception as e: raise Stop(f'the OCHA files could not be read from HDX: {e}')


def amount(x, what):
    if x.strip() == '': return None
    try: v = float(x)
    except ValueError: raise Stop(f'{what}: not a number: {x!r}')
    if v < 0 or v != v: raise Stop(f'{what}: a negative amount: {x!r}')
    return int(round(v))


def rows_of(text, cols, what):
    rows = csv.DictReader(io.StringIO(text))
    if not rows.fieldnames or any(c not in rows.fieldnames for c in cols): raise Stop(f'{what}: a column is missing: {rows.fieldnames}')
    return rows


def assemble(fts, hno, year, need_year):
    first = year - YEARS + 1
    got, seen = {}, set()  # iso -> {year: [requirements, funding, plans]}
    for r in rows_of(fts, FTS_COLS, 'the FTS file'):
        iso, code = r['countryCode'].strip(), r['code'].strip()
        if iso.startswith('#') or not code or not re.fullmatch(r'[A-Z]{3}', iso): continue  # the tag row, funding outside a plan, and plan rows for no single state
        try: y = int(r['year'])
        except ValueError: raise Stop(f'{iso} {code}: a year that cannot be read: {r["year"]!r}')
        if y < first or y > year: continue
        req, fund = amount(r['requirements'], f'{iso} {code} requirements'), amount(r['funding'], f'{iso} {code} funding')
        if not req: continue
        if (iso, code, y) in seen: raise Stop(f'{iso}: plan {code} given twice for {y}')
        seen.add((iso, code, y))
        cell = got.setdefault(iso, {}).setdefault(y, [0, 0, 0])
        cell[0] += req; cell[1] += fund or 0; cell[2] += 1
    needs = {}
    if hno is not None:
        rows = rows_of(hno, HNO_COLS, 'the needs file')
        admin = [c for c in rows.fieldnames if c.startswith('Admin ')]
        for r in rows:
            iso = r['Country ISO3'].strip()
            if iso.startswith('#') or r['Cluster'].strip() != 'ALL' or r['Category'].strip() or any(r[c].strip() for c in admin): continue
            if not re.fullmatch(r'[A-Z]{3}', iso): raise Stop(f'the needs file: not a three-letter code: {iso!r}')
            if iso in needs: raise Stop(f'the needs file: two national rows for {iso}')
            pop, pin, tgt = (amount(r[c], f'{iso} {c}') for c in ('Population', 'In Need', 'Targeted'))
            if pin: needs[iso] = [pop or 0, pin, tgt or 0]
    states = {}
    for iso in sorted(set(got) | set(needs)):
        s = {'y': [[y, *got[iso][y]] for y in sorted(got.get(iso, {}))]}
        if iso in needs: s['n'] = needs[iso]
        states[iso] = s
    shown = [s['y'][-1] for s in states.values() if s['y'] and s['y'][-1][0] == year]
    if len(shown) < 15: raise Stop(f'only {len(shown)} states have a plan with requirements in {year}')
    # per state: y = one row per year with a plan [year, requirements, funding, plans] in US dollars, oldest first;
    # n = [population, people in need, people targeted] from the needs file of needYear, when the state is in it
    data = {'year': year, 'needYear': need_year if needs else None, 'states': states}
    counts = {
        'states': len(states), 'withPlan': len(shown), 'withNeeds': len(needs), 'firstYear': first,
        'requirements': sum(r[1] for r in shown), 'funding': sum(r[2] for r in shown), 'inNeed': sum(n[1] for n in needs.values()),
    }
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--fts'); ap.add_argument('--hno')
    ap.add_argument('--year', type=int); ap.add_argument('--need-year', type=int)
    a = ap.parse_args()
    if not a.refresh and not a.fts: ap.error('give --refresh or --fts FILE')
    today = datetime.date.today()
    year = a.year or (today.year if today.month >= 4 else today.year - 1)
    if a.fts:
        fts = open(a.fts, encoding='utf-8-sig').read()
        hno = open(a.hno, encoding='utf-8-sig').read() if a.hno else None
        need_year = a.need_year or year
    else:
        fts, hno, need_year = download(year)
    data, counts = assemble(fts, hno, year, need_year)
    data_file, meta_file = os.path.join(OUT, 'aid.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    was = held.get('counts', {}).get('states')
    if was and abs(counts['states'] - was) > was / 3: raise Stop(f'the number of states moved from {was} to {counts["states"]}')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('The OCHA files are unchanged: nothing to do.'); return
    os.makedirs(OUT, exist_ok=True)
    meta = {**held, 'retrieved': today.isoformat(), 'counts': counts}
    json.dump(data, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', counts)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
