// Builds the Organized violence lens's files (public/data/violence/) from two UCDP event datasets (Uppsala Conflict
// Data Program, CC BY 4.0): the Georeferenced Event Dataset (GED, final, one version a year, 1989 to its last year) and
// the Candidate Events Dataset (provisional, released monthly, for the months after GED's last year). Not part of the
// site build. Run monthly by .github/workflows/update-violence.yml; by hand:
//
//   npx tsx scripts/build-violence.ts            read UCDP's downloads page; rebuild only when a file there is new
//   npx tsx scripts/build-violence.ts --force    rebuild whatever the page holds
//   npx tsx scripts/build-violence.ts --local <dir> <ged version>  build from CSV files already in <dir> (GEDEvent_v*.csv)
//
// It needs `unzip`, and about 3 GB of memory for GED (NODE_OPTIONS=--max-old-space-size=6000).
//
// What it writes, and nothing else:
// - violence.json: per state and year, the number of events and the sums of UCDP's best, low and high estimates of
//   deaths, the best estimate split by UCDP's three types of violence (1 state-based, 2 non-state, 3 one-sided against
//   civilians), and the civilians among the deaths. Every event of the two datasets is counted; none is filtered.
// - cells.json: per year, the 0.5-degree cells of UCDP's PRIO-GRID (the event's `priogrid_gid`) where events located to
//   a place, to within 25 km of one or to a second-order division (where_prec 1 to 3) happened: six numbers per cell,
//   the cell, the index in violence.json's `iso` of the state most of its events count for, the number of events and
//   the best estimate of deaths of each type. Events known only to a province, a wider area or the state (4 to 7) are in the
//   state's sums and never drawn, because their coordinates are a centroid and not where the event happened.
// - provinces.json: the events known only to a province (where_prec 4), which cells.json leaves out: per year, five
//   numbers per province, its index in `provinces` (the state and Natural Earth's code of the province, as in
//   geo/admin1/areas/), the number of events and the best estimate of deaths of each type. The province is the one of
//   geo/admin1/areas/ (Natural Earth's, built by scripts/build-admin1.ts) that UCDP's coordinates for the event, the
//   province's own centre point, fall in, among the provinces of the state the event counts for. An event whose point
//   falls in none of them is not placed (meta counts.provinceUnplaced) and stays in the state's sums only.
// - meta.json: the source, the two versions and files read, the citations UCDP asks for, the months the provisional
//   year covers, and counts the validator checks.
//
// The state is UCDP's: the state the event happened in (`country_id`), under today's code (GW below). The one exception
// is a state of the time that has since split, where the atlas's map draws the part on its own: an event that falls
// inside that part's shape (geo/countries.json) counts for it (SPLIT below). So an event in Gaza or the West Bank counts
// for Palestine (UCDP writes Israel), one in Kosovo for Kosovo and one in Croatia in 1991 for Croatia (UCDP writes
// Serbia (Yugoslavia)), one in the Azerbaijan SSR in 1990 for Azerbaijan (Russia (Soviet Union)), one in Juba in 1995
// for South Sudan, one in Dili in 1995 for Timor-Leste, one in Asmara in 1990 for Eritrea, and one in Somaliland for
// Somaliland. No other event is moved: a disputed area stays with the state UCDP names. The counts and the sums are this
// script's; every value summed is the source's.
//
// It never guesses. Exit 3, with nothing written: the page no longer reads the way this script expects, a download
// failed, a column is missing, an event's UCDP state is not in GW, or the number of states with
// events in the last final year moved by more than a third from the file the atlas holds.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import * as d3 from 'd3';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { formatJson } from './format-json';
import { entry } from './refresh-ucdp';
import { inRings } from './build-admin1';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'data', 'violence');
const PAGE = 'https://ucdp.uu.se/downloads/';
const plain = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').trim();
const stop = (msg: string): never => { console.error('STOPPED, a person must look at this: ' + msg); process.exit(3); };

/** UCDP's state (Gleditsch-Ward number) as the atlas's code (today's state). */
export const GW: Record<string, string> = {
  2: 'USA', 20: 'CAN', 31: 'BHS', 40: 'CUB', 41: 'HTI', 42: 'DOM', 51: 'JAM', 52: 'TTO', 53: 'BRB', 54: 'DMA', 55: 'GRD', 56: 'LCA', 57: 'VCT', 58: 'ATG', 60: 'KNA', 70: 'MEX', 80: 'BLZ', 90: 'GTM', 91: 'HND', 92: 'SLV', 93: 'NIC',
  94: 'CRI', 95: 'PAN', 100: 'COL', 101: 'VEN', 110: 'GUY', 115: 'SUR', 130: 'ECU', 135: 'PER', 140: 'BRA', 145: 'BOL',
  150: 'PRY', 155: 'CHL', 160: 'ARG', 165: 'URY', 200: 'GBR', 205: 'IRL', 210: 'NLD', 211: 'BEL', 212: 'LUX', 220: 'FRA', 225: 'CHE', 230: 'ESP',
  235: 'PRT', 255: 'DEU', 260: 'DEU', 290: 'POL', 305: 'AUT', 310: 'HUN', 316: 'CZE', 317: 'SVK', 325: 'ITA', 338: 'MLT',
  339: 'ALB', 341: 'MNE', 343: 'MKD', 344: 'HRV', 345: 'SRB', 346: 'BIH', 347: 'KOS', 349: 'SVN', 350: 'GRC', 352: 'CYP',
  355: 'BGR', 359: 'MDA', 360: 'ROU', 365: 'RUS', 366: 'EST', 367: 'LVA', 368: 'LTU', 369: 'UKR', 370: 'BLR', 371: 'ARM',
  372: 'GEO', 373: 'AZE', 375: 'FIN', 380: 'SWE', 385: 'NOR', 390: 'DNK', 395: 'ISL', 403: 'STP', 402: 'CPV', 404: 'GNB', 411: 'GNQ', 420: 'GMB', 432: 'MLI',
  433: 'SEN', 434: 'BEN', 435: 'MRT', 436: 'NER', 437: 'CIV', 438: 'GIN', 439: 'BFA', 450: 'LBR', 451: 'SLE', 452: 'GHA',
  461: 'TGO', 471: 'CMR', 475: 'NGA', 481: 'GAB', 482: 'CAF', 483: 'TCD', 484: 'COG', 490: 'COD', 500: 'UGA', 501: 'KEN',
  510: 'TZA', 516: 'BDI', 517: 'RWA', 520: 'SOM', 522: 'DJI', 530: 'ETH', 531: 'ERI', 540: 'AGO', 541: 'MOZ', 551: 'ZMB',
  552: 'ZWE', 553: 'MWI', 560: 'ZAF', 565: 'NAM', 570: 'LSO', 571: 'BWA', 572: 'SWZ', 580: 'MDG', 581: 'COM', 590: 'MUS', 591: 'SYC',
  600: 'MAR', 615: 'DZA', 616: 'TUN', 620: 'LBY', 625: 'SDN', 626: 'SSD', 630: 'IRN', 640: 'TUR', 645: 'IRQ', 651: 'EGY',
  652: 'SYR', 660: 'LBN', 663: 'JOR', 666: 'ISR', 670: 'SAU', 678: 'YEM', 680: 'YEM', 690: 'KWT', 692: 'BHR', 694: 'QAT',
  696: 'ARE', 698: 'OMN', 700: 'AFG', 701: 'TKM', 702: 'TJK', 703: 'KGZ', 704: 'UZB', 705: 'KAZ', 710: 'CHN', 712: 'MNG',
  713: 'TWN', 731: 'PRK', 732: 'KOR', 740: 'JPN', 750: 'IND', 760: 'BTN', 770: 'PAK', 771: 'BGD', 775: 'MMR', 780: 'LKA',
  781: 'MDV', 790: 'NPL', 800: 'THA', 811: 'KHM', 812: 'LAO', 816: 'VNM', 817: 'VNM', 820: 'MYS', 830: 'SGP', 835: 'BRN', 840: 'PHL',
  850: 'IDN', 860: 'TLS', 900: 'AUS', 910: 'PNG', 920: 'NZL', 935: 'VUT', 940: 'SLB', 950: 'FJI', 990: 'WSM',
};

/** A state of the time that has since split, the parts the atlas draws on their own, and the last year an event coded to
 *  the old state can lie in a part (the part's independence; none: any year, for parts that are not UN members). */
export const SPLIT: Record<string, { parts: string[]; until?: number }> = {
  SRB: { parts: ['KOS', 'BIH', 'HRV', 'SVN', 'MNE', 'MKD'] },
  RUS: { parts: ['UKR', 'BLR', 'MDA', 'EST', 'LVA', 'LTU', 'GEO', 'ARM', 'AZE', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'], until: 1991 },
  ISR: { parts: ['PSE'] },
  SDN: { parts: ['SSD'], until: 2011 },
  IDN: { parts: ['TLS'], until: 2002 },
  ETH: { parts: ['ERI'], until: 1993 },
  SOM: { parts: ['SOL'] },
  CYP: { parts: ['CYN'] },
};

/** The state an event counts for (see the head of the file); null when UCDP's state is not in GW. */
export function stateOf(locate: (lon: number, lat: number) => string | null, gw: string, year: number, lon: number, lat: number): string | null {
  const iso = GW[gw];
  if (!iso) return null;
  const sp = SPLIT[iso];
  if (!sp || (sp.until != null && year > sp.until)) return iso;
  const at = locate(lon, lat);
  return at && sp.parts.includes(at) ? at : iso;
}

/** The columns read from both datasets. */
const COLS = ['id', 'year', 'type_of_violence', 'where_prec', 'latitude', 'longitude', 'priogrid_gid', 'country', 'country_id', 'best', 'low', 'high', 'deaths_civilians', 'date_start'] as const;
type Row = Record<(typeof COLS)[number], string>;

/** Reads a CSV file record by record (quoted fields may hold commas, quotes and line breaks). */
async function readCsv(file: string, row: (r: Row) => void): Promise<number> {
  const rl = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
  let head: string[] | null = null, idx: number[] = [], cells: string[] = [], cell = '', quoted = false, n = 0;
  const end = () => {
    cells.push(cell); cell = '';
    if (!head) {
      head = cells.map((h) => h.replace(/^\uFEFF/, '').trim());
      idx = COLS.map((c) => head!.indexOf(c));
      const missing = COLS.filter((_, i) => idx[i]! < 0);
      if (missing.length) stop(`${path.basename(file)} has no column ${missing.join(', ')}`);
    } else if (cells.length > 1) {
      const o = {} as Row;
      COLS.forEach((c, i) => { o[c] = cells[idx[i]!] ?? ''; });
      row(o); n++;
    }
    cells = [];
  };
  for await (const line of rl) {
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (quoted) {
        if (ch === '"') { if (line[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { cells.push(cell); cell = ''; }
      else cell += ch;
    }
    if (quoted) cell += '\n'; else end();
  }
  if (cell || cells.length) end();
  return n;
}

// ---- the atlas's shapes: which state a coordinate falls in

type Shape = { iso: string; f: Feature<Geometry>; b: [[number, number], [number, number]] };
function shapes(): Shape[] {
  const fc = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/geo/countries.json'), 'utf8')) as FeatureCollection<Geometry, { iso3: string }>;
  return fc.features.filter((f) => f.geometry && f.properties.iso3).map((f) => ({ iso: f.properties.iso3, f, b: d3.geoBounds(f) as Shape['b'] }));
}
export function locator(list: Shape[]) {
  const cache = new Map<string, string | null>();
  const inBox = (b: Shape['b'], lon: number, lat: number) => lat >= b[0][1] - 0.01 && lat <= b[1][1] + 0.01 && (b[0][0] <= b[1][0] ? lon >= b[0][0] - 0.01 && lon <= b[1][0] + 0.01 : lon >= b[0][0] - 0.01 || lon <= b[1][0] + 0.01);
  return (lon: number, lat: number): string | null => {
    const k = `${lon.toFixed(3)},${lat.toFixed(3)}`;
    let v = cache.get(k);
    if (v === undefined) {
      v = list.find((s) => inBox(s.b, lon, lat) && d3.geoContains(s.f, [lon, lat]))?.iso ?? null;
      cache.set(k, v);
    }
    return v;
  };
}

// ---- the provinces of a state (geo/admin1/, scripts/build-admin1.ts): which one a coordinate falls in

type Pt = [number, number];
/** A state's provinces as rings of whole-number points (1/per of a degree) with their codes; null when it has no file. */
export function provinceAreas(dir: string, iso: string): { per: number; ids: string[]; rings: Pt[][][] } | null {
  const lf = path.join(dir, iso + '.json'), af = path.join(dir, 'areas', iso + '.json');
  if (!fs.existsSync(lf) || !fs.existsSync(af)) return null;
  const L = JSON.parse(fs.readFileSync(lf, 'utf8')) as { per: number; lines: number[][] };
  const A = JSON.parse(fs.readFileSync(af, 'utf8')) as { ids: string[]; outer: number[][]; rings: number[][][] };
  const dec = (a: number[]) => { let x = 0, y = 0; const o: Pt[] = []; for (let i = 0; i < a.length; i += 2) o.push([(x += a[i]!), (y += a[i + 1]!)]); return o; };
  const lines = L.lines.map(dec), outer = A.outer.map(dec);
  const edge = (n: number) => { const m = n < 0 ? -1 - n : n, e = m < lines.length ? lines[m]! : outer[m - lines.length]!; return n < 0 ? [...e].reverse() : e; };
  return { per: L.per, ids: A.ids, rings: A.rings.map((u) => u.map((r) => r.flatMap((n, i) => (i ? edge(n).slice(1) : edge(n))))) };
}
/** The code of the state's province a coordinate falls in, or null. */
export function provinceLocator(dir = path.join(ROOT, 'public/data/geo/admin1')) {
  const cache = new Map<string, ReturnType<typeof provinceAreas>>();
  return (iso: string, lon: number, lat: number): string | null => {
    let A = cache.get(iso);
    if (A === undefined) cache.set(iso, (A = provinceAreas(dir, iso)));
    if (!A) return null;
    const i = A.rings.findIndex((u) => inRings(u, lon * A.per, lat * A.per));
    return i < 0 ? null : A.ids[i]!;
  };
}

/** The centre of a PRIO-GRID cell (0.5 degrees, numbered from 1 at the south-west corner, row by row eastwards). */
export const cellCentre = (gid: number): [number, number] => {
  const r = Math.floor((gid - 1) / 720), c = (gid - 1) % 720;
  return [-180 + (c + 0.5) * 0.5, -90 + (r + 0.5) * 0.5];
};

// ---- the build

/** Per state and year: events, best, low, high, best by type 1, 2, 3, civilians. */
const M_EV = 0, M_BEST = 1, M_LOW = 2, M_HIGH = 3, M_SB = 4, M_CIV = 7;
export const MEASURES = ['events', 'best', 'low', 'high', 'sb', 'ns', 'os', 'civ'] as const;

interface Input { ged: string; gedVersion: string; cand: { file: string; name: string }[]; citations: string[]; candVersion: string | null }

async function build(inp: Input) {
  const locate = locator(shapes());
  const sums = new Map<string, number[]>(); // "ISO:year" → measures
  const cells = new Map<number, Map<number, { v: number[]; by: Map<string, number> }>>(); // year → gid → [events, sb, ns, os], events per state
  const province = provinceLocator();
  const provs = new Map<number, Map<string, number[]>>(); // year → "ISO:code" → [events, sb, ns, os]
  let provPlaced = 0, provUnplaced = 0;
  let coarse = 0, drawn = 0, gedLast = 0, gedFirst = 9999, candEvents = 0, through = '';
  const byLoc: Record<string, number> = {}, moved: Record<string, number> = {};
  const add = (r: Row) => {
    const y = +r.year, lon = +r.longitude, lat = +r.latitude, type = +r.type_of_violence;
    if (!Number.isInteger(y) || ![1, 2, 3].includes(type) || !Number.isFinite(lon) || !Number.isFinite(lat)) stop(`event ${r.id}: year, type or coordinates unreadable`);
    const best = +r.best, low = +r.low, high = +r.high, civ = +r.deaths_civilians || 0;
    if (![best, low, high].every((x) => Number.isFinite(x) && x >= 0)) stop(`event ${r.id}: deaths unreadable`);
    const iso = stateOf(locate, r.country_id, y, lon, lat) ?? stop(`event ${r.id}: UCDP's state ${r.country_id} (${r.country}) is not in GW`);
    if (iso !== GW[r.country_id]) moved[`${GW[r.country_id]}>${iso}`] = (moved[`${GW[r.country_id]}>${iso}`] ?? 0) + 1;
    const k = `${iso}:${y}`, s = sums.get(k) ?? new Array(8).fill(0);
    s[M_EV]++; s[M_BEST] += best; s[M_LOW] += low; s[M_HIGH] += high; s[M_SB + type - 1] += best; s[M_CIV] += civ;
    sums.set(k, s);
    const prec = +r.where_prec;
    byLoc[prec] = (byLoc[prec] ?? 0) + 1;
    if (prec >= 1 && prec <= 3) {
      const gid = +r.priogrid_gid;
      if (!Number.isInteger(gid) || gid < 1 || gid > 259200) stop(`event ${r.id}: PRIO-GRID cell unreadable`);
      const m = cells.get(y) ?? new Map<number, { v: number[]; by: Map<string, number> }>(), c = m.get(gid) ?? { v: [0, 0, 0, 0], by: new Map<string, number>() };
      c.v[0]!++; c.v[type]! += best; c.by.set(iso, (c.by.get(iso) ?? 0) + 1);
      m.set(gid, c); cells.set(y, m); drawn++;
    } else {
      coarse++;
      if (prec === 4) {
        const code = province(iso, lon, lat);
        if (!code) provUnplaced++;
        else {
          const m = provs.get(y) ?? new Map<string, number[]>(), v = m.get(`${iso}:${code}`) ?? [0, 0, 0, 0];
          v[0]!++; v[type]! += best;
          m.set(`${iso}:${code}`, v); provs.set(y, m); provPlaced++;
        }
      }
    }
  };
  const gedN = await readCsv(inp.ged, (r) => { const y = +r.year; if (y > gedLast) gedLast = y; if (y < gedFirst) gedFirst = y; add(r); });
  // the candidate files: the newest file's version of an event wins; only the years after GED's last are kept
  const cand = new Map<string, Row>();
  for (const c of inp.cand) await readCsv(c.file, (r) => { cand.set(r.id, r); });
  for (const r of cand.values()) {
    if (+r.year <= gedLast) continue;
    add(r); candEvents++;
    const m = r.date_start.slice(0, 7);
    if (m > through) through = m;
  }
  const lastYear = candEvents ? Math.max(...[...cand.values()].map((r) => +r.year)) : gedLast;
  if (candEvents && lastYear !== gedLast + 1) stop(`the candidate events reach ${lastYear}, more than a year after GED's last year ${gedLast}`);

  const years = d3.range(gedFirst, lastYear + 1);
  const isos = [...new Set([...sums.keys()].map((k) => k.split(':')[0]!))].sort();
  const rows = Object.fromEntries(MEASURES.map((m, j) => [m, isos.map((iso) => years.map((y) => Math.round(sums.get(`${iso}:${y}`)?.[j] ?? 0)))]));
  const cellOut: Record<string, number[]> = {};
  let nCells = 0;
  for (const y of years) {
    const flat: number[] = [];
    for (const [gid, c] of [...(cells.get(y) ?? new Map<number, { v: number[]; by: Map<string, number> }>())].sort((a, b) => a[0] - b[0])) {
      // the state most of the cell's events of the year count for (a cell can straddle a border)
      const iso = [...c.by].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]![0];
      flat.push(gid, isos.indexOf(iso), ...c.v.map(Math.round)); nCells++;
    }
    cellOut[y] = flat;
  }
  const provKeys = [...new Set([...provs.values()].flatMap((m) => [...m.keys()]))].sort();
  const provOut = Object.fromEntries(years.map((y) => [y, [...(provs.get(y) ?? new Map<string, number[]>())].sort((a, b) => (a[0] < b[0] ? -1 : 1)).flatMap(([k, v]) => [provKeys.indexOf(k), ...v.map(Math.round)])]));
  const withLastFinal = isos.filter((_, i) => rows.events![i]![years.indexOf(gedLast)]! > 0).length;
  const held = path.join(OUT, 'meta.json');
  if (fs.existsSync(held)) {
    const was = (JSON.parse(fs.readFileSync(held, 'utf8')) as { counts: { withLastFinal: number } }).counts.withLastFinal;
    if (Math.abs(withLastFinal - was) > was / 3) stop(`states with events in the last final year moved from ${was} to ${withLastFinal}`);
  }
  const total = (j: number) => Math.round([...sums.values()].reduce((a, s) => a + s[j]!, 0));
  const meta = {
    source: {
      name: `UCDP Georeferenced Event Dataset, version ${inp.gedVersion}, and UCDP Candidate Events Dataset${inp.candVersion ? `, version ${inp.candVersion}` : ''}`,
      publisher: 'Uppsala Conflict Data Program (UCDP), Uppsala University',
      url: PAGE, license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      credit: 'UCDP, Uppsala University',
      gedVersion: inp.gedVersion, candidateFiles: inp.cand.map((c) => c.name),
      citations: inp.citations,
    },
    retrieved: new Date().toISOString().slice(0, 10),
    finalLast: gedLast,
    moved: Object.fromEntries(Object.entries(moved).sort()),
    provisional: candEvents ? { year: lastYear, through } : null,
    counts: { states: isos.length, firstYear: gedFirst, lastYear, events: gedN + candEvents, candidateEvents: candEvents, eventsDrawn: drawn, eventsCoarse: coarse, provinceEvents: provPlaced, provinceUnplaced: provUnplaced, provinces: provKeys.length, cells: nCells, deathsBest: total(M_BEST), withLastFinal },
  };
  fs.mkdirSync(OUT, { recursive: true });
  // one state per line, so a new version shows as a readable diff
  const lines = (a: number[][]) => `[\n${a.map((r) => JSON.stringify(r)).join(',\n')}\n]`;
  fs.writeFileSync(path.join(OUT, 'violence.json'), `{\n"years": ${JSON.stringify(years)},\n"iso": ${JSON.stringify(isos)},\n${MEASURES.map((m) => `${JSON.stringify(m)}: ${lines(rows[m]!)}`).join(',\n')}\n}\n`);
  fs.writeFileSync(path.join(OUT, 'cells.json'), `{\n${years.map((y) => `${JSON.stringify(String(y))}: ${JSON.stringify(cellOut[y])}`).join(',\n')}\n}\n`);
  fs.writeFileSync(path.join(OUT, 'provinces.json'), `{\n"provinces": ${JSON.stringify(provKeys.map((k) => k.split(':')))},\n${years.map((y) => `${JSON.stringify(String(y))}: ${JSON.stringify(provOut[y])}`).join(',\n')}\n}\n`);
  fs.writeFileSync(held, formatJson(meta));
  console.log(meta.counts, meta.provisional, 'precision:', byLoc);
}

// ---- reading UCDP's page

/** The last month a candidate file covers: the last number of its name (GEDEvent_v26_0_10: 10; GEDEvent_v26_01_26_09: 9). */
const lastMonth = (u: string) => Number(/_(\d+)\.csv$/.exec(u)?.[1] ?? stop(`a candidate file named ${u}`));

async function fromPage(force: boolean) {
  const res = await fetch(PAGE, { headers: { 'User-Agent': 'atlas-data-refresh' } });
  if (!res.ok) stop(`UCDP's downloads page answered ${res.status}`);
  const html = await res.text();
  const ged = entry(html, 'ged_global', /https:\/\/ucdp\.uu\.se\/downloads\/ged\/ged\d+-csv\.zip/);
  // the Candidate entry's badge says "26.0.X", so its files and citations are read here rather than by entry()
  const from = html.indexOf('class="dataset-heading" id="candidate"'), next = html.indexOf('class="dataset-heading"', from + 30);
  const body = from < 0 ? '' : html.slice(from, next < 0 ? undefined : next);
  const urls = [...new Set(body.match(/https:\/\/ucdp\.uu\.se\/downloads\/candidateged\/GEDEvent_v[\d_]+\.csv/g) ?? [])];
  const box = /class="cite-box">([\s\S]*?)<\/div>/.exec(body)?.[1] ?? '';
  const candCite = [...box.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => plain(m[1]!)).filter((x) => x.startsWith('•') && !/DEMSCORE/.test(x)).map((x) => x.replace(/^•\s*/, ''));
  if (!ged || !urls.length || !candCite.length) return stop('the page no longer shows GED and the Candidate dataset, their versions, CSV files and citations the way this script reads them');
  // oldest first, so the newest file's version of an event wins: 26_01_26_09 (January to September) before 26_0_10
  urls.sort((a, b) => lastMonth(a) - lastMonth(b));
  const names = urls.map((u) => u.split('/').pop()!);
  const heldFile = path.join(OUT, 'meta.json');
  const held = fs.existsSync(heldFile) ? (JSON.parse(fs.readFileSync(heldFile, 'utf8')) as { source: { gedVersion: string; candidateFiles: string[] } }).source : null;
  if (!force && held && held.gedVersion === ged.version && JSON.stringify(held.candidateFiles) === JSON.stringify(names)) {
    console.log(`GED ${ged.version} and candidate files ${names.join(', ')} are the ones the atlas holds: nothing to do.`);
    return;
  }
  console.log(`Rebuilding from GED ${ged.version} and ${names.join(', ')}.`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'violence-'));
  const get = async (url: string, to: string) => {
    const r = await fetch(url, { headers: { 'User-Agent': 'atlas-data-refresh' } });
    if (!r.ok) stop(`${url} answered ${r.status}`);
    fs.writeFileSync(to, Buffer.from(await r.arrayBuffer()));
    return to;
  };
  const zip = await get(ged.url, path.join(dir, 'ged.zip'));
  const out = path.join(dir, 'ged');
  fs.mkdirSync(out);
  execFileSync('unzip', ['-o', '-q', zip, '-d', out]);
  const csvs = fs.readdirSync(out).filter((f) => f.toLowerCase().endsWith('.csv'));
  if (csvs.length !== 1) stop(`${ged.url} holds ${csvs.length} CSV files, expected one`);
  const candFiles = [];
  for (const u of urls) candFiles.push({ file: await get(u, path.join(dir, u.split('/').pop()!)), name: u.split('/').pop()! });
  await build({ ged: path.join(out, csvs[0]!), gedVersion: ged.version, cand: candFiles, citations: [...new Set([...ged.cite, ...candCite])], candVersion: names.map((n) => n.replace(/^GEDEvent_v|\.csv$/g, '').replace(/_/g, '.')).join(', ') });
  fs.rmSync(dir, { recursive: true, force: true });
}

async function main() {
  const a = process.argv.slice(2);
  const li = a.indexOf('--local');
  if (li >= 0) {
    const dir = a[li + 1]!, version = a[li + 2]!;
    const files = fs.readdirSync(dir).filter((f) => /^GEDEvent_v.*\.csv$/.test(f));
    const ged = files.find((f) => f === `GEDEvent_v${version.replace('.', '_')}.csv`);
    if (!ged) stop(`no GEDEvent_v${version.replace('.', '_')}.csv in ${dir}`);
    const cand = files.filter((f) => f !== ged).sort((x, y) => lastMonth(x) - lastMonth(y));
    const citeFile = path.join(dir, 'citations.json');
    const citations = fs.existsSync(citeFile) ? JSON.parse(fs.readFileSync(citeFile, 'utf8')) as string[] : stop('no citations.json in ' + dir);
    await build({ ged: path.join(dir, ged!), gedVersion: version, cand: cand.map((f) => ({ file: path.join(dir, f), name: f })), citations, candVersion: null });
    return;
  }
  await fromPage(a.includes('--force'));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
