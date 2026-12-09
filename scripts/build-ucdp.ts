// Builds public/data/ucdp/territory.json and territory-points.json from two UCDP datasets, version 26.1 (Uppsala
// Conflict Data Program, CC BY 4.0). Not part of the site build. scripts/refresh-ucdp.ts runs it when UCDP publishes a
// new version (monthly, .github/workflows/update-ucdp.yml); by hand:
//
//   curl -L -o acd.zip https://ucdp.uu.se/downloads/ucdpprio/ucdp-prio-acd-261-csv.zip && unzip acd.zip
//   curl -L -o ged.zip https://ucdp.uu.se/downloads/ged/ged261-csv.zip && unzip ged.zip        (39 MB, 274 MB unzipped)
//   npx tsx scripts/build-ucdp.ts UcdpPrioConflict_v26_1.csv GEDEvent_v26_1.csv 26.1
//
// What it keeps, and nothing else:
// - From the UCDP/PRIO Armed Conflict Dataset: the conflict-years of conflicts inside a state (type 3 intrastate and
//   type 4 internationalized intrastate) whose incompatibility concerns territory (1) or government and territory (3),
//   with the dataset's own territory name, sides, intensity level and type for each year.
// - From the UCDP Georeferenced Event Dataset: the state-based events (type_of_violence 1) of those conflicts in the
//   years the first dataset lists them as active, summed by place: one point per conflict, year and coordinate pair,
//   with the number of events and the sum of the best estimate of deaths. Only events located to a place, to within
//   25 km of one, or to a second-order administrative division (where_prec 1 to 3) become points; events known only to
//   a province, a wider area or the whole country (4 to 7) are counted per conflict and year and never drawn, because
//   their coordinates are a centroid and not where the event took place.
// The sums are this script's; every other value is the source's. The Arabic territory names are translations made here
// (TERR_AR): a territory name missing from the table stops the build, so nothing is shown untranslated by accident.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'ucdp');

/** Gleditsch-Ward numbers of the states the conflicts are located in, as the atlas's codes (today's state). */
const ISO: Record<string, string> = {
  200: 'GBR', 230: 'ESP', 344: 'HRV', 345: 'SRB', 346: 'BIH', 359: 'MDA', 365: 'RUS', 369: 'UKR', 372: 'GEO', 373: 'AZE',
  432: 'MLI', 433: 'SEN', 435: 'MRT', 436: 'NER', 439: 'BFA', 471: 'CMR', 475: 'NGA', 482: 'CAF', 483: 'TCD', 490: 'COD',
  500: 'UGA', 501: 'KEN', 510: 'TZA', 520: 'SOM', 530: 'ETH', 540: 'AGO', 541: 'MOZ', 560: 'ZAF', 581: 'COM', 600: 'MAR',
  615: 'DZA', 616: 'TUN', 620: 'LBY', 625: 'SDN', 630: 'IRN', 640: 'TUR', 645: 'IRQ', 651: 'EGY', 652: 'SYR', 660: 'LBN',
  663: 'JOR', 666: 'ISR', 678: 'YEM', 698: 'OMN', 700: 'AFG', 702: 'TJK', 710: 'CHN', 750: 'IND', 770: 'PAK', 771: 'BGD',
  775: 'MMR', 780: 'LKA', 800: 'THA', 817: 'VNM', 820: 'MYS', 840: 'PHL', 850: 'IDN', 910: 'PNG',
};

/** Arabic for the dataset's territory names (translations made for the atlas). */
const TERR_AR: Record<string, string> = {
  'Abkhazia': 'أبخازيا', 'Abyei': 'أبيي', 'Aceh': 'آتشيه', 'Afar': 'عفر', 'Air and Azawad': 'آير وأزواد', 'Ambazonia': 'أمبازونيا',
  'Amhara': 'أمهرة', 'Anjouan': 'أنجوان', 'Arabistan': 'عربستان', 'Arakan': 'أراكان', 'Arssi, Bale & Sidamo': 'أرسي وبالي وسيدامو',
  'Artsakh (Nagorno-Karabakh)': 'آرتساخ (ناغورنو كاراباخ)', 'Assam': 'آسام', 'Azawad': 'أزواد', 'Azerbaijan': 'أذربيجان',
  'Balochistan': 'بلوشستان', 'Basque': 'الباسك', 'Biafra': 'بيافرا', 'Bihaca Krajina': 'كرايينا بيهاتش', 'Bodoland': 'بودولاند',
  'Bougainville': 'بوغانفيل', 'Cabinda': 'كابيندا', 'Casamance': 'كازامانس', 'Caucasus Emirate': 'إمارة القوقاز', 'Chechnya': 'الشيشان',
  'Chittagong Hill Tracts': 'تلال شيتاغونغ', 'Croat': 'الكروات', 'Croatia': 'كرواتيا', 'Dagestan': 'داغستان', 'Dniestr': 'دنيستر',
  'Donetsk': 'دونيتسك', 'East Pakistan': 'باكستان الشرقية', 'East Timor': 'تيمور الشرقية', 'East Turkestan': 'تركستان الشرقية',
  'Eastern Niger': 'شرق النيجر', 'Eelam': 'إيلام', 'Eritrea': 'إريتريا', 'Estonia': 'إستونيا', 'Garoland': 'غارولاند', 'Hararghe': 'هررغي',
  'Islamic State': 'الدولة الإسلامية', 'Kachin': 'كاتشين', 'Karen': 'كارين', 'Karenni': 'كاريني', 'Kashmir': 'كشمير', 'Katanga': 'كاتانغا',
  'Kokang': 'كوكانغ', 'Kongo Kingdom': 'مملكة الكونغو', 'Kosovo': 'كوسوفو', 'Kurdistan': 'كردستان', 'Lahu': 'لاهو', 'Latvia': 'لاتفيا',
  'Lithuania': 'ليتوانيا', 'Logone': 'لوغون', 'Lugansk': 'لوغانسك', 'Macina Empire': 'إمبراطورية ماسينا', 'Manipur': 'مانيبور',
  'Mindanao': 'مينداناو', 'Mizoram': 'ميزورام', 'Mon': 'مون', 'Nagaland': 'ناغالاند', 'Nagorno-Karabakh': 'ناغورنو كاراباخ',
  'Namibia': 'ناميبيا', 'Niger Delta': 'دلتا النيجر', 'North Borneo': 'شمال بورنيو', 'Northeastern Province and Coast': 'الإقليم الشمالي الشرقي والساحل',
  'Northern Ireland': 'أيرلندا الشمالية', 'Northern Nigeria': 'شمال نيجيريا', 'Novorossiya': 'نوفوروسيا', 'Ogaden': 'أوغادين', 'Oman': 'عُمان',
  'Oromiya': 'أوروميا', 'Palestine': 'فلسطين', 'Patani': 'فطاني', 'Punjab/Khalistan': 'البنجاب/خالستان', 'Rojava Kurdistan': 'روج آفا (كردستان سوريا)',
  'Sabah': 'صباح', 'Sahrawi Arab Democratic Republic (Western Sahara)': 'الجمهورية العربية الصحراوية الديمقراطية (الصحراء الغربية)',
  'Serb': 'الصرب', 'Shan': 'شان', 'Sidamaland': 'سيدامالاند', 'Slovenia': 'سلوفينيا', 'Somaliland': 'أرض الصومال', 'South Kasai': 'جنوب كاساي',
  'South Moluccas': 'جنوب الملوك', 'South Ossetia': 'أوسيتيا الجنوبية', 'South Vietnam': 'فيتنام الجنوبية', 'South Yemen': 'اليمن الجنوبي',
  'Southern Lebanon': 'جنوب لبنان', 'Southern Sudan': 'جنوب السودان', 'Taiwan': 'تايوان', 'Tibet': 'التبت', 'Tripura': 'تريبورا',
  'Ukraine': 'أوكرانيا', 'Wa': 'وا', 'West Papua': 'بابوا الغربية', 'Western South East Asia': 'غرب جنوب شرق آسيا',
};

/** A CSV reader for quoted fields with commas, quotes and line breaks inside them; calls `row` once per record. */
function readCsv(file: string, row: (r: Record<string, string>) => void): void {
  const text = fs.readFileSync(file, 'utf8');
  let head: string[] | null = null, cells: string[] = [], cell = '', quoted = false;
  const end = () => {
    cells.push(cell); cell = '';
    if (!head) head = cells;
    else if (cells.length > 1) { const o: Record<string, string> = {}; head.forEach((h, i) => { o[h] = cells[i] ?? ''; }); row(o); }
    cells = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { cells.push(cell); cell = ''; }
    else if (ch === '\n') end();
    else if (ch !== '\r') cell += ch;
  }
  if (cell || cells.length) end();
}

// an optional fourth argument: a JSON file with the citations UCDP's page asks for (scripts/refresh-ucdp.ts writes it)
const [acdFile, gedFile, version, citeFile] = process.argv.slice(2);
if (!acdFile || !gedFile || !version) { console.error('usage: build-ucdp.ts <acd.csv> <ged.csv> <version>'); process.exit(1); }

interface Conflict { id: string; iso: string; loc: string; terr: string; a: string; sides: string[]; years: [number, number, number, number][] }
const conflicts = new Map<string, Conflict>();
const stop = (msg: string): never => { console.error('STOPPED: ' + msg); process.exit(3); };
readCsv(acdFile, (r) => {
  if (!['3', '4'].includes(r.type_of_conflict!) || !['1', '3'].includes(r.incompatibility!)) return;
  const terr = r.territory_name!.trim(), iso = ISO[r.gwno_loc!];
  if (!iso) stop(`no atlas state for gwno_loc ${r.gwno_loc} (${r.location}): add it to ISO`);
  if (!TERR_AR[terr]) stop(`no Arabic name for territory "${terr}": add it to TERR_AR`);
  let c = conflicts.get(r.conflict_id!);
  if (!c) { c = { id: r.conflict_id!, iso: iso!, loc: r.location!, terr, a: r.side_a!, sides: [], years: [] }; conflicts.set(c.id, c); }
  if (c.terr !== terr || c.iso !== iso) stop(`conflict ${c.id} changes territory or state between years`);
  let s = c.sides.indexOf(r.side_b!);
  if (s < 0) s = c.sides.push(r.side_b!) - 1;
  // year, intensity level (1 minor, 2 war), type (3 intrastate, 4 internationalized), index of side B's text
  c.years.push([+r.year!, +r.intensity_level!, +r.type_of_conflict!, s]);
});
for (const c of conflicts.values()) c.years.sort((x, y) => x[0] - y[0]);
const list = [...conflicts.values()].sort((x, y) => +x.id - +y.id);
const active = new Set(list.flatMap((c) => c.years.map((y) => `${c.id}:${y[0]}`)));

// ---- events → points
const sums = new Map<string, Map<string, [number, number]>>(); // "id:year" → "lon,lat" → [events, deaths]
const coarse: Record<string, Record<string, number>> = {};
let events = 0, drawn = 0, outside = 0, gedFirst = 9999, gedLast = 0;
readCsv(gedFile, (r) => {
  const y = +r.year!;
  if (y < gedFirst) gedFirst = y;
  if (y > gedLast) gedLast = y;
  if (r.type_of_violence !== '1' || !conflicts.has(r.conflict_new_id!)) return;
  const key = `${r.conflict_new_id}:${r.year}`;
  if (!active.has(key)) { outside++; return; }
  events++;
  if (+r.where_prec! > 3) { ((coarse[r.conflict_new_id!] ??= {})[r.year!]) = (coarse[r.conflict_new_id!]![r.year!] ?? 0) + 1; return; }
  drawn++;
  const at = `${(+r.longitude!).toFixed(2)},${(+r.latitude!).toFixed(2)}`;
  const m = sums.get(key) ?? new Map<string, [number, number]>();
  const v = m.get(at) ?? [0, 0];
  v[0]++; v[1] += +r.best!;
  m.set(at, v); sums.set(key, m);
});
const points: Record<string, Record<string, number[]>> = {};
let nPoints = 0;
for (const [key, m] of [...sums].sort()) {
  const [id, year] = key.split(':') as [string, string];
  const flat: number[] = [];
  for (const [at, [n, d]] of [...m].sort()) { const [lon, lat] = at.split(',').map(Number) as [number, number]; flat.push(lon, lat, n, d); nPoints++; }
  (points[id] ??= {})[year] = flat;
}

const years = list.flatMap((c) => c.years.map((y) => y[0]));
const names = [...new Set(list.map((c) => c.terr))].sort();
const meta = {
  source: {
    name: `UCDP/PRIO Armed Conflict Dataset and UCDP Georeferenced Event Dataset, version ${version}`,
    publisher: 'Uppsala Conflict Data Program (UCDP), Uppsala University',
    version, url: 'https://ucdp.uu.se/downloads/', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    citations: citeFile ? JSON.parse(fs.readFileSync(citeFile, 'utf8')) as string[] : [
      'Shawn Davies, Therése Pettersson, Magnus Öberg, Organized violence 1989–2025, and violent political protests, Journal of Peace Research, 2026. https://doi.org/10.1093/jopres/xjag046',
      'Gleditsch, Nils Petter, Peter Wallensteen, Mikael Eriksson, Margareta Sollenberg, and Håvard Strand (2002) Armed Conflict 1946-2001: A New Dataset. Journal of Peace Research 39(5).',
      'Sundberg, Ralph and Erik Melander (2013) Introducing the UCDP Georeferenced Event Dataset. Journal of Peace Research 50(4).',
    ],
  },
  retrieved: new Date().toISOString().slice(0, 10),
  range: [Math.min(...years), Math.max(...years)], pointsRange: [gedFirst, gedLast],
  counts: { conflicts: list.length, conflictYears: years.length, states: new Set(list.map((c) => c.iso)).size, events, eventsDrawn: drawn, eventsCoarse: events - drawn, eventsOutsideActiveYears: outside, points: nPoints },
  terr: Object.fromEntries(names.map((n) => [n, TERR_AR[n]!])),
};
fs.mkdirSync(OUT, { recursive: true });
// one conflict per line, so a new version shows as a readable diff
fs.writeFileSync(path.join(OUT, 'territory.json'), `{\n"meta": ${JSON.stringify(meta, null, 1).replace(/\n/g, '\n')},\n"conflicts": [\n${list.map((c) => JSON.stringify(c)).join(',\n')}\n]\n}\n`);
fs.writeFileSync(path.join(OUT, 'territory-points.json'), `{\n"version": ${JSON.stringify(version)},\n"coarse": ${JSON.stringify(coarse)},\n"points": {\n${Object.entries(points).map(([id, ys]) => `${JSON.stringify(id)}: ${JSON.stringify(ys)}`).join(',\n')}\n}\n}\n`);
console.log(meta.counts, meta.range, meta.pointsRange);
