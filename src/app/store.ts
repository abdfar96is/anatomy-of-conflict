// App state. Features read it with useAtlas(selector) and change it through `atlas`; they never import each other.

import { create } from 'zustand';
import { DISPUTE_STATUS, SEVERITY, type LensId, type ViewId } from '../config';
import { BORDERS_LAST } from '../data/borders';
import type { Kind } from '../data/types';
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
  /** Lens layers drawn over the active lens (features/map/overlays.ts); `disputed`, `ethnic`, `conflicts` and `arcs`
   *  (the relations) above are lens layers too. Their data loads when they are turned on. */
  chokepoints: boolean; resources: boolean; nuclear: boolean; pipelines: boolean; industry: boolean; events: boolean; borders: boolean; territory: boolean; milsites: boolean;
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
    powerTypes: new Set(['hydro', 'gas', 'wind', 'solar', 'geo', 'bio', 'nuclear', 'coal']), powerStatus: 'all', powerHalted: false,
    industryMode: 'power', powerSummary: 'total', industryLayers: new Set(['cm', 'io', 'st', 'ce', 'ch', 'ct']), ownerFocus: null,
  },
  layers: { labels: true, graticule: true, boundaries: true, disputed: true, ethnic: false, conflicts: false, arcs: false, rivers: false, cities: false, seas: true,
    chokepoints: false, resources: false, nuclear: false, pipelines: false, industry: false, events: false, borders: false, territory: false, milsites: false },
});

export const useAtlas = create<AtlasState>()(() => ({ ...initialState(), ...loadPrefs() }));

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

  toggleInSet(key: 'severity' | 'relTypes' | 'relKinds' | 'timelineCats' | 'pipeFuels' | 'powerTypes' | 'milsiteClasses' | 'industryLayers' | 'disputeStatus', item: string): void {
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
