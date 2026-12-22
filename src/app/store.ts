// App state. Features read it with useAtlas(selector) and change it through `atlas`; they never import each other.

import { create } from 'zustand';
import { DISPUTE_STATUS, SEVERITY, type LensId, type ViewId } from '../config';
import { BORDERS_LAST } from '../data/borders';
import { partFailed, subscribeParts, wantPart } from '../data/parts';
import type { DB, Kind } from '../data/types';
import { emit } from './events';
import { loadPrefs, savePrefs, type Prefs } from './prefs';

export interface Filters {
  severity: Set<string>;
  relTypes: Set<string>;
  relKinds: Set<string>;
  bloc: string | null;
  /** The network view with an entity selected: that entity and its neighbours, or the whole network. */
  netScope: 'ego' | 'full';
  /** The path explorer's two ends, as entity references (`state:IRN`, `actor:hezbollah`); null until picked. */
  pathFrom: string | null;
  pathTo: string | null;
  /** The dossier's shared reading panel that is open: "Across lenses", "Why here?", or neither (the record's own tabs). */
  dzPanel: 'cross' | 'why' | null;
  /** The category "Why here?" shows: one of the drivers' four categories (curated/drivers.json). */
  whyTab: string;
  /** The powers map: the weakest tie it draws, 2 (all) to 5. */
  relWeight: number;
  /** With a bloc picked: its members' ties to states outside it too, not only those among them. */
  relBlocOut: boolean;
  /** A second bloc compared with the one picked: the states of the first only, of both, and of the second only. */
  bloc2: string | null;
  /** The powers map: the network of relations, or each state's treaty alignment with the US or with Russia and China. */
  powersMode: 'network' | 'align';
  /** The military spending map: constant US dollars, or the share of GDP. */
  milMeasure: 'usd' | 'gdp';
  resourceClass: string | null;
  /** The religion lens: the largest religion, one tradition's share, the Sunni/Shia balance, diversity, the second
   *  largest religion, or the change in one religion's share between Pew's two years (its family, from religionTradition). */
  religionMode: 'majority' | 'share' | 'sect' | 'diversity' | 'second' | 'change' | 'communities' | 'disagree';
  /** The majority map: by religion (''), or the branches of one religion (its family id) with the other states muted. */
  religionBranches: '' | 'islam' | 'christianity';
  religionTradition: string;
  /** The share map's measure: each state's share in percent, or its number of followers as a circle. */
  religionMeasure: 'pct' | 'count';
  /** The religion lens: the conflicts with a religious dimension, drawn at their location. */
  religionConflicts: boolean;
  /** The religion lens: a key entry clicked on the card ('<view>|<key>', '' for none); its states stay in full colour
   *  and the rest dim. It holds only in the view it was picked in, and changing the view clears it. */
  religionPick: string;
  overviewMode: 'continent' | 'income' | 'population' | 'gdp';
  nuclearMode: 'military' | 'civil' | 'zones' | 'treaties';
  /** The treaty the nuclear lens's treaties mode shows. */
  nuclearTreaty: 'npt' | 'ctbt' | 'tpnw';
  /** The nuclear lens's fuel-cycle, weapons and test sites (military and civil modes). */
  nuclearSites: boolean;
  /** The disputed territories lens: the states of dispute shown (DISPUTE_STATUS). */
  disputeStatus: Set<string>;
  /** The disputed territories lens: the point of view the areas are coloured by (geo/disputed_pov.json), or null for who holds them. */
  disputePov: string | null;
  /** Year the Historical borders lens shows (borders as they stood on 31 December). */
  bordersYear: number;
  /** Pipelines lens: fuels shown, status shown, LNG terminals, oil and gas fields and halted lines on/off, sourced strategic lines only. */
  pipeFuels: Set<string>;
  pipeStatus: 'all' | 'operating' | 'construction';
  pipeLng: boolean;
  pipeFields: boolean;
  pipeHalted: boolean;
  pipeStrategic: boolean;
  /** Power & industry lens: plant types shown, status shown, mothballed plants on/off. */
  powerTypes: Set<string>;
  /** The classes of mapped military sites shown (data/milsites.ts MIL_CLASSES). */
  milsiteClasses: Set<string>;
  /** Ports lens: the source's harbor size classes shown (data/ports.ts PORT_SIZES), and a cargo facility the map is narrowed to. */
  portSizes: Set<string>;
  portFacility: string | null;
  /** Ports lens: what it shows, the navigator's index (World Port Index), ship traffic (IMF PortWatch) or container traffic by state (World Bank), and the ship category the traffic is counted in. */
  portView: 'index' | 'traffic' | 'containers';
  /** Blocs lens: the category shown (data/memberships.ts BLOC_CATS), and one bloc picked to show its members. */
  blocCat: 'military' | 'economic' | 'political';
  blocPick: string | null;
  /** Displacement lens: the count shown (data/displacement.ts DISP_MEASURES): people who fled the state, people it hosts, or its internally displaced. */
  dispMeasure: 'fled' | 'hosted' | 'idps';
  /** Organized violence lens: the deaths shown (data/violence.ts VIOL_TYPES): all, or one of UCDP's three types. */
  violType: 'all' | 'sb' | 'ns' | 'os';
  violMeasure: 'count' | 'rate';
  /** Critical minerals lens: the mineral shown (data/minerals.ts MINERAL_IDS), and production or reserves. */
  mineral: string;
  minMeasure: 'prod' | 'res';
  /** Sanctions lens: the list shown (data/sanctions.ts SAN_LISTS): OFAC's SDN list, the EU's consolidated list, or the UK Sanctions List. */
  sanList: 'ofac' | 'eu' | 'uk';
  /** Food insecurity lens: the measure shown (data/food.ts FOOD_MEASURES): people in phase 3 or worse as a share of those analysed, or their number. */
  foodMeasure: 'share' | 'people';
  /** Humanitarian funding lens: the measure shown (data/aid.ts AID_MEASURES): the unfunded gap, the funded share, or the people in need. */
  aidMeasure: 'gap' | 'funded' | 'need';
  /** Peacekeeping contributions lens: the measure shown (data/peace.ts PEACE_MEASURES): all uniformed personnel, police, or the share of women. */
  peaceMeasure: 'total' | 'police' | 'women';
  /** Disasters lens: the kind shown (data/disasters.ts DIS_TYPES): every kind, or one of GDACS's six. */
  disType: 'all' | 'EQ' | 'TC' | 'FL' | 'VO' | 'DR' | 'WF';
  /** Oil and gas production lens: the measure shown (data/petro.ts PETRO_MEASURES): crude oil in the latest month, natural gas in the latest year, or the exports of either (oilx, gasx). */
  petroMeasure: 'oil' | 'gas' | 'oilx' | 'gasx';
  portShip: string;
  powerStatus: 'all' | 'operating' | 'construction';
  powerHalted: boolean;
  /** What the Power & industry lens shows: power plants, or mines and heavy industry (and which layers of them). */
  industryMode: 'power' | 'industry';
  /** Power mode zoomed out: the states coloured by a summary metric ('off' keeps the plants). */
  powerSummary: 'off' | 'total' | 'renew' | 'coal' | 'con';
  industryLayers: Set<string>;
  /** Infrastructure lenses: the company whose sites are lit while the rest dim (null for none). */
  ownerFocus: string | null;
  timelineCats: Set<string> | null;
  ethnicFamily: string | null;
  /** What the Ethnic lens draws: the atlas's own indicative extents, or GeoEPR 2021's coded settlement areas (a trial). */
  ethnicSource: 'atlas' | 'geoepr';
}
export interface Layers {
  labels: boolean; graticule: boolean; boundaries: boolean; disputed: boolean; ethnic: boolean; conflicts: boolean; arcs: boolean;
  /** Natural Earth base layers: rivers and cities off until asked for (their files load then), sea names on. */
  rivers: boolean; cities: boolean; seas: boolean;
  /** The borders and names of provinces inside the states (Natural Earth admin-1), a file per state, off until asked for. */
  provinces: boolean;
  /** Lens layers drawn over the active lens (features/map/overlays.ts); `disputed`, `ethnic`, `conflicts` and `arcs`
   *  (the relations) above are lens layers too. Their data loads when they are turned on. */
  chokepoints: boolean; resources: boolean; nuclear: boolean; pipelines: boolean; industry: boolean; events: boolean; borders: boolean; territory: boolean; violence: boolean; milsites: boolean; ports: boolean;
}

export interface AtlasState extends Prefs {
  lens: LensId;
  selection: { kind: Kind; id: string } | null;
  view: ViewId | null;
  compare: [string | null, string | null];
  year: number;
  yearFilter: boolean;
  playing: boolean;
  tour: { id: string; step: number } | null;
  ask: boolean;
  askReady: boolean;
  filters: Filters;
  layers: Layers;
}

export const initialState = (): AtlasState => ({
  lang: 'ar', theme: 'system', projection: 'globe',
  lens: 'overview', selection: null, view: null, compare: [null, null],
  year: 2026, yearFilter: false, playing: false, tour: null, ask: false, askReady: false,
  filters: {
    severity: new Set(SEVERITY.map((s) => s.id)),
    relTypes: new Set(['alliance', 'military', 'economic', 'influence', 'proxy', 'rivalry', 'territorial', 'diplomatic', 'colonial', 'border']),
    relKinds: new Set(['treaty', 'assessed']),
    bloc: null, netScope: 'ego', pathFrom: null, pathTo: null, dzPanel: null, whyTab: 'historical', relWeight: 2, relBlocOut: false, bloc2: null, powersMode: 'network', milMeasure: 'usd', resourceClass: null, religionMode: 'majority', religionBranches: '', religionTradition: 'islam', religionMeasure: 'pct', religionConflicts: true, religionPick: '',
    overviewMode: 'continent', nuclearMode: 'military', nuclearTreaty: 'npt', nuclearSites: true, disputeStatus: new Set(Object.keys(DISPUTE_STATUS)), disputePov: null, bordersYear: 1914, timelineCats: null, ethnicFamily: null, ethnicSource: 'atlas',
    pipeFuels: new Set(['gas', 'oil', 'ngl']), pipeStatus: 'all', pipeLng: true, pipeFields: true, pipeHalted: false, pipeStrategic: false,
    milsiteClasses: new Set(['base', 'airfield', 'naval', 'barracks', 'range', 'training', 'other']),
    portSizes: new Set(['large', 'medium', 'small', 'vsmall', 'none']), portFacility: null, portView: 'index', portShip: 'total', blocCat: 'military', blocPick: null, dispMeasure: 'fled', violType: 'all', violMeasure: 'count', mineral: 'lithium', minMeasure: 'prod', sanList: 'ofac', foodMeasure: 'share', aidMeasure: 'gap', peaceMeasure: 'total', disType: 'all', petroMeasure: 'oil',
    powerTypes: new Set(['hydro', 'gas', 'wind', 'solar', 'geo', 'bio', 'nuclear', 'coal']), powerStatus: 'all', powerHalted: false,
    industryMode: 'power', powerSummary: 'total', industryLayers: new Set(['cm', 'io', 'st', 'ce', 'ch', 'ct']), ownerFocus: null,
  },
  layers: { labels: true, graticule: true, boundaries: true, disputed: true, ethnic: false, conflicts: false, arcs: false, rivers: false, cities: false, seas: true, provinces: false,
    chokepoints: false, resources: false, nuclear: false, pipelines: false, industry: false, events: false, borders: false, territory: false, violence: false, milsites: false, ports: false },
});

export const useAtlas = create<AtlasState>()(() => ({ ...initialState(), ...loadPrefs() }));

// ---- the first load holds the overview only
// The data of the other lenses, of the files and of the views (the `world` part, data/files.ts) is fetched when the
// reader first asks for any of them. Until it is in, the state that asks for it is HELD: features and the map keep
// the state they can draw, a line over the map says the data is loading, and the held state is applied the moment
// the data arrives. Code that reads the state back (atlas.get) sees the held one, so a handler that sets several
// things in a row works as it always did. Without a bound model (tests of one feature) nothing is ever held.

/** The layers drawn from the base map alone; every other layer is a lens layer and reads the world. */
const BASE_LAYERS = new Set<keyof Layers>(['labels', 'graticule', 'boundaries', 'disputed', 'rivers', 'cities', 'seas', 'provinces']);
/** Whether a state shows anything but the overview map at rest. */
export function worldNeeded(s: AtlasState): boolean {
  return s.lens !== 'overview' || !!s.selection || !!s.view || !!s.tour || s.ask || s.yearFilter || s.playing || s.year !== initialState().year
    || !!s.compare[0] || !!s.compare[1] || (Object.keys(s.layers) as (keyof Layers)[]).some((k) => s.layers[k] && !BASE_LAYERS.has(k));
}

let model: DB | null = null;
let held: AtlasState | null = null;
let offParts: (() => void) | null = null;
const holdListeners = new Set<() => void>();
const holdChanged = () => { for (const l of holdListeners) l(); };
const commit = useAtlas.setState, committed = useAtlas.getState;

useAtlas.getState = () => held ?? committed();
useAtlas.setState = ((patch: Partial<AtlasState> | ((s: AtlasState) => Partial<AtlasState>), replace?: boolean) => {
  const base = held ?? committed();
  const p = typeof patch === 'function' ? patch(base) : patch;
  const next = (replace ? p : { ...base, ...p }) as AtlasState;
  if (model && !model.parts.has('world') && worldNeeded(next)) {
    held = next;
    holdChanged();
    if (!partFailed(model, 'world')) wantPart(model, 'world');
    return;
  }
  // a held state the reader backed out of (the lens set back to the overview) is dropped with the hold
  if (held) { held = null; holdChanged(); }
  commit(next, true);
}) as typeof useAtlas.setState;

/** Apply the held state once the world is in. */
function release(): void {
  if (!held || !model?.parts.has('world')) { holdChanged(); return; }
  const next = held;
  held = null;
  commit(next, true);
  holdChanged();
}

/** Bind the loaded model (Boot does, and unbinds with null). A state that needs the world is held until it has it. */
export function bindModel(db: DB | null): void {
  offParts?.();
  model = db?.root ?? null;
  held = null;
  offParts = model ? subscribeParts(release) : null;
  holdChanged();
}
export function subscribeHold(fn: () => void) { holdListeners.add(fn); return () => { holdListeners.delete(fn); }; }
/** Whether a state is waiting for the world: null when none is, else whether the fetch is running or has failed. */
export const holdState = (): 'loading' | 'failed' | null => (!held || !model ? null : partFailed(model, 'world') ? 'failed' : 'loading');
/** Ask for the world again after a failure (the held state stays held). */
export function retryHold(): void { if (model) wantPart(model, 'world'); }
/** Give up a held state: the atlas stays as it is drawn. */
export function dropHold(): void { if (held) { held = null; holdChanged(); } }

useAtlas.subscribe((s, prev) => {
  if (s.lang !== prev.lang || s.theme !== prev.theme || s.projection !== prev.projection) savePrefs(s);
});

/** The first year of the shared timeline; the Historical borders lens reaches further back, on its own. */
export const SHARED_FIRST = 1900;
/** The year the Historical borders lens draws for a year of the shared timeline: its data ends before today. */
export const bordersYearFor = (year: number) => Math.min(BORDERS_LAST, year);

// The shared year moves the Historical borders with it. (The other way round is atlas.setFilter: moving the borders'
// own year is the user's act. A link that sets both at once is taken as it stands.)
useAtlas.subscribe((s, prev) => {
  if (!s.yearFilter || (s.year === prev.year && s.yearFilter === prev.yearFilter) || s.filters.bordersYear !== prev.filters.bordersYear) return;
  const y = bordersYearFor(s.year);
  if (y !== s.filters.bordersYear) useAtlas.setState({ filters: { ...s.filters, bordersYear: y } });
});

export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a instanceof Set && b instanceof Set) return a.size === b.size && [...a].every((x) => b.has(x));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return false;
}

const RELIGION_VIEW = new Set<keyof Filters>(['religionMode', 'religionBranches', 'religionTradition', 'religionMeasure']);

const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;

export const atlas = {
  get: (): AtlasState => useAtlas.getState(),

  /** Apply the keys that actually change; returns them. */
  set(patch: Partial<AtlasState>): string[] {
    const s = useAtlas.getState();
    const changed = Object.fromEntries(Object.entries(patch).filter(([k, v]) => !sameValue(s[k as keyof AtlasState], v)));
    const keys = Object.keys(changed);
    if (keys.length) useAtlas.setState(changed);
    return keys;
  },

  setFilter<K extends keyof Filters>(key: K, value: Filters[K]): void {
    const f = useAtlas.getState().filters;
    // another religion view drops the key entry picked in the last one
    const unpick = RELIGION_VIEW.has(key) && f.religionPick && f[key] !== value ? { religionPick: '' } : {};
    // the Historical borders' year is the atlas's year too, from the year the shared timeline begins: the files, the
    // network and the map then speak of the same year. Before it the borders keep a year of their own.
    const shared = key === 'bordersYear' && value !== f.bordersYear && (value as number) >= SHARED_FIRST ? { year: value as number, yearFilter: true } : {};
    useAtlas.setState({ filters: { ...f, [key]: value, ...unpick }, ...shared });
  },

  toggleInSet(key: 'severity' | 'relTypes' | 'relKinds' | 'timelineCats' | 'pipeFuels' | 'powerTypes' | 'milsiteClasses' | 'portSizes' | 'industryLayers' | 'disputeStatus', item: string): void {
    const next = new Set(useAtlas.getState().filters[key] ?? []);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    atlas.setFilter(key, next);
  },

  setLayer(key: keyof Layers, on: boolean): void {
    useAtlas.setState({ layers: { ...useAtlas.getState().layers, [key]: on } });
  },

  /** Select a record; kind=null clears. Flies the map unless {fly:false}. */
  select(kind: Kind | null, id?: string, { fly = true }: { fly?: boolean } = {}): void {
    // On phones the dossier sheet and a view panel cannot share the screen: picking a record leaves the view.
    const selection = kind && id != null ? { kind, id } : null;
    atlas.set(selection && isPhone() && useAtlas.getState().view ? { selection, view: null } : { selection });
    if (selection && fly) emit('flyto', selection);
  },

  openView: (id: ViewId) => { atlas.set({ view: id }); },
  closeView: () => { atlas.set({ view: null }); },

  /** Back to the defaults, preferences included. Used by tests. */
  reset: () => { useAtlas.setState(initialState(), true); },
};
