// Validates the curated data: file shapes, links between records, unique ids and the canonical layout.
// Run `npm run check-data`. Each problem prints as: <file> › <json path> › <message> (got <value>)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoContains } from 'd3';
import type { Feature } from 'geojson';
import { formatJson } from './format-json';
import { RELIGION_COMMUNITIES, RELIGION_FAMILIES } from '../src/config';
import { conflictFile, liveFile, SCHEMAS } from './schema';
import { SOURCE_ISO_ALIAS } from '../src/data/iso';
import { checkIntegrity, coverage } from './integrity';

export interface Problem { file: string; path: string; message: string; value?: unknown }

// Curated files use the atlas's own (Natural Earth) codes only: a source's spelling such as XKX for Kosovo is an
// unknown country code here. src/data/iso.ts maps the generated files that keep a source's spelling.
const isGenerated = (file: string) => file.includes('/') && !file.startsWith('conflicts/');

const pathOf = (parts: readonly PropertyKey[]) =>
  parts.reduce<string>((s, p) => (typeof p === 'number' ? `${s}[${p}]` : s ? `${s}.${String(p)}` : String(p)), '');

const at = (obj: unknown, parts: readonly PropertyKey[]): unknown =>
  parts.reduce<unknown>((o, p) => (o && typeof o === 'object' ? (o as Record<PropertyKey, unknown>)[p] : undefined), obj);

export function checkData(dataDir: string, { strict = false } = {}): Problem[] {
  const curated = path.join(dataDir, 'curated');
  const problems: Problem[] = [];
  const layout: Problem[] = []; // reported, but never hides the other checks (web-editor edits rarely match the layout)
  const files: Record<string, unknown> = {};

  // 1. Each file parses, is in the canonical layout, and has the expected shape.
  const names = fs.readdirSync(curated, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\\/g, '/')).sort();
  for (const file of names) {
    const text = fs.readFileSync(path.join(curated, file), 'utf8').replace(/\r\n/g, '\n');
    let data: unknown;
    try { data = JSON.parse(text); } catch (err) { problems.push({ file, path: '', message: `not valid JSON: ${(err as Error).message}` }); continue; }
    files[file] = data;
    if (text !== formatJson(data)) layout.push({ file, path: '', message: 'not in the canonical layout; run npm run format-data' });
    const schema = file.startsWith('conflicts/') ? conflictFile : SCHEMAS[file];
    if (!schema) { problems.push({ file, path: '', message: 'unknown file; add a schema in scripts/schema.ts' }); continue; }
    const res = schema.safeParse(data);
    if (!res.success) for (const issue of res.error.issues) problems.push({ file, path: pathOf(issue.path), message: issue.message, value: at(data, issue.path) });
  }
  if (problems.length) return [...layout, ...problems]; // links are only meaningful once the shapes are right

  // 2. Links between records.
  type Rec = Record<string, unknown>;
  const geo = JSON.parse(fs.readFileSync(path.join(dataDir, 'geo/countries.json'), 'utf8')) as { features: (Feature & { properties: { iso3: string } })[] };
  const isos = new Set(geo.features.map((f) => f.properties.iso3));
  const featureOf = new Map(geo.features.map((f) => [f.properties.iso3, f]));
  const conflictFiles = names.filter((f) => f.startsWith('conflicts/'));
  const conflictIds = new Set(conflictFiles.flatMap((f) => (files[f] as { conflicts: Rec[] }).conflicts.map((c) => c.id as string)));
  const sources = files['sources.json'] as { datasets: Rec[]; references: Rec[] };
  const sourceIds = new Set([...sources.datasets, ...sources.references].map((s) => s.id as string));
  const resources = files['resources.json'] as { types: Rec[]; entries: Rec[]; sites: Rec[] };
  const resourceTypes = new Set(resources.types.map((t) => t.id as string));

  const known = (set: Set<string>, what: string) => (file: string, p: string, v: unknown) => {
    const key = typeof v === 'string' ? (set === isos && isGenerated(file) ? SOURCE_ISO_ALIAS[v] ?? v : v) : v;
    if (!set.has(key as string)) problems.push({ file, path: p, message: `unknown ${what}`, value: v });
  };
  const country = known(isos, 'country code');
  const conflict = known(conflictIds, 'conflict id');
  const source = known(sourceIds, 'source id');
  const resType = known(resourceTypes, 'resource type');
  // what a conflict's religion record may name: a tradition, a religion family or a community
  const relFile = files['religions.json'] as { traditions: Rec[]; communities?: Rec[] };
  const religionIds = new Set([...relFile.traditions, ...(relFile.communities ?? [])].map((t) => t.id as string).concat(RELIGION_FAMILIES.map((f) => f.id)));
  const each = (file: string, list: unknown, base: string, check: (f: string, p: string, v: unknown) => void) =>
    (Array.isArray(list) ? list : []).forEach((v, i) => check(file, `${base}[${i}]`, v));

  for (const file of conflictFiles) {
    (files[file] as { conflicts: Rec[] }).conflicts.forEach((c, i) => {
      each(file, c.countries, `conflicts[${i}].countries`, country);
      ((c.externalPowers as Rec[] | undefined) ?? []).forEach((e, k) => country(file, `conflicts[${i}].externalPowers[${k}].iso3`, e.iso3));
      each(file, c.sourceRefs, `conflicts[${i}].sourceRefs`, source);
      const rel = c.religion as { traditions: string[] } | undefined;
      if (((c.dimensions as string[] | undefined) ?? []).includes('religious') !== !!rel) problems.push({ file, path: `conflicts[${i}].religion`, message: 'the religious dimension and the religion record go together', value: c.id });
      rel?.traditions.forEach((tid, k) => { if (!religionIds.has(tid)) problems.push({ file, path: `conflicts[${i}].religion.traditions[${k}]`, message: 'unknown tradition, family or community', value: tid }); });
    });
  }
  const rel = files['relations.json'] as { blocs: Rec[]; edges: Rec[]; bilateral: Rec };
  rel.blocs.forEach((b, i) => each('relations.json', b.members, `blocs[${i}].members`, country));
  rel.edges.forEach((e, i) => { country('relations.json', `edges[${i}].a`, e.a); country('relations.json', `edges[${i}].b`, e.b); });
  for (const key of Object.keys(rel.bilateral)) key.split('|').forEach((iso) => country('relations.json', `bilateral["${key}"]`, iso));
  (files['ethnic_groups.json'] as { features: { properties: Rec }[] }).features
    .forEach((f, i) => each('ethnic_groups.json', f.properties.countries, `features[${i}].properties.countries`, country));
  (files['chokepoints.json'] as { points: Rec[] }).points.forEach((p, i) => {
    each('chokepoints.json', p.borderStates, `points[${i}].borderStates`, country);
    each('chokepoints.json', p.conflictIds, `points[${i}].conflictIds`, conflict);
  });
  (files['timeline.json'] as { events: Rec[] }).events.forEach((e, i) => {
    each('timeline.json', e.countries, `events[${i}].countries`, country);
    each('timeline.json', e.conflictIds, `events[${i}].conflictIds`, conflict);
    // the pin must sit on land inside one of the event's own countries, not in a bystander state or the sea
    const inside = ((e.countries as string[] | undefined) ?? []).some((iso) => {
      const f = featureOf.get(iso);
      return !!f && geoContains(f, e.coords as [number, number]);
    });
    // an event at sea (a battle over islets the country outlines do not draw) says so with `atSea`
    if (!inside && e.atSea !== true) problems.push({ file: 'timeline.json', path: `events[${i}].coords`, message: 'not inside any of the event\'s countries', value: e.coords });
  });
  resources.entries.forEach((e, i) => {
    country('resources.json', `entries[${i}].iso3`, e.iso3);
    resType('resources.json', `entries[${i}].type`, e.type);
    each('resources.json', e.conflictIds, `entries[${i}].conflictIds`, conflict);
  });
  resources.sites.forEach((s, i) => { country('resources.json', `sites[${i}].iso3`, s.iso3); resType('resources.json', `sites[${i}].type`, s.type); });
  for (const iso of Object.keys((files['country_intel.json'] as { countries: Rec }).countries)) country('country_intel.json', `countries.${iso}`, iso);
  // religion: known states and traditions, a family's id in other estimates, and a record's shares adding up to about 100%
  const religions = files['religions.json'] as {
    traditions: Rec[]; communities: Rec[]; countries: Record<string, { groups: Rec; estimates?: { groups: Rec }[]; communities?: Rec }>;
    change?: { countries: Record<string, Record<string, [number, number]>>; counts?: Record<string, Record<string, [number | null, number | null]>> };
  };
  const tradition = known(new Set(religions.traditions.map((t) => t.id as string)), 'tradition');
  const family = known(new Set(RELIGION_FAMILIES.map((f) => f.id)), 'religion family');
  const familyMembers = new Set(RELIGION_FAMILIES.flatMap((f) => f.members));
  religions.traditions.forEach((t, i) => { if (!familyMembers.has(t.id as string)) problems.push({ file: 'religions.json', path: `traditions[${i}].id`, message: 'not in any RELIGION_FAMILIES entry', value: t.id }); });
  // communities: the ones config.ts draws, each under a known tradition
  const community = known(new Set(religions.communities.map((c) => c.id as string)), 'community');
  const drawn = Object.keys(RELIGION_COMMUNITIES);
  religions.communities.forEach((c, i) => { if (!drawn.includes(c.id as string)) problems.push({ file: 'religions.json', path: `communities[${i}].id`, message: 'not in RELIGION_COMMUNITIES', value: c.id }); });
  for (const [cid, parent] of Object.entries(RELIGION_COMMUNITIES)) {
    community('religions.json', 'communities', cid);
    if (!familyMembers.has(parent)) problems.push({ file: 'religions.json', path: 'communities', message: `RELIGION_COMMUNITIES puts ${cid} under an unknown tradition`, value: parent });
  }
  for (const [iso, r] of Object.entries(religions.countries)) {
    country('religions.json', `countries.${iso}`, iso);
    for (const tid of Object.keys(r.groups)) tradition('religions.json', `countries.${iso}.groups`, tid);
    for (const cid of Object.keys(r.communities ?? {})) community('religions.json', `countries.${iso}.communities`, cid);
    (r.estimates ?? []).forEach((e, i) => Object.keys(e.groups).forEach((f) => family('religions.json', `countries.${iso}.estimates[${i}].groups`, f)));
    const total = Object.values(r.groups).reduce((s: number, v) => s + (Array.isArray(v) ? (v[0] + v[1]) / 2 : (v as number)), 0);
    if (total < 98 || total > 100.6) problems.push({ file: 'religions.json', path: `countries.${iso}.groups`, message: 'shares (a range counted at its midpoint) should add up to about 100%', value: Math.round(total * 10) / 10 });
  }
  // the change block: a state with a record, families by id, each year adding up to about 100%
  for (const [iso, v] of Object.entries(religions.change?.countries ?? {})) {
    if (!religions.countries[iso]) problems.push({ file: 'religions.json', path: `change.countries.${iso}`, message: 'a state with no religion record', value: iso });
    for (const f of Object.keys(v)) family('religions.json', `change.countries.${iso}`, f);
    [0, 1].forEach((k) => {
      const total = Object.values(v).reduce((s, p) => s + p[k]!, 0);
      if (Math.abs(total - 100) > 0.5) problems.push({ file: 'religions.json', path: `change.countries.${iso}`, message: `year ${k ? 'to' : 'from'} should add up to about 100%`, value: Math.round(total * 10) / 10 });
    });
  }
  // the followers: the states and families of the shares, and each count near its share of the state's total
  for (const [iso, v] of Object.entries(religions.change?.counts ?? {})) {
    const sh = religions.change?.countries[iso];
    if (!sh) { problems.push({ file: 'religions.json', path: `change.counts.${iso}`, message: 'followers for a state with no shares', value: iso }); continue; }
    [0, 1].forEach((k) => {
      const total = Object.values(v).reduce((s, p) => s + (p[k] ?? 0), 0);
      for (const [f, p] of Object.entries(v)) {
        family('religions.json', `change.counts.${iso}`, f);
        const n = p[k] ?? null, s = sh[f]?.[k] ?? 0;
        // counts are rounded to 10,000, so a small group's share of the total can be off by more than a point
        if (n !== null && total > 1e6 && Math.abs((n / total) * 100 - s) > 1.5) problems.push({ file: 'religions.json', path: `change.counts.${iso}.${f}`, message: `year ${k ? 'to' : 'from'}: the count does not match the share`, value: Math.round((n / total) * 1000) / 10 });
      }
    });
  }
  const nuclear = files['nuclear.json'] as { warheads: { values: Rec }; countries: Record<string, Rec>; zones: Rec[] };
  for (const [iso, r] of Object.entries(nuclear.countries)) {
    country('nuclear.json', `countries.${iso}`, iso);
    if (r.host) country('nuclear.json', `countries.${iso}.host`, r.host);
  }
  for (const iso of Object.keys(nuclear.warheads.values)) country('nuclear.json', `warheads.values.${iso}`, iso);
  // the yearly series: known states, one value a year as long as the world's, and no state above the world total that year
  const hist = (nuclear.warheads as { history?: { values: Record<string, number[]>; world: number[] } }).history;
  if (hist) for (const [iso, v] of Object.entries(hist.values)) {
    country('nuclear.json', `warheads.history.values.${iso}`, iso);
    if (v.length !== hist.world.length) problems.push({ file: 'nuclear.json', path: `warheads.history.values.${iso}`, message: `has ${v.length} years, the world total ${hist.world.length}` });
    const i = v.findIndex((n, j) => n > (hist.world[j] ?? 0));
    if (i >= 0) problems.push({ file: 'nuclear.json', path: `warheads.history.values.${iso}[${i}]`, message: 'above the world total for that year', value: v[i] });
  }
  nuclear.zones.forEach((zn, i) => each('nuclear.json', zn.members, `zones[${i}].members`, country));
  // the treaties' parties lists: known states only
  const treaties = (nuclear as { treaties?: Record<'npt' | 'ctbt' | 'tpnw', Record<string, unknown>> }).treaties;
  if (treaties) for (const tr of ['npt', 'ctbt', 'tpnw'] as const) for (const iso of Object.keys(treaties[tr] ?? {})) country('nuclear.json', `treaties.${tr}.${iso}`, iso);
  for (const iso of Object.keys((nuclear as unknown as { fleet: { values: Rec } }).fleet.values)) country('nuclear.json', `fleet.values.${iso}`, iso);
  // the nuclear sites: a known state, known conflicts, and a span that runs forward
  const nsites = (nuclear as { sites?: Rec[] }).sites ?? [];
  nsites.forEach((x, i) => {
    country('nuclear.json', `sites[${i}].iso3`, x.iso3); each('nuclear.json', x.conflictIds, `sites[${i}].conflictIds`, conflict);
    if (typeof x.from === 'number' && typeof x.to === 'number' && x.to < x.from) problems.push({ file: 'nuclear.json', path: `sites[${i}].to`, message: 'ends before it starts', value: x.to });
  });
  // the disputed areas: known states, a Natural Earth area each `ne` names (once), and a shape each `shape` names
  const disp = (files['disputed.json'] as { areas?: Rec[] } | undefined)?.areas ?? [];
  const missionIds = new Set(Object.keys((files['disputed.json'] as { missions?: Rec } | undefined)?.missions ?? {}));
  if (disp.length) {
    const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8')) as { features: { properties: Rec }[] };
    const neKeys = read('geo/disputed_areas.json').features.map((f) => [String(f.properties.brk_name ?? '').replace(/\uFEFF/g, '').trim(), f.properties.admin]);
    const shapeIds = new Set(read('geo/disputed_extra.json').features.map((f) => f.properties.id));
    const matched = new Map<string, number>();
    disp.forEach((a, i) => {
      each('disputed.json', a.control, `areas[${i}].control`, country);
      each('disputed.json', a.parties, `areas[${i}].parties`, country);
      each('disputed.json', a.conflictIds, `areas[${i}].conflictIds`, conflict);
      for (const [j, m] of ((a.missions as string[] | undefined) ?? []).entries()) {
        if (!missionIds.has(m)) problems.push({ file: 'disputed.json', path: `areas[${i}].missions[${j}]`, message: 'no such mission in missions', value: m });
      }
      if (a.shape && !shapeIds.has(a.shape)) problems.push({ file: 'disputed.json', path: `areas[${i}].shape`, message: 'no such shape in geo/disputed_extra.json', value: a.shape });
      if (!a.ne) return;
      const hits = neKeys.map(([n, ad], j) => (n === a.ne && (!a.neAdmin || a.neAdmin === ad) ? j : -1)).filter((j) => j >= 0);
      if (!hits.length) problems.push({ file: 'disputed.json', path: `areas[${i}].ne`, message: 'matches no Natural Earth disputed area', value: a.ne });
      if (hits.length > 1) problems.push({ file: 'disputed.json', path: `areas[${i}].ne`, message: 'matches several Natural Earth areas; add neAdmin', value: a.ne });
      for (const j of hits) {
        if (matched.has(String(j))) problems.push({ file: 'disputed.json', path: `areas[${i}].ne`, message: `the same Natural Earth area as areas[${matched.get(String(j))}]`, value: a.ne });
        matched.set(String(j), i);
      }
    });
  }
  const plants = (files['nuclear_plants.json'] as { plants: Rec[] }).plants;
  plants.forEach((p, i) => { country('nuclear_plants.json', `plants[${i}].iso3`, p.iso3); each('nuclear_plants.json', p.conflictIds, `plants[${i}].conflictIds`, conflict); });
  for (const iso of Object.keys((files['military.json'] as { values: Rec } | undefined)?.values ?? {})) country('military.json', `values.${iso}`, iso);
  // The Top 100 list: known states, each rank once, footnote letters that exist, and only the label the file names for
  // companies of no single state.
  const armsFile = files['arms.json'] as { companies: Rec[]; notes: Rec; multi: { en: string } } | undefined;
  if (armsFile) {
    const ranks = new Set<unknown>();
    armsFile.companies.forEach((c, i) => {
      const at = `companies[${i}]`;
      if (c.iso) country('arms.json', `${at}.iso`, c.iso);
      else if (c.country !== armsFile.multi.en) problems.push({ file: 'arms.json', path: `${at}.country`, message: 'a company with no state must carry the file\'s multi-state label', value: c.country });
      if (ranks.has(c.rank)) problems.push({ file: 'arms.json', path: `${at}.rank`, message: 'rank listed twice', value: c.rank });
      ranks.add(c.rank);
      for (const n of (c.notes as string[] | undefined) ?? []) if (!armsFile.notes[n]) problems.push({ file: 'arms.json', path: `${at}.notes`, message: 'no footnote text for this letter', value: n });
    });
  }
  const figureNotes = (files['figure_notes.json'] as { countries: Record<string, Record<string, Rec>> } | undefined)?.countries ?? {};
  for (const [iso, notes] of Object.entries(figureNotes)) {
    country('figure_notes.json', `countries.${iso}`, iso);
    for (const [k, n] of Object.entries(notes)) {
      void k; void n; // their check dates are covered by the evidence rules below
    }
  }

  // a war's toll names states, disputed areas and conflicts the atlas has; its figures are dated between the war's first
  // day and today (the check date is covered by the evidence rules below)
  {
    const now = new Date().toISOString().slice(0, 10);
    const dispIds = new Set(disp.map((a) => a.id as string));
    type Toll = { id: string; since: string; countries: string[]; disputed: string[]; conflicts: string[]; figures: { id: string; asOf: string }[]; ucdp?: { iso3: string }; lastChecked: string };
    const seen = new Set<string>();
    ((files['tolls.json'] as { tolls: Toll[] } | undefined)?.tolls ?? []).forEach((w, i) => {
      const f = 'tolls.json', at = `tolls[${i}]`;
      if (seen.has(w.id)) problems.push({ file: f, path: `${at}.id`, message: 'duplicate id', value: w.id });
      seen.add(w.id);
      each(f, w.countries, `${at}.countries`, country);
      if (w.ucdp) country(f, `${at}.ucdp.iso3`, w.ucdp.iso3);
      w.disputed.forEach((d, j) => { if (!dispIds.has(d)) problems.push({ file: f, path: `${at}.disputed[${j}]`, message: 'unknown disputed area', value: d }); });
      w.conflicts.forEach((c, j) => { if (!conflictIds.has(c)) problems.push({ file: f, path: `${at}.conflicts[${j}]`, message: 'unknown conflict', value: c }); });
      if (!w.countries.length && !w.disputed.length && !w.conflicts.length) problems.push({ file: f, path: at, message: 'a toll must name a state, a disputed area or a conflict' });
      const ids = new Set<string>();
      w.figures.forEach((g, j) => {
        if (ids.has(g.id)) problems.push({ file: f, path: `${at}.figures[${j}].id`, message: 'duplicate id', value: g.id });
        ids.add(g.id);
        if (g.asOf > now) problems.push({ file: f, path: `${at}.figures[${j}].asOf`, message: 'date is in the future', value: g.asOf });
        else if (g.asOf < w.since) problems.push({ file: f, path: `${at}.figures[${j}].asOf`, message: 'a figure cannot be dated before the war began', value: g.asOf });
      });
    });
  }

  // 2z. The knowledge graph (Phase B): every entity reference resolves, and the structured records hang together.
  {
    const F = <T,>(f: string) => (files[f] ?? {}) as T;
    const actorsFile = F<{ actors?: Rec[]; links?: Rec[]; types?: Rec[]; linkTypes?: Rec[] }>('actors.json');
    const driversFile = F<{ drivers?: Rec[] }>('drivers.json');
    const tlFile = F<{ events: Rec[]; links?: Rec[] }>('timeline.json');
    const ids: Record<string, Set<string>> = {
      state: isos as Set<string>,
      actor: new Set((actorsFile.actors ?? []).map((a) => a.id as string)),
      bloc: new Set(rel.blocs.map((b) => b.id as string)),
      treaty: new Set(['npt', 'ctbt', 'tpnw']),
      resource: new Set(resources.types.map((t) => t.id as string)),
      choke: new Set((files['chokepoints.json'] as { points: Rec[] }).points.map((p) => p.id as string)),
      disputed: new Set(disp.map((a) => a.id as string)),
      event: new Set(tlFile.events.map((e) => e.id as string)),
      conflict: conflictIds,
      group: new Set((files['ethnic_groups.json'] as { features: { properties: Rec }[] }).features.map((f) => f.properties.groupId as string)),
      religion: new Set([...relFile.traditions, ...(relFile.communities ?? [])].map((t) => t.id as string)),
    };
    const ref = (f: string, pth: string, v: unknown) => {
      const [kind, id] = String(v).split(/:(.*)/s);
      if (!ids[kind!]?.has(id ?? '')) problems.push({ file: f, path: pth, message: 'reference to an unknown entity', value: v });
    };
    const dup = (f: string, key: string, list: Rec[], idOf: (r: Rec) => string) => {
      const seen = new Set<string>();
      list.forEach((r, i) => { const k = idOf(r); if (seen.has(k)) problems.push({ file: f, path: `${key}[${i}]`, message: 'duplicate id', value: k }); seen.add(k); });
    };
    for (const file of conflictFiles) (files[file] as { conflicts: Rec[] }).conflicts.forEach((c, i) => each(file, c.actors, `conflicts[${i}].actors`, ref));
    const actorTypes = new Set((actorsFile.types ?? []).map((t) => t.id as string)), linkTypes = new Set((actorsFile.linkTypes ?? []).map((t) => t.id as string));
    dup('actors.json', 'actors', actorsFile.actors ?? [], (a) => String(a.id));
    (actorsFile.actors ?? []).forEach((a, i) => {
      each('actors.json', a.countries, `actors[${i}].countries`, country);
      each('actors.json', a.conflictIds, `actors[${i}].conflictIds`, conflict);
      if (!actorTypes.has(a.type as string)) problems.push({ file: 'actors.json', path: `actors[${i}].type`, message: 'unknown actor type', value: a.type });
    });
    (actorsFile.links ?? []).forEach((l, i) => {
      ref('actors.json', `links[${i}].from`, l.from); ref('actors.json', `links[${i}].to`, l.to);
      each('actors.json', l.conflictIds, `links[${i}].conflictIds`, conflict);
      if (!linkTypes.has(l.type as string)) problems.push({ file: 'actors.json', path: `links[${i}].type`, message: 'unknown link type', value: l.type });
      if (l.from === l.to) problems.push({ file: 'actors.json', path: `links[${i}]`, message: 'a link needs two different ends', value: l.from });
    });
    dup('drivers.json', 'drivers', driversFile.drivers ?? [], (d) => String(d.id));
    const byConflict = new Map<string, string[]>();
    (driversFile.drivers ?? []).forEach((d, i) => {
      conflict('drivers.json', `drivers[${i}].conflictId`, d.conflictId);
      each('drivers.json', d.entities, `drivers[${i}].entities`, ref);
      byConflict.set(d.conflictId as string, [...(byConflict.get(d.conflictId as string) ?? []), d.category as string]);
    });
    // every conflict has the full set: at least eight drivers, in all four categories
    for (const cid of conflictIds) if (!byConflict.has(cid)) byConflict.set(cid, []);
    for (const [cid, cats] of byConflict) {
      if (cats.length < 8) problems.push({ file: 'drivers.json', path: 'drivers', message: `conflict has ${cats.length} drivers; it needs at least 8`, value: cid });
      for (const c of ['historical', 'economic', 'political', 'strategic']) if (!cats.includes(c)) problems.push({ file: 'drivers.json', path: 'drivers', message: `conflict has no ${c} driver`, value: cid });
    }
    const dateOf = new Map(tlFile.events.map((e) => [e.id as string, String(e.date)]));
    dup('timeline.json', 'links', tlFile.links ?? [], (l) => `${l.from}>${l.to}`);
    (tlFile.links ?? []).forEach((l, i) => {
      const a = dateOf.get(l.from as string), b = dateOf.get(l.to as string);
      if (a === undefined) problems.push({ file: 'timeline.json', path: `links[${i}].from`, message: 'unknown event id', value: l.from });
      if (b === undefined) problems.push({ file: 'timeline.json', path: `links[${i}].to`, message: 'unknown event id', value: l.to });
      const n = Math.min(a?.length ?? 0, b?.length ?? 0);
      if (a && b && a.slice(0, n) > b.slice(0, n)) problems.push({ file: 'timeline.json', path: `links[${i}]`, message: 'the cause is dated after its effect', value: `${l.from}>${l.to}` });
    });
  }

  // 2a. The evidence rules: links, both languages, dates, and a source on every record (scripts/integrity.ts).
  problems.push(...checkIntegrity(files, { strict }));
  // a country's blocs are blocs the relations file defines
  const blocIds = new Set(rel.blocs.map((b) => b.id as string));
  for (const [iso, r] of Object.entries((files['country_intel.json'] as { countries: Record<string, Rec> }).countries)) {
    for (const [bi, b] of ((files['relations.json'] as { blocs?: { members: string[]; pending?: string[] }[] }).blocs ?? []).entries()) {
      for (const p of b.pending ?? []) if (!b.members.includes(p)) problems.push({ file: 'relations.json', path: `blocs[${bi}].pending`, message: 'a pending member must also be listed in members', value: p });
    }
    each('country_intel.json', r.blocs, `countries.${iso}.blocs`, (f, pth, v) => { if (!blocIds.has(v as string)) problems.push({ file: f, path: pth, message: 'unknown bloc', value: v }); });
  }


  const today = new Date().toISOString().slice(0, 10);

  // 3. Ids that must be unique.
  const dupes = (file: string, list: Rec[], base: string) => {
    const seen = new Set<string>();
    list.forEach((r, i) => { const v = r.id as string; if (seen.has(v)) problems.push({ file, path: `${base}[${i}].id`, message: 'duplicate id', value: v }); seen.add(v); });
  };
  const allConflicts = new Set<string>();
  for (const file of conflictFiles) (files[file] as { conflicts: Rec[] }).conflicts.forEach((c, i) => {
    if (allConflicts.has(c.id as string)) problems.push({ file, path: `conflicts[${i}].id`, message: 'duplicate conflict id (ids are unique across all regions)', value: c.id });
    allConflicts.add(c.id as string);
  });
  dupes('timeline.json', (files['timeline.json'] as { events: Rec[] }).events, 'events');
  dupes('chokepoints.json', (files['chokepoints.json'] as { points: Rec[] }).points, 'points');
  dupes('relations.json', rel.blocs, 'blocs');
  dupes('resources.json', resources.sites, 'sites');
  dupes('nuclear.json', nuclear.zones, 'zones');
  dupes('nuclear_plants.json', plants, 'plants');
  dupes('nuclear.json', nsites, 'sites');
  dupes('disputed.json', disp, 'areas');
  for (const [iso, r] of Object.entries(nuclear.countries)) {
    void iso; void r;
  }

  // 4. The open-data refresh (live/indicators.json), when present: shape, layout, known countries, no future years.
  const liveName = 'live/indicators.json', livePath = path.join(dataDir, liveName);
  if (fs.existsSync(livePath)) {
    const text = fs.readFileSync(livePath, 'utf8').replace(/\r\n/g, '\n');
    let data: unknown;
    try { data = JSON.parse(text); } catch (err) { problems.push({ file: liveName, path: '', message: `not valid JSON: ${(err as Error).message}` }); }
    if (data !== undefined) {
      if (text !== formatJson(data)) layout.push({ file: liveName, path: '', message: 'not in the canonical layout; run npm run format-data' });
      const res = liveFile.safeParse(data);
      if (!res.success) for (const issue of res.error.issues) problems.push({ file: liveName, path: pathOf(issue.path), message: issue.message, value: at(data, issue.path) });
      else {
        const year = new Date().getUTCFullYear();
        if (res.data.retrieved && res.data.retrieved > today) problems.push({ file: liveName, path: 'retrieved', message: 'date is in the future', value: res.data.retrieved });
        for (const [iso, row] of Object.entries(res.data.values)) {
          country(liveName, `values.${iso}`, iso);
          for (const [k, v] of Object.entries(row)) if (v && v[1] > year) problems.push({ file: liveName, path: `values.${iso}.${k}`, message: 'year is in the future', value: v });
        }
      }
    }
  }
  // 5. Historical borders (history/): every unit has the fields the lens reads and an Arabic name.
  const histDir = path.join(dataDir, 'history');
  if (fs.existsSync(path.join(histDir, 'cshapes.topo.json'))) {
    const topo = JSON.parse(fs.readFileSync(path.join(histDir, 'cshapes.topo.json'), 'utf8')) as { objects: Record<string, { geometries: { properties?: Rec }[] }> };
    const metaText = fs.readFileSync(path.join(histDir, 'meta.json'), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { names: Record<string, string>; rulers: Record<string, unknown> };
    if (metaText !== formatJson(meta)) layout.push({ file: 'history/meta.json', path: '', message: 'not in the canonical layout; run npm run format-data' });
    const geoms = topo.objects.borders?.geometries ?? [];
    if (!geoms.length) problems.push({ file: 'history/cshapes.topo.json', path: 'objects.borders', message: 'no geometries' });
    geoms.forEach((g, i) => {
      const p = g.properties ?? {};
      for (const k of ['gwcode', 'country_name', 'start', 'end', 'status', 'owner', 'fid']) {
        if (p[k] == null) problems.push({ file: 'history/cshapes.topo.json', path: `objects.borders.geometries[${i}].properties.${k}`, message: 'missing' });
      }
      if (typeof p.country_name === 'string' && !meta.names[p.country_name]) problems.push({ file: 'history/meta.json', path: `names["${p.country_name}"]`, message: 'no Arabic name for this unit' });
      if (typeof p.start === 'string' && typeof p.end === 'string' && p.start > p.end) problems.push({ file: 'history/cshapes.topo.json', path: `objects.borders.geometries[${i}]`, message: 'starts after it ends', value: [p.start, p.end] });
    });
  }
  // 5b. GeoEPR trial (ethnic/): every entry has the fields the lens reads, a known type, ordered periods inside the
  // data's range, a unique id and an Arabic state name; the meta file's counts match the file.
  const eprDir = path.join(dataDir, 'ethnic');
  if (fs.existsSync(path.join(eprDir, 'geoepr.topo.json'))) {
    const file = 'ethnic/geoepr.topo.json';
    const topo = JSON.parse(fs.readFileSync(path.join(eprDir, 'geoepr.topo.json'), 'utf8')) as { objects: Record<string, { geometries: { type: string | null; properties?: Rec }[] }> };
    const metaText = fs.readFileSync(path.join(eprDir, 'geoepr.meta.json'), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { range: [number, number]; types: string[]; states: Record<string, string | null>; rows: { entries: number; withOutline: number }; source: Rec };
    if (metaText !== formatJson(meta)) layout.push({ file: 'ethnic/geoepr.meta.json', path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'url', 'license', 'licenseUrl', 'citation']) if (!meta.source[k]) problems.push({ file: 'ethnic/geoepr.meta.json', path: `source.${k}`, message: 'missing' });
    const geoms = topo.objects.groups?.geometries ?? [];
    if (geoms.length !== meta.rows.entries) problems.push({ file, path: 'objects.groups', message: 'entry count differs from the meta file', value: [geoms.length, meta.rows.entries] });
    if (geoms.filter((g) => g.type).length !== meta.rows.withOutline) problems.push({ file, path: 'objects.groups', message: 'outline count differs from the meta file' });
    const ids = new Set<unknown>();
    geoms.forEach((g, i) => {
      const p = g.properties ?? {}, at = `objects.groups.geometries[${i}]`;
      for (const k of ['id', 'g', 'n', 's', 'gw', 't', 'p']) if (p[k] == null) problems.push({ file, path: `${at}.properties.${k}`, message: 'missing' });
      if (ids.has(p.id)) problems.push({ file, path: `${at}.properties.id`, message: 'duplicate id', value: p.id });
      ids.add(p.id);
      if (typeof p.t !== 'number' || !meta.types[p.t]) problems.push({ file, path: `${at}.properties.t`, message: 'unknown settlement type', value: p.t });
      if (typeof p.s === 'string' && !meta.states[p.s]) problems.push({ file: 'ethnic/geoepr.meta.json', path: `states["${p.s}"]`, message: 'no Arabic name for this state' });
      for (const span of (Array.isArray(p.p) ? p.p : []) as [number, number][]) {
        if (!(span[0] <= span[1] && span[0] >= meta.range[0] && span[1] <= meta.range[1])) problems.push({ file, path: `${at}.properties.p`, message: 'period out of order or outside the data range', value: span });
      }
    });
  }
  // 5c. UCDP territorial conflicts (ucdp/): known states, an Arabic name for every territory, ordered years inside
  // the range with a known level, type and side; points only for listed conflict-years inside the events' range, with
  // plausible coordinates; and the meta file's counts match the files.
  const ucdpDir = path.join(dataDir, 'ucdp');
  if (fs.existsSync(path.join(ucdpDir, 'territory.json'))) {
    const file = 'ucdp/territory.json', pfile = 'ucdp/territory-points.json';
    const U = JSON.parse(fs.readFileSync(path.join(ucdpDir, 'territory.json'), 'utf8')) as {
      meta: { source: Rec; range: [number, number]; pointsRange: [number, number]; terr: Record<string, string>; counts: Record<string, number> };
      conflicts: { id: string; iso: string; loc: string; terr: string; a: string; sides: string[]; years: [number, number, number, number][] }[];
    };
    const Pt = JSON.parse(fs.readFileSync(path.join(ucdpDir, 'territory-points.json'), 'utf8')) as { coarse: Record<string, Record<string, number>>; points: Record<string, Record<string, number[]>> };
    for (const k of ['name', 'publisher', 'version', 'url', 'license', 'licenseUrl']) if (!U.meta.source[k]) problems.push({ file, path: `meta.source.${k}`, message: 'missing' });
    if (!Array.isArray(U.meta.source.citations) || !U.meta.source.citations.length) problems.push({ file, path: 'meta.source.citations', message: 'missing' });
    const seen = new Set<string>(), listed = new Set<string>();
    let conflictYears = 0;
    U.conflicts.forEach((c, i) => {
      const at = `conflicts[${i}]`;
      if (seen.has(c.id)) problems.push({ file, path: `${at}.id`, message: 'duplicate id', value: c.id });
      seen.add(c.id);
      country(file, `${at}.iso`, c.iso);
      if (!/[\u0600-\u06FF]/.test(U.meta.terr[c.terr] ?? '')) problems.push({ file, path: `meta.terr["${c.terr}"]`, message: 'no Arabic name for this territory' });
      if (!c.a || !c.loc || !c.years.length) problems.push({ file, path: at, message: 'missing side A, location or years' });
      c.years.forEach(([y, lvl, type, side], j) => {
        conflictYears++; listed.add(`${c.id}:${y}`);
        if (y < U.meta.range[0] || y > U.meta.range[1] || (j > 0 && y <= c.years[j - 1]![0])) problems.push({ file, path: `${at}.years[${j}]`, message: 'year outside the range or out of order', value: y });
        if (![1, 2].includes(lvl) || ![3, 4].includes(type) || !c.sides[side]) problems.push({ file, path: `${at}.years[${j}]`, message: 'unknown level, type or side', value: [lvl, type, side] });
      });
    });
    let points = 0, drawn = 0, coarse = 0;
    for (const [id, years] of Object.entries(Pt.points)) {
      for (const [y, flat] of Object.entries(years)) {
        const at = `points.${id}.${y}`;
        if (!listed.has(`${id}:${y}`)) problems.push({ file: pfile, path: at, message: 'points for a conflict-year the conflicts file does not list' });
        if (+y < U.meta.pointsRange[0] || +y > U.meta.pointsRange[1] || flat.length % 4) problems.push({ file: pfile, path: at, message: 'year outside the events\' range, or a broken row' });
        for (let k = 0; k + 3 < flat.length; k += 4) {
          points++; drawn += flat[k + 2]!;
          if (Math.abs(flat[k]!) > 180 || Math.abs(flat[k + 1]!) > 90 || flat[k + 2]! < 1 || flat[k + 3]! < 0) problems.push({ file: pfile, path: `${at}[${k / 4}]`, message: 'implausible point' });
        }
      }
    }
    for (const [id, years] of Object.entries(Pt.coarse)) for (const [y, n] of Object.entries(years)) { coarse += n; if (!listed.has(`${id}:${y}`)) problems.push({ file: pfile, path: `coarse.${id}.${y}`, message: 'count for a conflict-year the conflicts file does not list' }); }
    const n = U.meta.counts, got = { conflicts: U.conflicts.length, conflictYears, points, eventsDrawn: drawn, eventsCoarse: coarse };
    for (const [k, v] of Object.entries(got)) if (n[k] !== v) problems.push({ file, path: `meta.counts.${k}`, message: 'differs from the files', value: [n[k], v] });
  }
  // 5d. Mapped military sites (milsites/): columns of one length, unique OpenStreetMap ids, known classes and states,
  // plausible points, counts that match the meta file, and the credit and licence the ODbL requires.
  const milDir = path.join(dataDir, 'milsites');
  if (fs.existsSync(path.join(milDir, 'sites.json'))) {
    const file = 'milsites/sites.json';
    const R = JSON.parse(fs.readFileSync(path.join(milDir, 'sites.json'), 'utf8')) as { release: string; classes: string[]; iso: string[]; id: string[]; n: string[]; x: number[]; y: number[]; t: number[]; a: number[]; c: number[] };
    const metaText = fs.readFileSync(path.join(milDir, 'meta.json'), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; release: string; counts: { sites: number; noState: number; byClass: Record<string, number> } };
    if (metaText !== formatJson(meta)) layout.push({ file: 'milsites/meta.json', path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'attributionUrl', 'osmUrl', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: 'milsites/meta.json', path: `source.${k}`, message: 'missing' });
    if (!String(meta.source.credit ?? '').includes('OpenStreetMap contributors') || meta.source.license !== 'ODbL 1.0') problems.push({ file: 'milsites/meta.json', path: 'source', message: 'the ODbL credit line or licence name is missing' });
    if (meta.release !== R.release) problems.push({ file, path: 'release', message: 'differs from the meta file', value: [R.release, meta.release] });
    const n = R.id.length;
    for (const k of ['n', 'x', 'y', 't', 'a', 'c'] as const) if (R[k].length !== n) problems.push({ file, path: k, message: 'column length differs from id', value: R[k].length });
    R.iso.forEach((iso, i) => country(file, `iso[${i}]`, iso));
    if (new Set(R.id).size !== n) problems.push({ file, path: 'id', message: 'an OpenStreetMap object is listed twice' });
    let noState = 0;
    const byClass: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      if (!/^[nwr]\d+$/.test(R.id[i]!) || !R.n[i]) problems.push({ file, path: `id[${i}]`, message: 'not an OpenStreetMap id, or no name', value: R.id[i] });
      if (Math.abs(R.x[i]!) > 180000 || Math.abs(R.y[i]!) > 90000 || R.a[i]! < 1) problems.push({ file, path: `x[${i}]`, message: 'implausible point, or an area under one hectare' });
      const cls = R.classes[R.t[i]!];
      if (!cls) problems.push({ file, path: `t[${i}]`, message: 'unknown class index', value: R.t[i] });
      else byClass[cls] = (byClass[cls] ?? 0) + 1;
      if (R.c[i]! < 0) noState++;
      else if (!R.iso[R.c[i]!]) problems.push({ file, path: `c[${i}]`, message: 'unknown state index', value: R.c[i] });
    }
    if (meta.counts.sites !== n || meta.counts.noState !== noState) problems.push({ file: 'milsites/meta.json', path: 'counts', message: 'differs from the file', value: [n, noState] });
    for (const [k, v] of Object.entries(meta.counts.byClass)) if ((byClass[k] ?? 0) !== v) problems.push({ file: 'milsites/meta.json', path: `counts.byClass.${k}`, message: 'differs from the file', value: [v, byClass[k] ?? 0] });
  }
  // 5e. Ports (ports/): the World Port Index's columns of one length, unique ids, indexes that point into their lists,
  // known states, plausible points and measures, no flag answered both Yes and No, and counts that match the meta file.
  const portDir = path.join(dataDir, 'ports');
  if (fs.existsSync(path.join(portDir, 'ports.json'))) {
    const file = 'ports/ports.json';
    const R = JSON.parse(fs.readFileSync(path.join(portDir, 'ports.json'), 'utf8')) as Record<string, unknown[]> & { id: string[]; n: string[]; x: number[]; y: number[]; l: number[]; s: number[]; fy: number[]; fn: number[]; lands: string[]; iso: string[]; flags: string[]; measures: string[]; sizes: string[] };
    const metaText = fs.readFileSync(path.join(portDir, 'meta.json'), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; retrievedFrom: string; counts: { ports: number; lands: number; noState: number; bySize: Record<string, number>; stated: Record<string, number> } };
    if (metaText !== formatJson(meta)) layout.push({ file: 'ports/meta.json', path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'license', 'credit']) if (!meta.source[k]) problems.push({ file: 'ports/meta.json', path: `source.${k}`, message: 'missing' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '') || !String(meta.retrievedFrom ?? '').startsWith('https://msi.nga.mil/')) problems.push({ file: 'ports/meta.json', path: 'retrieved', message: 'no retrieval date, or not retrieved from the publisher' });
    const n = R.id.length;
    const lists: [string, string][] = [['l', 'lands'], ['w', 'waters'], ['p', 'pubs'], ['s', 'sizes'], ['t', 'types'], ['u', 'uses'], ['sh', 'shelter'], ['rp', 'repairs'], ['dd', 'grades'], ['rw', 'grades']];
    for (const k of ['n', 'an', 'lo', 'x', 'y', 'fy', 'fn', ...lists.map(([c]) => c), ...R.measures as string[]]) if (!Array.isArray(R[k]) || R[k]!.length !== n) problems.push({ file, path: k, message: 'column missing, or its length differs from id', value: R[k]?.length });
    if (R.iso.length !== R.lands.length) problems.push({ file, path: 'iso', message: 'length differs from lands' });
    R.iso.forEach((iso, i) => { if (iso) country(file, `iso[${i}]`, iso); });
    if (new Set(R.id).size !== n) problems.push({ file, path: 'id', message: 'a port id is listed twice' });
    if (R.flags.length > 30) problems.push({ file, path: 'flags', message: 'more flags than the two bit columns can hold' });
    const bySize: Record<string, number> = {}, stated: Record<string, number> = Object.fromEntries(R.flags.map((f) => [f, 0]));
    let noState = 0;
    for (let i = 0; i < n; i++) {
      if (!/^\d+[a-z]?$/.test(R.id[i]!) || !R.n[i]) problems.push({ file, path: `id[${i}]`, message: 'not a port number, or no name', value: R.id[i] });
      if (Math.abs(R.x[i]!) > 1800000 || Math.abs(R.y[i]!) > 900000) problems.push({ file, path: `x[${i}]`, message: 'implausible point' });
      for (const [c, list] of lists) if (!(R[c]![i] as number >= 0 && (R[c]![i] as number) < R[list]!.length)) problems.push({ file, path: `${c}[${i}]`, message: `index outside ${list}`, value: R[c]![i] });
      for (const m of R.measures as string[]) if (!(R[m]![i] as number >= 0 && (R[m]![i] as number) < 20000)) problems.push({ file, path: `${m}[${i}]`, message: 'implausible measure', value: R[m]![i] });
      if (R.fy[i]! & R.fn[i]!) problems.push({ file, path: `fy[${i}]`, message: 'a flag is answered both Yes and No' });
      R.flags.forEach((f, bit) => { if ((R.fy[i]! | R.fn[i]!) >> bit & 1) stated[f]!++; });
      const size = R.sizes[R.s[i]!] || 'Not stated';
      bySize[size] = (bySize[size] ?? 0) + 1;
      if (!R.iso[R.l[i]!]) noState++;
    }
    if (meta.counts.ports !== n || meta.counts.noState !== noState || meta.counts.lands !== R.lands.length) problems.push({ file: 'ports/meta.json', path: 'counts', message: 'differs from the file', value: [n, noState, R.lands.length] });
    for (const [k, v] of Object.entries(meta.counts.bySize)) if ((bySize[k] ?? 0) !== v) problems.push({ file: 'ports/meta.json', path: `counts.bySize.${k}`, message: 'differs from the file', value: [v, bySize[k] ?? 0] });
    for (const [k, v] of Object.entries(meta.counts.stated)) if (stated[k] !== v) problems.push({ file: 'ports/meta.json', path: `counts.stated.${k}`, message: 'differs from the file', value: [v, stated[k]] });
  }
  // 5f. Ship traffic (ports/traffic.json): IMF PortWatch's ports table. Columns of one length, unique ids, a total that is
  // the sum of the source's five ship categories, indexes inside their lists, shares within 0-100 per cent, a match that
  // names a port of ports.json with its basis, the source's required credit, and counts that match the meta file.
  if (fs.existsSync(path.join(portDir, 'traffic.json'))) {
    const file = 'ports/traffic.json', mfile = 'ports/traffic-meta.json';
    const R = JSON.parse(fs.readFileSync(path.join(portDir, 'traffic.json'), 'utf8')) as Record<string, unknown[]> & { id: string[]; n: string[]; x: number[]; y: number[]; l: number[]; total: number[]; si: number[]; se: number[]; w: string[]; wb: number[]; wk: number[]; lands: string[]; iso: string[]; industries: string[]; ships: string[] };
    const metaText = fs.readFileSync(path.join(portDir, 'traffic-meta.json'), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { ports: number; lands: number; matchedByLocode: number; matchedByPosition: number; unmatched: number; callsTotal: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'termsUrl', 'license', 'credit', 'period']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (!String(meta.source.credit ?? '').includes('IMF PortWatch (portwatch.imf.org)')) problems.push({ file: mfile, path: 'source.credit', message: 'not the credit the publisher asks for' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const n = R.id.length, cats = (R.ships as string[]).filter((s) => s !== 'total');
    for (const k of ['n', 'lo', 'x', 'y', 'l', ...R.ships as string[], 'i1', 'i2', 'i3', 'si', 'se', 'w', 'wb', 'wk']) if (!Array.isArray(R[k]) || R[k]!.length !== n) problems.push({ file, path: k, message: 'column missing, or its length differs from id', value: R[k]?.length });
    if (R.iso.length !== R.lands.length) problems.push({ file, path: 'iso', message: 'length differs from lands' });
    if (new Set(R.id).size !== n) problems.push({ file, path: 'id', message: 'a port id is listed twice' });
    const wpi = new Set<string>(fs.existsSync(path.join(portDir, 'ports.json')) ? (JSON.parse(fs.readFileSync(path.join(portDir, 'ports.json'), 'utf8')) as { id: string[] }).id : []);
    const matched = new Set<string>();
    let byLocode = 0, byPosition = 0, calls = 0;
    for (let i = 0; i < n; i++) {
      if (!/^[a-z]+\d+$/.test(R.id[i]!) || !R.n[i]) problems.push({ file, path: `id[${i}]`, message: 'not a PortWatch id, or no name', value: R.id[i] });
      if (Math.abs(R.x[i]!) > 1800000 || Math.abs(R.y[i]!) > 900000) problems.push({ file, path: `x[${i}]`, message: 'implausible point' });
      if (!(R.l[i]! >= 0 && R.l[i]! < R.lands.length)) problems.push({ file, path: `l[${i}]`, message: 'index outside lands', value: R.l[i] });
      for (const c of R.ships as string[]) if (!Number.isInteger(R[c]![i]) || (R[c]![i] as number) < 0) problems.push({ file, path: `${c}[${i}]`, message: 'not a count', value: R[c]![i] });
      if (R.total[i] !== cats.reduce((a, c) => a + (R[c]![i] as number), 0)) problems.push({ file, path: `total[${i}]`, message: 'not the sum of the ship categories', value: R.total[i] });
      for (const c of ['i1', 'i2', 'i3']) if (!((R[c]![i] as number) >= -1 && (R[c]![i] as number) < R.industries.length)) problems.push({ file, path: `${c}[${i}]`, message: 'index outside industries', value: R[c]![i] });
      for (const c of ['si', 'se'] as const) if (!(R[c][i]! >= -1 && R[c][i]! <= 10000)) problems.push({ file, path: `${c}[${i}]`, message: 'share outside 0-100 per cent', value: R[c][i] });
      calls += R.total[i]!;
      if (R.w[i]) {
        if (!wpi.has(R.w[i]!)) problems.push({ file, path: `w[${i}]`, message: 'not a port of ports.json', value: R.w[i] });
        if (matched.has(R.w[i]!)) problems.push({ file, path: `w[${i}]`, message: 'a port of the index is matched twice', value: R.w[i] });
        matched.add(R.w[i]!);
        if (R.wb[i] !== 0 && R.wb[i] !== 1) problems.push({ file, path: `wb[${i}]`, message: 'a match without its basis', value: R.wb[i] });
        if (!(R.wk[i]! >= 0) || (R.wb[i] === 1 && R.wk[i]! > 150) || R.wk[i]! > 1000) problems.push({ file, path: `wk[${i}]`, message: 'a match farther than the rule allows', value: R.wk[i] });
        if (R.wb[i] === 0) byLocode++; else byPosition++;
      } else if (R.wb[i] !== -1) problems.push({ file, path: `wb[${i}]`, message: 'a basis without a match', value: R.wb[i] });
    }
    const c = meta.counts;
    if (c.ports !== n || c.lands !== R.lands.length || c.matchedByLocode !== byLocode || c.matchedByPosition !== byPosition || c.unmatched !== n - byLocode - byPosition || c.callsTotal !== calls) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, R.lands.length, byLocode, byPosition, n - byLocode - byPosition, calls] });
  }
  // 5g. Container traffic by state (ports/containers.json): the World Bank indicator IS.SHP.GOOD.TU. Consecutive years, one
  // row of that length per economy, unique three-letter codes, every figure a non-negative number or null, no economy
  // without a figure, the licence and the credit, and counts that match the meta file.
  if (fs.existsSync(path.join(portDir, 'containers.json'))) {
    const file = 'ports/containers.json', mfile = 'ports/containers-meta.json';
    const R = JSON.parse(fs.readFileSync(path.join(portDir, 'containers.json'), 'utf8')) as { years: number[]; iso: string[]; n: string[]; v: (number | null)[][] };
    const metaText = fs.readFileSync(path.join(portDir, 'containers-meta.json'), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { economies: number; figures: number; firstYear: number; lastYear: number; withLastYear: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'code', 'publisher', 'origin', 'url', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.code !== 'IS.SHP.GOOD.TU') problems.push({ file: mfile, path: 'source.code', message: 'not the container traffic indicator', value: meta.source.code });
    if (meta.source.license !== 'CC BY-4.0') problems.push({ file: mfile, path: 'source.license', message: 'not the licence the indicator states', value: meta.source.license });
    if (!/World Bank/.test(String(meta.source.credit ?? '')) || !/UNCTAD/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name the World Bank and UNCTAD' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const n = R.iso.length, ny = R.years.length;
    if (R.years.some((y, i) => !Number.isInteger(y) || (i > 0 && y !== R.years[i - 1]! + 1))) problems.push({ file, path: 'years', message: 'not consecutive years' });
    if (R.n.length !== n || R.v.length !== n) problems.push({ file, path: 'n', message: 'a column\'s length differs from iso' });
    if (new Set(R.iso).size !== n) problems.push({ file, path: 'iso', message: 'an economy is listed twice' });
    let figures = 0, withLast = 0;
    for (let i = 0; i < n; i++) {
      if (!/^[A-Z]{3}$/.test(R.iso[i]!) || !R.n[i]) problems.push({ file, path: `iso[${i}]`, message: 'not a three-letter code, or no name', value: R.iso[i] });
      const row = R.v[i] ?? [];
      if (row.length !== ny) problems.push({ file, path: `v[${i}]`, message: 'length differs from years', value: row.length });
      const got = row.filter((x) => x != null);
      if (!got.length) problems.push({ file, path: `v[${i}]`, message: 'an economy without any figure', value: R.iso[i] });
      for (const x of got) if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 2e9) problems.push({ file, path: `v[${i}]`, message: 'not a plausible count of containers', value: x });
      figures += got.length;
      if (row[ny - 1] != null) withLast++;
    }
    const c = meta.counts;
    if (c.economies !== n || c.figures !== figures || c.firstYear !== R.years[0] || c.lastYear !== R.years[ny - 1] || c.withLastYear !== withLast) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, figures, R.years[0], R.years[ny - 1], withLast] });
  }
  // 5i. Forced displacement (displacement/displacement.json): UNHCR's three counts per state and year. Consecutive years
  // from 2000, a mid-year that is the last year or none, one row of that length per state and count, unique three-letter
  // codes, every figure a non-negative number or null, UNRWA rows of the same length, routes for the last year that name
  // known codes (never a state to itself, five at most, largest first), the licence and credit, and counts that match.
  const dispFile = path.join(dataDir, 'displacement/displacement.json');
  if (fs.existsSync(dispFile)) {
    const file = 'displacement/displacement.json', mfile = 'displacement/meta.json';
    type Rt = [string, number];
    const R = JSON.parse(fs.readFileSync(dispFile, 'utf8')) as { years: number[]; midYear: number | null; iso: string[]; n: string[]; fled: (number | null)[][]; hosted: (number | null)[][]; idps: (number | null)[][]; unrwa: Record<string, (number | null)[]>; routes: { year: number; out: Record<string, Rt[]>; in: Record<string, Rt[]> } };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { states: number; firstYear: number; lastYear: number; midYear: number | null; withLastYear: Record<string, number>; routes: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'api', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'CC BY 4.0') problems.push({ file: mfile, path: 'source.license', message: 'not the licence UNHCR states for its datasets', value: meta.source.license });
    if (!/UNHCR/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name UNHCR' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const n = R.iso.length, ny = R.years.length, last = R.years[ny - 1]!, codes = new Set(R.iso);
    if (R.years[0] !== 2000 || R.years.some((y, i) => !Number.isInteger(y) || (i > 0 && y !== R.years[i - 1]! + 1))) problems.push({ file, path: 'years', message: 'not consecutive years from 2000' });
    if (R.midYear !== null && R.midYear !== last) problems.push({ file, path: 'midYear', message: 'only the last year can be mid-year', value: R.midYear });
    if (R.n.length !== n) problems.push({ file, path: 'n', message: 'length differs from iso' });
    if (codes.size !== n) problems.push({ file, path: 'iso', message: 'a state is listed twice' });
    const ok = (x: unknown) => x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 5e7);
    const withLast: Record<string, number> = {};
    for (const m of ['fled', 'hosted', 'idps'] as const) {
      if (R[m].length !== n) problems.push({ file, path: m, message: 'length differs from iso' });
      withLast[m] = 0;
      R[m].forEach((row, i) => {
        if (row.length !== ny) problems.push({ file, path: `${m}[${i}]`, message: 'length differs from years', value: row.length });
        for (const x of row) if (!ok(x)) problems.push({ file, path: `${m}[${i}]`, message: 'not a plausible count of people', value: x });
        if (row[ny - 1] != null) withLast[m] = (withLast[m] ?? 0) + 1;
      });
    }
    for (let i = 0; i < n; i++) if (!/^[A-Z]{3}$/.test(R.iso[i]!) || !R.n[i]) problems.push({ file, path: `iso[${i}]`, message: 'not a three-letter code, or no name', value: R.iso[i] });
    for (const [iso, row] of Object.entries(R.unrwa)) {
      if (!codes.has(iso)) problems.push({ file, path: `unrwa.${iso}`, message: 'a code not in iso' });
      if (row.length !== ny || !row.every(ok)) problems.push({ file, path: `unrwa.${iso}`, message: 'length differs from years, or not a count' });
    }
    if (R.routes.year !== last) problems.push({ file, path: 'routes.year', message: 'routes are for the last year only', value: R.routes.year });
    for (const dir of ['out', 'in'] as const) for (const [iso, list] of Object.entries(R.routes[dir])) {
      if (!codes.has(iso) || list.length > 5 || !list.length) problems.push({ file, path: `routes.${dir}.${iso}`, message: 'an unknown code, or not one to five routes' });
      list.forEach(([o, v], j) => {
        if (!codes.has(o) || o === iso || typeof v !== 'number' || v <= 0 || (j > 0 && v > list[j - 1]![1])) problems.push({ file, path: `routes.${dir}.${iso}[${j}]`, message: 'an unknown or own code, not a count, or out of order', value: [o, v] });
      });
    }
    const c = meta.counts;
    if (c.states !== n || c.firstYear !== R.years[0] || c.lastYear !== last || c.midYear !== R.midYear || ['fled', 'hosted', 'idps'].some((m) => c.withLastYear?.[m] !== withLast[m])) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, R.years[0], last, R.midYear, withLast] });
  }
  // 5j. Governance (governance/wgi.json): the World Bank's six Worldwide Governance Indicators per economy. Known
  // dimensions, three-letter codes each with a name, every entry [score, lower, upper, year] with 0 <= lower <= score
  // <= upper <= 100 and a year no later than the file's, the licence and credit, and counts that match.
  const wgiFile = path.join(dataDir, 'governance/wgi.json');
  if (fs.existsSync(wgiFile)) {
    const file = 'governance/wgi.json', mfile = 'governance/meta.json';
    const DIMS = ['VA', 'PV', 'GE', 'RQ', 'RL', 'CC'];
    const R = JSON.parse(fs.readFileSync(wgiFile, 'utf8')) as { dims: string[]; year: number; n: Record<string, string>; v: Record<string, Record<string, number[]>> };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; sourceUpdated: string; counts: { economies: number; year: number; withYear: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'api', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'CC BY-4.0') problems.push({ file: mfile, path: 'source.license', message: 'not the licence the World Bank states for the WGI', value: meta.source.license });
    if (!/World Bank/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name the World Bank' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    if (R.dims.join() !== DIMS.join()) problems.push({ file, path: 'dims', message: 'not the six WGI dimensions in order', value: R.dims });
    let withYear = 0;
    for (const [iso, dims] of Object.entries(R.v)) {
      if (!/^[A-Z]{3}$/.test(iso) || !R.n[iso]) problems.push({ file, path: `v.${iso}`, message: 'not a three-letter code, or no name' });
      if (!Object.keys(dims).length) problems.push({ file, path: `v.${iso}`, message: 'no score' });
      let atYear = false;
      for (const [d, x] of Object.entries(dims)) {
        const [sc, lo, hi, y] = x as [number, number, number, number];
        if (!DIMS.includes(d) || x.length !== 4 || !(lo! >= 0 && lo! <= sc! && sc! <= hi! && hi! <= 100) || !Number.isInteger(y) || y! > R.year || y! < 1996) problems.push({ file, path: `v.${iso}.${d}`, message: 'unknown dimension, or not [score, lower, upper, year] in order within 0 to 100', value: x });
        if (y === R.year) atYear = true;
      }
      if (atYear) withYear++;
    }
    for (const iso of Object.keys(R.n)) if (!R.v[iso]) problems.push({ file, path: `n.${iso}`, message: 'a name without scores' });
    const c = meta.counts, n = Object.keys(R.v).length;
    if (c.economies !== n || c.year !== R.year || c.withYear !== withYear) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, R.year, withYear] });
  }
  // 5k. Chokepoint transits (chokepoints/transits.json): IMF PortWatch's ships a day per chokepoint. Consecutive months
  // from January 2019, every key a chokepoint of the curated file, a week of one to seven days ending on a date, [all,
  // tankers] pairs with tankers no more than all, monthly rows the length of the months (null or a count), the credit
  // PortWatch asks for, and counts that match.
  const trFile = path.join(dataDir, 'chokepoints/transits.json');
  if (fs.existsSync(trFile)) {
    const file = 'chokepoints/transits.json', mfile = 'chokepoints/meta.json';
    type Tr = { pw: string; pwName: string; last: string; week: number[]; weekDays: number; base: number[]; m: (number | null)[]; mt: (number | null)[] };
    const R = JSON.parse(fs.readFileSync(trFile, 'utf8')) as { months: string[]; base: number[]; chokepoints: Record<string, Tr> };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { chokepoints: number; newestDay: string; firstMonth: string; lastMonth: string } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'termsUrl', 'license', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.credit !== 'Sources: UN Global Platform; IMF PortWatch (portwatch.imf.org).') problems.push({ file: mfile, path: 'source.credit', message: 'not the credit PortWatch asks for' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const known = new Set((files['chokepoints.json'] as { points: Rec[] }).points.map((p) => p.id as string));
    const nm = R.months.length;
    R.months.forEach((m, i) => {
      const y = 2019 + Math.floor(i / 12), mo = (i % 12) + 1;
      if (m !== `${y}-${String(mo).padStart(2, '0')}`) problems.push({ file, path: `months[${i}]`, message: 'not consecutive months from 2019-01', value: m });
    });
    if (R.base.length !== 2 || R.base[0]! > R.base[1]!) problems.push({ file, path: 'base', message: 'not [first year, last year]', value: R.base });
    const count = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 2000;
    const pair = (x: number[]) => x.length === 2 && count(x[0]) && count(x[1]) && x[1]! <= x[0]!;
    let newest = '';
    for (const [id, x] of Object.entries(R.chokepoints)) {
      if (!known.has(id)) problems.push({ file, path: `chokepoints.${id}`, message: 'not a chokepoint of curated/chokepoints.json' });
      if (!/^chokepoint\d+$/.test(x.pw) || !x.pwName) problems.push({ file, path: `chokepoints.${id}.pw`, message: 'no PortWatch id or name' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(x.last)) problems.push({ file, path: `chokepoints.${id}.last`, message: 'not a date', value: x.last });
      if (x.last > newest) newest = x.last;
      if (!pair(x.week) || !pair(x.base) || !Number.isInteger(x.weekDays) || x.weekDays < 1 || x.weekDays > 7) problems.push({ file, path: `chokepoints.${id}`, message: 'week or base not [all, tankers] counts, or the week not one to seven days', value: [x.week, x.base, x.weekDays] });
      for (const k of ['m', 'mt'] as const) if (x[k].length !== nm || !x[k].every((v) => v === null || count(v))) problems.push({ file, path: `chokepoints.${id}.${k}`, message: 'length differs from months, or not a count' });
    }
    const c = meta.counts, ids = Object.keys(R.chokepoints).length;
    if (c.chokepoints !== ids || c.newestDay !== newest || c.firstMonth !== R.months[0] || c.lastMonth !== R.months[nm - 1]) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [ids, newest, R.months[0], R.months[nm - 1]] });
  }
  // 5l. Organized violence (violence/violence.json, cells.json, meta.json): UCDP's events summed per state and year.
  // Consecutive years from 1989, unique three-letter codes, eight rows of that length per state, every figure a whole
  // number from 0 (low and high are not checked against best: a few of the source's own events have a low above the best
  // or a high below it, and the sums keep them as they are), the three types adding up to the best estimate, civilians and deaths only where
  // there are events; the last year provisional (the year after the last final one) or final; the licence, the
  // citations; cells for every year, six numbers each, a PRIO-GRID cell, a known state, events and deaths, no more events
  // in a year's cells than in its states; and counts that match.
  const violFile = path.join(dataDir, 'violence/violence.json');
  if (fs.existsSync(violFile)) {
    const file = 'violence/violence.json', mfile = 'violence/meta.json', cfile = 'violence/cells.json';
    const MS = ['events', 'best', 'low', 'high', 'sb', 'ns', 'os', 'civ'] as const;
    const R = JSON.parse(fs.readFileSync(violFile, 'utf8')) as { years: number[]; iso: string[] } & Record<(typeof MS)[number], number[][]>;
    const C = JSON.parse(fs.readFileSync(path.join(dataDir, cfile), 'utf8')) as Record<string, number[]>;
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec & { citations?: string[]; candidateFiles?: string[] }; retrieved: string; finalLast: number; provisional: { year: number; through: string } | null; counts: { states: number; firstYear: number; lastYear: number; events: number; candidateEvents: number; eventsDrawn: number; eventsCoarse: number; cells: number; deathsBest: number; withLastFinal: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'license', 'licenseUrl', 'credit', 'gedVersion']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'CC BY 4.0') problems.push({ file: mfile, path: 'source.license', message: 'not the licence UCDP states for its datasets', value: meta.source.license });
    if (!meta.source.citations?.length) problems.push({ file: mfile, path: 'source.citations', message: 'UCDP asks for its publications to be cited' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const n = R.iso.length, ny = R.years.length, last = R.years[ny - 1]!;
    if (R.years[0] !== 1989 || R.years.some((y, i) => !Number.isInteger(y) || (i > 0 && y !== R.years[i - 1]! + 1))) problems.push({ file, path: 'years', message: 'not consecutive years from 1989' });
    if (new Set(R.iso).size !== n || R.iso.some((c) => !/^[A-Z]{3}$/.test(c))) problems.push({ file, path: 'iso', message: 'a code listed twice, or not three letters' });
    const P = meta.provisional;
    if (P ? P.year !== last || meta.finalLast !== last - 1 || !/^\d{4}-\d{2}$/.test(P.through) || !P.through.startsWith(String(last)) : meta.finalLast !== last) problems.push({ file: mfile, path: 'provisional', message: 'the last year must be the last final one, or the provisional year after it', value: [meta.finalLast, P] });
    const whole = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0;
    let evTotal = 0, bestTotal = 0, withLastFinal = 0;
    const jf = R.years.indexOf(meta.finalLast);
    for (const m of MS) {
      if (R[m]?.length !== n) { problems.push({ file, path: m, message: 'length differs from iso' }); continue; }
      R[m].forEach((row, i) => { if (row.length !== ny || !row.every(whole)) problems.push({ file, path: `${m}[${i}]`, message: 'length differs from years, or not a whole number from 0' }); });
    }
    const evByYear = R.years.map(() => 0);
    for (let i = 0; i < n; i++) for (let j = 0; j < ny; j++) {
      const g = (m: (typeof MS)[number]) => R[m]?.[i]?.[j] ?? 0;
      const ev = g('events'), best = g('best');
      evTotal += ev; bestTotal += best; evByYear[j]! += ev;
      if (j === jf && ev > 0) withLastFinal++;
      if (Math.abs(g('sb') + g('ns') + g('os') - best) > 3) problems.push({ file, path: `${R.iso[i]}.${R.years[j]}`, message: 'the three types do not add up to the best estimate' });
      if (!ev && (best || g('high') || g('civ'))) problems.push({ file, path: `${R.iso[i]}.${R.years[j]}`, message: 'deaths without an event' });
    }
    let cells = 0, drawn = 0;
    if (JSON.stringify(Object.keys(C)) !== JSON.stringify(R.years.map(String))) problems.push({ file: cfile, path: '', message: 'the years differ from violence.json' });
    for (const [y, flat] of Object.entries(C)) {
      if (flat.length % 6) { problems.push({ file: cfile, path: y, message: 'not six numbers per cell' }); continue; }
      let ev = 0;
      for (let k = 0; k < flat.length; k += 6) {
        const [gid, si, e, ...d] = flat.slice(k, k + 6) as [number, number, number, number, number, number];
        if (!Number.isInteger(gid) || gid < 1 || gid > 259200 || !Number.isInteger(si) || si < 0 || si >= n || !(e > 0) || !d.every(whole) || (k && gid <= flat[k - 6]!)) problems.push({ file: cfile, path: `${y}[${k / 6}]`, message: 'not a cell in order, a known state, events and deaths', value: flat.slice(k, k + 6) });
        ev += e; cells++; drawn += e;
      }
      const j = R.years.indexOf(+y);
      if (j >= 0 && ev > evByYear[j]!) problems.push({ file: cfile, path: y, message: 'more events in the cells than in the states', value: [ev, evByYear[j]] });
    }
    // the events known only to a province (violence/provinces.json): a province named once, of a state that has an
    // areas file with that code; per year five numbers per province, in order, with events; counts that match
    const pfile = 'violence/provinces.json', pPath = path.join(dataDir, pfile);
    if (fs.existsSync(pPath)) {
      const PV = JSON.parse(fs.readFileSync(pPath, 'utf8')) as { provinces: [string, string][] } & Record<string, number[]>;
      const codes = new Map<string, Set<string> | null>();
      const codesOf = (iso: string) => {
        if (!codes.has(iso)) { const af = path.join(dataDir, 'geo/admin1/areas', iso + '.json'); codes.set(iso, fs.existsSync(af) ? new Set((JSON.parse(fs.readFileSync(af, 'utf8')) as { ids: string[] }).ids) : null); }
        return codes.get(iso)!;
      };
      if (new Set(PV.provinces.map((p) => p.join(':'))).size !== PV.provinces.length) problems.push({ file: pfile, path: 'provinces', message: 'a province listed twice' });
      PV.provinces.forEach(([iso, code], i) => { if (!codesOf(iso)?.has(code)) problems.push({ file: pfile, path: `provinces[${i}]`, message: 'no such province in geo/admin1/areas', value: [iso, code] }); });
      let placed = 0;
      const seen = new Set<number>();
      for (const y of R.years.map(String)) {
        const flat = PV[y];
        if (!Array.isArray(flat) || flat.length % 5) { problems.push({ file: pfile, path: y, message: 'not five numbers per province' }); continue; }
        for (let k = 0; k < flat.length; k += 5) {
          const [pi, e, ...d] = flat.slice(k, k + 5) as [number, number, number, number, number];
          if (!Number.isInteger(pi) || pi < 0 || pi >= PV.provinces.length || !(e > 0) || !d.every(whole) || (k && pi <= flat[k - 5]!)) problems.push({ file: pfile, path: `${y}[${k / 5}]`, message: 'not a province in order, events and three whole numbers of deaths' });
          placed += e; seen.add(pi);
        }
      }
      const pc = meta.counts as unknown as { provinceEvents: number; provinceUnplaced: number; provinces: number; eventsCoarse: number };
      if (pc.provinceEvents !== placed || pc.provinces !== PV.provinces.length || seen.size !== PV.provinces.length || !(pc.provinceUnplaced >= 0) || pc.provinceEvents + pc.provinceUnplaced > pc.eventsCoarse) problems.push({ file: mfile, path: 'counts', message: 'the province counts do not match provinces.json' });
    }
    const c = meta.counts;
    if (c.states !== n || c.firstYear !== R.years[0] || c.lastYear !== last || c.events !== evTotal || c.deathsBest !== bestTotal || c.cells !== cells || c.eventsDrawn !== drawn || c.eventsDrawn + c.eventsCoarse !== c.events || c.withLastFinal !== withLastFinal) problems.push({ file: mfile, path: 'counts', message: 'differs from the files', value: [n, R.years[0], last, evTotal, bestTotal, cells, drawn, withLastFinal] });
  }
  // 5m. Critical minerals (minerals/minerals.json): USGS's Mineral Commodity Summaries. Two consecutive years, the
  // minerals of the lens each once, rows that name a three-letter code (or "other") once, every value a non-negative
  // number or one of USGS's codes, a world total that is a positive number and not below any state's figure, reserves
  // only where the mineral has them, export controls that name a three-letter code with a type and a text, the public
  // domain licence and the credit, and counts that match.
  const mnFile = path.join(dataDir, 'minerals/minerals.json');
  if (fs.existsSync(mnFile)) {
    const file = 'minerals/minerals.json', mfile = 'minerals/meta.json';
    type V = number | string | null;
    type Mn = { id: string; unit: string; world: number[]; reserves: { year: number; world: V } | null; rows: [string, V, V, V, number][] };
    const R = JSON.parse(fs.readFileSync(mnFile, 'utf8')) as { edition: number; years: number[]; minerals: Mn[]; controls: { iso: string; type: string; text: string; url: string | null }[]; names: Record<string, string> };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { edition: number; year: number; minerals: number; states: number; controls: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'license', 'licenseUrl', 'credit', 'rights']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (!/CC0/.test(String(meta.source.rights ?? '')) || !/CC0/.test(String(meta.source.license ?? ''))) problems.push({ file: mfile, path: 'source.rights', message: 'not the public domain dedication the release states' });
    if (!/Geological Survey/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name the US Geological Survey' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const [y0, y1] = R.years;
    if (R.years.length !== 2 || y1 !== y0! + 1 || R.edition !== y1! + 1) problems.push({ file, path: 'years', message: 'not two consecutive years before the edition', value: [R.edition, R.years] });
    const IDS = ['lithium', 'cobalt', 'rare-earths', 'graphite', 'nickel', 'copper', 'manganese', 'chromium', 'platinum', 'palladium', 'tungsten', 'bauxite', 'gallium', 'antimony', 'tantalum', 'niobium', 'vanadium', 'tin'];
    const ids = R.minerals.map((m) => m.id);
    if (ids.join() !== IDS.join()) problems.push({ file, path: 'minerals', message: 'not the minerals of the lens, in order', value: ids });
    const val = (x: V) => x === null || (typeof x === 'number' && Number.isFinite(x) && x >= 0) || (typeof x === 'string' && /^(W|NA|-|small|>\d+(\.\d+)?)$/.test(x));
    const states = new Set<string>();
    R.minerals.forEach((m, i) => {
      if (m.world.length !== 2 || !m.world.every((w) => typeof w === 'number' && w > 0)) problems.push({ file, path: `minerals[${i}].world`, message: 'not two positive world totals', value: m.world });
      if (!m.unit) problems.push({ file, path: `minerals[${i}].unit`, message: 'missing' });
      if (m.reserves && !val(m.reserves.world)) problems.push({ file, path: `minerals[${i}].reserves.world`, message: 'not a number or a USGS code', value: m.reserves.world });
      const seen = new Set<string>();
      for (const [iso, p0, p1, r, e] of m.rows) {
        if (seen.has(iso) || (iso !== 'other' && !/^[A-Z]{3}$/.test(iso))) problems.push({ file, path: `minerals[${i}].rows`, message: 'a code listed twice, or not a three-letter code', value: iso });
        seen.add(iso);
        if (iso !== 'other') states.add(iso);
        if (![p0, p1, r].every(val) || (e !== 0 && e !== 1)) problems.push({ file, path: `minerals[${i}].rows.${iso}`, message: 'a value that is not a number or a USGS code', value: [p0, p1, r, e] });
        if (!m.reserves && r !== null) problems.push({ file, path: `minerals[${i}].rows.${iso}`, message: 'reserves for a mineral without reserves' });
        if (typeof p1 === 'number' && p1 > m.world[1]! * 1.001) problems.push({ file, path: `minerals[${i}].rows.${iso}`, message: 'more than the world total', value: [p1, m.world[1]] });
        if (iso !== 'other' && !R.names[iso]) problems.push({ file, path: `names.${iso}`, message: 'no USGS name' });
      }
    });
    R.controls.forEach((c, i) => {
      if (!/^[A-Z]{3}$/.test(c.iso) || !c.type || !c.text) problems.push({ file, path: `controls[${i}]`, message: 'no code, type or text', value: c });
      if (c.url !== null && !/^https?:\/\//.test(c.url)) problems.push({ file, path: `controls[${i}].url`, message: 'not a link', value: c.url });
    });
    // the hand-written companion: its layout, and each mineral's uses in both languages
    const wText = fs.readFileSync(path.join(dataDir, 'minerals/words.json'), 'utf8').replace(/\r\n/g, '\n');
    const words = JSON.parse(wText) as { use: Record<string, { ar?: string; en?: string }> };
    if (wText !== formatJson(words)) layout.push({ file: 'minerals/words.json', path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const id of IDS) if (!words.use[id]?.ar || !words.use[id]?.en) problems.push({ file: 'minerals/words.json', path: `use.${id}`, message: 'no uses in both languages' });
    const c = meta.counts;
    if (c.edition !== R.edition || c.year !== y1 || c.minerals !== R.minerals.length || c.states !== states.size || c.controls !== R.controls.length) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [R.edition, y1, R.minerals.length, states.size, R.controls.length] });
  }
  // 5n. Sanctions lists (sanctions/sanctions.json): per list (OFAC, EU, UK), the designations linked to each state. Known
  // three-letter codes of the country index, counts that are whole and add up (n = individuals + entities + vessels;
  // `un` within n and null only for OFAC, which does not mark UN designations), at most three programmes in order
  // with counts within n, each list's source with its licence, a date that is a day, and counts that match.
  const sanFile = path.join(dataDir, 'sanctions/sanctions.json');
  if (fs.existsSync(sanFile)) {
    const file = 'sanctions/sanctions.json', mfile = 'sanctions/meta.json';
    type F = { n: number; p: number; e: number; v: number; un: number | null; r: [string, number][] };
    const R = JSON.parse(fs.readFileSync(sanFile, 'utf8')) as Record<string, Record<string, F>>;
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { sources: Record<string, Rec>; retrieved: string; lists: Record<string, { date: string; total: number; linked: number; noLink: number; states: number }> };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const LIC: Record<string, RegExp> = { ofac: /^Public domain/, eu: /^CC BY 4\.0$/, uk: /^Open Government Licence v3\.0$/ };
    const codes = new Set((JSON.parse(fs.readFileSync(path.join(dataDir, 'geo/country_index.json'), 'utf8')) as { iso3: string }[]).map((c) => c.iso3));
    const whole = (x: unknown) => Number.isInteger(x) && (x as number) >= 0;
    if (Object.keys(R).join() !== 'ofac,eu,uk') problems.push({ file, path: '', message: 'not the three lists ofac, eu, uk in that order', value: Object.keys(R) });
    for (const [l, states] of Object.entries(R)) {
      const src = meta.sources?.[l], head = meta.lists?.[l];
      if (!src || !head) { problems.push({ file: mfile, path: l, message: 'no source or counts for the list' }); continue; }
      for (const k of ['name', 'publisher', 'url', 'data', 'license', 'licenseUrl', 'credit']) if (!src[k]) problems.push({ file: mfile, path: `sources.${l}.${k}`, message: 'missing' });
      if (!LIC[l]?.test(String(src.license ?? ''))) problems.push({ file: mfile, path: `sources.${l}.license`, message: 'not the licence the publisher states', value: src.license });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(head.date) || head.date > meta.retrieved) problems.push({ file: mfile, path: `lists.${l}.date`, message: 'not a day, or after the retrieval', value: head.date });
      for (const [iso, f] of Object.entries(states)) {
        const at = `${l}.${iso}`;
        if (!codes.has(iso)) problems.push({ file, path: at, message: 'not a code of the country index' });
        if (![f.n, f.p, f.e, f.v].every(whole) || f.n < 1 || f.p + f.e + f.v !== f.n) problems.push({ file, path: at, message: 'counts not whole, or kinds that do not add up to n', value: [f.n, f.p, f.e, f.v] });
        if (l === 'ofac' ? f.un !== null : !(whole(f.un) && f.un! <= f.n)) problems.push({ file, path: `${at}.un`, message: 'UN count missing, out of range, or given for OFAC', value: f.un });
        if (!Array.isArray(f.r) || f.r.length > 3 || f.r.some(([k, v], j) => !k || !whole(v) || v < 1 || v > f.n || (j > 0 && v > f.r[j - 1]![1]))) problems.push({ file, path: `${at}.r`, message: 'not up to three programmes with counts, largest first', value: f.r });
      }
      const n = Object.keys(states).length;
      if (head.states !== n || head.linked + head.noLink !== head.total || head.linked < Math.max(0, ...Object.values(states).map((f) => f.n))) problems.push({ file: mfile, path: `lists.${l}`, message: 'counts differ from the file', value: [head.states, n, head.linked, head.noLink, head.total] });
    }
  }
  // 5o. Acute food insecurity (food/food.json): the IPC's latest analysis per state. Three-letter codes, an analysis
  // month, a population that is a whole number from 0, one to three periods in order (current, first, second) without a
  // repeat, each with ISO dates that hold, five phase counts that are whole numbers from 0 and not all 0, and the
  // source's "3+" figure within rounding of phases 3 to 5; the licence and credit; and counts that match.
  const foodFile = path.join(dataDir, 'food/food.json');
  if (fs.existsSync(foodFile)) {
    const file = 'food/food.json', mfile = 'food/meta.json';
    type Per = { k: string; from: string; to: string; n: number[]; c: number };
    const R = JSON.parse(fs.readFileSync(foodFile, 'utf8')) as { states: Record<string, { a: string; pop: number; p: Per[] }> };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { states: number; periods: number; oldestAnalysis: string; newestAnalysis: string; lastPeriodEnd: string } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'site', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'CC0') problems.push({ file: mfile, path: 'source.license', message: 'not the licence HDX states for the IPC file', value: meta.source.license });
    if (!/IPC/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name the IPC' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const ORDER = ['current', 'first', 'second'], day = /^\d{4}-\d{2}-\d{2}$/, whole = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0;
    let periods = 0, oldest = '9', newest = '', lastEnd = '';
    for (const [iso, s] of Object.entries(R.states)) {
      if (!/^[A-Z]{3}$/.test(iso)) problems.push({ file, path: `states.${iso}`, message: 'not a three-letter code' });
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.a) || !whole(s.pop)) problems.push({ file, path: `states.${iso}`, message: 'no analysis month, or a population that is not a whole number', value: [s.a, s.pop] });
      if (!s.p.length || s.p.length > 3 || s.p.some((p, i) => !ORDER.includes(p.k) || (i > 0 && ORDER.indexOf(p.k) <= ORDER.indexOf(s.p[i - 1]!.k)))) problems.push({ file, path: `states.${iso}.p`, message: 'not one to three periods in order' });
      s.p.forEach((p, i) => {
        const sum = p.n.reduce((a, b) => a + b, 0), worse = (p.n[2] ?? 0) + (p.n[3] ?? 0) + (p.n[4] ?? 0);
        if (!day.test(p.from) || !day.test(p.to) || p.from > p.to) problems.push({ file, path: `states.${iso}.p[${i}]`, message: 'dates that do not hold', value: [p.from, p.to] });
        if (p.n.length !== 5 || !p.n.every(whole) || sum === 0 || !whole(p.c) || Math.abs(p.c - worse) > Math.max(5, 0.001 * p.c)) problems.push({ file, path: `states.${iso}.p[${i}]`, message: 'not five whole phase counts, nobody analysed, or "3+" differs from phases 3 to 5', value: [p.n, p.c] });
        if (p.to > lastEnd) lastEnd = p.to;
      });
      periods += s.p.length;
      if (s.a < oldest) oldest = s.a;
      if (s.a > newest) newest = s.a;
    }
    const c = meta.counts, n = Object.keys(R.states).length;
    if (c.states !== n || c.periods !== periods || c.oldestAnalysis !== oldest || c.newestAnalysis !== newest || c.lastPeriodEnd !== lastEnd) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, periods, oldest, newest, lastEnd] });
  }
  // 5p. Humanitarian funding (aid/aid.json): OCHA's response plans per state. A year shown, three-letter codes, plan
  // years oldest first without a repeat, none after the year shown or before the first year, each with requirements
  // above 0, funding from 0 and at least one plan, all whole numbers; people in need above 0 with a population and a
  // target from 0; the licence and credit; and counts that match.
  const aidFile = path.join(dataDir, 'aid/aid.json');
  if (fs.existsSync(aidFile)) {
    const file = 'aid/aid.json', mfile = 'aid/meta.json';
    const R = JSON.parse(fs.readFileSync(aidFile, 'utf8')) as { year: number; needYear: number | null; states: Record<string, { y: number[][]; n?: number[] }> };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { states: number; withPlan: number; withNeeds: number; firstYear: number; requirements: number; funding: number; inNeed: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'needsUrl', 'site', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'CC BY-IGO') problems.push({ file: mfile, path: 'source.license', message: 'not the licence HDX states for the OCHA files', value: meta.source.license });
    if (!/OCHA/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name OCHA' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const whole = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0, c = meta.counts;
    if (!Number.isInteger(R.year) || R.year < 2020 || (R.needYear != null && (!Number.isInteger(R.needYear) || R.needYear > R.year))) problems.push({ file, path: 'year', message: 'no year shown, or a needs year after it', value: [R.year, R.needYear] });
    let withPlan = 0, withNeeds = 0, req = 0, fund = 0, inNeed = 0;
    for (const [iso, s] of Object.entries(R.states)) {
      if (!/^[A-Z]{3}$/.test(iso)) problems.push({ file, path: `states.${iso}`, message: 'not a three-letter code' });
      if (!s.y.length && !s.n) problems.push({ file, path: `states.${iso}`, message: 'neither a plan year nor a needs row' });
      s.y.forEach((r, i) => {
        if (r.length !== 4 || !r.every(whole) || r[1]! <= 0 || r[3]! < 1 || r[0]! > R.year || r[0]! < c.firstYear || (i > 0 && r[0]! <= s.y[i - 1]![0]!)) problems.push({ file, path: `states.${iso}.y[${i}]`, message: 'not [year, requirements above 0, funding, plans] in order within the years kept', value: r });
        if (r[0] === R.year) { withPlan++; req += r[1]!; fund += r[2]!; }
      });
      if (s.n) {
        if (R.needYear == null || s.n.length !== 3 || !s.n.every(whole) || s.n[1]! <= 0) problems.push({ file, path: `states.${iso}.n`, message: 'not [population, people in need above 0, targeted], or no needs year', value: s.n });
        withNeeds++; inNeed += s.n[1] ?? 0;
      }
    }
    const n = Object.keys(R.states).length;
    if (c.states !== n || c.withPlan !== withPlan || c.withNeeds !== withNeeds || c.requirements !== req || c.funding !== fund || c.inNeed !== inNeed) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, withPlan, withNeeds, req, fund, inNeed] });
  }
  // 5t. Yearly population and GDP (trends/trends.json), for a state file's trend lines: years oldest first, one after
  // the other, none in the future; the three series, each state a three-letter code with one value per year,
  // every value null or a whole number above 0, and at least two years with a value.
  const trendsFile = path.join(dataDir, 'trends/trends.json');
  if (fs.existsSync(trendsFile)) {
    const file = 'trends/trends.json';
    const R = JSON.parse(fs.readFileSync(trendsFile, 'utf8')) as { years: number[]; series: Record<string, Record<string, (number | null)[]>> };
    const bad = (p: string, message: string) => problems.push({ file, path: p, message });
    const ys = Array.isArray(R.years) ? R.years : [];
    if (ys.length < 2 || ys.some((y, i) => !Number.isInteger(y) || (i > 0 && y !== ys[i - 1]! + 1)) || ys[ys.length - 1]! > new Date().getFullYear()) bad('years', 'years must run one after the other, oldest first, none in the future');
    if (Object.keys(R.series ?? {}).sort().join() !== 'gdp,gdpPc,pop') bad('series', 'expected the series pop, gdp and gdpPc');
    for (const [key, rows] of Object.entries(R.series ?? {})) {
      for (const [iso, row] of Object.entries(rows)) {
        const p = `series.${key}.${iso}`;
        if (!/^[A-Z]{3}$/.test(iso)) bad(p, 'not a three-letter code');
        if (!Array.isArray(row) || row.length !== ys.length) { bad(p, `expected ${ys.length} values, one per year`); continue; }
        if (row.some((v) => v !== null && !(Number.isInteger(v) && v > 0))) bad(p, 'every value must be null or a whole number above 0');
        if (row.filter((v) => v !== null).length < 2) bad(p, 'fewer than two years with a value');
      }
    }
  }

  // 5q. Peacekeeping contributions (peace/peace.json): the UN's uniformed personnel per contributing state. A latest
  // month, the five known types, three-letter codes; per state as many whole counts as types, women never above the
  // personnel of a type, missions largest first that add up to the personnel and are all in the mission totals, years
  // oldest first without a repeat, inside the file's span, each above 0, and the latest year equal to the personnel;
  // mission and world totals that add up; the licence and credit; and counts that match.
  const peaceFile = path.join(dataDir, 'peace/peace.json');
  if (fs.existsSync(peaceFile)) {
    const file = 'peace/peace.json', mfile = 'peace/meta.json';
    const R = JSON.parse(fs.readFileSync(peaceFile, 'utf8')) as { month: string; first: number; types: string[]; states: Record<string, { n: number[]; f: number[]; m: [string, number][]; y: [number, number][] }>; missions: Record<string, number>; world: [number, number][] };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { states: number; contributing: number; missions: number; personnel: number; women: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'site', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'CC BY-IGO') problems.push({ file: mfile, path: 'source.license', message: 'not the licence HDX states for the UN file', value: meta.source.license });
    if (!/UN Peace and Security Data Hub/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name the UN Peace and Security Data Hub' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const whole = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0, sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    const KNOWN = ['Troops', 'Staff Officer', 'Experts on Mission', 'Formed Police Units', 'Individual Police'];
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(R.month ?? '') || !Number.isInteger(R.first) || R.first > Number(R.month.slice(0, 4))) problems.push({ file, path: 'month', message: 'no latest month, or a first year after it', value: [R.month, R.first] });
    if (R.types.length !== KNOWN.length || R.types.some((x) => !KNOWN.includes(x)) || new Set(R.types).size !== R.types.length) problems.push({ file, path: 'types', message: 'not the five known personnel types', value: R.types });
    const year = Number(R.month.slice(0, 4)), T = R.types.length, perMission = new Map<string, number>(), perYear = new Map<number, number>();
    let contributing = 0, personnel = 0, women = 0;
    for (const [iso, s] of Object.entries(R.states)) {
      if (!/^[A-Z]{3}$/.test(iso)) problems.push({ file, path: `states.${iso}`, message: 'not a three-letter code' });
      if (s.n.length !== T || s.f.length !== T || !s.n.every(whole) || !s.f.every(whole) || s.f.some((w, i) => w > s.n[i]!)) problems.push({ file, path: `states.${iso}`, message: 'personnel and women are not whole counts per type, or more women than personnel', value: [s.n, s.f] });
      const n = sum(s.n);
      if (!s.y.length) problems.push({ file, path: `states.${iso}.y`, message: 'no year with personnel' });
      s.y.forEach((r, i) => { if (r.length !== 2 || !r.every(whole) || r[1] <= 0 || r[0] < R.first || r[0] > year || (i > 0 && r[0] <= s.y[i - 1]![0])) problems.push({ file, path: `states.${iso}.y[${i}]`, message: 'not [year, personnel above 0] in order within the file\'s span', value: r }); perYear.set(r[0], (perYear.get(r[0]) ?? 0) + r[1]); });
      if ((s.y.find((r) => r[0] === year)?.[1] ?? 0) !== n) problems.push({ file, path: `states.${iso}.y`, message: 'the latest year differs from the personnel by type', value: n });
      s.m.forEach((r, i) => { if (r.length !== 2 || typeof r[0] !== 'string' || !r[0] || !whole(r[1]) || r[1] <= 0 || (i > 0 && r[1] > s.m[i - 1]![1])) problems.push({ file, path: `states.${iso}.m[${i}]`, message: 'not [mission, personnel above 0], largest first', value: r }); perMission.set(r[0], (perMission.get(r[0]) ?? 0) + r[1]); });
      if (sum(s.m.map((r) => r[1])) !== n) problems.push({ file, path: `states.${iso}.m`, message: 'the missions do not add up to the personnel', value: n });
      if (n) contributing++;
      personnel += n; women += sum(s.f);
    }
    const ms = Object.entries(R.missions);
    if (ms.length !== perMission.size || ms.some(([id, n]) => perMission.get(id) !== n)) problems.push({ file, path: 'missions', message: 'differs from the states\' missions added up' });
    if (R.world.some((r, i) => r.length !== 2 || !r.every(whole) || r[0] !== R.first + i || perYear.get(r[0]) !== r[1]) || R.world.length !== year - R.first + 1) problems.push({ file, path: 'world', message: 'not one row per year that adds up the states' });
    const c = meta.counts, n = Object.keys(R.states).length;
    if (c.states !== n || c.contributing !== contributing || c.missions !== ms.length || c.personnel !== personnel || c.women !== women) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, contributing, ms.length, personnel, women] });
  }
  // 5r. Natural disasters (disasters/disasters.json): GDACS's Orange and Red alerts. A window start, the six known
  // kinds, a unit only for known kinds; events newest first with a known kind and level, dates in order that reach the
  // window, a place on the globe, at least one three-letter code without a repeat, and a size that is not negative;
  // per state years oldest first inside the file's span with one whole count per kind and at least one event; a world
  // row per year that no state exceeds; the licence and credit; and counts that match.
  const disFile = path.join(dataDir, 'disasters/disasters.json');
  if (fs.existsSync(disFile)) {
    const file = 'disasters/disasters.json', mfile = 'disasters/meta.json';
    const R = JSON.parse(fs.readFileSync(disFile, 'utf8')) as { since: string; first: number; types: string[]; units: Record<string, string>; events: [number, number, string, string, [number, number], string, string[], number][]; states: Record<string, [number, number[]][]>; world: [number, number[]][] };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; counts: { events: number; red: number; states: number; all: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'site', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'CC BY 4.0') problems.push({ file: mfile, path: 'source.license', message: 'not the licence GDACS\'s data is reused under', value: meta.source.license });
    if (!/GDACS/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name GDACS' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    const whole = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0, day = /^\d{4}-\d{2}-\d{2}$/;
    const KNOWN = ['EQ', 'TC', 'FL', 'VO', 'DR', 'WF'];
    if (!/^\d{4}-\d{2}-01$/.test(R.since ?? '') || !Number.isInteger(R.first) || R.first > Number(R.since.slice(0, 4))) problems.push({ file, path: 'since', message: 'no window start on a month\'s first day, or a first year after it', value: [R.since, R.first] });
    if (R.types.length !== KNOWN.length || R.types.some((x) => !KNOWN.includes(x)) || new Set(R.types).size !== R.types.length) problems.push({ file, path: 'types', message: 'not the six known kinds', value: R.types });
    for (const k of Object.keys(R.units)) if (!R.types.includes(k) || !R.units[k]) problems.push({ file, path: `units.${k}`, message: 'a unit for an unknown kind, or an empty one' });
    const T = R.types.length, touched = new Set<string>();
    let red = 0;
    R.events.forEach((e, i) => {
      const [k, l, a, b, xy, n, isos, v] = e;
      if (e.length !== 8 || !whole(k) || k >= T || (l !== 1 && l !== 2) || !day.test(a) || !day.test(b) || b < a || b < R.since) problems.push({ file, path: `events[${i}]`, message: 'not a known kind and level with dates in order that reach the window', value: [k, l, a, b] });
      if (!Array.isArray(xy) || xy.length !== 2 || !(Math.abs(xy[0]) <= 180) || !(Math.abs(xy[1]) <= 90)) problems.push({ file, path: `events[${i}]`, message: 'no place on the globe', value: xy });
      if (typeof n !== 'string' || !Array.isArray(isos) || !isos.length || isos.some((x) => !/^[A-Z]{3}$/.test(x)) || new Set(isos).size !== isos.length) problems.push({ file, path: `events[${i}]`, message: 'no name text, or states that are not distinct three-letter codes', value: isos });
      if (typeof v !== 'number' || v < 0 || (v > 0 && !R.units[R.types[k]!])) problems.push({ file, path: `events[${i}]`, message: 'a negative size, or a size for a kind without a unit', value: v });
      if (i > 0 && a > R.events[i - 1]![2]) problems.push({ file, path: `events[${i}]`, message: 'not newest first', value: a });
      if (l === 2) red++;
      for (const x of isos) touched.add(x);
    });
    const lastYear = R.world.at(-1)?.[0] ?? 0;
    if (!R.world.length || R.world.some((r, i) => r.length !== 2 || r[0] !== R.first + i || r[1].length !== T || !r[1].every(whole))) problems.push({ file, path: 'world', message: 'not one row per year from the first, with a whole count per kind' });
    const worldBy = new Map(R.world);
    for (const [iso, rows] of Object.entries(R.states)) {
      if (!/^[A-Z]{3}$/.test(iso)) problems.push({ file, path: `states.${iso}`, message: 'not a three-letter code' });
      if (!rows.length) problems.push({ file, path: `states.${iso}`, message: 'no year with an event' });
      rows.forEach((r, i) => {
        const w = worldBy.get(r[0]);
        if (r.length !== 2 || r[0] < R.first || r[0] > lastYear || (i > 0 && r[0] <= rows[i - 1]![0]) || r[1].length !== T || !r[1].every(whole) || !r[1].some((x) => x > 0) || !w || r[1].some((x, j) => x > w[j]!)) problems.push({ file, path: `states.${iso}[${i}]`, message: 'not [year, a whole count per kind] in order within the file\'s span, with an event, and within the world\'s row', value: r });
      });
    }
    const c = meta.counts, all = R.world.reduce((a, r) => a + r[1].reduce((x, y) => x + y, 0), 0);
    if (c.events !== R.events.length || c.red !== red || c.states !== touched.size || c.all !== all) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [R.events.length, red, touched.size, all] });
  }
  // 5s. Oil and gas production (petro/petro.json): EIA's crude oil and dry gas production and exports per state. A
  // latest month and three latest years after the first year (the oil exports' not after the production's); per state
  // and for the world five rows of the right length (a year per
  // entry, a month per entry) holding numbers that are not negative, or null; three-letter codes; no state with nothing
  // above zero; a world without a gap; the states adding up to EIA's world figure in each latest period (within 1%);
  // the public-domain licence and the credit; and counts that match.
  const petroFile = path.join(dataDir, 'petro/petro.json');
  if (fs.existsSync(petroFile)) {
    const file = 'petro/petro.json', mfile = 'petro/meta.json';
    type Row = { o: (number | null)[]; m: (number | null)[]; g: (number | null)[]; x: (number | null)[]; e: (number | null)[] };
    const R = JSON.parse(fs.readFileSync(petroFile, 'utf8')) as { month: string; months: number; year: number; gasYear: number; expYear: number; first: number; states: Record<string, Row>; world: Row };
    const metaText = fs.readFileSync(path.join(dataDir, mfile), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { source: Rec; retrieved: string; sourceUpdated: string; counts: { states: number; oil: number; oilYear: number; gas: number; worldOil: number; worldOilYear: number; worldGas: number; oilExp: number; gasExp: number; worldOilExp: number; worldGasExp: number } };
    if (metaText !== formatJson(meta)) layout.push({ file: mfile, path: '', message: 'not in the canonical layout; run npm run format-data' });
    for (const k of ['name', 'publisher', 'url', 'site', 'license', 'licenseUrl', 'credit']) if (!meta.source[k]) problems.push({ file: mfile, path: `source.${k}`, message: 'missing' });
    if (meta.source.license !== 'Public domain') problems.push({ file: mfile, path: 'source.license', message: 'not the status EIA states for its data', value: meta.source.license });
    if (!/U\.S\. Energy Information Administration/.test(String(meta.source.credit ?? ''))) problems.push({ file: mfile, path: 'source.credit', message: 'the credit must name the U.S. Energy Information Administration' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.retrieved ?? '')) problems.push({ file: mfile, path: 'retrieved', message: 'no retrieval date' });
    if (!/^\d{4}-\d{2}-\d{2}T/.test(meta.sourceUpdated ?? '')) problems.push({ file: mfile, path: 'sourceUpdated', message: 'no date of EIA\'s file' });
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(R.month ?? '') || ![R.first, R.year, R.gasYear, R.expYear, R.months].every(Number.isInteger) || R.year <= R.first || R.gasYear <= R.first || R.expYear <= R.first || R.expYear > R.year || R.months < 13 || Number(R.month.slice(0, 4)) < R.year) problems.push({ file, path: 'month', message: 'no latest month, or years and months that cannot be right', value: [R.month, R.months, R.first, R.year, R.gasYear, R.expYear] });
    const len = { o: R.year - R.first + 1, m: R.months, g: R.gasYear - R.first + 1, x: R.expYear - R.first + 1, e: R.gasYear - R.first + 1 }, KEYS = ['o', 'm', 'g', 'x', 'e'] as const;
    const okRow = (s: Row) => KEYS.every((k) => Array.isArray(s[k]) && s[k].length === len[k] && s[k].every((v) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0)));
    if (!okRow(R.world) || KEYS.some((k) => R.world[k].some((v) => v === null))) problems.push({ file, path: 'world', message: 'not five full rows of numbers of the right length' });
    const last = { o: 0, m: 0, g: 0, x: 0, e: 0 }, made = { o: 0, m: 0, g: 0, x: 0, e: 0 };
    for (const [iso, s] of Object.entries(R.states)) {
      if (!/^[A-Z]{3}$/.test(iso)) problems.push({ file, path: `states.${iso}`, message: 'not a three-letter code' });
      if (!okRow(s)) { problems.push({ file, path: `states.${iso}`, message: 'not five rows of the right length holding numbers that are not negative, or null' }); continue; }
      if (!KEYS.some((k) => s[k].some((v) => v))) problems.push({ file, path: `states.${iso}`, message: 'nothing above zero' });
      for (const k of KEYS) { const v = s[k][len[k] - 1]; if (v) { last[k] += v; made[k]++; } }
    }
    if (okRow(R.world)) for (const k of KEYS) { const w = R.world[k][len[k] - 1] ?? 0; if (Math.abs(last[k] - w) > w / 100) problems.push({ file, path: `world.${k}`, message: 'the states do not add up to the world figure in the latest period', value: [last[k], w] }); }
    const c = meta.counts, n = Object.keys(R.states).length;
    if (c.states !== n || c.oil !== made.m || c.oilYear !== made.o || c.gas !== made.g || c.worldOil !== R.world.m[len.m - 1] || c.worldOilYear !== R.world.o[len.o - 1] || c.worldGas !== R.world.g[len.g - 1] || c.oilExp !== made.x || c.gasExp !== made.e || c.worldOilExp !== R.world.x[len.x - 1] || c.worldGasExp !== R.world.e[len.e - 1]) problems.push({ file: mfile, path: 'counts', message: 'differs from the file', value: [n, made.m, made.o, made.g, made.x, made.e] });
  }
  // 5h. Bloc memberships (blocs/memberships.json): known states, categories, statuses and views; spells with an ISO date, a
  // start before the end, no overlap for a state in one bloc, inside the bloc's own life, and at least one evidence
  // index that points into the bloc's evidence; each evidence entry with a URL and a known source class; a date still
  // ahead given as a whole day. A bloc that the relations file lists too keeps one list of members: today's spells (or,
  // for a dissolved bloc, all of them) are exactly its `members` there.
  const blocFile = path.join(dataDir, 'blocs/memberships.json');
  if (fs.existsSync(blocFile)) {
    const file = 'blocs/memberships.json';
    const text = fs.readFileSync(blocFile, 'utf8').replace(/\r\n/g, '\n');
    type Sp = { iso: string; from?: string; to?: string; status?: string; src: number[] };
    type Bl = { id: string; ar: string; en: string; category: string; since: string; validTo?: string; view?: string; evidence: { url: string; publisher: string; class: string }[]; spells: Sp[]; lastChecked: string };
    const D = JSON.parse(text) as { categories: string[]; statuses: string[]; blocs: Bl[] };
    if (text !== formatJson(D)) layout.push({ file, path: '', message: 'not in the canonical layout; run npm run format-data' });
    const DATE = /^\d{4}(-\d{2}(-\d{2})?)?$/, TODAY = new Date().toISOString().slice(0, 10), CLASSES = new Set(['primary', 'official', 'academic', 'news', 'tertiary']);
    const rel = new Map((files['relations.json'] as { blocs: { id: string; members: string[]; validTo?: string }[] }).blocs.map((b) => [b.id, b]));
    const ids = new Set<string>();
    D.blocs.forEach((b, i) => {
      const at = `blocs[${i}]`;
      if (!/^[a-z0-9-]+$/.test(b.id) || ids.has(b.id)) problems.push({ file, path: `${at}.id`, message: 'not a plain id, or listed twice', value: b.id });
      ids.add(b.id);
      if (!b.ar || !b.en) problems.push({ file, path: at, message: 'a name is missing in one language' });
      if (!D.categories.includes(b.category)) problems.push({ file, path: `${at}.category`, message: 'unknown category', value: b.category });
      if (b.view !== undefined && b.view !== 'outside') problems.push({ file, path: `${at}.view`, message: 'unknown view', value: b.view });
      if (!DATE.test(b.since) || (b.validTo && !DATE.test(b.validTo)) || (b.validTo && b.validTo < b.since)) problems.push({ file, path: at, message: 'since or validTo is not a date, or ends before it begins' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(b.lastChecked ?? '')) problems.push({ file, path: `${at}.lastChecked`, message: 'no check date' });
      if (!b.evidence?.length) problems.push({ file, path: `${at}.evidence`, message: 'no evidence' });
      b.evidence.forEach((e, j) => { if (!/^https:\/\//.test(e.url) || !e.publisher || !CLASSES.has(e.class)) problems.push({ file, path: `${at}.evidence[${j}]`, message: 'no https URL, no publisher, or an unknown source class' }); });
      const byIso = new Map<string, Sp[]>();
      b.spells.forEach((s, j) => {
        const sp = `${at}.spells[${j}]`;
        country(file, `${sp}.iso`, s.iso);
        if ((s.from && !DATE.test(s.from)) || (s.to && !DATE.test(s.to)) || (s.from && s.to && s.to < s.from)) problems.push({ file, path: sp, message: 'a date is not a date, or the spell ends before it begins', value: [s.from, s.to] });
        if (s.status && !D.statuses.includes(s.status)) problems.push({ file, path: `${sp}.status`, message: 'unknown status', value: s.status });
        if (!s.src?.length || s.src.some((k) => !b.evidence[k])) problems.push({ file, path: `${sp}.src`, message: 'no evidence, or an index outside the bloc\'s evidence', value: s.src });
        if (s.from && s.from.slice(0, 4) < b.since.slice(0, 4)) problems.push({ file, path: sp, message: 'begins before the bloc', value: s.from });
        if (b.validTo && (!s.to || s.to.slice(0, 4) > b.validTo.slice(0, 4))) problems.push({ file, path: sp, message: 'runs past the bloc\'s end', value: s.to });
        // a date still ahead (a notice of withdrawal that takes effect later) must be a whole day: the map moves on it
        for (const d of [s.from, s.to]) if (d && d > TODAY && !/^\d{4}-\d{2}-\d{2}$/.test(d)) problems.push({ file, path: sp, message: 'a date still ahead must be a whole day (YYYY-MM-DD)', value: d });
        const l = byIso.get(s.iso); if (l) l.push(s); else byIso.set(s.iso, [s]);
      });
      for (const [iso, l] of byIso) {
        const dated = l.filter((s) => s.from).sort((x, y) => x.from!.localeCompare(y.from!));
        for (let k = 1; k < dated.length; k++) if (!dated[k - 1]!.to || dated[k - 1]!.to! > dated[k]!.from!) problems.push({ file, path: `${at}`, message: `two spells of ${iso} overlap`, value: [dated[k - 1]!.from, dated[k]!.from] });
        if (l.filter((s) => !s.to).length > 1) problems.push({ file, path: at, message: `${iso} has two open spells` });
      }
      const r = rel.get(b.id);
      if (r) {
        const now = new Set(b.spells.filter((s) => (r.validTo ? true : (!s.from || s.from <= TODAY) && !(s.to && s.to <= TODAY))).map((s) => s.iso));
        const want = new Set(r.members);
        if (now.size !== want.size || [...want].some((x) => !now.has(x))) problems.push({ file, path: at, message: 'members differ from relations.json', value: [[...now].filter((x) => !want.has(x)), [...want].filter((x) => !now.has(x))] });
      }
    });
  }
  // 6. Pipelines, LNG terminals and fields (energy/): fields the lens reads, known states, and the curated notes' links.
  const energyDir = path.join(dataDir, 'energy');
  if (fs.existsSync(path.join(energyDir, 'pipelines.topo.json'))) {
    const topo = JSON.parse(fs.readFileSync(path.join(energyDir, 'pipelines.topo.json'), 'utf8')) as { objects: Record<string, { geometries: { type: string | null; properties?: Rec }[] }> };
    const canon = (f: string) => {
      const text = fs.readFileSync(path.join(energyDir, f), 'utf8').replace(/\r\n/g, '\n');
      const data = JSON.parse(text) as unknown;
      if (text !== formatJson(data)) layout.push({ file: `energy/${f}`, path: '', message: 'not in the canonical layout; run npm run format-data' });
      return data;
    };
    const meta = canon('meta.json') as { names: Record<string, string>; notes: { pipelines: string[]; chokepoints: string[]; conflicts: string[]; ar: string; en: string; sources: { title: string; url: string }[] }[] };
    const lng = canon('lng.json') as Rec[];
    const file = 'energy/pipelines.topo.json';
    const geoms = topo.objects.pipelines?.geometries ?? [];
    if (!geoms.length) problems.push({ file, path: 'objects.pipelines', message: 'no geometries' });
    const ids = new Set<string>(), systems = new Set<string>();
    geoms.forEach((g, i) => {
      const p = g.properties ?? {}, at = `objects.pipelines.geometries[${i}]`;
      if (g.type !== 'LineString' && g.type !== 'MultiLineString') problems.push({ file, path: at, message: 'not a line', value: g.type });
      for (const k of ['id', 'n', 'f', 'st']) if (p[k] == null) problems.push({ file, path: `${at}.properties.${k}`, message: 'missing' });
      if (!['gas', 'oil', 'ngl'].includes(p.f as string)) problems.push({ file, path: `${at}.properties.f`, message: 'unknown fuel', value: p.f });
      if (!['operating', 'construction', 'idle', 'mothballed'].includes(p.st as string)) problems.push({ file, path: `${at}.properties.st`, message: 'status outside operating / construction / idle / mothballed', value: p.st });
      if (p.z != null && p.st !== 'idle' && p.st !== 'mothballed') problems.push({ file, path: `${at}.properties.z`, message: 'a stop year on a line that is not halted', value: p.z });
      if (ids.has(p.id as string)) problems.push({ file, path: `${at}.properties.id`, message: 'duplicate id', value: p.id });
      ids.add(p.id as string); systems.add(p.n as string);
      if (typeof p.c === 'string') p.c.split(',').forEach((iso) => country(file, `${at}.properties.c`, iso));
    });
    lng.forEach((t, i) => {
      const at = `[${i}]`;
      for (const k of ['id', 'n', 't', 'st', 'lon', 'lat']) if (t[k] == null) problems.push({ file: 'energy/lng.json', path: `${at}.${k}`, message: 'missing' });
      if (!['import', 'export'].includes(t.t as string)) problems.push({ file: 'energy/lng.json', path: `${at}.t`, message: 'type outside import / export', value: t.t });
      if (!['operating', 'construction'].includes(t.st as string)) problems.push({ file: 'energy/lng.json', path: `${at}.st`, message: 'status outside operating / construction', value: t.st });
      if (Math.abs(Number(t.lon)) > 180 || Math.abs(Number(t.lat)) > 90) problems.push({ file: 'energy/lng.json', path: at, message: 'coordinates out of range', value: [t.lon, t.lat] });
      if (t.iso != null) country('energy/lng.json', `${at}.iso`, t.iso);
    });
    // oil and gas fields (minified, so not held to the canonical layout): kinds, statuses, places and project links
    const fieldsFile = path.join(energyDir, 'fields.json');
    if (fs.existsSync(fieldsFile)) {
      const ff = 'energy/fields.json';
      const fields = JSON.parse(fs.readFileSync(fieldsFile, 'utf8')) as Rec[];
      const fieldIds = new Set<string>();
      fields.forEach((x, i) => {
        const at = `[${i}]`;
        for (const k of ['id', 'n', 'f', 'st', 'lon', 'lat']) if (x[k] == null) problems.push({ file: ff, path: `${at}.${k}`, message: 'missing' });
        if (fieldIds.has(x.id as string)) problems.push({ file: ff, path: `${at}.id`, message: 'duplicate id', value: x.id });
        fieldIds.add(x.id as string);
        if (!['o', 'g', 'og'].includes(x.f as string)) problems.push({ file: ff, path: `${at}.f`, message: 'fuel outside o / g / og', value: x.f });
        if (!['operating', 'construction', 'mothballed'].includes(x.st as string)) problems.push({ file: ff, path: `${at}.st`, message: 'status outside operating / construction / mothballed', value: x.st });
        if (Math.abs(Number(x.lon)) > 180 || Math.abs(Number(x.lat)) > 90) problems.push({ file: ff, path: at, message: 'coordinates out of range', value: [x.lon, x.lat] });
        if (typeof x.c === 'string') x.c.split(',').forEach((iso) => country(ff, `${at}.c`, iso));
        for (const k of ['boe', 'lq', 'gs']) if (x[k] != null && !(Number(x[k]) > 0)) problems.push({ file: ff, path: `${at}.${k}`, message: 'not a positive number', value: x[k] });
        if (x.p != null && x.pj) problems.push({ file: ff, path: `${at}.p`, message: 'a project inside a project', value: x.p });
        if (x.u != null && !x.pj) problems.push({ file: ff, path: `${at}.u`, message: 'units on a unit that is not a project' });
      });
      const byId = new Map(fields.map((x) => [x.id as string, x]));
      // the atlas's landmark names: each a field in the data, with an Arabic and an English name
      const lm = (JSON.parse(fs.readFileSync(path.join(energyDir, 'meta.json'), 'utf8')) as { landmarks?: Record<string, { ar?: string; en?: string }> }).landmarks ?? {};
      for (const [id, n] of Object.entries(lm)) {
        if (!byId.has(id)) problems.push({ file: 'energy/meta.json', path: `landmarks.${id}`, message: 'no field of this id' });
        if (!n.ar?.trim() || !n.en?.trim()) problems.push({ file: 'energy/meta.json', path: `landmarks.${id}`, message: 'a landmark needs an Arabic and an English name' });
      }
      fields.forEach((x, i) => {
        if (x.p != null && !byId.get(x.p as string)?.pj) problems.push({ file: ff, path: `[${i}].p`, message: 'no project of this id', value: x.p });
        ((x.u as string[] | undefined) ?? []).forEach((id, j) => { if (byId.get(id)?.p !== x.id) problems.push({ file: ff, path: `[${i}].u[${j}]`, message: 'unit missing or not linked back to this project', value: id }); });
      });
    }
    const chokeIds = new Set((files['chokepoints.json'] as { points: Rec[] }).points.map((p) => p.id as string));
    for (const name of Object.keys(meta.names)) if (!systems.has(name)) problems.push({ file: 'energy/meta.json', path: `names["${name}"]`, message: 'no pipeline of this name' });
    meta.notes.forEach((n, i) => {
      const at = `notes[${i}]`;
      n.pipelines.forEach((name, j) => { if (!systems.has(name)) problems.push({ file: 'energy/meta.json', path: `${at}.pipelines[${j}]`, message: 'no pipeline of this name', value: name }); });
      n.chokepoints.forEach((id, j) => { if (!chokeIds.has(id)) problems.push({ file: 'energy/meta.json', path: `${at}.chokepoints[${j}]`, message: 'unknown chokepoint id', value: id }); });
      n.conflicts.forEach((id, j) => conflict('energy/meta.json', `${at}.conflicts[${j}]`, id));
      if (!n.ar?.trim() || !n.en?.trim()) problems.push({ file: 'energy/meta.json', path: at, message: 'note needs Arabic and English text' });
      if (!n.sources.length) problems.push({ file: 'energy/meta.json', path: `${at}.sources`, message: 'a note needs at least one source' });
      n.sources.forEach((s, j) => { if (!/^https:\/\//.test(s.url)) problems.push({ file: 'energy/meta.json', path: `${at}.sources[${j}].url`, message: 'not an https link', value: s.url }); });
    });
  }
  // 7. Power plants (power/): the columns line up, codes and states are known, and every plant has its detail entry.
  const powerDir = path.join(dataDir, 'power');
  if (fs.existsSync(path.join(powerDir, 'plants.json'))) {
    const pf = 'power/plants.json';
    const metaText = fs.readFileSync(path.join(powerDir, 'meta.json'), 'utf8').replace(/\r\n/g, '\n');
    if (metaText !== formatJson(JSON.parse(metaText))) layout.push({ file: 'power/meta.json', path: '', message: 'not in the canonical layout; run npm run format-data' });
    const W = JSON.parse(fs.readFileSync(path.join(powerDir, 'plants.json'), 'utf8')) as {
      iso: string[]; id: number[]; n: string[]; t: string; s: string; mw: number[]; x: number[]; y: number[]; c: number[]; y0: number[]; y1: number[]; ar: [number, string][]; pa: number[]; parents: string[];
    };
    const n = W.id.length;
    for (const [k, v] of Object.entries({ n: W.n, t: W.t, s: W.s, mw: W.mw, x: W.x, y: W.y, c: W.c, y0: W.y0, y1: W.y1, pa: W.pa })) {
      if (v.length !== n) problems.push({ file: pf, path: k, message: `${v.length} values for ${n} plants` });
    }
    W.iso.forEach((iso, i) => country(pf, `iso[${i}]`, iso));
    // the nuclear plants' links to their GEM entries: each a nuclear station of this file, claimed by one plant only
    const nuclearIds = new Set(W.id.filter((_, i) => W.t[i] === 'n').map((v) => `L${100000000000 + v}`)), claimed = new Set<string>();
    plants.forEach((p, i) => (p.gem as string[] | undefined)?.forEach((g, j) => {
      if (!nuclearIds.has(g)) problems.push({ file: 'nuclear_plants.json', path: `plants[${i}].gem[${j}]`, message: 'not a nuclear plant in power/plants.json', value: g });
      if (claimed.has(g)) problems.push({ file: 'nuclear_plants.json', path: `plants[${i}].gem[${j}]`, message: 'linked from two plants', value: g });
      claimed.add(g);
    }));
    const ids = new Set<number>();
    const expected = new Map<string, Set<string>>();
    for (let i = 0; i < n; i++) {
      const at = `[${i}]`, id = W.id[i]!;
      if (ids.has(id)) problems.push({ file: pf, path: `id${at}`, message: 'duplicate id', value: id });
      ids.add(id);
      if (!W.n[i]?.trim()) problems.push({ file: pf, path: `n${at}`, message: 'missing name' });
      if (!'cgnhswbe'.includes(W.t[i]!)) problems.push({ file: pf, path: `t${at}`, message: 'unknown type code', value: W.t[i] });
      if (!'ocmr'.includes(W.s[i]!)) problems.push({ file: pf, path: `s${at}`, message: 'unknown status code', value: W.s[i] });
      const y0 = W.y0[i]!, y1 = W.y1[i]!;
      if (y0 && !(y0 > 1850 && y0 < 2100)) problems.push({ file: pf, path: `y0${at}`, message: 'not a year', value: y0 });
      if ((W.s[i] === 'r') !== !!y1) problems.push({ file: pf, path: `y1${at}`, message: 'a retirement year for retired plants, and only for them', value: y1 });
      if (y1 && !(y1 >= y0)) problems.push({ file: pf, path: `y1${at}`, message: 'retired before it started', value: [y0, y1] });
      if (!(W.mw[i]! >= 0)) problems.push({ file: pf, path: `mw${at}`, message: 'not a capacity', value: W.mw[i] });
      if (Math.abs(W.x[i]!) > 180000 || Math.abs(W.y[i]!) > 90000) problems.push({ file: pf, path: at, message: 'coordinates out of range', value: [W.x[i], W.y[i]] });
      if (W.pa[i]! < -1 || W.pa[i]! >= W.parents.length) problems.push({ file: pf, path: `pa${at}`, message: 'no such owner', value: W.pa[i] });
      const c = W.c[i]!;
      if (c < -1 || c >= W.iso.length) problems.push({ file: pf, path: `c${at}`, message: 'no such state', value: c });
      const shard = c >= 0 ? W.iso[c]! : '_';
      if (!expected.has(shard)) expected.set(shard, new Set());
      expected.get(shard)!.add(`L${100000000000 + id}`);
    }
    W.ar.forEach(([i, name], j) => { if (!(i >= 0 && i < n) || !name.trim()) problems.push({ file: pf, path: `ar[${j}]`, message: 'not a plant and a name', value: [i, name] }); });
    const detailDir = path.join(powerDir, 'detail');
    const shards = fs.existsSync(detailDir) ? fs.readdirSync(detailDir).filter((f) => f.endsWith('.json')) : [];
    for (const f of shards) {
      const key = f.replace(/\.json$/, ''), file = `power/detail/${f}`;
      const want = expected.get(key);
      if (!want) { problems.push({ file, path: '', message: 'no plant of this state in plants.json' }); continue; }
      const d = JSON.parse(fs.readFileSync(path.join(detailDir, f), 'utf8')) as Record<string, Rec>;
      for (const [id, x] of Object.entries(d)) {
        if (!want.delete(id)) problems.push({ file, path: id, message: 'not a plant of this state in plants.json' });
        if (!(Number(x.u) >= 1)) problems.push({ file, path: `${id}.u`, message: 'no units' });
        if (typeof x.c === 'string') x.c.split(',').forEach((iso) => country(file, `${id}.c`, iso));
      }
    }
    for (const [key, left] of expected) for (const id of left) problems.push({ file: `power/detail/${key}.json`, path: id, message: 'plant missing from its detail file' });
    const plantIds = new Set(W.id.map((n) => `L${100000000000 + n}`));
    const plm = (JSON.parse(metaText) as { landmarks?: Record<string, { ar?: string; en?: string }> }).landmarks ?? {};
    for (const [id, n] of Object.entries(plm)) {
      if (!plantIds.has(id)) problems.push({ file: 'power/meta.json', path: `landmarks.${id}`, message: 'no plant of this id' });
      if (!n.ar?.trim() || !n.en?.trim()) problems.push({ file: 'power/meta.json', path: `landmarks.${id}`, message: 'a landmark needs an Arabic and an English name' });
    }
    // per-state totals for the country summary
    const cf = path.join(powerDir, 'countries.json');
    if (fs.existsSync(cf)) {
      const C = JSON.parse(fs.readFileSync(cf, 'utf8')) as Record<string, Record<string, Record<string, number>>>;
      for (const [iso, d] of Object.entries(C)) {
        country('power/countries.json', iso, iso);
        for (const [k, m] of Object.entries(d)) {
          if (k !== 'op' && k !== 'con') { problems.push({ file: 'power/countries.json', path: `${iso}.${k}`, message: 'not op or con' }); continue; }
          for (const [ty, mw] of Object.entries(m)) {
            if (!['coal', 'gas', 'nuclear', 'hydro', 'solar', 'wind', 'bio', 'geo'].includes(ty)) problems.push({ file: 'power/countries.json', path: `${iso}.${k}.${ty}`, message: 'unknown type' });
            if (!(mw > 0)) problems.push({ file: 'power/countries.json', path: `${iso}.${k}.${ty}`, message: 'not a positive capacity', value: mw });
          }
        }
      }
    }
  }
  // 8. Mines and heavy industry (industry/): layers, statuses, places and capacities.
  const sitesFile = path.join(dataDir, 'industry', 'sites.json');
  if (fs.existsSync(sitesFile)) {
    const sf = 'industry/sites.json';
    const metaText = fs.readFileSync(path.join(dataDir, 'industry', 'meta.json'), 'utf8').replace(/\r\n/g, '\n');
    const meta = JSON.parse(metaText) as { sources: Record<string, unknown> };
    if (metaText !== formatJson(meta)) layout.push({ file: 'industry/meta.json', path: '', message: 'not in the canonical layout; run npm run format-data' });
    const sites = JSON.parse(fs.readFileSync(sitesFile, 'utf8')) as Rec[];
    const seen = new Set<string>();
    sites.forEach((x, i) => {
      const at = `[${i}]`;
      for (const k of ['id', 'l', 'n', 'st', 'lon', 'lat']) if (x[k] == null || x[k] === '') problems.push({ file: sf, path: `${at}.${k}`, message: 'missing' });
      if (seen.has(x.id as string)) problems.push({ file: sf, path: `${at}.id`, message: 'duplicate id', value: x.id });
      seen.add(x.id as string);
      if (!['cm', 'ct', 'io', 'st', 'ce', 'ch'].includes(x.l as string)) problems.push({ file: sf, path: `${at}.l`, message: 'unknown layer', value: x.l });
      else if (!meta.sources[x.l as string]) problems.push({ file: 'industry/meta.json', path: `sources.${x.l}`, message: 'no source for this layer' });
      if (!['operating', 'construction', 'mothballed'].includes(x.st as string)) problems.push({ file: sf, path: `${at}.st`, message: 'status outside operating / construction / mothballed', value: x.st });
      if (Math.abs(Number(x.lon)) > 180 || Math.abs(Number(x.lat)) > 90) problems.push({ file: sf, path: at, message: 'coordinates out of range', value: [x.lon, x.lat] });
      if (x.c != null) country(sf, `${at}.c`, x.c);
      for (const k of ['cap', 'capc', 'prod']) if (x[k] != null && !(Number(x[k]) > 0)) problems.push({ file: sf, path: `${at}.${k}`, message: 'not a positive number', value: x[k] });
    });
  }

  // 9. Natural Earth base layers (geo/rivers.json, geo/cities.json, geo/water.json): the columns the map reads, in range.
  const inRange = (lon: unknown, lat: unknown) => Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon as number) <= 180 && Math.abs(lat as number) <= 90;
  const riversFile = path.join(dataDir, 'geo', 'rivers.json');
  if (fs.existsSync(riversFile)) {
    const rf = 'geo/rivers.json';
    (JSON.parse(fs.readFileSync(riversFile, 'utf8')) as unknown[][]).forEach(([rank, lines], i) => {
      if (!Number.isInteger(rank) || (rank as number) < 1 || (rank as number) > 6) problems.push({ file: rf, path: `[${i}][0]`, message: 'scale rank outside 1–6', value: rank });
      if (!Array.isArray(lines) || !lines.length) { problems.push({ file: rf, path: `[${i}][1]`, message: 'no lines' }); return; }
      (lines as number[][][]).forEach((l, j) => {
        if (!Array.isArray(l) || l.length < 2) problems.push({ file: rf, path: `[${i}][1][${j}]`, message: 'a line needs two points' });
        else if (!l.every((pt) => inRange(pt[0], pt[1]))) problems.push({ file: rf, path: `[${i}][1][${j}]`, message: 'coordinates out of range' });
      });
    });
  }
  // the provinces inside the states (geo/admin1/, scripts/build-admin1.ts): a file for every state the list names, and
  // no other; lines of two points or more and label points, all in range
  const admin1Dir = path.join(dataDir, 'geo', 'admin1');
  if (fs.existsSync(path.join(admin1Dir, 'index.json'))) {
    const listed = (JSON.parse(fs.readFileSync(path.join(admin1Dir, 'index.json'), 'utf8')) as { states: Record<string, number> }).states;
    for (const f of fs.readdirSync(admin1Dir)) if (f !== 'index.json' && f !== 'areas' && !Object.hasOwn(listed, f.replace(/\.json$/, ''))) problems.push({ file: `geo/admin1/${f}`, path: '', message: 'a file the list (index.json) does not name' });
    for (const [iso, n] of Object.entries(listed)) {
      const af = `geo/admin1/${iso}.json`;
      if (!fs.existsSync(path.join(dataDir, af))) { problems.push({ file: 'geo/admin1/index.json', path: `states.${iso}`, message: 'no file for this state' }); continue; }
      const A = JSON.parse(fs.readFileSync(path.join(dataDir, af), 'utf8')) as { per: number; lines: number[][]; names: unknown[][] };
      if (!(A.per > 0)) problems.push({ file: af, path: 'per', message: 'not a positive number', value: A.per });
      if (!A.lines.length) problems.push({ file: af, path: 'lines', message: 'no lines' });
      A.lines.forEach((l, i) => {
        if (l.length < 4 || l.length % 2) { problems.push({ file: af, path: `lines[${i}]`, message: 'a line needs two points' }); return; }
        let x = 0, y = 0;
        for (let k = 0; k < l.length; k += 2) { x += l[k]!; y += l[k + 1]!; if (!inRange(x / A.per, y / A.per)) { problems.push({ file: af, path: `lines[${i}]`, message: 'coordinates out of range' }); break; } }
      });
      if (A.names.length !== n) problems.push({ file: af, path: 'names', message: 'not the number of provinces the list gives', value: A.names.length });
      // the areas: a code per name, each once; rings of edges that exist and close
      const rf = `geo/admin1/areas/${iso}.json`;
      if (!fs.existsSync(path.join(dataDir, rf))) problems.push({ file: rf, path: '', message: 'no areas file for this state' });
      else {
        const Ar = JSON.parse(fs.readFileSync(path.join(dataDir, rf), 'utf8')) as { ids: string[]; outer: number[][]; rings: number[][][] };
        if (Ar.ids.length !== n || new Set(Ar.ids).size !== n || Ar.rings.length !== n) problems.push({ file: rf, path: 'ids', message: 'not one code and one list of rings per province' });
        const ends = (l: number[]) => { let x = 0, y = 0; for (let k = 0; k < l.length; k += 2) { x += l[k]!; y += l[k + 1]!; } return [`${l[0]},${l[1]}`, `${x},${y}`] as const; };
        const all = [...A.lines, ...Ar.outer].map(ends);
        Ar.rings.forEach((u, i) => u.forEach((r, j) => {
          const es = r.map((e) => { const m = e < 0 ? -1 - e : e, p = all[m]; return p ? (e < 0 ? [p[1], p[0]] as const : p) : null; });
          if (!es.length || es.some((e) => !e) || es.some((e, k) => e![1] !== es[(k + 1) % es.length]![0])) problems.push({ file: rf, path: `rings[${i}][${j}]`, message: 'an edge that does not exist, or a ring that does not close' });
        }));
      }
      A.names.forEach(([ar, en, lon, lat], i) => {
        if (typeof ar !== 'string' || typeof en !== 'string' || !en) problems.push({ file: af, path: `names[${i}]`, message: 'no name' });
        if (!inRange(lon, lat)) problems.push({ file: af, path: `names[${i}]`, message: 'coordinates out of range', value: [lon, lat] });
      });
    }
  }
  const citiesFile = path.join(dataDir, 'geo', 'cities.json');
  if (fs.existsSync(citiesFile)) {
    const cf = 'geo/cities.json';
    let prev = Infinity;
    (JSON.parse(fs.readFileSync(citiesFile, 'utf8')) as unknown[][]).forEach(([en, ar, lon, lat, pop, rank, cap], i) => {
      const at = `[${i}]`;
      if (typeof en !== 'string' || !en) problems.push({ file: cf, path: `${at}[0]`, message: 'no name' });
      if (typeof ar !== 'string' || !/[\u0600-\u06ff]/.test(ar)) problems.push({ file: cf, path: `${at}[1]`, message: 'no Arabic name', value: ar });
      if (!inRange(lon, lat)) problems.push({ file: cf, path: at, message: 'coordinates out of range', value: [lon, lat] });
      if (!Number.isInteger(pop) || (pop as number) < 0) problems.push({ file: cf, path: `${at}[4]`, message: 'population not a whole number', value: pop });
      else if ((pop as number) > prev) problems.push({ file: cf, path: `${at}[4]`, message: 'not sorted by population, largest first', value: pop });
      else prev = pop as number;
      if (!Number.isInteger(rank) || (rank as number) < 0 || (rank as number) > 10) problems.push({ file: cf, path: `${at}[5]`, message: 'scale rank outside 0–10', value: rank });
      if (cap !== 0 && cap !== 1) problems.push({ file: cf, path: `${at}[6]`, message: 'capital flag not 0 or 1', value: cap });
    });
  }
  const waterFile = path.join(dataDir, 'geo', 'water.json');
  if (fs.existsSync(waterFile)) {
    const wf = 'geo/water.json';
    const W = JSON.parse(fs.readFileSync(waterFile, 'utf8')) as { seas: unknown[][]; rivers: unknown[][] };
    const named = (at: string, ar: unknown, en: unknown) => {
      if (typeof ar !== 'string' || !/[\u0600-\u06ff]/.test(ar)) problems.push({ file: wf, path: `${at}[0]`, message: 'no Arabic name', value: ar });
      if (typeof en !== 'string' || !en) problems.push({ file: wf, path: `${at}[1]`, message: 'no name' });
    };
    W.seas.forEach(([ar, en, cla, rank, lon, lat], i) => {
      const at = `seas[${i}]`;
      named(at, ar, en);
      if (!['ocean', 'sea', 'gulf', 'bay', 'strait', 'channel', 'sound', 'river'].includes(cla as string)) problems.push({ file: wf, path: `${at}[2]`, message: 'unknown kind of water', value: cla });
      if (!Number.isInteger(rank) || (rank as number) < 0 || (rank as number) > 6) problems.push({ file: wf, path: `${at}[3]`, message: 'scale rank outside 0–6', value: rank });
      if (!inRange(lon, lat)) problems.push({ file: wf, path: at, message: 'coordinates out of range', value: [lon, lat] });
    });
    W.rivers.forEach(([ar, en, rank, places], i) => {
      const at = `rivers[${i}]`;
      named(at, ar, en);
      if (!Number.isInteger(rank) || (rank as number) < 1 || (rank as number) > 6) problems.push({ file: wf, path: `${at}[2]`, message: 'scale rank outside 1–6', value: rank });
      if (!Array.isArray(places) || !places.length) problems.push({ file: wf, path: `${at}[3]`, message: 'no place for the name' });
      else (places as number[][]).forEach((pl, j) => {
        if (pl.length !== 4 || !inRange(pl[0], pl[1]) || !inRange(pl[2], pl[3])) problems.push({ file: wf, path: `${at}[3][${j}]`, message: 'a place is [lon, lat, lon2, lat2] in range', value: pl });
      });
    });
  }
  return [...layout, ...problems];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(import.meta.dirname, '../public/data');
  const strict = process.argv.includes('--strict');
  const problems = checkData(dir, { strict });
  for (const p of problems) console.log(`${p.file} › ${p.path || '(file)'} › ${p.message}${p.value !== undefined ? ` (got ${JSON.stringify(p.value)})` : ''}`);
  console.log(problems.length ? `\n${problems.length} problem(s) in public/data` : `public/data: all checks passed${strict ? ' (strict)' : ''}`);
  // Coverage per collection. Unsourced records are enforced through curated/gaps.json, which may only shrink.
  const files: Record<string, unknown> = {};
  for (const f of fs.readdirSync(path.join(dir, 'curated'), { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.json'))) files[f.replace(/\\/g, '/')] = JSON.parse(fs.readFileSync(path.join(dir, 'curated', f), 'utf8'));
  let open = 0;
  for (const c of coverage(files)) {
    open += c.total - c.sourced;
    console.log(`  ${c.name}: ${c.sourced}/${c.total} sourced, ${c.verified} verified${c.wikipediaOnly ? `, ${c.wikipediaOnly} on Wikipedia alone` : ''}`);
  }
  console.log(open ? `  ${open} record(s) still without a source (listed in curated/gaps.json; --strict fails on them)` : '  every record has a source');
  process.exit(problems.length ? 1 : 0);
}
