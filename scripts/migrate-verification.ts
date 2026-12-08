// One-time Phase A migration of the curated data:
//  - Kosovo is KOS everywhere in curated/ (Natural Earth's code, the atlas's own); XKX stays only in files generated
//    from sources that spell it so (power/, industry/), where the loader maps it.
//  - `verified: "<date>"` (the day a record was last checked against its sources) becomes `lastChecked`.
//  - `unverified: true` becomes `verified: false`; every claim record gets an explicit `verified` boolean and a
//    `lastChecked` date (null where this edition never checked it).
// Run once: npx tsx scripts/migrate-verification.ts ; then npm run format-data.

import fs from 'node:fs';
import path from 'node:path';
import { formatJson } from './format-json';

const ROOT = path.resolve(import.meta.dirname, '../public/data');
type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Rename the date-valued `verified` to `lastChecked` everywhere, and XKX to KOS in values and keys. */
function walk(v: unknown): unknown {
  if (v === 'XKX') return 'KOS';
  if (Array.isArray(v)) return v.map(walk);
  if (!isRec(v)) return v;
  const out: Rec = {};
  for (const [k, x] of Object.entries(v)) {
    const key = k === 'XKX' ? 'KOS' : k.split('|').map((p) => (p === 'XKX' ? 'KOS' : p)).join('|');
    if (k === 'verified' && typeof x === 'string' && DAY.test(x)) out.lastChecked = x;
    else out[key] = walk(x);
  }
  return out;
}
const hasSource = (r: Rec) => ['sources', 'sourceRefs'].some((k) => Array.isArray(r[k]) && (r[k] as unknown[]).length > 0) || typeof r.source === 'string';
/** Give a claim record its explicit pair. Verified only when it has a source, a check date and no unverified flag. */
function stamp(r: Rec, checked?: string | null) {
  const flagged = r.unverified === true;
  delete r.unverified;
  if (r.lastChecked === undefined) r.lastChecked = checked ?? null;
  r.verified = !flagged && hasSource(r) && typeof r.lastChecked === 'string';
}

const files = fs.readdirSync(path.join(ROOT, 'curated'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json')).map((f) => `curated/${f}`).concat(['energy/meta.json']);
for (const f of files) {
  const p = path.join(ROOT, f);
  const data = walk(JSON.parse(fs.readFileSync(p, 'utf8'))) as Rec;
  const name = f.replace('curated/', '');
  const list = (k: string) => (data[k] as Rec[] | undefined) ?? [];
  const map = (k: string) => Object.values((data[k] as Record<string, Rec> | undefined) ?? {});
  if (name.startsWith('conflicts/')) for (const c of list('conflicts')) {
    // a conflict file's status was checked on its statusAsOf date only where its confidence says so
    stamp(c, c.confidence === 'verified' ? (c.statusAsOf as string) ?? null : null);
  }
  if (name === 'timeline.json') list('events').forEach((e) => stamp(e));
  if (name === 'chokepoints.json') list('points').forEach((e) => stamp(e));
  if (name === 'country_intel.json') map('countries').forEach((e) => stamp(e));
  if (name === 'relations.json') { list('edges').forEach((e) => stamp(e)); list('blocs').forEach((e) => stamp(e)); map('bilateral').forEach((e) => stamp(e)); }
  if (name === 'resources.json') { list('entries').forEach((e) => stamp(e)); list('sites').forEach((e) => stamp(e)); }
  if (name === 'ethnic_groups.json') (data.features as { properties: Rec }[]).forEach((x) => stamp(x.properties));
  // the disputed areas rest mostly on Wikipedia pages and were never checked against primary documents
  if (name === 'disputed.json') list('areas').forEach((e) => stamp(e));
  if (name === 'religions.json') map('countries').forEach((e) => stamp(e));
  if (name === 'nuclear.json') {
    map('countries').forEach((e) => stamp(e)); list('sites').forEach((e) => stamp(e));
    list('zones').forEach((e) => stamp(e));
  }
  fs.writeFileSync(p, formatJson(data));
  console.log('migrated', f);
}
