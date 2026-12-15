#!/usr/bin/env python3
"""Builds public/data/sanctions/sanctions.json and meta.json: how many of the designations on three official sanctions
lists are linked to each state, counts only (no name of any person or entity is kept). Not part of the site's build.
Needs only Python's standard library.

  python3 scripts/build-sanctions.py --refresh        the monthly job: download the three lists, rewrite when changed
  python3 scripts/build-sanctions.py --saved DIR      build from the three files saved before in DIR
                                                      (ofac.xml, eu.xml, uk.xml)

The lists, each read from its publisher and never merged with the others (they share no identifiers, so a person on
two lists cannot be matched without guessing):
  - ofac: the US Treasury's Specially Designated Nationals and Blocked Persons List (OFAC SDN), a US government work in
    the public domain (data.gov lists it under CC0 1.0);
  - eu:   the EU's consolidated list of persons, groups and entities subject to financial sanctions (the Financial
    Sanctions Files, published by the European Commission), CC BY 4.0 under the Commission's reuse policy;
  - uk:   the UK Sanctions List (FCDO), under the Open Government Licence v3.0.
The UN Security Council's consolidated list is NOT read: the UN's terms of use allow personal, non-commercial use only,
"without any right to resell or redistribute" or to "compile or create derivative works". The EU and UK lists carry
the UN's designations themselves and say which ones they are: the file counts those apart (`un`).

What "linked to a state" means here: the designation names the state as a nationality or citizenship, or gives an
address in it. A designation linked to several states counts once for each; one with no country (common for vessels,
aircraft and some groups) counts for none. Places of birth and the flag a ship flies are NOT links. The count is not a
measure of sanctions ON a state (embargoes and sectoral measures are not lists of names): a state hosting front
companies (an address) is linked as much as the state whose nationals they serve.

Per list and state: n (designations linked), p (individuals), e (entities), v (vessels and aircraft), un (of n, those
the list marks as UN designations; null for OFAC, which does not mark them), r (the three largest programmes or regimes
among them, as the list names them, with their counts).

The refresh never guesses: it stops with exit code 3, writing nothing, when a list cannot be read or parsed, holds
fewer designations than a floor, is dated more than 90 days ago, moved by more than a third against the file held, or
names a country the table below cannot place for more than 3% of its links (a new spelling: add it to ALIASES).
"""
import argparse, datetime, json, os, re, sys, unicodedata, urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'sanctions')
INDEX = os.path.join(ROOT, 'public', 'data', 'geo', 'country_index.json')
URLS = {
    'ofac': 'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.XML',
    'eu': 'https://webgate.ec.europa.eu/fsd/fsf/public/files/xmlFullSanctionsList_1_1/content?token=dG9rZW4tMjAxNw',
    'uk': 'https://sanctionslist.fcdo.gov.uk/docs/UK-Sanctions-List.xml',
}
LISTS = ('ofac', 'eu', 'uk')
FLOOR = {'ofac': 5000, 'eu': 2000, 'uk': 2000}
TOP_REGIMES = 3

# The lists' own spellings that the atlas's country index does not hold under that name. None: a place the atlas has no
# state for (it is reported under `unplaced`, never given to a state). A name in neither the index nor this table is
# also reported, and stops the refresh past 3% of the links.
ALIASES = {
    # OFAC
    'bahamas the': 'BHS', 'burma': 'MMR', 'cabo verde': 'CPV', 'congo democratic republic of the': 'COD',
    'congo republic of the': 'COG', 'cote d ivoire': 'CIV', 'czech republic': 'CZE', 'korea north': 'PRK',
    'korea south': 'KOR', 'laos': 'LAO', 'man isle of': 'IMN', 'north macedonia the republic of': 'MKD',
    'palestinian': 'PSE', 'west bank': 'PSE', 'region gaza': 'PSE', 'region north gaza': 'PSE',
    'region northern gaza': 'PSE', 'region west bank': 'PSE', 'region russia': 'RUS', 'region iran': 'IRN',
    'region northern mali': 'MLI', 'the gambia': 'GMB', 'virgin islands british': 'VGB', 'macau': 'MAC',
    'hong kong': 'HKG', 'kosovo': 'KOS', 'taiwan': 'TWN', 'turkey': 'TUR', 'united states': 'USA',
    'region crimea': None, 'region jammu and kashmir': None, 'region kashmir': None, 'region kafia kingi': None,
    'region commonwealth of independent states': None, 'gibraltar': None,
    # EU (its descriptions, upper case in the file)
    'bosnia and herzegowina': 'BIH', 'congo democratic republic of': 'COD', 'congo people s republic of': 'COG',
    'iran islamic republic of': 'IRN', 'korea democratic people s republic of': 'PRK', 'moldova republic of': 'MDA',
    'palestinian territory occupied': 'PSE', 'russian federation': 'RUS', 'syrian arab republic': 'SYR',
    'tanzania united republic of': 'TZA', 'virgin islands british': 'VGB', 'viet nam': 'VNM',
    'netherlands antilles': None, 'serbia and montenegro': None,
    # UK
    'cape verde': 'CPV', 'congo': 'COG', 'congo democratic republic': 'COD', 'dprk': 'PRK', 'north korea': 'PRK',
    'south korea': 'KOR', 'occupied palestinian territories': 'PSE', 'st kitts and nevis': 'KNA', 'st lucia': 'LCA',
    'myanmar': 'MMR', 'vietnam': 'VNM', 'russia': 'RUS', 'iran': 'IRN', 'syria': 'SYR',
}
UNKNOWN = {'unknown', 'undetermined', ''}


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def fold(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]+', ' ', re.sub(r'\(was .*?\)', '', s)).strip()


def resolver():
    idx = json.load(open(INDEX, encoding='utf8'))
    by = {}
    for keys in (lambda c: [c.get('name'), c.get('nameLong')], lambda c: [c.get('sovereign')]):
        for c in idx:
            for n in keys(c):
                if n and fold(n) not in by: by[fold(n)] = c['iso3']
    known = {c['iso3'] for c in idx}

    def iso(name):
        k = fold(name)
        if k in UNKNOWN: return 'skip'
        if k in ALIASES: return ALIASES[k]
        return by.get(k, 'unplaced')
    return iso, known


def tag(e): return e.tag.rsplit('}', 1)[-1]


def kids(e, name): return [x for x in e.iter() if tag(x) == name]


def parse_ofac(root):
    pub = next((x.text for x in root.iter() if tag(x) == 'Publish_Date'), None)
    try: date = datetime.datetime.strptime(pub or '', '%m/%d/%Y').date()
    except ValueError: raise Stop(f'OFAC: no publication date ({pub!r})')
    kinds = {'Individual': 'p', 'Entity': 'e', 'Vessel': 'v', 'Aircraft': 'v'}
    out = []
    for e in root:
        if tag(e) != 'sdnEntry': continue
        t = kinds.get(next((x.text for x in e if tag(x) == 'sdnType'), None))
        if not t: raise Stop(f'OFAC: an entry of an unknown type in uid {next((x.text for x in e if tag(x) == "uid"), "?")}')
        places = []
        for x in kids(e, 'address') + kids(e, 'nationality') + kids(e, 'citizenship'):
            places += [c.text for c in x if tag(c) == 'country']
        progs = sorted({x.text for x in kids(e, 'program') if x.text})
        out.append((t, places, progs, None))
    return date, out


def parse_eu(root):
    gen = root.get('generationDate', '')[:10]
    try: date = datetime.date.fromisoformat(gen)
    except ValueError: raise Stop(f'EU: no generation date ({gen!r})')
    kinds = {'person': 'p', 'enterprise': 'e'}
    out = []
    for e in root:
        if tag(e) != 'sanctionEntity': continue
        st = next((x for x in e if tag(x) == 'subjectType'), None)
        t = kinds.get(st.get('code') if st is not None else None)
        if not t: raise Stop(f'EU: an entity of an unknown subject type (logicalId {e.get("logicalId")})')
        places = [x.get('countryDescription') for x in e if tag(x) in ('citizenship', 'address')]
        progs = sorted({x.get('programme') for x in e if tag(x) == 'regulation' and x.get('programme')})
        out.append((t, places, progs, bool((e.get('unitedNationId') or '').strip())))
    return date, out


def uk_regime(s):
    s = re.sub(r'^The ', '', (s or '').strip())
    s = re.sub(r' \(EU Exit\)', '', s)
    return re.sub(r' Regulations \d{4}$', '', s).strip()


def parse_uk(root):
    gen = root.findtext('DateGenerated') or ''
    try: date = datetime.datetime.strptime(gen, '%d/%m/%Y').date()
    except ValueError: raise Stop(f'UK: no generation date ({gen!r})')
    kinds = {'Individual': 'p', 'Entity': 'e', 'Ship': 'v'}
    out = []
    for e in root.findall('Designation'):
        t = kinds.get(e.findtext('IndividualEntityShip'))
        if not t: raise Stop(f'UK: a designation of an unknown type ({e.findtext("UniqueID")})')
        places = [x.text for x in e.iter('AddressCountry')] + [x.text for x in e.iter('Nationality')]
        reg = uk_regime(e.findtext('RegimeName'))
        out.append((t, places, [reg] if reg else [], 'UN' in (e.findtext('DesignationSource') or '').split('|')))
    return date, out


PARSE = {'ofac': parse_ofac, 'eu': parse_eu, 'uk': parse_uk}


def count(key, date, entries, iso, known):
    states, unplaced, links, lost, nolink = {}, {}, 0, 0, 0
    for t, places, progs, un in entries:
        linked = set()
        for name in places:
            x = iso(name or '')
            if x == 'skip': continue
            links += 1
            if x is None or x == 'unplaced' or x not in known:
                lost += 1; label = (name or '').strip(); unplaced[label] = unplaced.get(label, 0) + 1
            else: linked.add(x)
        if not linked: nolink += 1
        for x in linked:
            s = states.setdefault(x, {'n': 0, 'p': 0, 'e': 0, 'v': 0, 'un': 0 if un is not None else None, 'r': {}})
            s['n'] += 1; s[t] += 1
            if un: s['un'] += 1
            for p in progs: s['r'][p] = s['r'].get(p, 0) + 1
    for s in states.values():
        s['r'] = sorted(s['r'].items(), key=lambda kv: (-kv[1], kv[0]))[:TOP_REGIMES]
        s['r'] = [[k, v] for k, v in s['r']]
    head = {'date': date.isoformat(), 'total': len(entries), 'linked': len(entries) - nolink, 'noLink': nolink,
            'links': links, 'unplacedLinks': lost, 'states': len(states),
            'unplaced': dict(sorted(unplaced.items(), key=lambda kv: (-kv[1], kv[0])))}
    return head, dict(sorted(states.items()))


def fetch(key):
    try:
        req = urllib.request.Request(URLS[key], headers={'User-Agent': 'atlas-data-refresh'})
        with urllib.request.urlopen(req, timeout=300) as r: return r.read()
    except Exception as e: raise Stop(f'{key}: the list could not be downloaded ({URLS[key]}): {e}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--saved')
    a = ap.parse_args()
    if not a.refresh and not a.saved: ap.error('give --refresh or --saved DIR')
    today = datetime.date.today()
    iso, known = resolver()
    data, heads = {}, {}
    for key in LISTS:
        raw = open(os.path.join(a.saved, key + '.xml'), 'rb').read() if a.saved else fetch(key)
        try: root = ET.fromstring(raw)
        except ET.ParseError as e: raise Stop(f'{key}: not XML: {e}')
        date, entries = PARSE[key](root)
        if len(entries) < FLOOR[key]: raise Stop(f'{key}: only {len(entries)} designations (floor {FLOOR[key]})')
        if a.refresh and (today - date).days > 90: raise Stop(f'{key}: the list is dated {date}, more than 90 days ago')
        if date > today + datetime.timedelta(days=1): raise Stop(f'{key}: dated in the future ({date})')
        head, states = count(key, date, entries, iso, known)
        if head['unplacedLinks'] > 0.03 * max(head['links'], 1):
            raise Stop(f'{key}: {head["unplacedLinks"]} of {head["links"]} links name a place not in the table: {list(head["unplaced"])[:12]}')
        heads[key], data[key] = head, states
    data_file, meta_file = os.path.join(OUT, 'sanctions.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    for key in LISTS:
        before = held.get('lists', {}).get(key, {}).get('total')
        now = heads[key]['total']
        if a.refresh and before and not (before * 2 / 3 <= now <= before * 4 / 3):
            raise Stop(f'{key}: designations moved from {before} to {now}: more than a third, look before publishing')
    out = {k: data[k] for k in LISTS}
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == out and all(held.get('lists', {}).get(k, {}).get('date') == heads[k]['date'] for k in LISTS):
        print('The three lists are unchanged: nothing to do.'); return
    os.makedirs(OUT, exist_ok=True)
    meta = {**held, 'retrieved': today.isoformat(), 'lists': heads}
    json.dump(out, open(data_file, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', {k: {x: heads[k][x] for x in ('date', 'total', 'linked', 'states', 'unplacedLinks')} for k in LISTS})


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
