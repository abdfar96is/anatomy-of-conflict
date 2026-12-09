#!/usr/bin/env python3
"""Builds public/data/curated/arms.json from SIPRI's Top 100 workbook (not part of the site's build).

By hand, for a new year (then translate any new footnote in the file, and run `npm run format-data`):
  curl -L -o top100.xlsx https://www.sipri.org/sites/default/files/SIPRI-Top-100-2002-2025.xlsx
  python3 scripts/build-arms.py top100.xlsx 2025

Automatically (.github/workflows/update-arms.yml, monthly):
  python3 scripts/build-arms.py --refresh
It finds the workbook on SIPRI's page, reads the sheet of the year the file already holds and rewrites the rows when
SIPRI has revised them. It never moves to a new year and never guesses: a newer year in the workbook, a footnote whose
text changed or is new, or a country it does not know stops it with exit code 3 and nothing is written, because a new
footnote needs an Arabic translation and a new year needs the lens's notes read again by a person.

Only ONE year's sheet is read, and of it only the year's own columns (rank, company, notes, country, arms revenues,
total revenues). SIPRI's fair-use terms allow less than 10 per cent of a data set to be reproduced: one year of the 24
in the workbook is 4.2 per cent. Never write more than one year into the file. Needs openpyxl (a helper of this
script, not a dependency of the site). The file's prose (source, note, footnotes) is kept from the existing file.
"""
import datetime, io, json, os, re, sys, urllib.request
import openpyxl

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'curated', 'arms.json')
PAGE = 'https://www.sipri.org/databases/armsindustry'
# The workbook's country names for the states of the Top 100. A name missing here stops the build: add it by hand.
ISO = {
    'United States': 'USA', 'China': 'CHN', 'United Kingdom': 'GBR', 'Japan': 'JPN', 'Türkiye': 'TUR', 'France': 'FRA',
    'Germany': 'DEU', 'South Korea': 'KOR', 'Israel': 'ISR', 'India': 'IND', 'Russia': 'RUS', 'Italy': 'ITA',
    'Norway': 'NOR', 'Sweden': 'SWE', 'Czechia': 'CZE', 'United Arab Emirates': 'ARE', 'Ukraine': 'UKR', 'Poland': 'POL',
    'Taiwan': 'TWN', 'Singapore': 'SGP', 'Spain': 'ESP', 'Canada': 'CAN', 'Finland': 'FIN', 'Australia': 'AUS',
    'Netherlands': 'NLD', 'Switzerland': 'CHE', 'Brazil': 'BRA', 'Saudi Arabia': 'SAU',
}
# The source's label for companies owned and controlled in more than one European state: no state is assigned.
MULTI = 'Trans-European'


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def squash(s):
    return re.sub(r'\s+', ' ', str(s)).strip()


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def read_sheet(wb, year):
    """The year's rows, the footnotes' own text by letter, and the sheet's "Source:" line."""
    if year not in wb.sheetnames: raise Stop(f'the workbook has no sheet for {year}')
    rows = list(wb[year].iter_rows(values_only=True))
    head = next(r for r in rows if isinstance(r[0], str) and r[0].startswith('Rank'))
    col = {}
    for i, h in enumerate(head):
        h = str(h or '')
        if h.startswith(f'Rank ({year})'): col['rank'] = i
        elif h.startswith('Company'): col['name'] = i
        elif h.startswith('Notes'): col['notes'] = i
        elif h.startswith('Country'): col['country'] = i
        elif h.startswith(f'Arms revenues ({year})'): col['arms'] = i
        elif h.startswith(f'Total revenues ({year})'): col['total'] = i
    if len(col) != 6: raise Stop(f'the sheet\'s columns changed: found {sorted(col)}')
    line = next((squash(r[0]) for r in rows if isinstance(r[0], str) and r[0].startswith('Source:')), '')
    foot = {r[0]: squash(r[1]) for r in rows if isinstance(r[0], str) and re.fullmatch(r'[a-z]', r[0]) and isinstance(r[1], str)}
    companies = []
    for r in rows:
        if not isinstance(r[col['rank']], int): continue
        country = squash(r[col['country']])
        if country != MULTI and country not in ISO: raise Stop(f'unknown country "{country}": add it to ISO in scripts/build-arms.py')
        c = {'rank': r[col['rank']], 'name': squash(r[col['name']]), 'country': country}
        if country != MULTI: c['iso'] = ISO[country]
        if not isinstance(r[col['arms']], (int, float)): raise Stop(f'no arms revenue for {c["name"]}')
        c['arms'] = r[col['arms']]
        if isinstance(r[col['total']], (int, float)): c['total'] = r[col['total']]
        letters = str(r[col['notes']] or '').split()
        if letters: c['notes'] = letters
        companies.append(c)
    if len(companies) != 100 or sorted(c['rank'] for c in companies) != list(range(1, 101)): raise Stop('expected ranks 1 to 100')
    return companies, foot, line


def apply_notes(companies, foot, old, strict):
    """Drop the letters the file leaves out on purpose, and check every other letter against the footnote text the
    file's translation was made from. Strict: any difference stops. By hand: differences are listed to be translated."""
    notes, dropped, todo = old.get('notes', {}), old.get('dropped', {}), []
    for c in companies:
        keep = []
        for n in c.get('notes', []):
            src = foot.get(n, '')
            if n in dropped and dropped[n] == src: continue
            if n not in notes or notes[n].get('src') != src: todo.append(f'footnote {n} ({c["name"]}): "{src}"')
            keep.append(n)
        if keep: c['notes'] = keep
        else: c.pop('notes', None)
    if todo and strict: raise Stop('footnotes are new or changed and need translating:\n  ' + '\n  '.join(sorted(set(todo))))
    for t in sorted(set(todo)): print('TRANSLATE:', t)


def write(old, year, companies, line):
    out = {**old, 'year': int(year), 'retrieved': datetime.date.today().isoformat(), 'sourceLine': line, 'companies': companies}
    json.dump(out, open(OUT, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print(f'written: {len(companies)} companies, {len({c.get("iso") for c in companies if c.get("iso")})} states, total {sum(c["arms"] for c in companies)}')


def main():
    old = json.load(open(OUT, encoding='utf8')) if os.path.exists(OUT) else {}
    if sys.argv[1:] == ['--refresh']:
        year = str(old['year'])
        m = re.search(r'href="([^"]*SIPRI-Top-100-2002-(\d{4})\.xlsx)"', get(PAGE).decode('utf8', 'ignore'))
        if not m: raise Stop(f'no Top 100 workbook is linked from {PAGE}')
        url = m.group(1) if m.group(1).startswith('http') else 'https://www.sipri.org' + m.group(1)
        wb = openpyxl.load_workbook(io.BytesIO(get(url)), read_only=True)
        companies, foot, line = read_sheet(wb, year)
        apply_notes(companies, foot, old, strict=True)
        newer = [s for s in wb.sheetnames if s.isdigit() and int(s) > int(year)]
        changed = companies != old.get('companies') or url != old.get('fileUrl')
        if changed: write({**old, 'fileUrl': url}, year, companies, line)
        else: print(f'no change in the {year} rows')
        # the year's revisions are in; the new year still needs a person
        if newer: raise Stop(f'SIPRI has published {max(newer)}: update by hand (see the top of scripts/build-arms.py)')
        return
    path, year = sys.argv[1], sys.argv[2]
    companies, foot, line = read_sheet(openpyxl.load_workbook(path, read_only=True), year)
    apply_notes(companies, foot, old, strict=False)
    write(old, year, companies, line)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
