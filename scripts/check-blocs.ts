// Monthly check of the bloc memberships (public/data/blocs/memberships.json) against Wikidata, and of the International
// Criminal Court against its depositary's page. For Wikidata it reads, for every bloc
// with a `wikidata` id, the states Wikidata says are members ("member of", P463, with its start and end qualifiers),
// compares them with the file, and writes a report of the differences. It never writes the data: the file is edited
// by hand, after the bloc's own page has been read.
//
// Wikidata is a draft, not the reference: it misses members and dates the official pages give (in December 2026 it
// listed 30 of NATO's 32), so most differences are Wikidata's. Those already looked at are kept in
// scripts/blocs-wikidata-known.json; the report puts the new ones first, and the monthly workflow
// (.github/workflows/check-blocs.yml) raises the alarm only when there are new ones. After a review, rewrite the list
// of known differences with `npm run check-blocs -- --write-known` (and commit it).
//
// Three kinds of difference, per bloc and state:
//   only-wikidata ISO        Wikidata has the state as a member today; the file does not.
//   only-file ISO            The file has the state as a member today; Wikidata does not.
//   start ISO FILE/WIKIDATA  Both have it today, with a different year of joining, or a year in Wikidata only (`-` =
//                            none). The file's year is the start of the state's unbroken run of spells, so a
//                            suspension and its end do not count as joining; a year in the file only is not reported.
// A Wikidata statement with a role (an observer, an associate) or a deprecated rank is left out, as are members that
// are not states (Wikidata gives no ISO 3166-1 alpha-3 code for them). The Kingdoms of the Netherlands and of Denmark,
// which Wikidata records as the members, are read as the Netherlands and Denmark, and the Soviet Union as Russia (the
// atlas's continuator).
//
// The International Criminal Court is read against its depositary as well: the UN Treaty Collection's page for the Rome
// Statute, which lists who has ratified or acceded and every notice of withdrawal, with the day it takes effect or
// "(Withdrawn)" when the state took it back. A party today is a state that deposited and has no notice that has taken
// effect. The file should hold the same parties, each from the day the Statute entered into force for it (article 126),
// and each running notice as a `withdrawing` spell from the notice to the day it takes effect, so that the map lets the
// state go on that day by itself. Lines, under `icc-untc`:
//   only-un ISO              a party today on the UN page, not in the file
//   only-file ISO            a party today in the file, not on the UN page
//   start ISO FILE/UN        the day the Statute entered into force for the state differs
//   notice ISO FILE/UN       a running notice of withdrawal differs (NOTICE>EFFECT, `-` = none)
//   unknown-name NAME        a participant the atlas cannot place (a new name on the page)
//
// Usage: npm run check-blocs [-- --out report.md] [--github-output FILE] [--write-known]
// Data from Wikidata is CC0; the UN page is read, never copied.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { atlasIso } from '../src/data/iso';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'public/data/blocs/memberships.json');
export const KNOWN = path.join(ROOT, 'scripts/blocs-wikidata-known.json');
const ENDPOINT = 'https://query.wikidata.org/sparql';
export const UNTC_ROME = 'https://treaties.un.org/Pages/ViewDetails.aspx?src=TREATY&mtdsg_no=XVIII-10&chapter=18&clang=_en';
const INDEX = path.join(ROOT, 'public/data/geo/country_index.json');
const UA = 'atlas-blocs-check/1.0 (monthly membership diff)';
/** Blocs per query: small enough for the query service's time limit. */
const CHUNK = 12;

interface Spell { iso: string; from?: string; to?: string; status?: string }
export interface Bloc { id: string; en: string; wikidata?: string; validTo?: string; spells: Spell[] }
/** One "member of" statement: the state's code, and the start and end years Wikidata gives. */
export interface WdRow { org: string; iso: string; start: number | null; end: number | null }
export interface Known { reviewed: string; note: string; known: Record<string, string[]> }

const year = (d?: string | null) => (d && /^-?\d{4}/.test(d) ? Number(d.slice(0, 4)) : null);
const isoToday = () => new Date().toISOString().slice(0, 10);
/** A spell in force today: begun by today, not ended by it (as the map reads it, src/data/memberships.ts). */
const holds = (s: Spell, today: string) => (!s.from || s.from <= today) && !(s.to && s.to <= today);
/** Wikidata's codes the atlas spells another way: the Soviet Union at Russia. */
const WD_ISO: Record<string, string> = { SUN: 'RUS' };
/** Members Wikidata records as an entity with no code of its own: the realms, and the Netherlands (its code sits on the
 *  Kingdom). */
const WD_REALMS: Record<string, string> = { Q29999: 'NLD', Q55: 'NLD', Q756617: 'DNK' };

/** The start of a spell's unbroken run: back through spells of the same state that end the day it begins. */
function runStart(spells: readonly Spell[], s: Spell): string | undefined {
  let cur = s;
  for (let guard = 0; guard < spells.length && cur.from; guard++) {
    const prev = spells.find((x) => x.iso === cur.iso && x.to === cur.from);
    if (!prev) break;
    cur = prev;
  }
  return cur.from;
}

/** The differences for one bloc, as sorted lines (see the head of the file). A dissolved bloc is compared on all its
 *  members, since neither side has members today; the start is compared only for a bloc in being. */
export function compareBloc(b: Bloc, rows: readonly WdRow[], today = isoToday()): string[] {
  const live = !b.validTo, ty = year(today)!;
  const fileNow = new Map<string, Spell>();
  for (const s of b.spells) if (s.status !== 'invited' && (!live || holds(s, today))) fileNow.set(s.iso, s);
  const wdNow = new Map<string, number | null>();
  for (const r of rows) {
    if (live && r.end != null && r.end <= ty) continue;
    const iso = atlasIso(WD_ISO[r.iso] ?? r.iso);
    // the latest start, when a state has two statements (it left and came back)
    const prev = wdNow.get(iso);
    wdNow.set(iso, prev === undefined ? r.start : prev == null ? r.start : r.start == null ? prev : Math.max(prev, r.start));
  }
  const out: string[] = [];
  for (const iso of wdNow.keys()) if (!fileNow.has(iso)) out.push(`only-wikidata ${iso}`);
  for (const iso of fileNow.keys()) if (!wdNow.has(iso)) out.push(`only-file ${iso}`);
  if (live) {
    for (const [iso, s] of fileNow) {
      if (!wdNow.has(iso)) continue;
      const a = year(runStart(b.spells, s)), w = wdNow.get(iso) ?? null;
      if (w != null && a !== w) out.push(`start ${iso} ${a ?? '-'}/${w}`);
    }
  }
  return out.sort();
}

/** The SPARQL for a few blocs: every "member of" statement on a state with a code, without a role or a deprecated rank. */
export function query(qids: readonly string[]): string {
  return `SELECT ?org ?iso ?start ?end WHERE {
  VALUES ?org { ${qids.map((q) => `wd:${q}`).join(' ')} }
  ?state p:P463 ?st . ?st ps:P463 ?org .
  { ?state wdt:P298 ?iso } UNION { VALUES (?state ?iso) { ${Object.entries(WD_REALMS).map(([q, iso]) => `(wd:${q} "${iso}")`).join(' ')} } }
  OPTIONAL { ?st pq:P580 ?start }
  OPTIONAL { ?st pq:P582 ?end }
  FILTER NOT EXISTS { ?st pq:P2868 ?role }
  FILTER NOT EXISTS { ?st wikibase:rank wikibase:DeprecatedRank }
}`;
}

type Binding = Record<string, { value: string } | undefined>;
async function fetchRows(qids: readonly string[]): Promise<WdRow[]> {
  const url = `${ENDPOINT}?query=${encodeURIComponent(query(qids))}`;
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA } });
    if (r.ok) {
      const j = (await r.json()) as { results: { bindings: Binding[] } };
      return j.results.bindings.map((b) => ({
        org: b.org!.value.split('/').pop()!, iso: b.iso!.value,
        start: year(b.start?.value), end: year(b.end?.value),
      }));
    }
    if (attempt >= 3) throw new Error(`Wikidata query failed: HTTP ${r.status}`);
    await new Promise((res) => setTimeout(res, 5000 * attempt));
  }
}

// ---- the International Criminal Court against the UN Treaty Collection

/** What the UN page says: each participant's deposit (ratification or accession), and each notice of withdrawal with
 *  the day it takes effect (null: the state took it back). Names as the page writes them. */
export interface Untc { deposits: Map<string, string>; notices: { name: string; notice: string; effect: string | null }[] }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** "10 Feb 2003 a" or "18 June 2026" to an ISO date; null when there is none. */
export function untcDate(s: string): string | null {
  const m = /(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})/.exec(s);
  const mo = m ? MONTHS.indexOf(m[2]!.slice(0, 3).toLowerCase()) : -1;
  return m && mo >= 0 ? `${m[3]}-${String(mo + 1).padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : null;
}
const text = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();
/** A participant's name without the page's footnote numbers or asterisk. */
const bare = (s: string) => s.replace(/[\s*\d,]+$/, '').trim();
const cells = (row: string) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]!));

/** Read the page: the participants' grid, and the table of notices of withdrawal (end note 1). */
export function parseUntc(html: string): Untc {
  const grid = /id="[^"]*tblgrid"[\s\S]*?<\/table>/.exec(html)?.[0] ?? '';
  const deposits = new Map<string, string>();
  for (const [, row] of grid.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const c = cells(row!);
    const d = c.length >= 3 ? untcDate(c[2]!) : null;
    if (d) deposits.set(bare(c[0]!), d);
  }
  const at = html.indexOf('decision to withdraw from the Rome Statute');
  const table = at >= 0 ? (/<table[\s\S]*?<\/table>/.exec(html.slice(at))?.[0] ?? '') : '';
  const notices: Untc['notices'] = [];
  for (const [, row] of table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const c = cells(row!);
    const notice = c.length >= 3 ? untcDate(c[1]!) : null;
    if (notice) notices.push({ name: bare(c[0]!), notice, effect: /withdrawn/i.test(c[2]!) ? null : untcDate(c[2]!) });
  }
  return { deposits, notices };
}

/** The day the Statute enters into force for a state that deposited on a day (article 126): 1 July 2002 for those
 *  that deposited by 11 April 2002 (the sixtieth instrument), else the first day of the month after the sixtieth day
 *  following its deposit. */
export function entryIntoForce(deposit: string): string {
  if (deposit <= '2002-04-11') return '2002-07-01';
  const d = new Date(`${deposit}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 60);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
}

/** The UN page's names the atlas's index spells another way. */
const UN_NAMES: Record<string, string> = {
  'Congo': 'COG', 'Naoero': 'NRU', 'Nauru': 'NRU', 'Republic of Moldova': 'MDA', 'State of Palestine': 'PSE',
  'Syrian Arab Republic': 'SYR', 'United Kingdom of Great Britain and Northern Ireland': 'GBR',
  'St. Kitts and Nevis': 'KNA', 'St. Lucia': 'LCA', 'St. Vincent and the Grenadines': 'VCT',
};
const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]+/g, ' ').trim();
/** A resolver from the UN page's names to the atlas's codes, built from the atlas's country index: a country's own
 *  names first, then its sovereign's (so Australia is Australia, not one of its territories). */
export function nameResolver(index: readonly { iso3: string; name?: string; nameLong?: string; sovereign?: string }[]) {
  const byName = new Map<string, string>();
  for (const keys of [(c: (typeof index)[number]) => [c.name, c.nameLong], (c: (typeof index)[number]) => [c.sovereign]])
    for (const c of index) for (const n of keys(c)) if (n && !byName.has(fold(n))) byName.set(fold(n), c.iso3);
  return (name: string): string | null => UN_NAMES[name] ?? byName.get(fold(name)) ?? null;
}

/** The differences between the court's bloc in the file and the UN page, as sorted lines (see the head of the file). */
export function compareUntc(b: Bloc, u: Untc, isoOf: (name: string) => string | null, today = isoToday()): string[] {
  const out: string[] = [];
  const iso = (name: string) => { const x = isoOf(name); if (!x) out.push(`unknown-name ${name}`); return x; };
  const unParty = new Map<string, string>(), unNotice = new Map<string, string>(), gone = new Set<string>();
  for (const n of u.notices) {
    const x = n.effect ? iso(n.name) : null;
    if (!x || !n.effect) continue;
    if (n.effect <= today) gone.add(x); else unNotice.set(x, `${n.notice}>${n.effect}`);
  }
  for (const [name, d] of u.deposits) { const x = iso(name); if (x && !gone.has(x)) unParty.set(x, entryIntoForce(d)); }
  const fileNow = new Map<string, Spell>();
  for (const s of b.spells) if (s.status !== 'invited' && holds(s, today)) fileNow.set(s.iso, s);
  for (const x of unParty.keys()) if (!fileNow.has(x)) out.push(`only-un ${x}`);
  for (const [x, s] of fileNow) {
    const eif = unParty.get(x);
    if (eif === undefined) { out.push(`only-file ${x}`); continue; }
    const a = runStart(b.spells, s);
    if (a !== eif) out.push(`start ${x} ${a ?? '-'}/${eif}`);
    const fn = s.status === 'withdrawing' ? `${s.from ?? '-'}>${s.to ?? '-'}` : '-', un = unNotice.get(x) ?? '-';
    if (fn !== un) out.push(`notice ${x} ${fn}/${un}`);
  }
  return [...new Set(out)].sort();
}

async function fetchUntc(): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(UNTC_ROME, { headers: { 'User-Agent': UA } });
    if (r.ok) return r.text();
    if (attempt >= 3) throw new Error(`UN Treaty Collection: HTTP ${r.status}`);
    await new Promise((res) => setTimeout(res, 5000 * attempt));
  }
}

/** The report: new differences first, then those already known, then the known ones no longer seen. */
export function report(diffs: Map<string, string[]>, known: Known, names: Map<string, string>, checked: string) {
  const fresh: string[] = [], old: string[] = [], gone: string[] = [];
  let nNew = 0, nOld = 0;
  for (const [id, lines] of diffs) {
    const k = new Set(known.known[id] ?? []);
    const n = lines.filter((l) => !k.has(l)), o = lines.filter((l) => k.has(l));
    if (n.length) { fresh.push(`- **${names.get(id)}** (\`${id}\`): ${n.map((l) => `\`${l}\``).join(', ')}`); nNew += n.length; }
    if (o.length) { old.push(`- ${names.get(id)} (\`${id}\`): ${o.length}`); nOld += o.length; }
  }
  for (const [id, lines] of Object.entries(known.known)) {
    const now = new Set(diffs.get(id) ?? []);
    const g = lines.filter((l) => !now.has(l));
    if (g.length) gone.push(`- ${names.get(id) ?? id} (\`${id}\`): ${g.map((l) => `\`${l}\``).join(', ')}`);
  }
  // an issue body or a run summary holds about 64 KB: past that, the new lines are cut and the count says so
  const LIMIT = 50_000;
  let shown = fresh;
  while (shown.join('\n').length > LIMIT) shown = shown.slice(0, Math.floor(shown.length * 0.8));
  if (shown.length < fresh.length) shown = [...shown, `- … and ${fresh.length - shown.length} more blocs: run \`npm run check-blocs\` for the full list.`];
  const md = [
    `# Bloc memberships against Wikidata, and the ICC against the UN treaty page, ${checked}`,
    '',
    'Wikidata is a draft: a difference is a question to put to the bloc\'s own page, not a correction. `only-wikidata` = a member today in Wikidata only; `only-file` = in the file only; `start ISO FILE/WIKIDATA` = the year of joining differs (`-` = none given).',
    '',
    `The UN Treaty Collection is the Rome Statute's depositary, so a difference under \`icc-untc\` is the file's to fix: \`only-un\` / \`only-file\` = a party today on one side only; \`start\` = the day the Statute entered into force for the state; \`notice ISO FILE/UN\` = a running notice of withdrawal (NOTICE>EFFECT, \`-\` = none). Page: ${UNTC_ROME}`,
    '',
    `## New since the last review (${nNew})`,
    '',
    ...(shown.length ? shown : ['None.']),
    '',
    `## Already known (${nOld}, reviewed ${known.reviewed})`,
    '',
    ...(old.length ? old : ['None.']),
    '',
    `## Known, no longer seen (${gone.length} blocs)`,
    '',
    'Wikidata or the file changed: rewrite the known list after a look.',
    '',
    ...(gone.length ? gone : ['None.']),
    '',
  ].join('\n');
  return { md, nNew, nOld };
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  const D = JSON.parse(fs.readFileSync(DATA, 'utf8')) as { blocs: Bloc[] };
  const blocs = D.blocs.filter((b) => b.wikidata);
  const rows: WdRow[] = [];
  for (let i = 0; i < blocs.length; i += CHUNK) rows.push(...(await fetchRows(blocs.slice(i, i + CHUNK).map((b) => b.wikidata!))));
  // a query that returns almost nothing means the service or the property changed, not that every bloc emptied
  if (rows.length < blocs.length * 5) throw new Error(`Wikidata returned only ${rows.length} statements for ${blocs.length} blocs`);
  const diffs = new Map<string, string[]>();
  for (const b of blocs) {
    const d = compareBloc(b, rows.filter((r) => r.org === b.wikidata));
    if (d.length) diffs.set(b.id, d);
  }
  const icc = D.blocs.find((b) => b.id === 'icc');
  if (icc) {
    const u = parseUntc(await fetchUntc());
    // a page that yields few parties has changed its layout: stop rather than report every party as missing
    if (u.deposits.size < 100) throw new Error(`UN Treaty Collection: read only ${u.deposits.size} deposits for the Rome Statute`);
    const d = compareUntc(icc, u, nameResolver(JSON.parse(fs.readFileSync(INDEX, 'utf8'))));
    if (d.length) diffs.set('icc-untc', d);
  }
  const checked = new Date().toISOString().slice(0, 10);
  if (args.includes('--write-known')) {
    const known: Known = {
      reviewed: checked,
      note: 'Differences between blocs/memberships.json and Wikidata already looked at (scripts/check-blocs.ts). Rewrite with npm run check-blocs -- --write-known after a review.',
      known: Object.fromEntries([...diffs].sort(([a], [b]) => a.localeCompare(b))),
    };
    fs.writeFileSync(KNOWN, JSON.stringify(known, null, 2) + '\n');
    console.log(`wrote ${path.relative(ROOT, KNOWN)}: ${[...diffs.values()].reduce((a, l) => a + l.length, 0)} differences in ${diffs.size} blocs`);
    return;
  }
  const known = fs.existsSync(KNOWN) ? (JSON.parse(fs.readFileSync(KNOWN, 'utf8')) as Known) : { reviewed: 'never', note: '', known: {} };
  const names = new Map([...blocs.map((b): [string, string] => [b.id, b.en]), ['icc-untc', 'International Criminal Court, against the UN treaty page']]);
  const { md, nNew, nOld } = report(diffs, known, names, checked);
  const out = arg('--out');
  if (out) fs.writeFileSync(out, md); else console.log(md);
  const gh = arg('--github-output');
  if (gh) fs.appendFileSync(gh, `new=${nNew}\n`);
  console.error(`${rows.length} statements, ${blocs.length} blocs: ${nNew} new differences, ${nOld} known`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exit(1); });
}
