// Builds one linked model (DB) from the raw data files. Pure: the input is cloned, never mutated.

import { atlasIso } from './iso';
import { geoArea, geoCentroid, geoDistance } from 'd3';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { RELIGION_FAMILIES, RESOURCE_CLASSES, SEVERITY_RANK } from '../config';
import { normalize, type Lang } from '../i18n/format';
import { CONFLICT_FILES, CONFLICT_TEXT, type Part } from './files';
import { NUCLEAR_UNIT } from '../config';
import { getBorders, successors, unitName } from './borders';
import { getEnergy, pipeAnchor, pipeName, type LngTerminal, type OilField, type Pipeline } from './energy';
import { getPower, type PowerPlant } from './power';
import { getIndustry, type Facility } from './industry';
import { eprName, getGeoEpr } from './geoepr';
import { getUcdp, ucdpTerr } from './ucdp';
import { getMilsites } from './milsites';
import { getPorts } from './ports';
import { getTraffic } from './portwatch';
import { FAMILY_OF, religionShare, resolveReligion } from './religion';
import type { Conflict, ConflictFile, Country, CountryReligion, DB, Disputed, Evidence, DisputedProps, DisputedRecord, Group, IndexRow, Kind, LiveKey, NuclearUnitStatus, Plant, RawData, SearchEntry, Stat } from './types';

const EARTH_R = 6371;
// Files refreshed from a source (live/indicators.json) may spell a code the source's way.
const fix = atlasIso;

// Natural Earth marks these as sovereign, but they are not UN member states (and so not NPT parties by default).
const NOT_UN_MEMBERS = new Set(['SOL', 'CYN', 'TWN', 'KOS', 'ESH', 'PSE', 'ATA']);
/** A sovereign state: the 193 UN members and the Holy See. Natural Earth's types are uneven (Cuba and Kazakhstan are
 *  a "Sovereignty", Israel "Disputed"), so a state is any feature that is its own sovereign, less those above. */
export const isState = (iso3: string, p: { type?: string; admin?: string; sovereignt?: string }) =>
  !NOT_UN_MEMBERS.has(iso3) && (p.type === 'Sovereign country' || p.type === 'Sovereignty' || ((p.type === 'Country' || p.type === 'Disputed') && p.admin === p.sovereignt));

const collection = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });

/** Rewrite every ISO reference in the thematic files to Natural Earth's codes before linking: the first load's files. */
function normalizeConflicts(file: ConflictFile) {
  for (const c of file.conflicts) {
    c.countries = Array.isArray(c.countries) ? c.countries.map(fix) : [];
    for (const e of c.externalPowers ?? []) e.iso3 = fix(e.iso3);
  }
}
function normalizeCore(R: RawData) {
  const arr = (a: string[] | undefined) => (Array.isArray(a) ? a.map(fix) : a);
  for (const k of CONFLICT_FILES) normalizeConflicts(R[k]);
  for (const e of R.timeline.events) e.countries = arr(e.countries);
  R.intel.countries = Object.fromEntries(Object.entries(R.intel.countries).map(([k, v]) => [fix(k), v]));
}
/** The same for the files of the `world` part (data/files.ts), which arrive with the first load or after it. */
function normalizeWorld(R: RawData) {
  const arr = (a: string[] | undefined) => (Array.isArray(a) ? a.map(fix) : a);
  for (const e of R.relations.edges) { e.a = fix(e.a); e.b = fix(e.b); }
  for (const b of R.relations.blocs) b.members = arr(b.members) ?? [];
  R.relations.bilateral = Object.fromEntries(Object.entries(R.relations.bilateral).map(([k, v]) => [k.split('|').map(fix).join('|'), v]));
  for (const f of R.ethnic.features) f.properties.countries = arr(f.properties.countries);
  for (const p of R.choke.points) p.borderStates = arr(p.borderStates);
  for (const e of R.resources.entries) e.iso3 = fix(e.iso3);
  for (const s of R.resources.sites) s.iso3 = fix(s.iso3);
  R.religions.countries = Object.fromEntries(Object.entries(R.religions.countries).map(([k, v]) => [fix(k), v]));
  R.nuclear.countries = Object.fromEntries(Object.entries(R.nuclear.countries).map(([k, v]) => [fix(k), v]));
  for (const z of R.nuclear.zones) z.members = arr(z.members) ?? [];
  R.nuclear.fleet.values = Object.fromEntries(Object.entries(R.nuclear.fleet.values).map(([k, v]) => [fix(k), v]));
  for (const p of R.nuclearPlants.plants) p.iso3 = fix(p.iso3);
  if (R.figureNotes) R.figureNotes.countries = Object.fromEntries(Object.entries(R.figureNotes.countries).map(([k, v]) => [fix(k), v]));
}

/** The files of the `world` part a model cannot be linked without (the others of the part are optional). */
const WORLD_REQUIRED = ['nuclear', 'nuclearPlants', 'military', 'religions', 'ethnic', 'resources', 'relations', 'choke', 'sources'] as const;
/** What stands in for the `world` files until they arrive: the same shapes, with nothing in them. */
const emptyWorld = () => ({
  nuclear: { countries: {}, zones: [], sites: [], warheads: { values: {} }, fleet: { values: {} } },
  nuclearPlants: { plants: [], source: {} },
  military: { values: {} },
  religions: { traditions: [], communities: [], countries: {} },
  ethnic: { features: [], metadata: {} },
  resources: { types: [], entries: [], sites: [] },
  relations: { edgeTypes: [], edgeKinds: {}, blocs: [], edges: [], bilateral: {} },
  choke: { points: [] },
  sources: { datasets: [], references: [] },
}) as unknown as Pick<RawData, (typeof WORLD_REQUIRED)[number]>;

const searchEntry = (kind: Kind, id: string, ar = '', en = '', subAr = '', subEn = ''): SearchEntry =>
  ({ kind, id, ar, en, subAr, subEn, n: normalize(`${ar} ${en} ${id}`) });
const actorEntries = (G: DB['graph']) => G.actors.map((a) => searchEntry('actor', a.id, a.ar, a.en, G.actorTypes.get(a.type)?.ar ?? '', G.actorTypes.get(a.type)?.en ?? ''));

/** The knowledge graph from the raw files. A record's `sources` is its evidence URLs. Without the actors and drivers
 *  files (they load on demand) it holds the links between events only. */
function graphOf(R: RawData): DB['graph'] {
  const urls = <T extends { evidence?: { url: string }[]; sources?: string[] }>(x: T): T => ({ ...x, sources: x.sources ?? [...new Set((x.evidence ?? []).map((e) => e.url))] });
  const byId = (xs: ({ ar: string; en: string; id: string })[] = []) => new Map<string, { ar: string; en: string }>(xs.map((x) => [x.id, x]));
  const A = R.actors, Dr = R.drivers, tl = R.timeline;
  const actors = (A?.actors ?? []).map(urls);
  const links = (A?.links ?? []).map((l) => urls({ ...l, id: `${l.from}>${l.to}>${l.type}` }));
  const drivers = (Dr?.drivers ?? []).map(urls);
  const eventLinks = (tl.links ?? []).map(urls);
  const catOrder = new Map((Dr?.categories ?? []).map((c, i) => [c.id, i]));
  return {
    actorTypes: byId(A?.types), linkTypes: byId(A?.linkTypes), driverCats: Dr?.categories ?? [], eventLinkTypes: byId(tl.linkTypes),
    actors, actorById: new Map(actors.map((a) => [a.id, a])), links, drivers, eventLinks,
    actorsOf: (id) => actors.filter((a) => a.conflictIds.includes(id)),
    linksOf: (id) => links.filter((l) => l.conflictIds.includes(id)),
    driversOf: (id) => drivers.filter((d) => d.conflictId === id).sort((a, b) => (catOrder.get(a.category) ?? 9) - (catOrder.get(b.category) ?? 9)),
    linksFor: (ref) => links.filter((l) => l.from === ref || l.to === ref),
    eventLinksFor: (id) => eventLinks.filter((l) => l.from === id || l.to === id),
  };
}

/**
 * Add an on-demand part to a model that was built without it (data/parts.ts fetches the files). The model is changed
 * in place, so everything that holds it sees the part; the result is the same model build() gives with every file.
 * The files given are linked as they are (their ISO codes are rewritten in place), not cloned.
 */
export function attachPart(db: DB, part: Part, files: Partial<RawData>): void {
  const DB = db.root;
  if (DB.parts.has(part)) return;
  if (part === 'corrections') {
    DB.raw.corrections = files.corrections ?? [];
    DB.corrections = DB.raw.corrections;
  } else if (part === 'graph') {
    if (!files.actors || !files.drivers) throw new Error('attachPart: the graph needs actors and drivers');
    DB.raw.actors = files.actors; DB.raw.drivers = files.drivers;
    // the conflicts' reading text (data/files.ts CONFLICT_TEXT): the whole files take the place of the first load's copy
    for (const k of CONFLICT_FILES) {
      const file = files[k];
      if (!file) throw new Error(`attachPart: the graph needs ${k}`);
      normalizeConflicts(file);
      DB.raw[k] = file;
      for (const c of file.conflicts) {
        const into = DB.conflictById.get(c.id) as unknown as Record<string, unknown> | undefined;
        if (into) for (const f of CONFLICT_TEXT) if (f in c) into[f] = (c as Record<string, unknown>)[f];
      }
    }
  } else {
    for (const k of WORLD_REQUIRED) if (files[k] == null) throw new Error(`attachPart: the world part needs ${k}`);
    normalizeWorld(files as RawData);
    Object.assign(DB.raw, files);
    linkWorld(DB);
  }
  DB.parts.add(part);
  refresh(DB);
}

/**
 * Link the files of the `world` part into the model: the thematic data of every lens but the overview, and each
 * state's share of it. Runs on the empty stand-ins first when the files are not in yet, and again when they arrive.
 */
function linkWorld(DB: DB): void {
  const R = DB.raw;
  const C = (iso: string): Country | undefined => DB.countries.get(iso);
  for (const c of DB.countries.values()) {
    c.figureNotes = R.figureNotes?.countries[c.iso3] ?? {};
    c.military = null; c.religion = null; c.resources = []; c.sites = []; c.blocs = []; c.edges = []; c.pastEdges = []; c.groups = []; c.chokepoints = [];
  }
  for (const c of DB.conflicts) c.chokepoints = [];

  // ---- nuclear: each state's record; NPT membership defaults to "party" for UN member states
  // plants: status and capacity rolled up from their units; the plant takes the most active unit status
  const ORDER = Object.keys(NUCLEAR_UNIT) as NuclearUnitStatus[];
  const plants: Plant[] = R.nuclearPlants.plants.map((p) => {
    const count = Object.fromEntries(ORDER.map((s) => [s, 0])) as Plant['count'];
    const mw = Object.fromEntries(ORDER.map((s) => [s, 0])) as Plant['mw'];
    for (const u of p.units) { count[u.status]++; mw[u.status] += u.mw ?? 0; }
    return { ...p, count, mw, status: ORDER.find((s) => count[s] > 0) ?? 'shutdown' };
  });
  // ---- military expenditure: each state's latest figure
  { const { values, ...meta } = R.military; DB.military = meta; for (const [iso, v] of Object.entries(values)) { const c = C(fix(iso)); if (c) c.military = v; } }
  DB.plantById = new Map(plants.map((p) => [p.id, p]));
  DB.nsiteById = new Map((R.nuclear.sites ?? []).map((s) => [s.id, s]));
  DB.nuclear = { ...R.nuclear, zoneById: new Map(R.nuclear.zones.map((z) => [z.id, z])), plants, plantSource: R.nuclearPlants.source };
  for (const c of DB.countries.values()) {
    const n = R.nuclear.countries[c.iso3] ?? {};
    // "Country" also covers territories (Greenland, Hong Kong): only the sovereign's own feature is a state
    const state = (c.type === 'Sovereign country' || (c.type === 'Country' && c.feature.properties.admin === c.sovereign)) && !NOT_UN_MEMBERS.has(c.iso3);
    c.isState = isState(c.iso3, c.feature.properties);
    c.nuclear = {
      ...n, npt: n.npt ?? (state ? 'party' : undefined), warheads: R.nuclear.warheads.values[c.iso3],
      zones: R.nuclear.zones.filter((z) => z.members.includes(c.iso3)).map((z) => z.id),
      plants: plants.filter((p) => p.iso3 === c.iso3).map((p) => p.id),
    };
    const fl = R.nuclear.fleet.values[c.iso3];
    if (fl) c.nuclear.fleet = { reactors: fl[0], mwe: fl[1], building: fl[2] };
  }

  // ---- religion
  const rel = R.religions;
  const communities = rel.communities ?? [];
  const relCountries: Record<string, CountryReligion> = {};
  for (const [iso, v] of Object.entries(rel.countries)) {
    const c = C(iso); if (!c) continue;
    c.religion = relCountries[iso] = resolveReligion(v);
  }
  // Pew's two years, on each state's record
  const change = rel.change;
  for (const [iso, v] of Object.entries(change?.countries ?? {})) { const r = relCountries[fix(iso)]; if (r) r.change = v; }
  for (const [iso, v] of Object.entries(change?.counts ?? {})) { const r = relCountries[fix(iso)]; if (r) r.changeN = v; }
  DB.religion = {
    traditions: rel.traditions, communities, traditionById: new Map([...rel.traditions, ...communities].map((t) => [t.id, t])),
    families: RELIGION_FAMILIES, familyOf: FAMILY_OF,
    coverageNote: rel.coverageNote, methodNote: rel.methodNote, baseline: rel.baseline, asOf: rel.asOf, countries: relCountries,
    ...(change ? { change: { from: change.from, to: change.to, note: change.note, sources: change.sources, countsNote: change.countsNote, world: change.world } } : {}),
  };

  // ---- ethnic groups (approximate polygons)
  const eth = R.ethnic;
  DB.ethnic = { features: eth.features, meta: eth.metadata, groups: new Map(), families: [] };
  for (const f of eth.features) {
    const p = f.properties;
    let g = DB.ethnic.groups.get(p.groupId);
    if (!g) {
      g = { id: p.groupId, nameAr: p.nameAr, nameEn: p.nameEn, family: p.family, langAr: p.langAr, langEn: p.langEn,
        regionAr: p.regionAr, regionEn: p.regionEn, countries: p.countries ?? [], noteAr: p.noteAr, noteEn: p.noteEn,
        features: [], lon: 0, lat: 0 } satisfies Group;
      DB.ethnic.groups.set(p.groupId, g);
    }
    g.features.push(f);
  }
  for (const g of DB.ethnic.groups.values()) {
    [g.lon, g.lat] = geoCentroid(collection(g.features));
    for (const iso of g.countries) C(iso)?.groups.push(g.id);
  }
  DB.ethnic.families = [...new Set(eth.features.map((f) => f.properties.family))];

  // ---- resources
  const res = R.resources;
  DB.resources = {
    types: res.types, typeById: new Map(res.types.map((t) => [t.id, t])), classes: RESOURCE_CLASSES,
    classOf: Object.fromEntries(RESOURCE_CLASSES.flatMap((k) => k.members.map((m) => [m, k.id]))),
    entries: res.entries, sites: res.sites, note: res.note, coverageNote: res.coverageNote,
  };
  DB.siteById = new Map(res.sites.map((s) => [s.id, s]));
  for (const e of res.entries) C(e.iso3)?.resources.push(e);
  for (const s of res.sites) C(s.iso3)?.sites.push(s.id);

  // ---- source classes (the relations below read them)
  const classById = new Map((R.sourceClasses?.classes ?? []).map((c) => [c.id, c]));
  const classDomains = R.sourceClasses?.domains ?? {};
  DB.sourceClass = (url) => {
    let h: string;
    try { h = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return null; }
    while (h && h.includes('.')) {
      const c = classDomains[h];
      if (c) return classById.get(c) ?? null;
      h = h.slice(h.indexOf('.') + 1);
    }
    return null;
  };

  // ---- relations: blocs + typed edges + bilateral notes
  const R2 = R.relations;
  DB.relations = {
    edgeTypes: R2.edgeTypes, edgeTypeById: new Map(R2.edgeTypes.map((e) => [e.id, e])), edgeKinds: R2.edgeKinds,
    blocs: R2.blocs.filter((b) => !b.validTo), blocById: new Map(R2.blocs.map((b) => [b.id, b])),
    edges: [], pastEdges: [], allEdges: [], pastBlocs: R2.blocs.filter((b) => !!b.validTo), allBlocs: R2.blocs,
    bilateral: R2.bilateral, weights: R2.weights, confidenceNote: R2.confidenceNote,
  };
  // a tie's evidence is its sources, each with its class; ended ties (validTo) are kept apart from today's network
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  DB.relations.allEdges = R2.edges.map((e, i) => ({
    ...e, id: 'e' + i,
    evidence: (e as { evidence?: Evidence[] }).evidence ?? (e.sources ?? []).flatMap((url) => { const c = DB.sourceClass(url); return c ? [{ url, publisher: host(url), published: null, class: c.id as Evidence['class'] }] : []; }),
  }));
  DB.relations.edges = DB.relations.allEdges.filter((e) => !e.validTo);
  DB.relations.pastEdges = DB.relations.allEdges.filter((e) => !!e.validTo);
  DB.bilateralFor = (a, b) => R2.bilateral[`${fix(a)}|${fix(b)}`] ?? R2.bilateral[`${fix(b)}|${fix(a)}`] ?? null;
  DB.edgesBetween = (a, b) => DB.relations.edges.filter((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
  for (const e of DB.relations.edges) { C(e.a)?.edges.push(e.id); C(e.b)?.edges.push(e.id); }
  for (const e of DB.relations.pastEdges) { C(e.a)?.pastEdges.push(e.id); C(e.b)?.pastEdges.push(e.id); }
  DB.edgeById = new Map(DB.relations.allEdges.map((e) => [e.id, e]));
  for (const b of DB.relations.blocs) for (const iso of b.members) { const c = C(iso); if (c && !c.blocs.includes(b.id)) c.blocs.push(b.id); }
  // relations.blocs member lists are canonical; intel bloc ids only add blocs that list doesn't define
  for (const c of DB.countries.values()) for (const b of c.intel?.blocs ?? []) if (!DB.relations.blocById.has(b) && !c.blocs.includes(b)) c.blocs.push(b);

  // ---- chokepoints
  DB.chokepoints = R.choke.points;
  DB.chokeNote = R.choke.note;
  DB.chokeById = new Map(DB.chokepoints.map((p) => [p.id, p]));
  for (const p of DB.chokepoints) {
    for (const iso of p.borderStates ?? []) C(iso)?.chokepoints.push(p.id);
    for (const cid of p.conflictIds ?? []) DB.conflictById.get(cid)?.chokepoints.push(p.id);
  }

  // ---- sources
  DB.sources = R.sources;
  DB.datasetById = new Map(R.sources.datasets.map((d) => [d.id, d]));
  const liveSet = DB.datasetById.get('wb-indicators');
  if (liveSet && DB.live?.retrieved) liveSet.lastRetrieved = DB.live.retrieved;
  DB.referenceById = new Map(R.sources.references.map((r) => [r.id, r]));
}

/** What is worked out from more than one part, again whenever a part arrives: the graph, the search index, the counts. */
function refresh(DB: DB): void {
  // ---- knowledge graph: actors, their links, drivers, links between events
  DB.graph = graphOf(DB.raw);

  // ---- search index
  const S: SearchEntry[] = [];
  const push = (...a: Parameters<typeof searchEntry>) => S.push(searchEntry(...a));
  for (const c of DB.countries.values()) push('country', c.iso3, c.nameAr, c.nameEn, c.subregion, c.subregion);
  for (const c of DB.conflicts as Conflict[]) push('conflict', c.id, c.name.ar, c.name.en, c.regionName.ar, c.regionName.en);
  for (const g of DB.ethnic.groups.values()) push('group', g.id, g.nameAr, g.nameEn, g.regionAr, g.regionEn);
  for (const t of [...DB.religion.traditions, ...DB.religion.communities]) push('religion', t.id, t.ar, t.en);
  for (const p of DB.chokepoints) push('choke', p.id, p.ar, p.en);
  for (const d of DB.disputed) push('disputed', d.id, d.nameAr, d.nameEn, d.admin ?? '', d.admin ?? '');
  for (const e of DB.timeline.events) push('event', e.id, e.ar, e.en, e.date, e.date);
  for (const b of DB.relations.blocs) push('bloc', b.id, b.ar, b.en);
  S.push(...actorEntries(DB.graph));
  for (const s of DB.resources.sites) push('site', s.id, s.ar, s.en);
  for (const p of DB.nuclear.plants) push('plant', p.id, p.ar, p.en);
  for (const s of DB.raw.nuclear.sites ?? []) push('nsite', s.id, s.ar, s.en);
  DB.searchIndex = S;

  DB.stats = {
    countries: DB.countries.size,
    conflicts: DB.conflicts.length,
    groups: DB.ethnic.groups.size,
    religionCountries: Object.keys(DB.religion.countries).length,
    edges: DB.relations.edges.length,
    blocs: DB.relations.blocs.length,
    events: DB.timeline.events.length,
    chokepoints: DB.chokepoints.length,
    sites: DB.resources.sites.length,
    disputed: DB.disputed.length,
  };
}

export function build(input: RawData): DB {
  const R = structuredClone(input);
  const whole = WORLD_REQUIRED.every((k) => R[k] != null);
  normalizeCore(R);
  if (whole) normalizeWorld(R); else Object.assign(R, emptyWorld());
  const DB = { raw: R, corrections: R.corrections ?? [], parts: new Set<Part>() } as DB;
  DB.root = DB;
  if (R.corrections) DB.parts.add('corrections');
  if (R.actors && R.drivers && !CONFLICT_FILES.some((k) => R[k].core)) DB.parts.add('graph');
  if (whole) DB.parts.add('world');
  DB.live = R.live && R.live.retrieved && R.live.values ? R.live : null;

  // ---- countries (Natural Earth admin-0 + index)
  const idx = new Map(R.index.map((r) => [r.iso3, r]));
  DB.features = R.countries.features;
  DB.countries = new Map();
  for (const f of DB.features) {
    const p = f.properties;
    const r: Partial<IndexRow> = idx.get(p.iso3) ?? {};
    DB.countries.set(p.iso3, {
      iso3: p.iso3, iso2: p.iso_a2_eh, nameAr: p.name_ar || r.nameAr, nameEn: p.name_en || r.name, nameLong: p.name_long,
      type: p.type, sovereign: p.sovereignt, continent: p.continent, subregion: p.subregion, regionWb: p.region_wb,
      pop: p.pop_est, popYear: p.pop_year, gdp: p.gdp_md, gdpYear: p.gdp_year, income: p.income_grp, economy: p.economy,
      lon: r.lon ?? p.label_x, lat: r.lat ?? p.label_y, wikidata: p.wikidataid,
      areaKm2: geoArea(f) * EARTH_R * EARTH_R,
      feature: f, gdpPerCap: null, density: null, stats: {}, figureNotes: {}, nuclear: { zones: [], plants: [] }, military: null,
      intel: null, religion: null, resources: [], sites: [], conflicts: [], external: [], blocs: [], edges: [], pastEdges: [],
      events: [], groups: [], chokepoints: [], neighbors: [], disputed: [], claims: [],
    });
  }
  // Figures: the weekly open-data refresh where it has a value, Natural Earth's baseline otherwise.
  for (const c of DB.countries.values()) {
    const st = c.stats;
    const ne: Partial<Record<LiveKey, Stat>> = {
      pop: c.pop ? { v: c.pop, y: c.popYear, src: 'ne' } : undefined,
      gdp: c.gdp ? { v: c.gdp * 1e6, y: c.gdpYear, src: 'ne' } : undefined,
    };
    if (ne.pop && ne.gdp) ne.gdpPc = { v: ne.gdp.v / ne.pop.v, y: ne.gdp.y, src: 'ne' };
    Object.assign(st, Object.fromEntries(Object.entries(ne).filter(([, x]) => x)));
    const live = DB.live?.values[c.iso3];
    if (live) for (const [k, x] of Object.entries(live) as [LiveKey, [number, number]][]) st[k] = { v: x[0], y: x[1], src: 'live' };
    // per person: the live series, else derived from live GDP and population, else Natural Earth's (never a mix)
    if (st.gdpPc?.src !== 'live' && st.gdp?.src === 'live' && st.pop?.src === 'live') st.gdpPc = { v: st.gdp.v / st.pop.v, y: st.gdp.y, src: 'live' };
    c.pop = st.pop?.v; c.popYear = st.pop?.y;
    c.gdp = st.gdp ? st.gdp.v / 1e6 : undefined; c.gdpYear = st.gdp?.y;
    c.gdpPerCap = st.gdpPc?.v ?? null;
    c.density = c.pop && c.areaKm2 > 1 ? c.pop / c.areaKm2 : null;
  }
  const C = (iso: string): Country | undefined => DB.countries.get(iso);

  DB.boundaries = R.boundaries.features;
  // Natural Earth's disputed areas, each with the atlas's own record where it has one (its names, its state today, who
  // holds it and who disputes it, sources); then the areas the atlas adds, drawn from their own shapes or at a point.
  const recs = R.disputedRec?.areas ?? [];
  const shapes = new Map((R.disputedExtra?.features ?? []).map((f) => [f.properties.id, f.geometry]));
  const brkOf = (p: DisputedProps) => String(p.brk_name || p.name_en || '').replace(/\uFEFF/g, '').trim();
  const recOf = (p: DisputedProps) => recs.find((r) => r.ne === brkOf(p) && (!r.neAdmin || r.neAdmin === p.admin));
  const featureOf = (r: DisputedRecord | undefined, f?: Feature<Geometry, DisputedProps>): Feature<Geometry, DisputedProps> | null => {
    const g = (r?.shape && shapes.get(r.shape)) || f?.geometry || (r?.coords ? { type: 'Point' as const, coordinates: r.coords } : null);
    return g ? { type: 'Feature', geometry: g, properties: f?.properties ?? {} } : null;
  };
  DB.disputed = R.disputed.features.map((f, i): Disputed => {
    const p = f.properties, brk = brkOf(p), rec = recOf(p);
    return {
      id: String(i), nameAr: rec?.ar || p.name_ar || brk, nameEn: rec?.en || brk, admin: p.admin, sovereign: p.sovereignt,
      claimant: p.claimant, note: p.note_brk, subregion: p.subregion, lon: p.label_x, lat: p.label_y, feature: featureOf(rec, f)!, rec,
      pov: R.disputedPov?.areas[i],
    };
  });
  for (const r of recs) {
    if (r.ne) continue;
    const feature = featureOf(r);
    if (!feature) continue;
    const [lon, lat] = r.coords ?? geoCentroid(feature);
    DB.disputed.push({ id: r.id, nameAr: r.ar, nameEn: r.en, subregion: C(r.control?.[0] ?? '')?.subregion, lon, lat, feature, rec: r });
  }
  // a state's file lists the areas it holds (by the atlas's record, else by Natural Earth's administrator) and those it
  // is a party to without holding them
  for (const d of DB.disputed) {
    const holders = d.rec?.control ?? [[...DB.countries.values()].find((c) => c.nameEn === d.admin || c.sovereign === d.admin)?.iso3];
    for (const iso of holders) if (iso) C(iso)?.disputed.push(d.id);
    for (const iso of d.rec?.parties ?? []) if (!holders.includes(iso)) C(iso)?.claims.push(d.id);
  }
  DB.disputedById = new Map(DB.disputed.map((d) => [d.id, d]));

  // ---- conflicts (5 regional files)
  DB.conflicts = [];
  for (const k of CONFLICT_FILES) {
    const file = R[k];
    for (const c of file.conflicts) {
      DB.conflicts.push({ ...c, region: file.region, regionName: file.regionName, startYear: parseInt(c.started ?? '', 10) || null,
        rank: SEVERITY_RANK[c.severity] || 0, events: [], chokepoints: [], disputed: [] });
    }
  }
  DB.conflicts.sort((a, b) => b.rank - a.rank);
  DB.conflictById = new Map(DB.conflicts.map((c) => [c.id, c]));
  for (const d of DB.disputed) for (const id of d.rec?.conflictIds ?? []) DB.conflictById.get(id)?.disputed.push(d.id);
  DB.conflictsAsOf = R.cMideast.statusAsOf;
  for (const c of DB.conflicts) {
    for (const iso of c.countries ?? []) C(iso)?.conflicts.push(c.id);
    for (const e of c.externalPowers ?? []) C(e.iso3)?.external.push(c.id);
  }

  // ---- country intel
  for (const [iso, v] of Object.entries(R.intel.countries)) { const c = C(iso); if (c) c.intel = v; }
  DB.intelNote = R.intel.note;

  // ---- timeline
  const tl = R.timeline;
  DB.timeline = {
    range: tl.range, categories: tl.categories, catById: new Map(tl.categories.map((c) => [c.id, c])),
    boundaryLimitation: tl.boundaryLimitation,
    events: tl.events.map((e) => ({ ...e, year: parseInt(String(e.date).slice(0, 4), 10) })).sort((a, b) => String(a.date).localeCompare(String(b.date))),
  };
  DB.eventById = new Map(DB.timeline.events.map((e) => [e.id, e]));
  for (const e of DB.timeline.events) {
    for (const iso of e.countries ?? []) C(iso)?.events.push(e.id);
    for (const cid of e.conflictIds ?? []) DB.conflictById.get(cid)?.events.push(e.id);
  }

  // ---- neighbours: nearest label points inside the same subregion (proximity, not an official border list)
  const all = [...DB.countries.values()].filter((c) => c.lon != null && c.lat != null);
  for (const c of all) {
    const pool = all.filter((o) => o !== c && o.subregion === c.subregion);
    c.neighbors = pool
      .map((o) => [o.iso3, geoDistance([c.lon!, c.lat!], [o.lon!, o.lat!])] as const)
      .sort((a, b) => a[1] - b[1]).slice(0, 6).map(([iso]) => iso);
  }

  linkWorld(DB);

  // ---- lookups
  DB.get = (kind, id) => {
    switch (kind) {
      case 'country': return DB.countries.get(id);
      case 'conflict': return DB.conflictById.get(id);
      case 'group': return DB.ethnic.groups.get(id);
      case 'religion': return DB.religion.traditionById.get(id);
      case 'choke': return DB.chokeById.get(id);
      case 'disputed': return DB.disputedById.get(id);
      case 'event': return DB.eventById.get(id);
      case 'bloc': return DB.relations.blocById.get(id);
      case 'actor': return DB.graph.actorById.get(id);
      case 'site': return DB.siteById.get(id);
      case 'plant': return DB.plantById.get(id);
      case 'border': return getBorders()?.byId.get(id);
      case 'pipeline': return getEnergy()?.byId.get(id);
      case 'lng': return getEnergy()?.lngById.get(id);
      case 'field': return getEnergy()?.fieldById.get(id);
      case 'station': return getPower()?.byId.get(id);
      case 'facility': return getIndustry()?.byId.get(id);
      case 'epr': return getGeoEpr()?.byId.get(id);
      case 'ucdp': return getUcdp()?.byId.get(id);
      case 'milsite': return getMilsites()?.byId.get(id);
      case 'port': return getPorts()?.byId.get(id);
      case 'pwport': return getTraffic()?.byId.get(id);
      case 'nsite': return DB.nsiteById.get(id);
      default: return undefined;
    }
  };
  DB.exists = (kind, id) => !!DB.get(kind, id);
  DB.isUnverified = (kind, id) => {
    if (kind === 'country') return DB.countries.get(id)?.intel?.verified === false;
    const x = DB.get(kind, id) as { verified?: boolean } | undefined;
    return x?.verified === false;
  };
  /** Countries a selection touches (for map emphasis and fly-to bounds). */
  DB.countriesOf = (kind, id) => {
    const x = DB.get(kind, id) as Record<string, unknown> | undefined;
    if (!x) return [];
    switch (kind) {
      case 'country': return [id];
      case 'conflict': return (x.countries as string[] | undefined) ?? [];
      case 'group': return x.countries as string[];
      case 'religion': return Object.entries(DB.religion.countries).filter(([, v]) => (religionShare(v, id) ?? 0) >= 5).map(([iso]) => iso);
      case 'choke': return (x.borderStates as string[] | undefined) ?? [];
      case 'disputed': return [];
      case 'event': return (x.countries as string[] | undefined) ?? [];
      case 'bloc': return x.members as string[];
      case 'actor': return x.countries as string[];
      case 'ucdp': return [x.iso as string];
      case 'milsite': return x.iso3 ? [x.iso3 as string] : [];
      case 'port': return x.iso3 ? [x.iso3 as string] : [];
      case 'pwport': return DB.countries.has(x.iso3 as string) ? [x.iso3 as string] : [];
      case 'site': return [x.iso3 as string];
      case 'plant': return [x.iso3 as string];
      case 'border': { const u = getBorders()?.byId.get(id); return u ? successors(u, DB) : []; }
      case 'pipeline': return (x as unknown as Pipeline).countries;
      case 'lng': { const t = x as unknown as LngTerminal; return t.iso3 ? [t.iso3] : []; }
      case 'field': return (x as unknown as OilField).countries;
      case 'station': { const p = x as unknown as PowerPlant; return p.iso3 ? [p.iso3] : []; }
      case 'facility': { const f = x as unknown as Facility; return f.c ? [f.c] : []; }
      case 'nsite': return [x.iso3 as string];
      default: return [];
    }
  };
  /** [lon, lat] anchor of a selection. */
  DB.anchorOf = (kind, id) => {
    if (kind === 'border') { const u = getBorders()?.byId.get(id); return u ? u.capLL : null; }
    if (kind === 'pipeline') { const p = getEnergy()?.byId.get(id); return p ? pipeAnchor(p) : null; }
    const x = DB.get(kind, id) as { coords?: [number, number]; lon?: number; lat?: number } | undefined;
    if (!x) return null;
    if (x.coords) return x.coords;
    if (x.lon != null && x.lat != null) return [x.lon, x.lat];
    const isos = DB.countriesOf(kind, id).map(C).filter((c): c is Country => !!c);
    if (!isos.length) return null;
    return geoCentroid(collection(isos.map((c) => c.feature)));
  };
  DB.nameOf = (kind: Kind, id: string, lang: Lang) => {
    if (kind === 'border') { const B = getBorders(), u = B?.byId.get(id); return B && u ? unitName(B, u, lang) : id; }
    if (kind === 'pipeline') { const E = getEnergy(), p = E?.byId.get(id); return E && p ? pipeName(E, p, lang) : id; }
    if (kind === 'lng') return getEnergy()?.lngById.get(id)?.name ?? id;
    if (kind === 'field') { const f = getEnergy()?.fieldById.get(id); return f ? (lang === 'ar' && f.nameAr) || f.name : id; }
    if (kind === 'facility') { const f = getIndustry()?.byId.get(id); return f ? (lang === 'ar' && f.ar) || f.n : id; }
    if (kind === 'epr') { const e = getGeoEpr()?.byId.get(id); return e ? eprName(DB, e, lang) : id; }
    if (kind === 'milsite') return getMilsites()?.byId.get(id)?.name ?? id;
    if (kind === 'port') return getPorts()?.byId.get(id)?.name ?? id;
    if (kind === 'pwport') return getTraffic()?.byId.get(id)?.name ?? id;
    // a territory's name with its state: several states have a conflict over a territory of the same name
    if (kind === 'ucdp') { const U = getUcdp(), c = U?.byId.get(id); return U && c ? `${ucdpTerr(U, c, lang)} (${DB.nameOf('country', c.iso, lang)})` : id; }
    if (kind === 'station') { const p = getPower()?.byId.get(id); return p ? (lang === 'ar' && p.nameAr) || p.name : id; }
    const x = DB.get(kind, id) as Record<string, unknown> | undefined;
    if (!x) return id;
    const ar = lang === 'ar';
    if (x.nameAr) return String(ar ? x.nameAr : x.nameEn);
    const name = x.name as { ar?: string; en?: string } | undefined;
    if (name && typeof name === 'object') return (ar ? name.ar : name.en) ?? id;
    return String((ar ? x.ar : x.en) ?? id);
  };

  DB.search = (q, limit = 30) => {
    const n = normalize(q);
    if (!n) return [];
    const out: [SearchEntry, number][] = [];
    for (const e of DB.searchIndex) {
      const i = e.n.indexOf(n);
      if (i < 0) continue;
      const wordStart = i === 0 || e.n[i - 1] === ' ';
      out.push([e, (i === 0 ? 0 : wordStart ? 1 : 2) + (e.kind === 'country' ? 0 : 0.5)]);
    }
    return out.sort((a, b) => a[1] - b[1]).slice(0, limit).map(([e]) => e);
  };


  refresh(DB);
  return DB;
}
