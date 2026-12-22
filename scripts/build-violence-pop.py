#!/usr/bin/env python3
"""Builds public/data/violence/population.json: the total population of every state in the Organized violence data,
for each of its years, so the lens can show deaths per 100,000 people. The numbers are the United Nations' estimates
(World Population Prospects) as the World Bank's open Indicators API serves them (series SP.POP.TOTL, CC BY 4.0).
Not part of the site's build. Needs only Python's standard library.

  python3 scripts/build-violence-pop.py            download and rewrite
  python3 scripts/build-violence-pop.py --file F   build from the API answer saved before

Kept in thousands (rounded), one row per state in the order of violence.json's `iso`, one number per year of its
`years`; null where the series has no value (a state the World Bank does not list, or a year it has not reached yet).
The site reads a missing year as the nearest earlier year that has a value, and says so.

It stops with exit code 3, writing nothing, when the answer cannot be read, has more than one page, or covers fewer
than 100 of the states.
"""
import argparse, datetime, json, os, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'violence')
SERIES = 'SP.POP.TOTL'
# The World Bank spells Kosovo XKX; the atlas calls it KOS.
ALIAS = {'XKX': 'KOS'}


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(a, b):
    url = f'https://api.worldbank.org/v2/country/all/indicator/{SERIES}?format=json&date={a}:{b}&per_page=20000'
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=600) as r: return r.read()


def build(answer, years, iso):
    try: meta, rows = json.loads(answer)
    except (ValueError, TypeError) as e: raise Stop(f'the answer is not the two-part list expected: {e}')
    if not isinstance(meta, dict) or not isinstance(rows, list): raise Stop('the answer is not the two-part list expected')
    if meta.get('pages') != 1: raise Stop(f"the answer has {meta.get('pages')} pages, expected 1")
    by = {}
    for r in rows:
        code, v = ALIAS.get(r.get('countryiso3code'), r.get('countryiso3code')), r.get('value')
        if not code or v is None: continue
        if not isinstance(v, (int, float)) or v <= 0: raise Stop(f'{code} {r.get("date")}: not a positive number')
        by[(code, int(r['date']))] = v
    pop = [[(round(by[(c, y)] / 1000) if (c, y) in by else None) for y in years] for c in iso]
    covered = sum(1 for row in pop if any(v is not None for v in row))
    if covered < 100: raise Stop(f'only {covered} of {len(iso)} states have a value')
    return pop, covered, meta.get('lastupdated')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--file')
    args = ap.parse_args()
    with open(os.path.join(OUT, 'violence.json'), encoding='utf-8') as f: V = json.load(f)
    years, iso = V['years'], V['iso']
    try:
        if args.file:
            with open(args.file, 'rb') as f: answer = f.read()
        else:
            answer = fetch(years[0], years[-1])
        pop, covered, updated = build(answer, years, iso)
    except Stop as e:
        print(f'STOP: {e}', file=sys.stderr)
        return 3
    out = {
        'source': {
            'name': 'Population, total (SP.POP.TOTL)', 'publisher': 'United Nations (World Population Prospects), via the World Bank',
            'url': f'https://data.worldbank.org/indicator/{SERIES}', 'license': 'CC BY 4.0', 'licenseUrl': 'https://creativecommons.org/licenses/by/4.0/',
            'updated': updated,
        },
        'retrieved': datetime.date.today().isoformat(),
        'unit': 'thousands',
        'years': years, 'iso': iso, 'pop': pop,
    }
    lines = ['{'] + [f'  {json.dumps(k)}: {json.dumps(out[k], ensure_ascii=False)},' for k in ('source', 'retrieved', 'unit', 'years', 'iso')]
    lines.append('  "pop": [')
    lines += [f'    {json.dumps(row, separators=(",", ":"))}{"," if i < len(pop) - 1 else ""}' for i, row in enumerate(pop)]
    lines += ['  ]', '}']
    with open(os.path.join(OUT, 'population.json'), 'w', encoding='utf-8') as f: f.write('\n'.join(lines) + '\n')
    missing = [c for c, row in zip(iso, pop) if all(v is None for v in row)]
    print(f'{covered} of {len(iso)} states, {years[0]} to {years[-1]}; no value: {", ".join(missing) or "none"}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
