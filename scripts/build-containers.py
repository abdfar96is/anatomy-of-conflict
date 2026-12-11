#!/usr/bin/env python3
"""Builds public/data/ports/containers.json and containers-meta.json: the World Bank indicator "Container port traffic
(TEU: 20 foot equivalent units)", code IS.SHP.GOOD.TU, whose figures come from the UN Conference on Trade and
Development (UNCTAD). Licence: CC BY-4.0, as the indicator's own metadata states. Not part of the site's build. Needs
only Python's standard library.

  python3 scripts/build-containers.py --refresh                     the monthly job: download, rewrite when the data changed
  python3 scripts/build-containers.py --rows data.json --economies countries.json    build from two answers saved before

What it keeps: for every economy the World Bank lists as a country or territory (its aggregates such as "World" or
"Arab World" are left out), every year's figure exactly as the API gives it. A year with no figure stays null: it is
never filled, carried forward or estimated. Nothing is rounded.

What the figure is: ONE NUMBER PER ECONOMY AND YEAR, the containers handled in all of its ports together. It is not a
figure for any single port. The source counts a transshipped container twice and includes empty ones.

The refresh never guesses: it stops with exit code 3, writing nothing, when the API cannot be read, answers for
another indicator, gives a value that is not a non-negative number, or the number of economies with a figure moved by
more than a third.
"""
import argparse, datetime, json, os, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'ports')
CODE = 'IS.SHP.GOOD.TU'
API = 'https://api.worldbank.org/v2/'


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def get(path):
    try:
        req = urllib.request.Request(API + path, headers={'User-Agent': 'atlas-data-refresh'})
        with urllib.request.urlopen(req, timeout=180) as r: d = json.load(r)
    except Exception as e: raise Stop(f'the World Bank API could not be read: {e}')
    if not isinstance(d, list) or len(d) < 2 or not isinstance(d[1], list): raise Stop(f'the World Bank API did not answer with records: {str(d)[:200]}')
    if d[0].get('pages', 1) != 1: raise Stop('the answer came in more than one page: raise per_page in the script')
    return d


def assemble(rows, economies):
    """rows: the API's two-part answer for the indicator; economies: its two-part answer for /country."""
    head, recs = rows
    places = {c['id']: c for c in economies[1] if c.get('region', {}).get('id') != 'NA'}
    if len(places) < 150: raise Stop(f'the list of economies looks wrong: {len(places)} that are not aggregates')
    series, names = {}, {}
    for r in recs:
        if r.get('indicator', {}).get('id') != CODE: raise Stop(f'a record of another indicator: {r.get("indicator")}')
        iso, v = r.get('countryiso3code') or '', r.get('value')
        if v is None or iso not in places: continue
        if isinstance(v, bool) or not isinstance(v, (int, float)) or v < 0: raise Stop(f'the figure of {iso} for {r.get("date")} is not a non-negative number: {v}')
        if not str(r.get('date', '')).isdigit(): raise Stop(f'a record without a year: {r}')
        y = int(r['date'])
        if y in series.setdefault(iso, {}): raise Stop(f'{iso} has two figures for {y}')
        series[iso][y] = v
        names[iso] = r['country']['value']
    if not series: raise Stop('the indicator has no figures')
    years = list(range(min(min(s) for s in series.values()), max(max(s) for s in series.values()) + 1))
    isos = sorted(series)
    data = {
        # the years the columns stand for, then one entry per economy: the World Bank's code and name for it, and its
        # figures in TEU year by year, exactly as the API gives them (null: no figure for that year)
        'years': years, 'iso': isos, 'n': [names[i] for i in isos],
        'v': [[series[i].get(y) for y in years] for i in isos],
    }
    last = years[-1]
    counts = {'economies': len(isos), 'figures': sum(len(s) for s in series.values()), 'firstYear': years[0], 'lastYear': last,
              'withLastYear': sum(1 for s in series.values() if last in s)}
    return data, counts, head.get('lastupdated') or ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--rows'); ap.add_argument('--economies')
    a = ap.parse_args()
    if not a.refresh and not (a.rows and a.economies): ap.error('give --refresh, or --rows with --economies')
    rows = json.load(open(a.rows, encoding='utf8')) if a.rows else get(f'country/all/indicator/{CODE}?format=json&per_page=30000')
    economies = json.load(open(a.economies, encoding='utf8')) if a.economies else get('country?format=json&per_page=1000')
    data, counts, updated = assemble(rows, economies)
    data_file, meta_file = os.path.join(OUT, 'containers.json'), os.path.join(OUT, 'containers-meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    before = held.get('counts', {}).get('economies')
    if a.refresh and before and not (before * 2 / 3 <= counts['economies'] <= before * 4 / 3):
        raise Stop(f'the number of economies with a figure moved from {before} to {counts["economies"]}: more than a third, look before publishing')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('The container traffic indicator is unchanged: nothing to do.'); return
    os.makedirs(OUT, exist_ok=True)
    meta = {**held, 'retrieved': datetime.date.today().isoformat(), 'sourceUpdated': updated, 'counts': counts}
    json.dump(data, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', counts)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
