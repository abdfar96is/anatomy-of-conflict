#!/usr/bin/env python3
"""Builds public/data/disasters/disasters.json and meta.json: the natural disasters the Global Disaster Alert and
Coordination System (GDACS, a framework of the United Nations and the European Commission) rated Orange or Red, from
GDACS's own event API. GDACS publishes its alert feed on the Humanitarian Data Exchange (HDX) under CC BY, and its site
points to the European Commission's reuse notice (CC BY 4.0). Not part of the site's build. Needs only Python's
standard library.

  python3 scripts/build-disasters.py --refresh       the weekly job: download, rewrite when the data changed
  python3 scripts/build-disasters.py --dir DIR       build from the answers saved before (one JSON file per half-year)
  python3 scripts/build-disasters.py --refresh --save DIR   also keep the answers in DIR

An Orange or Red alert is GDACS's own estimate, mostly automatic, that an event may need international help: it is not
a count of deaths or damage. Six kinds of event are read: earthquakes, tropical cyclones, floods, volcanic eruptions,
droughts and forest fires. Kept: every event still running on or after the first day of the month twelve months back
(the "window": kind, level, dates, place, the states GDACS lists as affected, and the source's size figure), and per
state and per kind the number of events that started in each year since 2015. Nothing is estimated here.

The refresh never guesses: it stops with exit code 3, writing nothing, when the API cannot be read, HDX no longer lists
GDACS's feed or states another licence, an answer is as long as the API's page (100, so events may be cut), an event
has an unknown kind or level, no date, no place or no affected state, the window holds under 20 events, or the count
of events moved by more than a third.
"""
import argparse, datetime, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'disasters')
API = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH'
SHOW = 'https://data.humdata.org/api/3/action/package_show?id=gdacs-rss-information'
LICENCE = 'cc-by'
FIRST = 2015
PAGE = 100  # the API answers with at most this many events
# the six kinds, in the order the data file keeps them
TYPES = ('EQ', 'TC', 'FL', 'VO', 'DR', 'WF')
LEVELS = {'orange': 1, 'red': 2}
# the unit of the source's size figure per kind (none for floods and eruptions)
UNITS = {'EQ': 'M', 'TC': 'km/h', 'DR': 'km2', 'WF': 'ha'}


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fetch(url, tries=4):
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
            with urllib.request.urlopen(req, timeout=90) as r: return r.read()
        except Exception as e:  # the API sometimes hangs: wait and ask again
            err = e; time.sleep(5 * (i + 1))
    raise Stop(f'could not be read: {url}: {err}')


def halves(today):
    """Every half-year from FIRST to today, as (name, from, to)."""
    out = []
    for y in range(FIRST, today.year + 1):
        for name, a, b in ((f'{y}a', f'{y}-01-01', f'{y}-06-30'), (f'{y}b', f'{y}-07-01', f'{y}-12-31')):
            if a <= today.isoformat(): out.append((name, a, b))
    return out


def download(today, save):
    pkg = json.loads(fetch(SHOW))['result']
    if pkg.get('license_id') != LICENCE: raise Stop(f'the licence of GDACS\'s feed on HDX changed: {pkg.get("license_title")!r}')
    answers = {}
    for name, a, b in halves(today):
        q = urllib.parse.urlencode({'fromDate': a, 'toDate': b, 'alertlevel': 'Orange;Red', 'eventlist': ';'.join(TYPES)})
        raw = fetch(f'{API}?{q}')
        try: answers[name] = json.loads(raw) if raw.strip() else {'features': []}
        except ValueError: raise Stop(f'{name}: the API did not answer with JSON')
        if save:
            os.makedirs(save, exist_ok=True)
            open(os.path.join(save, name + '.json'), 'wb').write(raw)
        time.sleep(1)
    return answers


def window_start(today):
    """The first day of the month twelve months back."""
    return datetime.date(today.year - 1, today.month, 1).isoformat()


def assemble(answers, today):
    events = {}
    for name, ans in sorted(answers.items()):
        feats = (ans or {}).get('features') or []
        if len(feats) >= PAGE: raise Stop(f'{name}: {len(feats)} events, the API\'s page size, so some may be cut')
        for f in feats:
            p = f.get('properties') or {}
            what = f'{name} {p.get("eventtype")} {p.get("eventid")}'
            kind, level = p.get('eventtype'), LEVELS.get(str(p.get('alertlevel', '')).lower())
            if kind not in TYPES: raise Stop(f'{what}: a kind this script does not know')
            if not level: raise Stop(f'{what}: an alert level that is not Orange or Red: {p.get("alertlevel")!r}')
            a, b = str(p.get('fromdate', ''))[:10], str(p.get('todate', ''))[:10]
            if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', a) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', b) or b < a: raise Stop(f'{what}: dates that cannot be read: {a!r} {b!r}')
            xy = (f.get('geometry') or {}).get('coordinates') or []
            if len(xy) != 2 or not all(isinstance(v, (int, float)) for v in xy) or not (-180 <= xy[0] <= 180 and -90 <= xy[1] <= 90): raise Stop(f'{what}: no place')
            isos = []
            for c in p.get('affectedcountries') or []:
                iso = str(c.get('iso3') or '').strip()
                if re.fullmatch(r'[A-Z]{3}', iso) and iso not in isos: isos.append(iso)
            if not isos and re.fullmatch(r'[A-Z]{3}', str(p.get('iso3') or '')): isos = [p['iso3']]
            sev = (p.get('severitydata') or {}).get('severity')
            sev = round(float(sev), 1 if kind == 'EQ' else 0) if kind in UNITS and isinstance(sev, (int, float)) and sev > 0 else 0
            # a storm or a volcano has a proper name; the other kinds only a description, not kept
            label = str(p.get('eventname') or '').strip() if kind in ('TC', 'VO') else ''
            events[(kind, int(p['eventid']))] = {'k': kind, 'l': level, 'a': a, 'b': b, 'xy': [round(xy[0], 2), round(xy[1], 2)], 'n': label, 's': sorted(isos), 'v': sev if kind == 'EQ' else int(sev)}
    nowhere = [k for k, e in events.items() if not e['s']]
    # an event far at sea can have no affected state; more than a few means the field changed
    if len(nowhere) > max(5, len(events) // 20): raise Stop(f'{len(nowhere)} events list no affected state')
    since = window_start(today)
    recent = sorted((e for e in events.values() if e['b'] >= since and e['s']), key=lambda e: (e['a'], e['k'], e['xy']), reverse=True)
    if len(recent) < 20: raise Stop(f'only {len(recent)} events since {since}')
    years = list(range(FIRST, today.year + 1))
    states, world = {}, {y: [0] * len(TYPES) for y in years}
    for e in events.values():
        y, t = int(e['a'][:4]), TYPES.index(e['k'])
        if y < FIRST: continue  # a drought that began before the first year read
        world[y][t] += 1
        for iso in e['s']: states.setdefault(iso, {}).setdefault(y, [0] * len(TYPES))[t] += 1
    # since = the window's first day; types = the order of every per-kind list; units = the size figure's unit per kind
    # events (the window, newest first) = [kind index, level (1 Orange, 2 Red), start, end, [lon, lat], name, states, size]
    # states = per state [year, events started that year per kind], the years with none left out
    # world = [year, events started that year per kind]
    data = {
        'since': since, 'first': FIRST, 'types': list(TYPES), 'units': UNITS,
        'events': [[TYPES.index(e['k']), e['l'], e['a'], e['b'], e['xy'], e['n'], e['s'], e['v']] for e in recent],
        'states': {iso: [[y, by[y]] for y in sorted(by)] for iso, by in sorted(states.items())},
        'world': [[y, world[y]] for y in years],
    }
    counts = {
        'events': len(recent), 'red': sum(1 for e in recent if e['l'] == 2),
        'states': len({iso for e in recent for iso in e['s']}),
        'all': sum(sum(world[y]) for y in years),
    }
    return data, counts


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--dir'); ap.add_argument('--save'); ap.add_argument('--today')
    a = ap.parse_args()
    if not a.refresh and not a.dir: ap.error('give --refresh or --dir DIR')
    today = datetime.date.fromisoformat(a.today) if a.today else datetime.date.today()
    if a.dir:
        answers = {f[:-5]: json.load(open(os.path.join(a.dir, f), encoding='utf8')) for f in sorted(os.listdir(a.dir)) if f.endswith('.json')}
        missing = [n for n, _, _ in halves(today) if n not in answers]
        if missing: raise Stop(f'answers missing in {a.dir}: {missing}')
    else:
        answers = download(today, a.save)
    data, counts = assemble(answers, today)
    data_file, meta_file = os.path.join(OUT, 'disasters.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    old = json.load(open(data_file, encoding='utf8')) if os.path.exists(data_file) else None
    if old == data:
        print('The disaster alerts are unchanged: nothing to do.'); return
    was = held.get('counts', {}).get('all')
    if was and abs(counts['all'] - was) > was / 3: raise Stop(f'the count of events since {FIRST} moved from {was} to {counts["all"]}')
    os.makedirs(OUT, exist_ok=True)
    meta = {**held, 'retrieved': today.isoformat(), 'counts': counts}
    json.dump(data, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', data['since'], counts)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
