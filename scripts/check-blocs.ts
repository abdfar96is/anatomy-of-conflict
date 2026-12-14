// Monthly check of the bloc memberships (public/data/blocs/memberships.json) against Wikidata. It reads, for every bloc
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
// Usage: npm run check-blocs [-- --out report.md] [--github-output FILE] [--write-known]
// Data from Wikidata is CC0.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { atlasIso } from '../src/data/iso';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'public/data/blocs/memberships.json');
export const KNOWN = path.join(ROOT, 'scripts/blocs-wikidata-known.json');
const ENDPOINT = 'https://query.wikidata.org/sparql';
/** Blocs per query: small enough for the query service's time limit. */
const CHUNK = 12;

interface Spell { iso: string; from?: string; to?: string; status?: string }
export interface Bloc { id: string; en: string; wikidata?: string; validTo?: string; spells: Spell[] }
/** One "member of" statement: the state's code, and the start and end years Wikidata gives. */
export interface WdRow { org: string; iso: string; start: number | null; end: number | null }
export interface Known { reviewed: string; note: string; known: Record<string, string[]> }

const year = (d?: string | null) => (d && /^-?\d{4}/.test(d) ? Number(d.slice(0, 4)) : null);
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
export function compareBloc(b: Bloc, rows: readonly WdRow[], today = new Date().getUTCFullYear()): string[] {
  const live = !b.validTo;
  const fileNow = new Map<string, Spell>();
  for (const s of b.spells) if (s.status !== 'invited' && (!live || !s.to)) fileNow.set(s.iso, s);
  const wdNow = new Map<string, number | null>();
  for (const r of rows) {
    if (live && r.end != null && r.end <= today) continue;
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
    const r = await fetch(url, { headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'atlas-blocs-check/1.0 (monthly membership diff)' } });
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
    `# Bloc memberships against Wikidata, ${checked}`,
    '',
    'Wikidata is a draft: a difference is a question to put to the bloc\'s own page, not a correction. `only-wikidata` = a member today in Wikidata only; `only-file` = in the file only; `start ISO FILE/WIKIDATA` = the year of joining differs (`-` = none given).',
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
  const { md, nNew, nOld } = report(diffs, known, new Map(blocs.map((b) => [b.id, b.en])), checked);
  const out = arg('--out');
  if (out) fs.writeFileSync(out, md); else console.log(md);
  const gh = arg('--github-output');
  if (gh) fs.appendFileSync(gh, `new=${nNew}\n`);
  console.error(`${rows.length} statements, ${blocs.length} blocs: ${nNew} new differences, ${nOld} known`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exit(1); });
}
