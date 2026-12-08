// The evidence rules of the atlas, checked over the curated files after their shapes and links are known to be right:
//   - every link is a valid https URL whose domain has a source class (curated/source_classes.json)
//   - every text has both languages
//   - every date is a real date, a span never ends before it starts, and no check date lies in the future
//   - every claim record names at least one source; the ones that still do not are listed, by id, in
//     curated/gaps.json, and that list may only shrink: a new unsourced record fails, and so does a listed
//     record that has since been sourced or removed (the list must be regenerated: npm run gap-report)
//   - a verified record has a source; no record rests on Wikipedia alone
// `--strict` (the acceptance run) also fails while the gap list is not empty.

import type { Problem } from './check-data';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);

const DATE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
/** Keys that hold a date wherever they appear. */
const DATE_KEYS = new Set(['since', 'lastChecked', 'started', 'currentPhaseStarted', 'statusAsOf', 'asOf', 'published', 'lastRetrieved', 'lastUpdated', 'validFrom', 'validTo', 'ended']);
/** [start, end] keys of one object: the end never comes before the start. */
const SPANS: [string, string][] = [['since', 'ended'], ['started', 'ended'], ['validFrom', 'validTo'], ['from', 'to'], ['started', 'currentPhaseStarted']];

/** A real calendar date in YYYY, YYYY-MM or YYYY-MM-DD. */
export function isRealDate(s: string): boolean {
  const m = DATE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), m[2] ? Number(m[2]) : 1, m[3] ? Number(m[3]) : 1];
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}
/** Dates of different precision compare by their common prefix, so 2014 is not "after" 2014-02. */
const after = (a: string, b: string) => { const n = Math.min(a.length, b.length); return a.slice(0, n) > b.slice(0, n); };

export const hostOf = (u: string): string | null => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return null; } };
/** The class of a link: its own domain's, or the closest parent domain's. */
export function classOf(u: string, domains: Record<string, string>): string | null {
  let h = hostOf(u);
  while (h) {
    if (domains[h]) return domains[h]!;
    const cut = h.indexOf('.');
    h = cut < 0 ? null : h.slice(cut + 1);
    if (h && !h.includes('.')) return null;
  }
  return null;
}
/**
 * How firmly a tie is sourced. high: verified by this edition and resting on at least one primary or official source.
 * low: not verified and no primary or official source, or tertiary sources only. medium: everything between.
 */
export function confidenceOf(classes: (string | null)[], verified: boolean): 'high' | 'medium' | 'low' {
  const strong = classes.some((c) => c === 'primary' || c === 'official');
  if (!classes.length || classes.every((c) => c === 'tertiary' || c === null)) return 'low';
  if (verified && strong) return 'high';
  if (!verified && !strong) return 'low';
  return 'medium';
}
const isWikipedia = (u: string) => /(^|\.)wikipedia\.org$/.test(hostOf(u) ?? '');

/** The source links a record carries, whatever field holds them. */
export function sourcesOf(r: Rec): string[] {
  const out: string[] = [];
  if (Array.isArray(r.sources)) for (const s of r.sources) { if (typeof s === 'string') out.push(s); else if (isRec(s) && typeof s.url === 'string') out.push(s.url); }
  if (Array.isArray(r.evidence)) for (const s of r.evidence) { if (isRec(s) && typeof s.url === 'string') out.push(s.url); }
  if (typeof r.source === 'string' && /^https?:/.test(r.source)) out.push(r.source);
  return out;
}
const hasSource = (r: Rec) => sourcesOf(r).length > 0 || (Array.isArray(r.sourceRefs) && r.sourceRefs.length > 0);

export interface Collection { file: string; name: string; records: { id: string; path: string; rec: Rec }[] }
/** Every collection of claim records, each record with a stable id. These are the records that must be sourced. */
export function collections(files: Record<string, unknown>): Collection[] {
  const F = (f: string) => files[f] as Rec;
  const list = (file: string, key: string, name: string, id: (r: Rec, i: number) => string): Collection =>
    ({ file, name, records: ((F(file)?.[key] as Rec[] | undefined) ?? []).map((rec, i) => ({ id: id(rec, i), path: `${key}[${i}]`, rec })) });
  const map = (file: string, key: string, name: string): Collection =>
    ({ file, name, records: Object.entries((F(file)?.[key] as Record<string, Rec> | undefined) ?? {}).map(([id, rec]) => ({ id, path: `${key}.${id}`, rec })) });
  const out: Collection[] = [];
  for (const file of Object.keys(files).filter((f) => f.startsWith('conflicts/')).sort()) out.push(list(file, 'conflicts', 'conflicts', (r) => String(r.id)));
  out.push(list('timeline.json', 'events', 'events', (r) => String(r.id)));
  out.push(list('chokepoints.json', 'points', 'chokepoints', (r) => String(r.id)));
  out.push(map('country_intel.json', 'countries', 'countries'));
  out.push(list('relations.json', 'edges', 'relations', (r) => `${r.a}|${r.b}|${r.type}`));
  out.push(list('relations.json', 'blocs', 'blocs', (r) => String(r.id)));
  out.push(map('relations.json', 'bilateral', 'bilateral'));
  out.push(list('resources.json', 'entries', 'resources', (r) => `${r.iso3}:${r.type}`));
  out.push(list('resources.json', 'sites', 'sites', (r) => String(r.id)));
  const eth = (F('ethnic_groups.json')?.features as { properties: Rec }[] | undefined) ?? [];
  out.push({ file: 'ethnic_groups.json', name: 'groups', records: eth.map((f, i) => ({ id: String(f.properties.groupId), path: `features[${i}].properties`, rec: f.properties })) });
  out.push(list('disputed.json', 'areas', 'disputed', (r) => String(r.id)));
  out.push(map('religions.json', 'countries', 'religion'));
  out.push(map('nuclear.json', 'countries', 'nuclear'));
  out.push(list('nuclear.json', 'sites', 'nuclear-sites', (r) => String(r.id)));
  out.push(list('nuclear.json', 'zones', 'nuclear-zones', (r) => String(r.id)));
  out.push(list('actors.json', 'actors', 'actors', (r) => String(r.id)));
  out.push(list('actors.json', 'links', 'actor-links', (r) => `${r.from}>${r.to}>${r.type}`));
  out.push(list('drivers.json', 'drivers', 'drivers', (r) => String(r.id)));
  // an assessed link between events may stand without a source: its text says it is an assessment
  const links = ((F('timeline.json')?.links as Rec[] | undefined) ?? []).map((rec, i) => ({ id: `${rec.from}>${rec.to}`, path: `links[${i}]`, rec })).filter((r) => r.rec.basis !== 'assessed' || sourcesOf(r.rec).length > 0);
  out.push({ file: 'timeline.json', name: 'event-links', records: links });
  return out;
}

export interface Gaps { unsourced: Record<string, string[]> }
/** The records with no source, by collection (a group drawn as several shapes counts once). */
export function findUnsourced(files: Record<string, unknown>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const c of collections(files)) {
    const ids = [...new Set(c.records.filter((r) => !hasSource(r.rec)).map((r) => r.id))].sort();
    if (ids.length) out[c.name] = [...(out[c.name] ?? []), ...ids].sort();
  }
  return out;
}

export function checkIntegrity(files: Record<string, unknown>, { strict = false, today = new Date().toISOString().slice(0, 10) } = {}): Problem[] {
  const problems: Problem[] = [];
  const domains = ((files['source_classes.json'] as { domains?: Record<string, string> } | undefined)?.domains) ?? {};
  const classIds = new Set((((files['source_classes.json'] as { classes?: { id: string }[] } | undefined)?.classes) ?? []).map((c) => c.id));
  for (const [d, c] of Object.entries(domains)) if (!classIds.has(c)) problems.push({ file: 'source_classes.json', path: `domains.${d}`, message: 'unknown source class', value: c });

  // 1–3. Walk every value: links, both languages, dates and spans.
  const walk = (file: string, v: unknown, path: string, key: string) => {
    if (typeof v === 'string') {
      if (/^https?:\/\//i.test(v)) {
        let ok = false;
        try { const u = new URL(v); ok = u.protocol === 'https:' && u.hostname.includes('.') && !/\s/.test(v); } catch { /* not a URL */ }
        if (!ok) problems.push({ file, path, message: 'not a valid https link', value: v });
        else if (file !== 'source_classes.json' && !classOf(v, domains)) problems.push({ file, path, message: 'link to a domain with no source class; add it to source_classes.json', value: hostOf(v) });
      }
      if (DATE_KEYS.has(key)) {
        if (!isRealDate(v)) problems.push({ file, path, message: 'not a real date (YYYY, YYYY-MM or YYYY-MM-DD)', value: v });
        else if (key === 'lastChecked' && v > today) problems.push({ file, path, message: 'date is in the future', value: v });
      }
      return;
    }
    if (Array.isArray(v)) { v.forEach((x, i) => walk(file, x, `${path}[${i}]`, key)); return; }
    if (!isRec(v)) return;
    // both languages: an { ar, en } pair, and fields named …Ar / …En
    if ('ar' in v || 'en' in v) {
      for (const l of ['ar', 'en']) {
        const x = v[l];
        const empty = x === undefined || x === null || (typeof x === 'string' && !x.trim()) || (Array.isArray(x) && Array.isArray(v[l === 'ar' ? 'en' : 'ar']) && x.length !== (v[l === 'ar' ? 'en' : 'ar'] as unknown[]).length);
        if (empty) problems.push({ file, path: path ? `${path}.${l}` : l, message: l === 'ar' ? 'missing Arabic text' : 'missing English text' });
      }
    }
    for (const k of Object.keys(v)) {
      const m = /^(.+)(Ar|En)$/.exec(k);
      if (!m) continue;
      const other = m[1] + (m[2] === 'Ar' ? 'En' : 'Ar'), a = v[k], b = v[other];
      if (typeof a === 'string' && a.trim() && !(typeof b === 'string' && b.trim())) problems.push({ file, path: path ? `${path}.${other}` : other, message: m[2] === 'Ar' ? 'missing English text' : 'missing Arabic text' });
    }
    for (const [s, e] of SPANS) {
      const a = v[s], b = v[e];
      if (typeof a === 'string' && typeof b === 'string' && isRealDate(a) && isRealDate(b) && after(a, b)) problems.push({ file, path: path ? `${path}.${e}` : e, message: `${e} comes before ${s}`, value: b });
      if (typeof a === 'number' && typeof b === 'number' && b < a) problems.push({ file, path: path ? `${path}.${e}` : e, message: `${e} comes before ${s}`, value: b });
    }
    for (const [k, x] of Object.entries(v)) walk(file, x, path ? `${path}.${k}` : k, k);
  };
  for (const [file, data] of Object.entries(files)) walk(file, data, '', '');

  // 4. Every claim record names a source, or is on the shrinking gap list; a verified record always has one.
  const listed = ((files['gaps.json'] as Gaps | undefined)?.unsourced) ?? {};
  const seen = new Set<string>();
  for (const c of collections(files)) {
    const allowed = new Set(listed[c.name] ?? []);
    for (const r of c.records) {
      const sourced = hasSource(r.rec);
      seen.add(`${c.name}/${r.id}`);
      if (!sourced && !allowed.has(r.id)) problems.push({ file: c.file, path: r.path, message: 'record without a source', value: r.id });
      if (sourced && allowed.has(r.id)) problems.push({ file: 'gaps.json', path: `unsourced.${c.name}`, message: 'listed as unsourced but now has a source; run npm run gap-report', value: r.id });
      if (!sourced && r.rec.verified === true) problems.push({ file: c.file, path: `${r.path}.verified`, message: 'verified without a source', value: r.id });
      if (!sourced && strict) problems.push({ file: c.file, path: r.path, message: 'record without a source (strict)', value: r.id });
      const src = sourcesOf(r.rec);
      if (src.length && src.every(isWikipedia)) problems.push({ file: c.file, path: `${r.path}.sources`, message: 'a record needs a source other than Wikipedia', value: r.id });
    }
  }
  for (const [name, ids] of Object.entries(listed)) for (const id of ids) {
    if (!seen.has(`${name}/${id}`)) problems.push({ file: 'gaps.json', path: `unsourced.${name}`, message: 'lists a record that does not exist; run npm run gap-report', value: id });
  }

  // 5a. A tie's confidence is not a matter of opinion: it follows from its sources and whether this edition verified it.
  ((files['relations.json'] as { edges?: Rec[] } | undefined)?.edges ?? []).forEach((e, i) => {
    const want = confidenceOf(sourcesOf(e).map((u) => classOf(u, domains)), e.verified === true);
    if (e.confidence !== want) problems.push({ file: 'relations.json', path: `edges[${i}].confidence`, message: `confidence must be ${want} by the written criterion`, value: e.confidence ?? null });
  });

  // 5. A tie weighted 4 or 5 never rests on Wikipedia alone.
  ((files['relations.json'] as { edges?: Rec[] } | undefined)?.edges ?? []).forEach((e, i) => {
    const src = sourcesOf(e);
    if (typeof e.weight === 'number' && e.weight >= 4 && src.length && src.every(isWikipedia)) problems.push({ file: 'relations.json', path: `edges[${i}].sources`, message: 'a tie weighted 4 or 5 needs a source other than Wikipedia', value: `${e.a}|${e.b}` });
  });
  return problems;
}

/** Counts for the report: per collection, how many records, how many sourced, verified, and resting on tertiary sources only. */
export function coverage(files: Record<string, unknown>) {
  const domains = ((files['source_classes.json'] as { domains?: Record<string, string> } | undefined)?.domains) ?? {};
  const byName = new Map<string, { name: string; total: number; sourced: number; verified: number; tertiaryOnly: number; wikipediaOnly: number }>();
  for (const c of collections(files)) {
    const row = byName.get(c.name) ?? { name: c.name, total: 0, sourced: 0, verified: 0, tertiaryOnly: 0, wikipediaOnly: 0 };
    const done = new Set<string>();
    for (const r of c.records) {
      if (done.has(r.id)) continue;
      done.add(r.id);
      const src = sourcesOf(r.rec);
      row.total++;
      if (hasSource(r.rec)) row.sourced++;
      if (r.rec.verified === true) row.verified++;
      if (src.length && src.every((u) => classOf(u, domains) === 'tertiary')) row.tertiaryOnly++;
      if (src.length && src.every(isWikipedia)) row.wikipediaOnly++;
    }
    byName.set(c.name, row);
  }
  return [...byName.values()];
}
