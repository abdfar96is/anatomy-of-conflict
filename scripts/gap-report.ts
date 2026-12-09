// Writes the gap report: curated/gaps.json (the records that still have no source: the list check-data holds the
// data to, and which may only shrink) and docs/gap-report.md (the same for people, with coverage per collection and
// the records this edition has not verified). Run `npm run gap-report` after sourcing or removing records.

import fs from 'node:fs';
import path from 'node:path';
import { formatJson } from './format-json';
import { classOf, collections, coverage, findUnsourced, sourcesOf } from './integrity';

const ROOT = path.resolve(import.meta.dirname, '..');
const CURATED = path.join(ROOT, 'public/data/curated');
const files: Record<string, unknown> = {};
for (const f of fs.readdirSync(CURATED, { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.json'))) files[f.replace(/\\/g, '/')] = JSON.parse(fs.readFileSync(path.join(CURATED, f), 'utf8'));

const unsourced = findUnsourced(files);
const prev = files['gaps.json'] as { generated?: string; unsourced?: Record<string, string[]> } | undefined;
const today = new Date().toISOString().slice(0, 10);
// the date moves only when the list does, so a rerun with nothing new leaves the file alone
const same = JSON.stringify(prev?.unsourced ?? null) === JSON.stringify(unsourced);
const gaps = {
  generated: same && prev?.generated ? prev.generated : today,
  note: {
    ar: 'السجلات التي لا تحمل مصدراً بعد، حسب المجموعة. يولّدها الأمر npm run gap-report، ويرفض check-data أي سجل بلا مصدر غير مدرج هنا، فالقائمة لا تكبر. تُعرض هذه السجلات في الأطلس بعلامة «لم تتحقّق منه هذه النسخة بعد».',
    en: 'The records that carry no source yet, by collection. Written by npm run gap-report; check-data rejects any unsourced record not listed here, so the list cannot grow. The atlas shows these records with the "not yet verified" mark.',
  },
  unsourced,
};
fs.writeFileSync(path.join(CURATED, 'gaps.json'), formatJson(gaps));

const domains = (files['source_classes.json'] as { domains: Record<string, string> }).domains;
const cov = coverage(files);
const classCount: Record<string, number> = {};
const seen = new Set<string>();
for (const c of collections(files)) for (const r of c.records) for (const u of sourcesOf(r.rec)) {
  const k = `${c.name}/${r.id}/${u}`;
  if (seen.has(k)) continue;
  seen.add(k);
  const cl = classOf(u, domains) ?? 'unclassified';
  classCount[cl] = (classCount[cl] ?? 0) + 1;
}
// docs/evidence-ledger.json records, per sourced record, what no source read supports and what a source says differently
function ledgerSections(): string[] {
  const file = path.join(ROOT, 'docs/evidence-ledger.json');
  if (!fs.existsSync(file)) return [];
  type Row = { collection: string; id: string; unsupported: string[]; discrepancy: string | null; resolution?: string | null };
  const rows = (JSON.parse(fs.readFileSync(file, 'utf8')) as { records: Row[] }).records;
  const cell = (t: string) => t.replace(/\|/g, '/').replace(/\s+/g, ' ');
  const disc = rows.filter((r) => r.discrepancy && !r.resolution);
  const done = rows.filter((r) => r.discrepancy && r.resolution);
  const part = rows.filter((r) => r.unsupported.length);
  return [
    '## Where a source says something different',
    '',
    'From `docs/evidence-ledger.json`. These records stay unverified until the text is corrected or the difference is',
    'resolved; the corrections already applied are listed in `public/data/curated/corrections.json`.',
    '',
    '| Collection | Record | What the source says |',
    '|---|---|---|',
    ...disc.map((r) => `| ${r.collection} | \`${r.id}\` | ${cell(r.discrepancy!)} |`),
    '',
    '## Differences already resolved',
    '',
    '| Collection | Record | Outcome |',
    '|---|---|---|',
    ...done.map((r) => `| ${r.collection} | \`${r.id}\` | ${cell(r.resolution!)} |`),
    '',
    '## Parts of sourced records that no source read supports',
    '',
    '| Collection | Record | Unsupported |',
    '|---|---|---|',
    ...part.map((r) => `| ${r.collection} | \`${r.id}\` | ${cell(r.unsupported.join('; '))} |`),
    '',
  ];
}
// Gaps that are not about sources: records that cannot be placed in time, assessments that stand without a source,
// and what the GeoEPR trial does and does not cover. All counted from the data files, nothing typed by hand.
function structuralSections(): string[] {
  type Rec = Record<string, unknown>;
  const F = (f: string) => files[f] as Rec | undefined;
  const yearOf = (v: unknown) => /^\d{4}/.test(String(v ?? ''));
  const edges = ((F('relations.json')?.edges as Rec[] | undefined) ?? []);
  const current = edges.filter((e) => !e.validTo), undatedTies = current.filter((e) => !yearOf(e.since));
  const actorLinks = ((F('actors.json')?.links as Rec[] | undefined) ?? []), undatedLinks = actorLinks.filter((l) => !yearOf(l.validFrom));
  const drivers = ((F('drivers.json')?.drivers as Rec[] | undefined) ?? []), undatedDrivers = drivers.filter((d) => !yearOf(d.from) && !yearOf(d.to));
  const eventLinks = ((F('timeline.json')?.links as Rec[] | undefined) ?? []);
  const bare = eventLinks.filter((l) => !sourcesOf(l).length);
  const out = [
    '## Records that cannot be placed in time',
    '',
    'With the year filter on, a record with no start date is left out and counted, never placed.',
    '',
    '| Collection | Records | No date |',
    '|---|---:|---:|',
    `| relations in force today | ${current.length} | ${undatedTies.length} |`,
    `| actor-links | ${actorLinks.length} | ${undatedLinks.length} |`,
    `| drivers | ${drivers.length} | ${undatedDrivers.length} |`,
    '',
    '## Assessments that stand without a source',
    '',
    `Links between timeline events labelled an analytical assessment of sequence, with no source attached: ${bare.length} of`,
    `${eventLinks.length}. The event's own file shows them with that label; the "Why here?" panel leaves them out and says how many.`,
    '',
    ...(bare.length ? ['| From | To | Type | Basis |', '|---|---|---|---|', ...bare.map((l) => `| \`${String(l.from)}\` | \`${String(l.to)}\` | ${String(l.type)} | ${String(l.basis)} |`), ''] : []),
  ];
  const eprFile = path.join(ROOT, 'public/data/ethnic/geoepr.topo.json');
  if (fs.existsSync(eprFile)) {
    const topo = JSON.parse(fs.readFileSync(eprFile, 'utf8')) as { objects: { groups: { geometries: { type: string | null; properties: { n: string; s: string; p: [number, number][] } }[] } } };
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/ethnic/geoepr.meta.json'), 'utf8')) as { range: [number, number]; rows: { source: number; entries: number; withOutline: number }; source: { name: string; license: string } };
    const rows = topo.objects.groups.geometries;
    const names = new Set(rows.map((g) => g.properties.n));
    const groups = [...new Map((((F('ethnic_groups.json')?.features as { properties: Rec }[] | undefined) ?? []).map((f) => [String(f.properties.groupId), f.properties]))).values()];
    const hit = groups.filter((g) => names.has(String(g.nameEn))), miss = groups.filter((g) => !names.has(String(g.nameEn)));
    const last = rows.filter((g) => g.properties.p.some(([from, to]) => from <= meta.range[1] && meta.range[1] <= to));
    out.push(
      '## Ethnic extents: the GeoEPR trial',
      '',
      `The atlas's own ${groups.length} group extents remain indicative and unverified. ${meta.source.name} (${meta.source.license}) is shown beside`,
      'them as a second source of the Ethnic lens, not in their place.',
      '',
      '| Measure | Count |',
      '|---|---:|',
      `| Rows in the source (a group in a state in a period) | ${meta.rows.source} |`,
      `| Entries stored (rows sharing one area merged) | ${meta.rows.entries} |`,
      `| Entries with an area drawn | ${meta.rows.withOutline} |`,
      `| Entries coded for ${meta.range[1]}, the last year | ${last.length} |`,
      `| Of those, with an area in the file | ${last.filter((g) => g.type).length} |`,
      `| Distinct group names in the source (English only) | ${names.size} |`,
      `| Atlas groups whose English name is identical to a source name | ${hit.length} of ${groups.length} |`,
      '',
      `Identical names: ${hit.map((g) => `\`${String(g.groupId)}\``).join(', ') || 'none'}.`,
      '',
      `No identical name: ${miss.map((g) => `\`${String(g.groupId)}\``).join(', ') || 'none'}.`,
      '',
      'What is open: the source names its groups in English only, so they are shown untranslated except for the identical',
      'names above; a match of names is not a match of groups, since the source codes each state separately under its own',
      'definition of political relevance; the data ends in 2021; and the outlines are simplified for a world map.',
      '',
    );
  }
  return out;
}
const total = (k: 'total' | 'sourced' | 'verified' | 'wikipediaOnly' | 'tertiaryOnly') => cov.reduce((s, c) => s + c[k], 0);
const md = [
  '# Gap report',
  '',
  `Generated ${gaps.generated} by \`npm run gap-report\`. Do not edit by hand.`,
  '',
  'A record is *sourced* when it names at least one source, and *verified* when this edition has also checked it',
  'against that source (`verified: true` with a `lastChecked` date). Everything else is shown in the atlas with the',
  '"not yet verified" mark.',
  '',
  '## Coverage',
  '',
  '| Collection | Records | Sourced | Verified | Wikipedia only | Tertiary only |',
  '|---|---:|---:|---:|---:|---:|',
  ...cov.map((c) => `| ${c.name} | ${c.total} | ${c.sourced} | ${c.verified} | ${c.wikipediaOnly} | ${c.tertiaryOnly} |`),
  `| **All** | **${total('total')}** | **${total('sourced')}** | **${total('verified')}** | **${total('wikipediaOnly')}** | **${total('tertiaryOnly')}** |`,
  '',
  '## Source links by class',
  '',
  '| Class | Links |',
  '|---|---:|',
  ...['primary', 'official', 'academic', 'news', 'tertiary', 'unclassified'].filter((k) => classCount[k]).map((k) => `| ${k} | ${classCount[k]} |`),
  '',
  '## Records without a source',
  '',
  ...(Object.keys(unsourced).length
    ? Object.entries(unsourced).flatMap(([name, ids]) => [`### ${name} (${ids.length})`, '', ids.map((i) => `\`${i}\``).join(', '), ''])
    : ['None.', '']),
  ...structuralSections(),
  ...ledgerSections(),
].join('\n');
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs/gap-report.md'), md);
console.log(`gap report: ${Object.values(unsourced).reduce((s, l) => s + l.length, 0)} record(s) without a source; ${total('verified')}/${total('total')} verified`);
