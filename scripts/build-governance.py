#!/usr/bin/env python3
"""Builds public/data/governance/wgi.json and meta.json: the six Worldwide Governance Indicators (WGI) of the World
Bank, read through its keyless Indicators API (source 3). Licence: CC BY-4.0, as each indicator's own metadata states
(License_Type). Not part of the site's build. Needs only Python's standard library.

  python3 scripts/build-governance.py --refresh          the weekly job: download, rewrite when the data changed
  python3 scripts/build-governance.py --saved DIR        build from answers saved before in DIR (one file per series,
                                                         named like the series, e.g. GOV_WGI_VA.SC.json)

What it keeps: for every economy (the World Bank's aggregates left out) and each of the six dimensions, the newest
year's governance score (0-100, an absolute score where larger is better) with the lower and upper bounds of its 90
percent confidence interval, exactly as the API gives them. A dimension the source has no score for stays out: nothing
is estimated or carried forward from an older year than the newest one with a score, and nothing is rounded.

The refresh never guesses: it stops with exit code 3, writing nothing, when the API cannot be read, answers for another
series, gives a value outside 0-100 or bounds that do not hold the score, or the number of economies with a score moved
by more than a third.
"""
import argparse, datetime, json, os, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'governance')
API = 'https://api.worldbank.org/v2/'
DIMS = ['VA', 'PV', 'GE', 'RQ', 'RL', 'CC']
PARTS = {'SC': 0, 'SC_LB': 1, 'SC_UB': 2}
ALIAS = {'XKX': 'KOS'}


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


def series(code, saved):
    if saved: return json.load(open(os.path.join(saved, code + '.json'), encoding='utf8'))
    return get(f'country/all/indicator/{code}?source=3&format=json&per_page=20000&date=1996:{datetime.date.today().year}')


def assemble(answers, economies):
    places = {c['id'] for c in economies[1] if c.get('region', {}).get('id') != 'NA'}
    if len(places) < 150: raise Stop(f'the list of economies looks wrong: {len(places)} that are not aggregates')
    vals, names, updated = {}, {}, ''
    for code, (head, recs) in answers.items():
        dim, part = code[len('GOV_WGI_'):].split('.', 1)
        updated = max(updated, head.get('lastupdated') or '')
        for r in recs:
            if r.get('indicator', {}).get('id') != code: raise Stop(f'a record of another series: {r.get("indicator")}')
            iso, v = r.get('countryiso3code') or '', r.get('value')
            if v is None or iso not in places: continue
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not 0 <= v <= 100: raise Stop(f'{code} {iso} {r.get("date")}: not a score from 0 to 100: {v}')
            y = int(r['date'])
            iso = ALIAS.get(iso, iso)
            vals.setdefault((iso, dim, y), [None, None, None])[PARTS[part]] = v
            names[iso] = r['country']['value']
    out = {}
    for (iso, dim, y), v in vals.items():
        if v[0] is None: continue
        held = out.setdefault(iso, {}).get(dim)
        if held and held[3] >= y: continue
        lo, hi = v[1], v[2]
        if lo is None or hi is None or not lo <= v[0] <= hi: raise Stop(f'{iso} {dim} {y}: the bounds {lo}-{hi} do not hold the score {v[0]}')
        out[iso][dim] = [v[0], lo, hi, y]
    if not out: raise Stop('no scores')
    isos = sorted(out)
    last = max(e[3] for d in out.values() for e in d.values())
    data = {
        # the six dimensions in the source's order, then per economy (World Bank code) and dimension its newest score
        # as [score 0-100, lower bound, upper bound of the 90% confidence interval, year]
        'dims': DIMS, 'year': last,
        'n': {i: names[i] for i in isos},
        'v': {i: {d: out[i][d] for d in DIMS if d in out[i]} for i in isos},
    }
    counts = {'economies': len(isos), 'year': last, 'withYear': sum(1 for i in isos if any(e[3] == last for e in out[i].values()))}
    return data, counts, updated


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--saved')
    a = ap.parse_args()
    if not a.refresh and not a.saved: ap.error('give --refresh or --saved DIR')
    answers = {f'GOV_WGI_{d}.{p}': series(f'GOV_WGI_{d}.{p}', a.saved) for d in DIMS for p in PARTS}
    economies = json.load(open(os.path.join(a.saved, 'country.json'), encoding='utf8')) if a.saved else get('country?format=json&per_page=1000')
    data, counts, updated = assemble(answers, economies)
    data_file, meta_file = os.path.join(OUT, 'wgi.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    before = held.get('counts', {}).get('economies')
    if a.refresh and before and not (before * 2 / 3 <= counts['economies'] <= before * 4 / 3):
        raise Stop(f'the number of economies with a score moved from {before} to {counts["economies"]}: more than a third, look before publishing')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('The Worldwide Governance Indicators are unchanged: nothing to do.'); return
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
