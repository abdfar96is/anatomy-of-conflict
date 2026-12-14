#!/usr/bin/env python3
"""Builds public/data/displacement/displacement.json and meta.json: forced displacement by state, from UNHCR's
Refugee Population Statistics Database, read through its keyless public API (api.unhcr.org/population/v1). Licence:
CC BY 4.0, as UNHCR's terms of use for datasets state. Not part of the site's build. Needs only Python's standard library.

  python3 scripts/build-displacement.py --refresh            the monthly job: download, rewrite when the data changed
  python3 scripts/build-displacement.py --saved DIR          build from the four answers saved before in DIR
                                                             (origin.json, asylum.json, pairs.json, unrwa.json)

What it keeps, for every year from 2000 to the newest the API gives, exactly as the API gives it (nothing estimated,
filled or carried forward; a year with no row for a state stays null):
  - fled: people from the state who are refugees, asylum-seekers or "other people in need of international protection"
    abroad (the three cross-border groups under UNHCR's mandate), by country of origin;
  - hosted: the same three groups living in the state, by country of asylum;
  - idps: the internally displaced people UNHCR protects or assists in the state (UNHCR's own count, not every IDP:
    IDMC counts more);
  - unrwa: Palestine refugees registered with UNRWA, by the place they live (they are outside UNHCR's mandate and are
    NEVER added to the three groups above: the site shows them beside UNHCR's figures);
  - routes: for the newest year only, each state's five largest origin-to-asylum routes, both ways.
The groups that are not displacement (stateless people, returnees, host communities, others of concern) are left out.

The newest year is mid-year when the API was read before 1 July of the following year: UNHCR publishes its mid-year
statistics late in a year and the end-year ones in June of the next. The site labels such a year "mid-<year>".

The refresh never guesses: it stops with exit code 3, writing nothing, when the API cannot be read, answers without
records, gives a value that is not a non-negative number, gives a state two rows for one year, or the number of states
with a figure for the newest year moved by more than a third.
"""
import argparse, datetime, json, os, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'displacement')
API = 'https://api.unhcr.org/population/v1/'
FIRST = 2000
CROSS = ('refugees', 'asylum_seekers', 'oip')
ROUTES = 5


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def get(path):
    items, page = [], 1
    while True:
        url = f'{API}{path}&limit=10000&page={page}'
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
            with urllib.request.urlopen(req, timeout=300) as r: d = json.load(r)
        except Exception as e: raise Stop(f'the UNHCR API could not be read ({url}): {e}')
        if not isinstance(d, dict) or not isinstance(d.get('items'), list): raise Stop(f'the UNHCR API did not answer with records: {str(d)[:200]}')
        items += d['items']
        if page >= int(d.get('maxPages') or 1): return {'items': items}
        page += 1


def num(v, where):
    """The API writes a count as a number, a zero as "0", and "-" where the group does not apply."""
    if v in ('-', None, ''): return None
    if isinstance(v, str) and v.isdigit(): v = int(v)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v < 0: raise Stop(f'{where}: not a non-negative number: {v!r}')
    return v


def total(row, keys, where):
    vals = [num(row.get(k), f'{where} {k}') for k in keys]
    return None if all(v is None for v in vals) else sum(v or 0 for v in vals)


def code(v):
    return v if isinstance(v, str) and len(v) == 3 and v.isalpha() else None


def by_state(items, side, fields, years):
    """One series per state and field: {field: {iso: {year: value}}}, and the state's name."""
    out, names, seen = {f: {} for f in fields}, {}, set()
    for r in items:
        iso, y = code(r.get(side + '_iso')), r.get('year')
        if iso is None or not isinstance(y, int) or y not in years: continue
        if (iso, y) in seen: raise Stop(f'{iso} has two rows for {y} by {side}')
        seen.add((iso, y))
        names[iso] = (r.get(side + '_name') or iso).strip()
        for f, keys in fields.items():
            v = total(r, keys, f'{iso} {y}')
            if v is not None: out[f].setdefault(iso, {})[y] = v
    return out, names


def assemble(origin, asylum, pairs, unrwa, today):
    ys = {r.get('year') for r in origin['items'] if isinstance(r.get('year'), int)}
    if not ys: raise Stop('the API gave no years')
    last = max(ys)
    if last > today.year: raise Stop(f'a year after this one: {last}')
    years = list(range(FIRST, last + 1))
    fo, no = by_state(origin['items'], 'coo', {'fled': CROSS, 'idps': ('idps',)}, set(years))
    fa, na = by_state(asylum['items'], 'coa', {'hosted': CROSS}, set(years))
    un = {}
    for r in unrwa['items']:
        iso, y = code(r.get('coa_iso')), r.get('year')
        if iso is None or y not in years: continue
        v = num(r.get('total'), f'UNRWA {iso} {y}')
        if v is not None: un.setdefault(iso, {})[y] = v
        na.setdefault(iso, (r.get('coa_name') or iso).strip())
    series = {**fo, **fa}
    isos = sorted(set().union(*[set(s) for s in series.values()], set(un)))
    if len(isos) < 150: raise Stop(f'too few states: {len(isos)}')
    names = {**na, **no}

    # the newest year's routes: origin -> asylum, the three cross-border groups, a state to itself left out
    out, inn = {}, {}
    for r in pairs['items']:
        o, a = code(r.get('coo_iso')), code(r.get('coa_iso'))
        if r.get('year') != last or o is None or a is None or o == a: continue
        v = total(r, CROSS, f'route {o}>{a}')
        if not v: continue
        out.setdefault(o, []).append([a, v]); inn.setdefault(a, []).append([o, v])
        names.setdefault(o, (r.get('coo_name') or o).strip()); names.setdefault(a, (r.get('coa_name') or a).strip())
    top = lambda d: {k: sorted(v, key=lambda x: (-x[1], x[0]))[:ROUTES] for k, v in sorted(d.items())}
    if not out: raise Stop(f'no routes for {last}')
    isos = sorted(set(isos) | set(out) | set(inn))

    col = lambda f: [[series[f].get(i, {}).get(y) for y in years] for i in isos]
    mid = last if today < datetime.date(last + 1, 7, 1) else None
    data = {
        # the years the columns stand for (the last one mid-year when midYear names it), then one entry per state or
        # group: UNHCR's code (UNK unknown, XXA stateless) and name, and its figures year by year (null: no row)
        'years': years, 'midYear': mid, 'iso': isos, 'n': [names.get(i, i) for i in isos],
        'fled': col('fled'), 'hosted': col('hosted'), 'idps': col('idps'),
        'unrwa': {i: [un[i].get(y) for y in years] for i in sorted(un)},
        'routes': {'year': last, 'out': top(out), 'in': top(inn)},
    }
    have = lambda f: sum(1 for i in isos if series[f].get(i, {}).get(last) is not None)
    counts = {'states': len(isos), 'firstYear': years[0], 'lastYear': last, 'midYear': mid,
              'withLastYear': {f: have(f) for f in ('fled', 'hosted', 'idps')}, 'routes': sum(len(v) for v in out.values())}
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--saved')
    a = ap.parse_args()
    if not a.refresh and not a.saved: ap.error('give --refresh or --saved DIR')
    today = datetime.date.today()
    if a.saved:
        load = lambda f: json.load(open(os.path.join(a.saved, f), encoding='utf8'))
        origin, asylum, pairs, unrwa = load('origin.json'), load('asylum.json'), load('pairs.json'), load('unrwa.json')
    else:
        span = f'yearFrom={FIRST}&yearTo={today.year}'
        origin = get(f'population/?{span}&coo_all=true')
        asylum = get(f'population/?{span}&coa_all=true')
        last = max(r['year'] for r in origin['items'] if isinstance(r.get('year'), int))
        pairs = get(f'population/?yearFrom={last}&yearTo={last}&coo_all=true&coa_all=true')
        unrwa = get(f'unrwa/?{span}&coa_all=true')
    data, counts = assemble(origin, asylum, pairs, unrwa, today)
    data_file, meta_file = os.path.join(OUT, 'displacement.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    before = held.get('counts', {}).get('withLastYear', {}).get('fled')
    now = counts['withLastYear']['fled']
    if a.refresh and before and not (before * 2 / 3 <= now <= before * 4 / 3):
        raise Stop(f'the states with a figure for the newest year moved from {before} to {now}: more than a third, look before publishing')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('UNHCR\'s displacement figures are unchanged: nothing to do.'); return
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
