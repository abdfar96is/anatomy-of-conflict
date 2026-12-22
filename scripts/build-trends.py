#!/usr/bin/env python3
"""Builds public/data/trends/trends.json: each state's population, GDP and GDP per person for every year since 2000,
so a state's file can draw the three as small trend lines. The numbers are the World Bank's open Indicators series
(SP.POP.TOTL, NY.GDP.MKTP.CD, NY.GDP.PCAP.CD; CC BY 4.0), the same series the weekly refresh reads the latest year
of (scripts/fetch-indicators.ts). Not part of the site's build. Needs only Python's standard library.

  python3 scripts/build-trends.py             download and rewrite
  python3 scripts/build-trends.py --dir DIR   build from the API answers saved before (DIR/<series>.json)

Kept for the states of live/indicators.json, one number per year of `years`: population in thousands, GDP in millions
of current US dollars, GDP per person in whole current US dollars; null where the series has no value that year.
GDP is in current dollars, so its line shows prices and exchange rates as well as growth; the site says so.

It stops with exit code 3, writing nothing, when an answer cannot be read, has more than one page, or a series covers
fewer than 150 of the states.
"""
import argparse, datetime, json, os, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'trends')
FIRST = 2000
# key in the file, World Bank series, what one unit of the kept number is
SERIES = (('pop', 'SP.POP.TOTL', 1000), ('gdp', 'NY.GDP.MKTP.CD', 1e6), ('gdpPc', 'NY.GDP.PCAP.CD', 1))
# The World Bank spells Kosovo XKX; the atlas calls it KOS.
ALIAS = {'XKX': 'KOS'}


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(code, a, b):
    url = f'https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&date={a}:{b}&per_page=20000'
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=600) as r: return r.read()


def rows_of(answer, code):
    try: meta, rows = json.loads(answer)
    except (ValueError, TypeError) as e: raise Stop(f'{code}: the answer is not the two-part list expected: {e}')
    if not isinstance(meta, dict) or not isinstance(rows, list): raise Stop(f'{code}: the answer is not the two-part list expected')
    if meta.get('pages') != 1: raise Stop(f"{code}: the answer has {meta.get('pages')} pages, expected 1")
    by = {}
    for r in rows:
        iso, v = ALIAS.get(r.get('countryiso3code'), r.get('countryiso3code')), r.get('value')
        if not iso or v is None: continue
        if not isinstance(v, (int, float)) or v <= 0: raise Stop(f'{code} {iso} {r.get("date")}: not a positive number')
        by[(iso, int(r['date']))] = v
    return by, meta.get('lastupdated')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dir')
    args = ap.parse_args()
    with open(os.path.join(ROOT, 'public', 'data', 'live', 'indicators.json'), encoding='utf-8') as f: iso = sorted(json.load(f)['values'])
    this = datetime.date.today().year
    series, updated, last = {}, {}, FIRST
    try:
        got = {}
        for key, code, unit in SERIES:
            if args.dir:
                with open(os.path.join(args.dir, code + '.json'), 'rb') as f: answer = f.read()
            else:
                answer = fetch(code, FIRST, this)
            got[key], updated[key] = rows_of(answer, code)
            last = max([last] + [y for (_, y) in got[key]])
        years = list(range(FIRST, last + 1))
        for key, code, unit in SERIES:
            by = got[key]
            series[key] = {c: [(round(by[(c, y)] / unit) if (c, y) in by else None) for y in years] for c in iso if any((c, y) in by for y in years)}
            if len(series[key]) < 150: raise Stop(f'{code}: only {len(series[key])} of {len(iso)} states have a value')
    except Stop as e:
        print(f'STOP: {e}', file=sys.stderr)
        return 3
    head = {
        'source': {'name': 'World Bank Open Data', 'publisher': 'World Bank (UN World Population Prospects; national accounts)', 'url': 'https://data.worldbank.org/', 'license': 'CC BY 4.0', 'licenseUrl': 'https://creativecommons.org/licenses/by/4.0/',
                   'series': {key: code for key, code, _ in SERIES}, 'updated': updated},
        'retrieved': datetime.date.today().isoformat(),
        'units': {'pop': 'thousands', 'gdp': 'millions of current US dollars', 'gdpPc': 'current US dollars'},
        'years': years,
    }
    lines = ['{'] + [f'  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},' for k, v in head.items()]
    lines.append('  "series": {')
    for i, (key, _, _) in enumerate(SERIES):
        lines.append(f'    {json.dumps(key)}: {{')
        items = list(series[key].items())
        lines += [f'      {json.dumps(c)}: {json.dumps(row, separators=(",", ":"))}{"," if j < len(items) - 1 else ""}' for j, (c, row) in enumerate(items)]
        lines.append('    }' + (',' if i < len(SERIES) - 1 else ''))
    lines += ['  }', '}']
    os.makedirs(OUT, exist_ok=True)
    out = os.path.join(OUT, 'trends.json')
    # the same numbers as last time: keep the file as it is, so a refresh without news changes nothing
    try:
        with open(out, encoding='utf-8') as f: old = json.load(f)
        if old.get('years') == years and old.get('series') == series and old.get('source', {}).get('updated') == updated:
            print('No change in the series.')
            return 0
    except (OSError, ValueError):
        pass
    with open(out, 'w', encoding='utf-8') as f: f.write('\n'.join(lines) + '\n')
    print(f'{years[0]} to {years[-1]}: ' + ', '.join(f'{k} {len(series[k])} states' for k in series))
    return 0


if __name__ == '__main__':
    sys.exit(main())
