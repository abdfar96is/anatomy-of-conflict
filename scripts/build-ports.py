#!/usr/bin/env python3
"""Builds public/data/ports/ports.json and meta.json: the World Port Index (Pub. 150) of the US National
Geospatial-Intelligence Agency (NGA), a work of the United States government, in the public domain. Not part of the
site's build. Needs only Python's standard library.

  python3 scripts/build-ports.py --refresh        the monthly job: download, and rewrite the files when the data changed
  python3 scripts/build-ports.py --csv file.csv   build from a copy of the source's CSV (UpdatedPub150.csv)

Where the data comes from: NGA's Maritime Safety Information site. Its programming interface gives the whole index
as CSV (API); while the site is under maintenance it answers with a notice that offers the same CSV in a zip file
(FALLBACK), and the script takes that. Nothing else is read.

What it keeps: every port of the index with its number, names, UN/LOCODE, position, the country and water body as the
source writes them, the source's harbor size, type, use and shelter, its depths and largest vessel, the facilities
and services it states (each Yes, No or not stated), its repairs, dry dock and railway classes, and the Sailing
Directions volume that describes it. Every value is the source's. A blank, "Unknown" or zero is kept as "not
stated", never as "no".

One thing is worked out here: the atlas's state for a port, from the source's country name (LANDS). A territory the
atlas does not draw separately has none, and the port still shows the source's own name for it.

The refresh never guesses: it stops with exit code 3, writing nothing, when the source cannot be read, its columns
changed, a value is one this script does not know (a new country name, harbor type, class), or the number of ports
moved by more than a third against the file it would replace.
"""
import argparse, csv, datetime, io, json, os, sys, urllib.request, zipfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'data', 'ports')
API = 'https://msi.nga.mil/api/publications/world-port-index?output=csv'
FALLBACK = 'https://msi.nga.mil/apology_objects/WPI.zip'

# The source's classes, in the order the lens shows them; the index of each is what the file stores.
SIZES = ['Large', 'Medium', 'Small', 'Very Small', '']
TYPES = ['Coastal (Natural)', 'Coastal (Breakwater)', 'Coastal (Tide Gates)', 'River (Natural)', 'River (Basins)',
         'River (Tide Gates)', 'Canal or Lake', 'Open Roadstead', 'Typhoon Harbor', '']
USES = ['Cargo', 'Fishing', 'Ferry', 'Military', '']
SHELTER = ['Excellent', 'Good', 'Fair', 'Poor', 'None', '']
REPAIRS = ['Major', 'Moderate', 'Limited', 'Emergency Only', 'None', '']
GRADES = ['Large', 'Medium', 'Small', 'None', '']  # dry dock and railway
# The Yes / No / not stated columns kept, in bit order: the file's key, and the source's column.
FLAGS = [
    ('container', 'Facilities - Container'), ('roro', 'Facilities - Ro-Ro'), ('solid', 'Facilities - Solid Bulk'),
    ('liquid', 'Facilities - Liquid Bulk'), ('breakbulk', 'Facilities - Breakbulk'), ('oil', 'Facilities - Oil Terminal'),
    ('lng', 'Facilities - LNG Terminal'), ('wharves', 'Facilities - Wharves'), ('anchorage', 'Facilities - Anchorage'),
    ('cranes', 'Cranes Container'), ('entry', 'First Port of Entry'), ('pilot', 'Pilotage - Compulsory'),
    ('tugs', 'Tugs - Assistance'), ('vts', 'Vessel Traffic Service'), ('security', 'Port Security'),
    ('fuel', 'Supplies - Fuel Oil'), ('diesel', 'Supplies - Diesel Oil'), ('water', 'Supplies - Potable Water'),
    ('provisions', 'Supplies - Provisions'), ('medical', 'Medical Facilities'), ('rail', 'Communications - Rail'),
    ('airport', 'Communications - Airport'),
]
# Measures kept, in tenths of a metre (0: not stated): the file's key, and the source's column.
MEASURES = [
    ('tide', 'Tidal Range (m)'), ('channel', 'Channel Depth (m)'), ('anchor', 'Anchorage Depth (m)'), ('pier', 'Cargo Pier Depth (m)'),
    ('oilDepth', 'Oil Terminal Depth (m)'), ('lngDepth', 'Liquified Natural Gas Terminal Depth (m)'),
    ('length', 'Maximum Vessel Length (m)'), ('beam', 'Maximum Vessel Beam (m)'), ('draft', 'Maximum Vessel Draft (m)'),
]
NEEDED = ['World Port Index Number', 'Main Port Name', 'Alternate Port Name', 'UN/LOCODE', 'Country Code', 'World Water Body',
          'Sailing Direction or Publication', 'Publication Link', 'Harbor Size', 'Harbor Type', 'Harbor Use', 'Shelter Afforded',
          'Repairs', 'Dry Dock', 'Railway', 'Latitude', 'Longitude', 'OID_'] + [c for _, c in FLAGS] + [c for _, c in MEASURES]

# The source's country names and the atlas's state for each (None: the atlas does not draw it separately).
LANDS = {
    'Albania': 'ALB', 'Algeria': 'DZA', 'American Samoa': 'ASM', 'Angola': 'AGO', 'Antarctica': 'ATA', 'Antigua and Barbuda': 'ATG',
    'Argentina': 'ARG', 'Aruba': 'ABW', 'Australia': 'AUS', 'Bahrain': 'BHR', 'Bangladesh': 'BGD', 'Barbados': 'BRB', 'Belgium': 'BEL',
    'Belize': 'BLZ', 'Benin': 'BEN', 'Bermuda': 'BMU', 'Bosnia and Herzegovina': 'BIH', 'Brazil': 'BRA',
    'British Indian Ocean Territory': 'IOT', 'British Virgin Islands': 'VGB', 'Brunei': 'BRN', 'Bulgaria': 'BGR', 'Burma': 'MMR',
    'Cabo Verde': 'CPV', 'Cambodia': 'KHM', 'Cameroon': 'CMR', 'Canada': 'CAN', 'Caribbean Netherlands': None, 'Cayman Islands': 'CYM',
    'Chile': 'CHL', 'China': 'CHN', 'Christmas Island': 'IOA', 'Colombia': 'COL', 'Comoros': 'COM', 'Congo (Brazzaville)': 'COG',
    'Congo (Kinshasa)': 'COD', 'Cook Islands': 'COK', 'Costa Rica': 'CRI', "Cote D'Ivoire": 'CIV', 'Croatia': 'HRV', 'Cuba': 'CUB',
    'Curacao': 'CUW', 'Cyprus': 'CYP', 'Denmark': 'DNK', 'Djibouti': 'DJI', 'Dominica': 'DMA', 'Dominican Republic': 'DOM',
    'Ecuador': 'ECU', 'Egypt': 'EGY', 'El Salvador': 'SLV', 'Equatorial Guinea': 'GNQ', 'Eritrea': 'ERI', 'Estonia': 'EST',
    'Falkland Islands (Islas Malvinas)': 'FLK', 'Faroe Islands': 'FRO', 'Federated States of Micronesia': 'FSM', 'Fiji': 'FJI',
    'Finland': 'FIN', 'France': 'FRA', 'French Guiana': None, 'French Polynesia': 'PYF', 'Gabon': 'GAB', 'Georgia': 'GEO',
    'Germany': 'DEU', 'Ghana': 'GHA', 'Gibraltar': None, 'Greece': 'GRC', 'Greenland': 'GRL', 'Grenada': 'GRD', 'Guadeloupe': None,
    'Guam': 'GUM', 'Guatemala': 'GTM', 'Guernsey': 'GGY', 'Guinea': 'GIN', 'Guinea-Bissau': 'GNB', 'Guyana': 'GUY', 'Haiti': 'HTI',
    'Honduras': 'HND', 'Hong Kong': 'HKG', 'Iceland': 'ISL', 'India': 'IND', 'Indonesia': 'IDN', 'Iran': 'IRN', 'Iraq': 'IRQ',
    'Ireland': 'IRL', 'Isle of Man': 'IMN', 'Israel': 'ISR', 'Italy': 'ITA', 'Jamaica': 'JAM', 'Japan': 'JPN', 'Jersey': 'JEY',
    'Johnson Atoll': None, 'Jordan': 'JOR', 'Kenya': 'KEN', 'Kiribati': 'KIR', 'Kuwait': 'KWT', 'Latvia': 'LVA', 'Lebanon': 'LBN',
    'Liberia': 'LBR', 'Libya': 'LBY', 'Lithuania': 'LTU', 'Macau': 'MAC', 'Madagascar': 'MDG', 'Malaysia': 'MYS', 'Maldives': 'MDV',
    'Malta': 'MLT', 'Marshall Islands': 'MHL', 'Martinique': None, 'Mauritania': 'MRT', 'Mauritius': 'MUS', 'Mexico': 'MEX',
    'Midway Islands': None, 'Monaco': 'MCO', 'Montenegro': 'MNE', 'Morocco': 'MAR', 'Mozambique': 'MOZ', 'Namibia': 'NAM',
    'Nauru': 'NRU', 'Netherlands': 'NLD', 'New Caledonia': 'NCL', 'New Zealand': 'NZL', 'Nicaragua': 'NIC', 'Nigeria': 'NGA',
    'Niue': 'NIU', 'Norfolk Island': 'NFK', 'North Korea': 'PRK', 'Northern Mariana Islands': 'MNP', 'Norway': 'NOR', 'Oman': 'OMN',
    'Pakistan': 'PAK', 'Palau': 'PLW', 'Panama': 'PAN', 'Papua New Guinea': 'PNG', 'Paraguay': 'PRY', 'Peru': 'PER',
    'Philippines': 'PHL', 'Poland': 'POL', 'Portugal': 'PRT', 'Puerto Rico': 'PRI', 'Qatar': 'QAT', 'Reunion': None, 'Romania': 'ROU',
    'Russia': 'RUS', 'Saint Helena, Ascension, and Tristan da Cunha': 'SHN', 'Saint Kitts and Nevis': 'KNA', 'Saint Lucia': 'LCA',
    'Saint Pierre and Miquelon': 'SPM', 'Saint Vincent and the Grenadines (Windward Islands)': 'VCT', 'Samoa': 'WSM',
    'Sao Tome and Principe': 'STP', 'Saudi Arabia': 'SAU', 'Senegal': 'SEN', 'Seychelles': 'SYC', 'Sierra Leone': 'SLE',
    'Singapore': 'SGP', 'Sint Maarten': 'SXM', 'Slovenia': 'SVN', 'Solomon Islands': 'SLB', 'Somalia': 'SOM', 'South Africa': 'ZAF',
    'South Georgia and South Sandwich Islands': 'SGS', 'South Korea': 'KOR', 'Spain': 'ESP', 'Sri Lanka': 'LKA', 'Sudan': 'SDN',
    'Suriname': 'SUR', 'Svalbard': None, 'Sweden': 'SWE', 'Syria': 'SYR', 'Taiwan': 'TWN', 'Tanzania': 'TZA', 'Thailand': 'THA',
    'The Bahamas': 'BHS', 'The Gambia': 'GMB', 'Timor-Leste': 'TLS', 'Togo': 'TGO', 'Tonga': 'TON', 'Trinidad and Tobago': 'TTO',
    'Tunisia': 'TUN', 'Turkey': 'TUR', 'Turks and Caicos Islands': 'TCA', 'Tuvalu': 'TUV', 'U.S. Virgin Islands': 'VIR',
    'Ukraine': 'UKR', 'United Arab Emirates': 'ARE', 'United Kingdom': 'GBR', 'United States': 'USA', 'Uruguay': 'URY',
    'Vanuatu': 'VUT', 'Venezuela': 'VEN', 'Vietnam': 'VNM', 'Wake Island': None, 'Wallis and Futuna': 'WLF', 'Western Sahara': 'ESH',
    'Yemen': 'YEM',
}


class Stop(Exception):
    """Something a person must look at: nothing is written."""


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'atlas-data-refresh'})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        # the maintenance notice comes with status 503: the caller reads what it is
        return e.read()


def is_csv(raw):
    return raw[:400].lstrip(b'\xef\xbb\xbf').startswith(b'OID_') or b'World Port Index Number' in raw[:400]


def download():
    """The source's CSV as text: from the interface, or from the zip file the maintenance notice offers."""
    try: raw = get(API)
    except Exception as e: raise Stop(f'the World Port Index could not be read: {e}')
    if is_csv(raw): return raw.decode('utf-8-sig'), API
    print('The interface did not answer with CSV (the site may be under maintenance): trying the zip file it offers.')
    try:
        z = zipfile.ZipFile(io.BytesIO(get(FALLBACK)))
        names = [n for n in z.namelist() if n.lower().endswith('.csv')]
        if len(names) != 1: raise Stop(f'the zip file does not hold exactly one CSV: {z.namelist()}')
        raw = z.read(names[0])
    except Stop: raise
    except Exception as e: raise Stop(f'neither the interface nor the zip file gave the index: {e}')
    if not is_csv(raw): raise Stop('the zip file\'s CSV does not look like the World Port Index')
    return raw.decode('utf-8-sig'), FALLBACK


def clean(v):
    v = (v or '').strip()
    return '' if v == 'Unknown' else v


def index(options, v, what, name):
    v = clean(v)
    if v not in options: raise Stop(f'unknown {what} "{v}" for {name}: add it to the script and to the lens')
    return options.index(v)


def tenths(v, col, name):
    v = (v or '').strip()
    if not v: return 0
    try: f = float(v)
    except ValueError: raise Stop(f'{col} of {name} is not a number: {v}')
    if not 0 <= f < 2000: raise Stop(f'implausible {col} for {name}: {v}')
    return round(f * 10)


def assemble(text):
    reader = csv.DictReader(io.StringIO(text))
    missing = [c for c in NEEDED if c not in (reader.fieldnames or [])]
    if missing: raise Stop(f'the source\'s columns changed; missing: {missing}')
    rows = list(reader)
    # the source's own order is by its record number, which keeps a repeated port number's ports in a fixed order
    rows.sort(key=lambda r: (int(float(r['World Port Index Number'])), float(r['OID_'])))
    out, seen, lands, waters, pubs, repeated = [], {}, [], [], [], 0
    for r in rows:
        name = r['Main Port Name'].strip()
        num = str(int(float(r['World Port Index Number'])))
        if not name: raise Stop(f'port {num} has no name')
        # three numbers stand for two ports each in the source: the later one gets a letter
        k = seen.get(num, 0); seen[num] = k + 1
        if k: repeated += 1
        if k > 25: raise Stop(f'port number {num} is repeated too often')
        ident = num + ('' if not k else 'abcdefghijklmnopqrstuvwxyz'[k])
        try: lat, lon = float(r['Latitude']), float(r['Longitude'])
        except ValueError: raise Stop(f'no position for {name}')
        if not (-180 <= lon <= 180 and -90 <= lat <= 90): raise Stop(f'implausible position for {name}')
        land = r['Country Code'].strip()
        if land not in LANDS: raise Stop(f'unknown country name "{land}" for {name}: add it to LANDS')
        if land not in lands: lands.append(land)
        water = r['World Water Body'].strip()
        if water not in waters: waters.append(water)
        pub = (r['Sailing Direction or Publication'].strip(), r['Publication Link'].strip())
        if pub not in pubs: pubs.append(pub)
        yes = no = 0
        for bit, (_, col) in enumerate(FLAGS):
            v = clean(r[col])
            if v == 'Yes': yes |= 1 << bit
            elif v == 'No': no |= 1 << bit
            elif v: raise Stop(f'unexpected value "{v}" in {col} for {name}')
        out.append({
            'id': ident, 'n': name, 'an': r['Alternate Port Name'].strip(), 'lo': r['UN/LOCODE'].strip(),
            'x': round(lon * 10000), 'y': round(lat * 10000), 'l': lands.index(land), 'w': waters.index(water), 'p': pubs.index(pub),
            's': index(SIZES, r['Harbor Size'], 'harbor size', name), 't': index(TYPES, r['Harbor Type'], 'harbor type', name),
            'u': index(USES, r['Harbor Use'], 'harbor use', name), 'sh': index(SHELTER, r['Shelter Afforded'], 'shelter', name),
            'rp': index(REPAIRS, r['Repairs'], 'repairs class', name), 'dd': index(GRADES, r['Dry Dock'], 'dry dock class', name),
            'rw': index(GRADES, r['Railway'], 'railway class', name), 'fy': yes, 'fn': no,
            **{key: tenths(r[col], col, name) for key, col in MEASURES},
        })
    cols = ['id', 'n', 'an', 'lo', 'x', 'y', 'l', 'w', 'p', 's', 't', 'u', 'sh', 'rp', 'dd', 'rw', 'fy', 'fn'] + [k for k, _ in MEASURES]
    data = {
        # the lists the columns point into: the source's country names with the atlas's state for each ('' where the
        # atlas draws none), its water bodies, its Sailing Directions volumes, and its classes in the lens's order
        'lands': lands, 'iso': [LANDS[l] or '' for l in lands], 'waters': waters,
        'pubs': [{'name': n, 'url': u} for n, u in pubs],
        'sizes': SIZES, 'types': TYPES, 'uses': USES, 'shelter': SHELTER, 'repairs': REPAIRS, 'grades': GRADES,
        'flags': [k for k, _ in FLAGS], 'measures': [k for k, _ in MEASURES],
        # one entry per port, column by column: positions in ten-thousandths of a degree, measures in tenths of a metre
        # (0: not stated), fy and fn the bits of the flags the source answers Yes and No (neither: not stated)
        **{c: [p[c] for p in out] for c in cols},
    }
    counts = {
        'ports': len(out), 'lands': len(lands), 'states': len({LANDS[l] for l in lands if LANDS[l]}),
        'noState': sum(1 for p in out if not LANDS[lands[p['l']]]), 'repeatedNumbers': repeated,
        'bySize': {(s or 'Not stated'): sum(1 for p in out if p['s'] == i) for i, s in enumerate(SIZES)},
        'stated': {k: sum(1 for p in out if (p['fy'] | p['fn']) >> bit & 1) for bit, (k, _) in enumerate(FLAGS)},
    }
    return data, counts


def write(data, counts, url):
    os.makedirs(OUT, exist_ok=True)
    meta_file = os.path.join(OUT, 'meta.json')
    old = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    meta = {**old, 'retrieved': datetime.date.today().isoformat(), 'retrievedFrom': url, 'counts': counts}
    json.dump(data, open(os.path.join(OUT, 'ports.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(meta, open(meta_file, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    print('written:', counts['ports'], 'ports,', counts['lands'], 'country names')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true'); ap.add_argument('--csv')
    a = ap.parse_args()
    if not a.refresh and not a.csv: ap.error('give --refresh or --csv')
    if a.csv: text, url = open(a.csv, encoding='utf-8-sig').read(), None
    else: text, url = download()
    data, counts = assemble(text)
    data_file, meta_file = os.path.join(OUT, 'ports.json'), os.path.join(OUT, 'meta.json')
    held = json.load(open(meta_file, encoding='utf8')) if os.path.exists(meta_file) else {}
    before = held.get('counts', {}).get('ports')
    if a.refresh and before and not (before * 2 / 3 <= counts['ports'] <= before * 4 / 3):
        raise Stop(f'the number of ports moved from {before} to {counts["ports"]}: more than a third, look before publishing')
    if os.path.exists(data_file) and json.load(open(data_file, encoding='utf8')) == data:
        print('The World Port Index is unchanged: nothing to do.'); return
    write(data, counts, url or held.get('retrievedFrom') or API)


try:
    main()
except Stop as e:
    print('STOPPED, a person must look at this:', e, file=sys.stderr)
    sys.exit(3)
