#!/usr/bin/env python3
"""Builds public/data/petro/petro.json and meta.json: each state's production of crude oil and of natural gas, from the
U.S. Energy Information Administration's International Energy Data bulk file (INTL.zip; no key; a U.S. government work
in the public domain). Not part of the site's build. Needs only Python's standard library.

  python3 scripts/build-petro.py --refresh       the weekly job: ask EIA's manifest, download when the file moved
  python3 scripts/build-petro.py --file FILE     build from the INTL.zip saved before

Five of the file's series per state, as EIA publishes them:
  crude oil including lease condensate, production, thousand barrels per day, annual   (INTL.57-1-XXX-TBPD.A)
  the same, monthly                                                                    (INTL.57-1-XXX-TBPD.M)
  dry natural gas, production, billion cubic metres, annual                            (INTL.26-1-XXX-BCM.A)
  crude oil including lease condensate, exports, thousand barrels per day, annual      (INTL.57-4-XXX-TBPD.A)
  dry natural gas, exports, billion cubic metres, annual                               (INTL.26-4-XXX-BCM.A)
Kept: the years since 2000, and the latest 25 months. EIA stopped its crude oil exports at 2018 for most states (2020
for some three dozen): the oil exports are kept up to the last year its world series has, and the site says which. EIA's own world series come with them. A state is kept when one of
its kept figures is above zero and EIA still gives it a figure. Numbers are rounded (oil to 0.1 thousand barrels a day, gas to 0.01 billion cubic
metres), never changed otherwise; shares and changes are worked out on the site.

The refresh never guesses: it stops with exit code 3, writing nothing, when the manifest or the file cannot be read, a
world series is missing, a value is neither a number nor one of EIA's marks for "no figure", a figure is negative, the
latest month or year is older than the one held, a state's annual series ends on another year than the world's, fewer
than 80 states produce oil or gas, the gas exports end on another year than the gas production, the states do not add up to EIA's world figure (within 1%), or the world's latest
full year moved by more than a third.
"""
import argparse, datetime, io, json, os, sys, urllib.request, zipfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'petro')
MANIFEST = 'https://www.eia.gov/opendata/bulk/manifest.txt'
BULK = 'https://www.eia.gov/opendata/bulk/INTL.zip'
FIRST = 2000   # the first year kept
MONTHS = 25    # the latest months kept: two years back and the month itself
# the series read: key -> (EIA's product-activity, unit, frequency, decimals kept)
SERIES = {'o': ('57-1', 'TBPD', 'A', 1), 'm': ('57-1', 'TBPD', 'M', 1), 'g': ('26-1', 'BCM', 'A', 2), 'x': ('57-4', 'TBPD', 'A', 1), 'e': ('26-4', 'BCM', 'A', 2)}
# EIA's marks where it has no figure: not applicable, not available, withheld, included elsewhere
NO_FIGURE = ('--', 'NA', 'W', 'ie', '(s)', None)
# EIA's code -> the atlas's code
ALIAS = {'XKS': 'KOS'}
WORLD = 'WORL'


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=900) as r: return r.read()


def manifest():
    """When EIA last rebuilt the bulk file, as its manifest says."""
    try: return json.loads(fetch(MANIFEST))['dataset']['INTL']['last_updated']
    except Exception as e: raise Stop(f'EIA\'s bulk manifest could not be read: {e}')


def read(blob):
    """The series wanted from the zip: key -> code -> {period: value}."""
    want = {f'{p}-{u}.{f}': k for k, (p, u, f, _) in SERIES.items()}
    got = {k: {} for k in SERIES}
    try:
        z = zipfile.ZipFile(io.BytesIO(blob))
        with z.open('INTL.txt') as fh:
            for line in fh:
                if not any(t in line for t in (b'"INTL.57-1-', b'"INTL.26-1-', b'"INTL.57-4-', b'"INTL.26-4-')): continue
                o = json.loads(line)
                sid = o.get('series_id', '')
                # INTL.57-1-SAU-TBPD.M
                parts = sid.split('-')
                if len(parts) != 4: continue
                k = want.get(f'{parts[0][5:]}-{parts[1]}-{parts[3]}')
                if not k: continue
                code, geo = parts[2], o.get('geography', '')
                if code != WORLD and geo != code: continue  # a region or a group of states
                got[k][code] = dict((str(p), v) for p, v in o['data'])
    except Stop: raise
    except Exception as e: raise Stop(f'the bulk file could not be read: {e}')
    return got


def number(v, what, digits):
    if v in NO_FIGURE: return None
    if isinstance(v, bool) or not isinstance(v, (int, float)): raise Stop(f'{what}: neither a number nor a known mark: {v!r}')
    if v < 0: raise Stop(f'{what}: negative: {v!r}')
    r = round(v, digits)
    return int(r) if r == int(r) else r


def assemble(got):
    for k in SERIES:
        if WORLD not in got[k]: raise Stop(f'no world series for {SERIES[k]}')
    last = lambda k: max(p for p, v in got[k][WORLD].items() if isinstance(v, (int, float)) and not isinstance(v, bool))
    year, gas_year, month, exp_year = int(last('o')), int(last('g')), last('m'), int(last('x'))
    if int(last('e')) != gas_year: raise Stop(f'the gas exports end in {last("e")}, the gas production in {gas_year}')
    if year < FIRST + 5 or gas_year < FIRST + 5 or exp_year < FIRST + 5 or exp_year > year or len(month) != 6: raise Stop(f'latest periods that cannot be right: {year} {gas_year} {month}')
    y, m, months = int(month[:4]), int(month[4:]), []
    for _ in range(MONTHS):
        months.append(f'{y}{m:02d}'); y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    months.reverse()
    years = lambda end: [str(x) for x in range(FIRST, end + 1)]
    periods = {'o': years(year), 'g': years(gas_year), 'm': months, 'x': years(exp_year), 'e': years(gas_year)}
    row = lambda k, code: [number(got[k][code].get(p), f'{k} {code} {p}', SERIES[k][3]) for p in periods[k]]
    world = {k: row(k, WORLD) for k in SERIES}
    for k in SERIES:
        if any(v is None for v in world[k]): raise Stop(f'the world series {SERIES[k]} has a gap in the periods kept')
    states = {}
    for code in sorted({c for k in SERIES for c in got[k]} - {WORLD}):
        s = {k: row(k, code) if code in got[k] else [None] * len(periods[k]) for k in SERIES}
        if not any(v for k in SERIES for v in s[k]): continue  # never a producer in the periods kept
        if all(s[k][-1] is None for k in SERIES): continue  # a former state: EIA gives it no figure any more
        iso = ALIAS.get(code, code)
        if len(iso) != 3 or not iso.isalpha() or not iso.isupper(): raise Stop(f'{code}: not a three-letter code')
        # a state EIA still follows has its annual figures up to the world's year
        for k in ('o', 'g', 'e'):
            if any(v is not None for v in s[k]) and s[k][-1] is None and any(v for v in s[k][-3:]): raise Stop(f'{code}: its {SERIES[k]} series stops before {periods[k][-1]}')
        states[iso] = s
    producers = {k: sum(1 for s in states.values() if s[k][-1]) for k in SERIES}
    if producers['o'] < 80 or producers['g'] < 80: raise Stop(f'too few producing states: {producers}')
    for k in SERIES:
        total = sum(s[k][-1] or 0 for s in states.values())
        if abs(total - world[k][-1]) > world[k][-1] / 100: raise Stop(f'{SERIES[k]}: the states add up to {total:.1f}, EIA\'s world figure is {world[k][-1]}')
    # month = the latest month, the last of `months`; year / gasYear = the latest year of the annual oil / gas series
    # expYear = the latest year of the oil exports (EIA stopped them; older than `year`)
    # per state and for the world: o = crude oil and lease condensate produced per year from `first` (thousand barrels a
    # day), m = the same per month over `months`, g = dry natural gas produced per year from `first` (billion cubic
    # metres), x = crude oil exported per year from `first` to `expYear`, e = dry natural gas exported per year from
    # `first` to `gasYear`; null where EIA gives no figure
    data = {'month': f'{month[:4]}-{month[4:]}', 'months': len(months), 'year': year, 'gasYear': gas_year, 'expYear': exp_year, 'first': FIRST, 'states': states, 'world': world}
    counts = {'states': len(states), 'oil': producers['m'], 'oilYear': producers['o'], 'gas': producers['g'], 'worldOil': world['m'][-1], 'worldOilYear': world['o'][-1], 'worldGas': world['g'][-1],
              'oilExp': producers['x'], 'gasExp': producers['e'], 'worldOilExp': world['x'][-1], 'worldGasExp': world['e'][-1]}
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--file')
    a = ap.parse_args()
    if not a.refresh and not a.file: ap.error('give --refresh or --file FILE')
    data_file, meta_file = os.path.join(OUT, 'petro.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    old = json.load(open(data_file, encoding='utf8')) if os.path.exists(data_file) else None
    stamp = manifest()
    if a.refresh and old and held.get('sourceUpdated') == stamp:
        print(f'EIA\'s bulk file has not moved since {stamp}: nothing to do.'); return
    if a.file:
        with open(a.file, 'rb') as fh: blob = fh.read()
    else:
        try: blob = fetch(BULK)
        except Exception as e: raise Stop(f'the bulk file could not be downloaded: {e}')
    data, counts = assemble(read(blob))
    if old == data:
        print('The production figures are unchanged: nothing to do.'); return
    if old and (data['month'] < old['month'] or data['year'] < old['year'] or data['gasYear'] < old['gasYear'] or data['expYear'] < old.get('expYear', 0)):
        raise Stop(f'a latest period went back: {old["month"]} {old["year"]} {old["gasYear"]} to {data["month"]} {data["year"]} {data["gasYear"]}')
    for key, what in (('worldOilYear', 'oil'), ('worldGas', 'gas')):
        was = held.get('counts', {}).get(key)
        if was and abs(counts[key] - was) > was / 3: raise Stop(f'the world\'s {what} in the latest year moved from {was} to {counts[key]}')
    os.makedirs(OUT, exist_ok=True)
    meta = {**held, 'retrieved': datetime.date.today().isoformat(), 'sourceUpdated': stamp, 'counts': counts}
    json.dump(data, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', data['month'], data['year'], data['gasYear'], counts)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
