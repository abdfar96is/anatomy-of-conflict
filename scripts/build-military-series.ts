// Builds public/data/military/series.json: SIPRI's yearly military expenditure by state since 1949, as Our World in
// Data publishes it. Not part of the site build: run it by hand when the source is updated.
//
//   curl -L -o usd.csv "https://ourworldindata.org/grapher/military-spending-sipri.csv?v=1&csvType=full&useColumnShortNames=true"
//   curl -L -o gdp.csv "https://ourworldindata.org/grapher/military-spending-as-a-share-of-gdp-sipri.csv?v=1&csvType=full&useColumnShortNames=true"
//   npx tsx scripts/build-military-series.ts usd.csv gdp.csv <date retrieved, YYYY-MM-DD>
//
// What it does, and nothing else: it keeps each state's figure for each year as the source gives it (constant US
// dollars to the unit, share of GDP to two decimals, as curated/military.json stores them); a year the source leaves
// empty stays empty (null), nothing is interpolated. The world total is the source's own "World" row. SIPRI's regional
// totals are dropped. States that no longer exist (the USSR, Czechoslovakia, East Germany, the Yemen Arab Republic) are
// not given to any present state: they are listed in `former` with the years the source covers, and not drawn.
// The file's source, citation, unit and update date are copied from curated/military.json, which is the same dataset's
// latest year; the validator checks that the two agree.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..', 'public', 'data');
/** Our World in Data's own codes for entities without an ISO code. */
const OWID: Record<string, string> = { OWID_KOS: 'KOS' };
const WORLD = 'OWID_WRL';
/** Former states in the source, with the Arabic name the lens card shows. */
const FORMER: Record<string, { ar: string; en: string }> = {
  OWID_USS: { ar: 'الاتحاد السوفيتي', en: 'USSR' },
  OWID_CZS: { ar: 'تشيكوسلوفاكيا', en: 'Czechoslovakia' },
  OWID_GDR: { ar: 'ألمانيا الشرقية', en: 'East Germany' },
  OWID_YAR: { ar: 'الجمهورية العربية اليمنية', en: 'Yemen Arab Republic' },
};

type Row = { code: string; year: number; v: number };
function read(file: string, col: string): Row[] {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const cols = head!.split(','), iC = cols.indexOf('code'), iY = cols.indexOf('year'), iV = cols.indexOf(col);
  if (iC < 0 || iY < 0 || iV < 0) throw new Error(`${file}: expected the columns code, year and ${col}`);
  const out: Row[] = [];
  for (const line of lines) {
    // entity names may be quoted and hold commas; the columns read here come after the name and hold none
    const cells = line.split(','), off = cells.length - cols.length;
    const code = cells[iC + off]!, v = cells[iV + off]!;
    if (code && v !== '') out.push({ code, year: Number(cells[iY + off]), v: Number(v) });
  }
  return out;
}

const [usdFile, gdpFile, retrieved] = process.argv.slice(2);
if (!usdFile || !gdpFile || !/^\d{4}-\d{2}-\d{2}$/.test(retrieved ?? '')) throw new Error('usage: build-military-series.ts usd.csv gdp.csv YYYY-MM-DD');
const usd = read(usdFile, 'constant_usd'), gdp = read(gdpFile, 'share_gdp');
const known = new Set((JSON.parse(fs.readFileSync(path.join(ROOT, 'geo', 'countries.json'), 'utf8')) as { features: { properties: { iso3?: string } }[] }).features.map((f) => f.properties.iso3));
const latest = JSON.parse(fs.readFileSync(path.join(ROOT, 'curated', 'military.json'), 'utf8')) as Record<string, unknown>;

const years = [...usd, ...gdp].map((r) => r.year), first = Math.min(...years), last = Math.max(...years);
const iso = (code: string) => OWID[code] ?? code;
const unknown = [...new Set([...usd, ...gdp].map((r) => r.code))].filter((c) => c !== WORLD && !FORMER[c] && !known.has(iso(c)));
if (unknown.length) throw new Error(`entities the atlas has no state for and the script does not name: ${unknown.join(', ')}`);

const series = (rows: Row[], round: (v: number) => number) => {
  const by = new Map<string, Map<number, number>>();
  for (const r of rows) { if (!by.has(r.code)) by.set(r.code, new Map()); by.get(r.code)!.set(r.year, round(r.v)); }
  return by;
};
const U = series(usd, Math.round), G = series(gdp, (v) => Math.round(v * 100) / 100);
/** One measure of one entity from its first year with a value to its last, gaps as null. */
const span = (m: Map<number, number> | undefined) => {
  if (!m?.size) return null;
  const ys = [...m.keys()], from = Math.min(...ys), to = Math.max(...ys);
  return { from, v: Array.from({ length: to - from + 1 }, (_, i) => m.get(from + i) ?? null) };
};

const values: Record<string, { usd?: ReturnType<typeof span>; gdp?: ReturnType<typeof span> }> = {};
for (const code of [...new Set([...U.keys(), ...G.keys()])].filter((c) => c !== WORLD && !FORMER[c]).sort((a, b) => iso(a).localeCompare(iso(b)))) {
  const u = span(U.get(code)), g = span(G.get(code));
  values[iso(code)] = { ...(u ? { usd: u } : {}), ...(g ? { gdp: g } : {}) };
}
const former = Object.entries(FORMER).filter(([c]) => U.has(c) || G.has(c)).map(([c, name]) => {
  const ys = [...(U.get(c)?.keys() ?? []), ...(G.get(c)?.keys() ?? [])];
  return { ...name, from: Math.min(...ys), to: Math.max(...ys) };
});

const head = {
  datasetId: 'sipri-milex-series', source: latest.source, citation: latest.citation, url: latest.url, urlGdp: latest.urlGdp, unit: latest.unit,
  lastUpdated: latest.lastUpdated, retrieved, range: [first, last], world: span(U.get(WORLD)), former,
};
// one state a line, so that a refresh reads as a diff
const body = Object.entries(values).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
const text = `{\n${Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')},\n  "values": {\n${body}\n  }\n}\n`;
fs.mkdirSync(path.join(ROOT, 'military'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'military', 'series.json'), text);
console.log(`military/series.json: ${Object.keys(values).length} states, ${first} to ${last}, ${former.length} former states listed, ${(text.length / 1024).toFixed(0)} KB`);
