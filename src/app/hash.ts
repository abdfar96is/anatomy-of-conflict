// Share links: one plain token in the URL hash, e.g. #country-SAU, #conflict-sudan, #lens-religion,
// #view-network, #compare-SAU-IRN, #tour-energy. Same tokens as v2, so old links keep working. A lens with views of
// its own adds the view after a slash: #lens-religion/share/hindu, #lens-religion/branches/islam, #lens-religion/sect,
// #lens-religion/change/christianity; #lens-powers/align, #lens-powers/spend/gdp, #lens-powers/bloc/nato/sco/w4.
//
// Whatever else differs from the defaults follows a question mark, so the link restores the whole state:
// #country-IRN?l=powers&y=1980&t=1&ly=conflicts,-labels&relTypes=alliance,military. `l` is the lens, `v` an open view,
// `s` a selection the token does not name, `y` the year, `t=1` the map following that year, `ly` the layers switched
// from their default (a minus turns one off), and each other name is a filter of the store (the network's
// `netScope`, the path explorer's two ends `pathFrom` and `pathTo`, and the dossier's shared panel `dzPanel` with the
// category `whyTab` of "Why here?", are filters too). A link with a question
// mark sets everything it does not mention back to its default (the Historical borders' year to the link's year, when
// the map follows one); one without it is an old link and changes only what
// its token names.

import { PORT_CARGO } from '../data/ports';
import { PW_SHIPS } from '../data/portwatch';
import { BLOC_CATS } from '../data/memberships';
import { DISP_MEASURES } from '../data/displacement';
import { VIOL_MEASURES, VIOL_TYPES } from '../data/violence';
import { MINERAL_IDS, MIN_MEASURES } from '../data/minerals';
import { SAN_LISTS } from '../data/sanctions';
import { FOOD_MEASURES } from '../data/food';
import { AID_MEASURES } from '../data/aid';
import { PEACE_MEASURES } from '../data/peace';
import { DIS_TYPES } from '../data/disasters';
import { PETRO_MEASURES } from '../data/petro';
import { KINDS, LENSES, RELIGION_FAMILIES, RESOURCE_CLASSES, VIEWS, type LensId, type ViewId } from '../config';
import { SHARE_OPTIONS, familyOfShare, shareId } from '../data/religion';
import { parseRef, refTarget } from '../data/entities';
import type { Part } from '../data/files';
import { loadPart } from '../data/parts';
import type { DB, Kind } from '../data/types';
import { emit } from './events';
import { atlas, bordersYearFor, initialState, sameValue, useAtlas, type AtlasState, type Layers } from './store';

export type ParsedHash = { patch?: Partial<AtlasState>; fly?: { kind: Kind; id: string }; tour?: string; tourStep?: number };

/** The tour's link: `energy` at its first stop, `energy-3` at its third. */
export const tourToken = (tour: { id: string; step: number }): string => (tour.step > 0 ? `${tour.id}-${tour.step + 1}` : tour.id);
/** Read a tour link's name: a trailing number is the stop (counted from 1). */
export function parseTourToken(rest: string): { id: string; step: number } | null {
  if (!rest) return null;
  const m = /^(.+)-(\d{1,3})$/.exec(rest);
  return m ? { id: m[1]!, step: Math.max(0, Number(m[2]) - 1) } : { id: rest, step: 0 };
}

/** The token before the question mark: the one thing the link is about. */
function headToken(s: AtlasState): string {
  if (s.tour) return `tour-${tourToken(s.tour)}`;
  if (s.view === 'compare' && s.compare[0] && s.compare[1]) return `compare-${s.compare[0]}-${s.compare[1]}`;
  if (s.selection) return `${s.selection.kind}-${s.selection.id}`;
  if (s.view) return `view-${s.view}`;
  return `lens-${s.lens}${lensView(s)}`;
}

/** The link for a state: its token, then every part of the state the token leaves at another value than it implies. */
export function hashToken(s: AtlasState, db?: DB): string {
  const head = headToken(s);
  if (s.tour) return head;
  const base = implied(s);
  const out: string[] = [];
  if (s.lens !== base.lens) out.push(`l=${s.lens}`);
  if (s.view !== base.view && s.view) out.push(`v=${s.view}`);
  if (s.selection && !sameValue(s.selection, base.selection)) out.push(`s=${s.selection.kind}-${s.selection.id}`);
  if (s.year !== base.year) out.push(`y=${s.year}`);
  if (s.yearFilter) out.push('t=1');
  const ly = (Object.keys(base.layers) as (keyof Layers)[]).filter((k) => s.layers[k] !== base.layers[k]).map((k) => (s.layers[k] ? k : `-${k}`));
  if (ly.length) out.push(`ly=${ly.join(',')}`);
  for (const k of Object.keys(SPEC) as (keyof Filters)[]) {
    const v = s.filters[k];
    // every timeline category shown is the default, whether the set is filled in yet or not
    if (k === 'timelineCats' && (v == null || (db && sameValue(v, new Set(db.timeline.categories.map((c) => c.id)))))) continue;
    // a choice kept for a religion view that is not the one shown changes nothing on screen: the link leaves it out
    if ((k === 'religionTradition' && s.filters.religionMode !== 'share' && s.filters.religionMode !== 'change') || (k === 'religionMeasure' && s.filters.religionMode !== 'share')) continue;
    // the dossier's shared panels belong to a selection, and the category to "Why here?": otherwise they show nowhere
    if ((k === 'dzPanel' || k === 'whyTab') && !s.selection) continue;
    if (k === 'whyTab' && s.filters.dzPanel !== 'why') continue;
    // with the atlas following a year, the Historical borders are on that year too unless the link says otherwise
    if (k === 'bordersYear' && s.yearFilter) { if (v !== bordersYearFor(s.year)) out.push(`${k}=${write(v)}`); continue; }
    if (!sameValue(v, base.filters[k])) out.push(`${k}=${write(v)}`);
  }
  return out.length ? `${head}?${out.join('&')}` : head;
}

type Whole = Pick<AtlasState, 'lens' | 'view' | 'selection' | 'year' | 'yearFilter' | 'layers' | 'filters'>;
/** The lens a selection of these kinds brings with it (their data loads with that lens). */
const HEAD_LENS: Partial<Record<Kind, LensId>> = { border: 'borders', pipeline: 'pipelines', lng: 'pipelines', field: 'pipelines', station: 'industry', facility: 'industry', epr: 'ethnic', ucdp: 'territory', milsite: 'milsites', port: 'ports', pwport: 'ports' };
/** The state a link's token alone stands for: the defaults, and what the token names. `s` supplies the token. */
function implied(s: AtlasState): Whole {
  const d = initialState();
  const base: Whole = { lens: d.lens, view: null, selection: null, year: d.year, yearFilter: false, layers: d.layers, filters: d.filters };
  if (s.view === 'compare' && s.compare[0] && s.compare[1]) return { ...base, view: 'compare' };
  // a GeoEPR area is on the map only with the Ethnic lens showing GeoEPR
  if (s.selection?.kind === 'epr') return { ...base, selection: s.selection, lens: 'ethnic', filters: { ...base.filters, ethnicSource: 'geoepr' } };
  // a PortWatch port is on the map only with the Ports lens showing ship traffic
  if (s.selection?.kind === 'pwport') return { ...base, selection: s.selection, lens: 'ports', filters: { ...base.filters, portView: 'traffic' } };
  if (s.selection) return { ...base, selection: s.selection, lens: HEAD_LENS[s.selection.kind] ?? base.lens };
  if (s.view) return { ...base, view: s.view };
  // a lens token carries the lens's own view: what its suffix says is implied, the rest of the filters are not
  const suffix = lensView(s).split('/').slice(1);
  return { ...base, lens: s.lens, filters: { ...base.filters, ...parseLensView(s.lens, suffix, () => true) } };
}

// ---- the filters as link parameters
type Spec =
  | { set: readonly string[] | ((db: DB) => string[]) }
  | { one: readonly string[] | ((v: string, db: DB) => boolean); nullable?: true }
  | { bool: true }
  | { int: [number, number] };
/** An end of the path explorer: a state, an actor or a bloc the atlas knows. */
const pathEnd = (v: string, db: DB) => { const r = parseRef(v); return !!r && (r.kind === 'state' || r.kind === 'actor' || r.kind === 'bloc') && !!refTarget(db, v); };
const SAFE_ID = (v: string) => /^[^&=?#\s][^&=?#]{0,79}$/.test(v);
const D = initialState().filters;
const all = (k: keyof Filters) => ({ set: [...(D[k] as Set<string>)] });
const SPEC: Record<keyof Filters, Spec> = {
  severity: all('severity'), relTypes: all('relTypes'), relKinds: all('relKinds'), disputeStatus: all('disputeStatus'),
  pipeFuels: all('pipeFuels'), powerTypes: all('powerTypes'), milsiteClasses: all('milsiteClasses'), portSizes: all('portSizes'), portFacility: { one: [...PORT_CARGO], nullable: true }, portView: { one: ['index', 'traffic', 'containers'] }, portShip: { one: [...PW_SHIPS] }, blocCat: { one: [...BLOC_CATS] }, blocPick: { one: (v) => SAFE_ID(v), nullable: true }, dispMeasure: { one: [...DISP_MEASURES] }, violType: { one: [...VIOL_TYPES] }, violMeasure: { one: [...VIOL_MEASURES] }, sanList: { one: [...SAN_LISTS] }, foodMeasure: { one: [...FOOD_MEASURES] }, aidMeasure: { one: [...AID_MEASURES] }, peaceMeasure: { one: [...PEACE_MEASURES] }, disType: { one: [...DIS_TYPES] }, petroMeasure: { one: [...PETRO_MEASURES] }, mineral: { one: [...MINERAL_IDS] }, minMeasure: { one: [...MIN_MEASURES] }, industryLayers: all('industryLayers'),
  timelineCats: { set: (db) => db.timeline.categories.map((c) => c.id) },
  bloc: { one: (v, db) => db.relations.blocById.has(v), nullable: true },
  bloc2: { one: (v, db) => db.relations.blocById.has(v), nullable: true },
  netScope: { one: ['ego', 'full'] }, pathFrom: { one: pathEnd, nullable: true }, pathTo: { one: pathEnd, nullable: true },
  dzPanel: { one: ['cross', 'why'], nullable: true }, whyTab: { one: (v, db) => db.graph.driverCats.some((c) => c.id === v) },
  relWeight: { int: [2, 5] }, relBlocOut: { bool: true },
  powersMode: { one: ['network', 'align'] }, milMeasure: { one: ['usd', 'gdp'] },
  resourceClass: { one: RESOURCE_CLASSES.map((c) => c.id), nullable: true },
  religionMode: { one: ['majority', 'share', 'sect', 'diversity', 'second', 'change', 'communities', 'disagree'] },
  religionBranches: { one: ['', 'islam', 'christianity'] },
  religionTradition: { one: (v) => SHARE_OPTIONS.some((o) => o.id === v) || RELIGION_FAMILIES.some((x) => x.id === v) },
  religionMeasure: { one: ['pct', 'count'] }, religionConflicts: { bool: true },
  religionPick: { one: (v) => v === '' || SAFE_ID(v) },
  overviewMode: { one: ['continent', 'income', 'population', 'gdp'] },
  nuclearMode: { one: ['military', 'civil', 'zones', 'treaties'] }, nuclearTreaty: { one: ['npt', 'ctbt', 'tpnw'] }, nuclearSites: { bool: true },
  disputePov: { one: SAFE_ID, nullable: true },
  bordersYear: { int: [1886, 2019] },
  pipeStatus: { one: ['all', 'operating', 'construction'] }, pipeLng: { bool: true }, pipeFields: { bool: true }, pipeHalted: { bool: true }, pipeStrategic: { bool: true },
  powerStatus: { one: ['all', 'operating', 'construction'] }, powerHalted: { bool: true },
  industryMode: { one: ['power', 'industry'] }, powerSummary: { one: ['off', 'total', 'renew', 'coal', 'con'] },
  ownerFocus: { one: SAFE_ID, nullable: true },
  ethnicFamily: { one: SAFE_ID, nullable: true }, ethnicSource: { one: ['atlas', 'geoepr'] },
};
const write = (v: unknown): string => (v instanceof Set ? [...v].join(',') : v == null ? '' : typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
/** A parameter's value for a filter; undefined when the link gives one the filter cannot take. */
function read(spec: Spec, raw: string, db: DB): unknown {
  if ('set' in spec) {
    const of = typeof spec.set === 'function' ? spec.set(db) : spec.set;
    return new Set(raw.split(',').filter((x) => of.includes(x)));
  }
  if ('bool' in spec) return raw === '1' ? true : raw === '0' ? false : undefined;
  if ('int' in spec) { const n = Number(raw); return /^\d+$/.test(raw) && n >= spec.int[0] && n <= spec.int[1] ? n : undefined; }
  if (raw === '' && spec.nullable) return null;
  return (typeof spec.one === 'function' ? spec.one(raw, db) : spec.one.includes(raw)) ? raw : undefined;
}

type Filters = AtlasState['filters'];
/** The lens's own view as a link suffix ('' for its default view). */
function lensView(s: AtlasState): string {
  if (s.lens === 'powers') return powersView(s.filters);
  if (s.lens === 'defense') return s.filters.milMeasure === 'gdp' ? '/gdp' : '';
  if (s.lens !== 'religion') return '';
  const f = s.filters;
  if (f.religionMode === 'share') return `/share/${shareId(f.religionTradition)}${f.religionMeasure === 'count' ? '/count' : ''}`;
  if (f.religionMode === 'majority') return f.religionBranches ? `/branches/${f.religionBranches}` : '';
  if (f.religionMode === 'change') return `/change/${familyOfShare(shareId(f.religionTradition))}`;
  return `/${f.religionMode}`;
}
/** The powers map's view: its mode, or in the network the bloc picked, the one compared and the weakest tie drawn. */
function powersView(f: Filters): string {
  if (f.powersMode === 'align') return '/align';
  return `${f.bloc ? `/bloc/${f.bloc}${f.bloc2 ? `/${f.bloc2}` : ''}` : ''}${f.relWeight > 2 ? `/w${f.relWeight}` : ''}`;
}
function parsePowersView(parts: string[], has0: (id: string) => boolean): Partial<Filters> {
  const out: Partial<Filters> = { powersMode: 'network', milMeasure: 'usd', bloc: null, bloc2: null, relWeight: 2 };
  if (parts[0] === 'align' && parts.length === 1) return { ...out, powersMode: 'align' };
  const rest = [...parts], w = /^w([3-5])$/.exec(rest.at(-1) ?? '');
  if (w) { out.relWeight = Number(w[1]); rest.pop(); }
  const has = (id?: string) => !!id && has0(id);
  if (rest[0] === 'bloc' && has(rest[1])) { out.bloc = rest[1]!; if (has(rest[2]) && rest[2] !== rest[1]) out.bloc2 = rest[2]!; }
  return out;
}
/** The filters a link's view suffix sets; an unknown suffix falls back to the lens's default view. */
function parseLensView(lens: LensId, parts: string[], hasBloc: (id: string) => boolean): Partial<Filters> | null {
  if (lens === 'powers') return parsePowersView(parts, hasBloc);
  if (lens === 'defense') return { milMeasure: parts.length === 1 && parts[0] === 'gdp' ? 'gdp' : 'usd' };
  if (lens !== 'religion') return null;
  const [mode, arg, measure] = parts;
  if (mode === 'share' && arg && SHARE_OPTIONS.some((o) => o.id === arg)) return { religionMode: 'share', religionTradition: arg, religionMeasure: measure === 'count' ? 'count' : 'pct' };
  if (mode === 'branches' && (arg === 'islam' || arg === 'christianity')) return { religionMode: 'majority', religionBranches: arg };
  if (mode === 'change' && arg && RELIGION_FAMILIES.some((x) => x.id === arg)) return { religionMode: 'change', religionTradition: arg };
  if ((mode === 'sect' || mode === 'diversity' || mode === 'second' || mode === 'communities' || mode === 'disagree') && !arg) return { religionMode: mode };
  return { religionMode: 'majority', religionBranches: '' };
}

/**
 * Read a link. With parameters it gives the whole state: the defaults, what the token names, then each parameter
 * (one the atlas cannot read is skipped, and that part keeps its default).
 */
export function parseHash(token: string, db: DB): ParsedHash | null {
  const q = token.indexOf('?');
  if (q < 0) return parseHead(token, db, atlas.get().filters);
  const d = initialState();
  const filters: Filters = { ...d.filters, timelineCats: new Set(db.timeline.categories.map((c) => c.id)) };
  const head = parseHead(token.slice(0, q), db, filters);
  if (!head || head.tour) return head;
  const whole: Whole = { lens: d.lens, view: null, selection: null, year: d.year, yearFilter: false, layers: { ...d.layers }, filters, ...head.patch };
  let fly = head.fly;
  const named = new Set<string>();
  let oldSpend = false;
  for (const part of token.slice(q + 1).split('&')) {
    const eq = part.indexOf('=');
    if (eq < 1) continue;
    const k = part.slice(0, eq), v = part.slice(eq + 1);
    named.add(k);
    // an old link to the powers lens's spending view (see parseHead)
    if (k === 'powersMode' && v === 'spend') { oldSpend = true; continue; }
    if (k === 'l') { if (LENSES.some((x) => x.id === v)) whole.lens = v as LensId; }
    else if (k === 'v') { if (VIEWS.some((x) => x.id === v)) whole.view = v as ViewId; }
    else if (k === 's') {
      const sel = parseHead(v, db, filters);
      if (sel?.patch?.selection) { whole.selection = sel.patch.selection; fly = sel.fly; }
    }
    else if (k === 'y') { const y = Number(v), [y0, y1] = yearRange(db); if (/^\d{4}$/.test(v) && y >= y0 && y <= y1) whole.year = y; }
    else if (k === 't') whole.yearFilter = v === '1';
    else if (k === 'ly') {
      for (const item of v.split(',')) {
        const off = item.startsWith('-'), name = (off ? item.slice(1) : item) as keyof Layers;
        if (Object.hasOwn(d.layers, name)) whole.layers[name] = !off;
      }
    }
    else if (Object.hasOwn(SPEC, k)) {
      const val = read(SPEC[k as keyof Filters], v, db);
      if (val !== undefined) whole.filters = { ...whole.filters, [k]: val };
    }
  }
  if (oldSpend && whole.lens === 'powers') whole.lens = 'defense';
  if (whole.yearFilter && !named.has('bordersYear')) whole.filters = { ...whole.filters, bordersYear: bordersYearFor(whole.year) };
  return { patch: { ...head.patch, ...whole }, ...(fly ? { fly } : {}) };
}
const yearRange = (db: DB): [number, number] => {
  const r = db.timeline.range;
  return Array.isArray(r) && typeof r[0] === 'number' && typeof r[1] === 'number' ? [r[0], r[1]] : [1900, initialState().year];
};

/** Read the token itself. `base` is the filters a lens's own view is laid over. */
function parseHead(token: string, db: DB, base: Filters): ParsedHash | null {
  const cut = token.indexOf('-');
  if (cut < 0) return null;
  const head = token.slice(0, cut), rest = token.slice(cut + 1);
  if (head === 'lens') {
    const [id, ...parts] = rest.split('/');
    if (!LENSES.some((l) => l.id === id)) return null;
    // military spending was a view of the powers lens until it became a lens of its own: its old links open that lens
    if (id === 'powers' && parts[0] === 'spend' && parts.length <= 2 && (!parts[1] || parts[1] === 'gdp')) {
      return { patch: { lens: 'defense', view: null, selection: null, filters: { ...base, ...parsePowersView([], () => false), milMeasure: parts[1] === 'gdp' ? 'gdp' : 'usd' } } };
    }
    const fp = parseLensView(id as LensId, parts, (b) => db.relations.blocById.has(b));
    return { patch: { lens: id as LensId, view: null, selection: null, ...(fp ? { filters: { ...base, ...fp } } : {}) } };
  }
  if (head === 'view' && VIEWS.some((v) => v.id === rest)) return { patch: { view: rest as ViewId } };
  if (head === 'compare') {
    const [a, b] = rest.split('-');
    if (a && b && db.countries.has(a) && db.countries.has(b)) return { patch: { view: 'compare', compare: [a, b] } };
    return null;
  }
  if (head === 'tour') {
    const tr = parseTourToken(rest);
    return tr ? { tour: tr.id, ...(tr.step ? { tourStep: tr.step } : {}) } : null;
  }
  // Historical units load with their lens, so their links are accepted before the data is in.
  if (head === 'border' && /^\d+$/.test(rest)) {
    const sel = { kind: 'border' as Kind, id: rest };
    return { patch: { lens: 'borders', selection: sel, view: null } };
  }
  // Pipelines and LNG terminals load with their lens too; the map flies to them once the data is in.
  if ((head === 'pipeline' && /^P\d+$/.test(rest)) || (head === 'lng' && /^T\d+-[ie]$/.test(rest)) || (head === 'field' && /^L\d+$/.test(rest))) {
    const sel = { kind: head as Kind, id: rest };
    // once the data is in, the map flies there now; before that, the lens flies when the data arrives
    return { patch: { lens: 'pipelines', selection: sel, view: null }, ...(db.exists(sel.kind, rest) ? { fly: sel } : {}) };
  }
  // A port of IMF PortWatch (its id there) loads with the Ports lens on ship traffic.
  if (head === 'pwport' && /^[a-z]+\d+$/.test(rest)) {
    const sel = { kind: 'pwport' as Kind, id: rest };
    return { patch: { lens: 'ports', selection: sel, view: null, filters: { ...base, portView: 'traffic' } }, ...(db.exists('pwport', rest) ? { fly: sel } : {}) };
  }
  // A port of the World Port Index (its number) loads with its lens.
  if (head === 'port' && /^\d+[a-z]?$/.test(rest)) {
    const sel = { kind: 'port' as Kind, id: rest };
    return { patch: { lens: 'ports', selection: sel, view: null }, ...(db.exists('port', rest) ? { fly: sel } : {}) };
  }
  // A mapped military site (an OpenStreetMap object) loads with its lens.
  if (head === 'milsite' && /^[nwr]\d+$/.test(rest)) {
    const sel = { kind: 'milsite' as Kind, id: rest };
    return { patch: { lens: 'milsites', selection: sel, view: null }, ...(db.exists('milsite', rest) ? { fly: sel } : {}) };
  }
  // A UCDP territorial conflict loads with its lens; the map flies to it once the data is in.
  if (head === 'ucdp' && /^\d+$/.test(rest)) {
    const sel = { kind: 'ucdp' as Kind, id: rest };
    return { patch: { lens: 'territory', selection: sel, view: null }, ...(db.exists('ucdp', rest) ? { fly: sel } : {}) };
  }
  // A GeoEPR settlement area loads with the Ethnic lens's GeoEPR view.
  if (head === 'epr' && /^\d+_\d+$/.test(rest)) {
    const sel = { kind: 'epr' as Kind, id: rest };
    return { patch: { lens: 'ethnic', selection: sel, view: null, filters: { ...base, ethnicSource: 'geoepr' } }, ...(db.exists('epr', rest) ? { fly: sel } : {}) };
  }
  // Power plants likewise load with their lens.
  if ((head === 'station' && /^L\d{12}$/.test(rest)) || (head === 'facility' && /^(M\d+|T\d+|P\d{12})$/.test(rest))) {
    const sel = { kind: head as Kind, id: rest };
    return { patch: { lens: 'industry', selection: sel, view: null }, ...(db.exists(sel.kind, rest) ? { fly: sel } : {}) };
  }
  // A selection link shows that record on the map, so it closes any open view.
  if ((KINDS as readonly string[]).includes(head) && db.exists(head as Kind, rest)) {
    const sel = { kind: head as Kind, id: rest };
    return { patch: { selection: sel, view: null }, fly: sel };
  }
  return null;
}

/**
 * The on-demand parts of the data a link cannot be read without. Any link opens something beyond the overview at rest,
 * and is checked against the world's records (a bloc, a site, a year); a link to an actor, a path between two ends or
 * a category of "Why here?" is checked against the actors and drivers too.
 */
export function hashParts(token: string): Part[] {
  if (!token) return [];
  return /(^|[?&]s=)actor-|[?&](pathFrom|pathTo|whyTab)=/.test(token) ? ['world', 'graph'] : ['world'];
}

export function currentToken(): string {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return ''; // a malformed escape (e.g. #%E0%A4%A) is treated as no link
  }
}

/** How long a moving year rests before the link is rewritten. */
export const YEAR_SETTLE_MS = 250;

// The start link's map flight waits for the first frame; stop() must be able to cancel it.
let flyTimer: ReturnType<typeof setTimeout> | undefined;

/** Apply the current hash. Returns false when there is no valid token. */
export function applyHash(db: DB): boolean {
  const parsed = parseHash(currentToken(), db);
  if (!parsed) return false;
  if (parsed.tour) { emit('starttour', parsed.tourStep ? { id: parsed.tour, step: parsed.tourStep } : parsed.tour); return true; }
  if (parsed.patch) atlas.set(parsed.patch);
  const fly = parsed.fly;
  if (fly) { clearTimeout(flyTimer); flyTimer = setTimeout(() => emit('flyto', fly), 50); }
  return true;
}

/** Apply the hash now and on every hashchange; keep the hash in step with state. Returns a stop function. */
export function startHashSync(db: DB): () => void {
  let writing = false, alive = true;
  applyHash(db);
  const onHash = () => {
    if (writing) return;
    // a link that names an actor or a driver category is read once those are in (or have failed: then as far as it goes)
    const need = hashParts(currentToken()).filter((p) => !db.parts.has(p));
    if (!need.length) { applyHash(db); return; }
    const token = currentToken(), again = () => { if (alive && currentToken() === token) applyHash(db); };
    void Promise.all(need.map((p) => loadPart(db, p))).then(again, again);
  };
  addEventListener('hashchange', onHash);
  let later: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    const token = hashToken(atlas.get(), db);
    if (currentToken() === token) return;
    writing = true;
    try {
      history.replaceState(null, '', '#' + encodeURI(token));
    } catch {
      location.hash = token; // history blocked (sandboxed frame): fall back to a plain hash write
    }
    setTimeout(() => { writing = false; }, 0);
  };
  const unsub = useAtlas.subscribe((s, prev) => {
    if (s.selection === prev.selection && s.view === prev.view && s.lens === prev.lens && s.compare === prev.compare && s.tour === prev.tour && s.filters === prev.filters
      && s.year === prev.year && s.yearFilter === prev.yearFilter && s.layers === prev.layers && s.playing === prev.playing) return;
    clearTimeout(later);
    // a year that is playing or being dragged changes many times a second, and browsers cap how often the address
    // may be rewritten: the link follows once it settles
    if (s.playing) return;
    if (s.year !== prev.year || s.filters.bordersYear !== prev.filters.bordersYear) later = setTimeout(write, YEAR_SETTLE_MS);
    else write();
  });
  return () => { alive = false; removeEventListener('hashchange', onHash); unsub(); clearTimeout(flyTimer); clearTimeout(later); };
}
