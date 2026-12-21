// Shapes of the data files (the fields the model reads) and of the linked model build() returns.
// Raw records keep every other field: features read them directly (e.g. conflict.history, choke.flow).

import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { Bi, Lang } from '../i18n/format';
import type { Kind, NUCLEAR_CIVIL, NUCLEAR_NPT, NUCLEAR_STATUS, NUCLEAR_UNIT } from '../config';
import type { CONFLICT_FILES, Part } from './files';

export type { Kind };
type Extra = { [k: string]: unknown };

// ---- raw files

export interface CountryProps extends Extra {
  iso3: string; iso_a2_eh?: string; name_ar?: string; name_en?: string; name_long?: string;
  type?: string; sovereignt?: string; continent?: string; subregion?: string; region_wb?: string;
  pop_est?: number; pop_year?: number; gdp_md?: number; gdp_year?: number; income_grp?: string; economy?: string;
  label_x?: number; label_y?: number; wikidataid?: string;
}
export interface IndexRow extends Extra { iso3: string; name?: string; nameAr?: string; lon?: number; lat?: number }
export interface DisputedProps extends Extra {
  brk_name?: string; name_en?: string; name_ar?: string; admin?: string; sovereignt?: string;
  claimant?: string; note_brk?: string; subregion?: string; label_x?: number; label_y?: number;
}
export interface RawConflict extends Extra {
  id: string; name: Bi; countries: string[]; severity: string; started?: string;
  externalPowers?: { iso3: string; role?: Bi; [k: string]: unknown }[];
  sourceRefs?: string[]; verified?: boolean; lastChecked?: string | null;
  /** The pages the file's text was checked against, once this edition has checked it. */
  sources?: string[];
  /** The direct parties as entity references (`state:ISR`, `actor:hamas`): those that map to a state or a sourced actor. */
  actors?: string[];
  /** How religion enters it, where it has the religious dimension (RELIGION_CONFLICT_KINDS; traditions, families or
   *  communities by id; `current`: part of the present phase rather than of its history). */
  religion?: ConflictReligion;
}
export interface ConflictReligion extends Provenance { kinds: string[]; traditions: string[]; current: boolean; note: Bi }
/** A region's conflicts; `core` marks the first load's copy, without the reading text (data/files.ts CONFLICT_TEXT). */
export interface ConflictFile extends Extra { region: string; regionName: Bi; statusAsOf?: string; core?: true; conflicts: RawConflict[] }
export interface Intel extends Extra { blocs?: string[]; disputes?: Bi[]; verified?: boolean; lastChecked?: string | null }
/** A share in percent, or the range [low, high] where the sources disagree. */
export type ReligionShare = number | [number, number];
/** Another estimate of a contested total, with who gave it: `groups` holds religion families (islam, christianity …). */
export interface ReligionEstimate { by: Bi; year: number; groups: Record<string, ReligionShare>; source: string }
interface ReligionRecordBase extends Extra, Provenance {
  year?: number; note?: Bi; contested?: boolean;
  /** Who gives the Sunni/Shia split, and whether its shares were of Muslims (applied to Pew's Muslim share), of everyone, or
   *  of citizens (applied to the citizens' share of residents in the census of `citizensYear`). */
  sect?: { basis: 'muslims' | 'population' | 'citizens'; ar: string; en: string; citizens?: number; citizensYear?: number };
  /** The factor the denominations were scaled down by to fit Pew's Christian share, when they added up to more. */
  denScale?: number;
  estimates?: ReligionEstimate[];
  /** Communities with their own figures (RELIGION_COMMUNITIES), each estimate as its source gives it. */
  communities?: Record<string, CommunityEstimate[]>;
}
/** One estimate of a community: its share of the population (worked out from `count` with the UN population of its year,
 *  or from `of`, a share of Muslims), who gave it, and the page it was read on. `max`: an upper bound, not a figure. */
export interface CommunityEstimate {
  share: ReligionShare; count?: number | [number, number]; of?: { share: ReligionShare; base: 'muslims' };
  year?: number; max?: true; note?: Bi; by: Bi; source: string; popSource?: string;
}
/** A community's figures in a state: the lowest and highest estimate, the share the map draws, whether only an upper
 *  bound is known, and the total of its religion family that the estimates exceed (Pew counts them elsewhere). */
export interface CommunityShare { lo: number; hi: number; mid: number; upTo: boolean; above?: number }
export interface CountryReligionRaw extends ReligionRecordBase { groups: Record<string, ReligionShare> }
/** Pew's estimates of the seven groups for two years, from the same dataset: each state's [from, to] share per family. */
/** Pew's two years from one dataset: each state's [from, to] share of each family and, where given, its followers
 *  ([from, to], null for Pew's "fewer than 10,000"), with the world's totals. */
export type FollowerPair = [number | null, number | null];
export interface ReligionChangeRaw {
  from: number; to: number; note?: Bi; sources: string[]; countsNote?: Bi;
  counts?: Record<string, Record<string, FollowerPair>>; world?: Record<string, [number, number]>;
  countries: Record<string, Record<string, [number, number]>>;
}
/** Pew's 2020 baseline the records build on. */
export interface ReligionBaseline { publisher: string; title: string; published: string; year: number; via?: string; sources: string[]; terms?: string }
export interface Tradition extends Extra { id: string; ar: string; en: string }
/** A community: a tradition of its own name, drawn under the tradition RELIGION_COMMUNITIES gives it. */
export interface Community extends Tradition { source: string }
export interface EthnicProps extends Extra {
  groupId: string; nameAr: string; nameEn: string; family: string; langAr?: string; langEn?: string;
  regionAr?: string; regionEn?: string; countries?: string[]; noteAr?: string; noteEn?: string;
}
export interface ResourceType extends Extra { id: string; ar: string; en: string; color?: string }
export interface ResourceEntry extends Extra, Provenance { iso3: string; type: string; conflictIds?: string[] }
/** Where a record comes from: start of the relationship, last check against a source, and the source links. */
export interface Provenance { since?: string; /** When it ended, for a tie that no longer holds. */ validTo?: string; lastChecked?: string | null; verified?: boolean; sources?: string[] }
export interface Site extends Extra, Provenance { id: string; iso3: string; type: string; ar: string; en: string; coords?: [number, number] }
export interface EdgeType extends Extra { id: string }
export interface Bloc extends Extra, Provenance { id: string; ar: string; en: string; members: string[]; /** Members invited or announced that have not formally joined; a subset of `members`. */ pending?: string[]; note?: Bi }
export interface RawEdge extends Extra, Provenance {
  a: string; b: string; type: string; kind: string;
  /** A mutual-defence commitment binds the two (a treaty or a treaty clause the tie's text names), outside the blocs listed. */
  defence?: true;
  /** Arms, troops, bases, aid or backing go from a to b (the tie's text documents the flow); without it, no direction. */
  flow?: true;
}
export interface Chokepoint extends Extra {
  id: string; ar: string; en: string; borderStates?: string[]; conflictIds?: string[]; coords?: [number, number]; verified?: boolean; lastChecked?: string | null;
}
export interface TimelineCategory extends Extra { id: string }
export interface RawEvent extends Extra {
  id: string; date: string; ar: string; en: string; countries?: string[]; coords?: [number, number]; conflictIds?: string[]; verified?: boolean; lastChecked?: string | null;
}
/** One piece of evidence for one claim: the page, who published it, when, and its source class. */
export interface Evidence { url: string; publisher: string; published: string | null; class: 'primary' | 'official' | 'academic' | 'news' | 'tertiary'; quote?: string }
interface Claim { evidence?: Evidence[]; sources?: string[]; verified?: boolean; lastChecked?: string | null }
/** A non-state actor or organisation that is party to a conflict or backs one (curated/actors.json). */
export interface Actor extends Claim { id: string; type: string; ar: string; en: string; countries: string[]; conflictIds: string[]; note?: Bi }
/** Who backs, arms, funds, hosts or fights whom; `from` and `to` are entity references (`state:IRN`, `actor:hezbollah`). */
export interface ActorLink extends Claim, Bi { id: string; from: string; to: string; type: string; kind: 'treaty' | 'assessed'; conflictIds: string[]; validFrom?: string; validTo?: string }
/** One structured reason a conflict is where it is (curated/drivers.json). */
export interface Driver extends Claim, Bi { id: string; conflictId: string; category: string; entities: string[]; from?: string; to?: string; basis: 'documented' | 'assessed' }
/** A link between two timeline events: `from` is the earlier one. */
export interface EventLink extends Claim, Bi { from: string; to: string; type: 'triggered' | 'enabledBy' | 'precededBy'; basis: 'documented' | 'assessed' }
export interface Dataset extends Extra { id: string; file?: string }
export interface Reference extends Extra { id: string }
export interface Correction { id: string; where: Bi; what: Bi }
export interface SourceClass extends Bi { id: string }

/** Nuclear status (curated/nuclear.json). */
export type NuclearStatusId = keyof typeof NUCLEAR_STATUS;
export type NuclearCivilId = keyof typeof NUCLEAR_CIVIL;
export type NuclearNptId = keyof typeof NUCLEAR_NPT;
export interface NuclearRecord extends Provenance {
  weapons?: NuclearStatusId; host?: string; civil?: NuclearCivilId; npt?: NuclearNptId; note?: Bi;
}
export interface NuclearZone extends Bi { id: string; treaty: Bi; year: number; members: string[]; sources: string[] }
export type NuclearUnitStatus = keyof typeof NUCLEAR_UNIT;
export interface NuclearUnit {
  name: string; status: NuclearUnitStatus; type?: string; model?: string; mw?: number; from?: number; to?: number; iaea?: number;
  /** A status change since the base dataset, with the year and its sources. */
  changed?: { year?: number; sources: string[] };
}
export interface NuclearPlant extends Bi, Provenance {
  id: string; iso3: string; coords: [number, number]; units: NuclearUnit[]; note?: Bi; conflictIds?: string[];
  /** The plant's entries in GEM's power tracker (power/plants.json station ids). */
  gem?: string[];
}
/** A nuclear site other than a power plant (curated/nuclear.json `sites`). */
export interface NuclearSite extends Bi, Provenance {
  id: string; type: string; status: string; iso3: string; coords: [number, number]; from?: number; to?: number; note: Bi; conflictIds?: string[];
}
export interface NuclearPlantFile {
  source: { base: { name: string; version: string; date: string; url: string; license: string }; changes: Bi; limits: Bi };
  plants: NuclearPlant[];
}
/** A plant in the model: its record plus the status and capacity rolled up from its units. */
export interface Plant extends NuclearPlant {
  status: NuclearUnitStatus; count: Record<NuclearUnitStatus, number>; mw: Record<NuclearUnitStatus, number>;
}
/**
 * FAS's yearly estimates since 1945 (curated/nuclear.json `warheads.history`): each state's military stockpile, one value
 * a year from `from`, and the world total inventory (retired warheads are counted only there).
 */
export interface WarheadHistory {
  title: string; publisher: string; authors: string; via?: string; metric: Bi; worldMetric: Bi; note: Bi; sources: string[];
  from: number; values: Record<string, number[]>; world: number[];
}
export interface NuclearFile {
  note?: Bi; zonesNote?: Bi;
  fleet: { year: number; publisher: string; sources: string[]; lastChecked?: string; note?: Bi; columns: string[]; values: Record<string, [number, number, number]> };
  warheads: { year: number; metric: Bi; publisher: string; sources: string[]; lastChecked?: string; values: Record<string, number>; history?: WarheadHistory };
  countries: Record<string, NuclearRecord>;
  zones: NuclearZone[];
  /** Nuclear sites other than power plants: fuel cycle, weapons and test sites. */
  sites?: NuclearSite[];
  /** Each state's status under the NPT, the CTBT (with whether it is an Annex 2 state) and the TPNW, with the year. */
  treaties?: {
    asOf: string; publisher: string; sources: string[]; note?: Bi;
    npt: Record<string, [string, number | null]>; ctbt: Record<string, [string, number | null, 0 | 1]>; tpnw: Record<string, [string, number | null]>;
  };
}
/** A country's nuclear profile in the model: its record, the NPT status filled in for states, warheads and zones. */
export interface CountryNuclear extends Omit<NuclearRecord, 'npt'> {
  npt?: NuclearNptId; warheads?: number; zones: string[];
  /** Reactors in service, net MWe and reactors under construction (Reactor Atlas), and the plants in this state. */
  fleet?: { reactors: number; mwe: number; building: number }; plants: string[];
}

/** One state's latest military expenditure (curated/military.json): the year, constant US dollars, and percent of GDP. */
export interface MilSpend { y: number; usd: number; gdp?: number }
/** SIPRI's military expenditure by state, as Our World in Data publishes it. */
export interface MilitaryFile { source: Bi; citation: string; url: string; urlGdp: string; unit: string; lastUpdated: string; retrieved: string; world: { y: number; usd: number }; note?: Bi; values: Record<string, MilSpend> }
/** A sourced caveat on one open-data figure for one country (curated/figure_notes.json). */
export interface FigureNote extends Bi { sources: string[]; lastChecked: string }

/** Series the weekly open-data refresh fetches (public/data/live/indicators.json, scripts/fetch-indicators.ts). */
export type LiveKey = 'pop' | 'gdp' | 'gdpPc' | 'refOrigin' | 'refAsylum' | 'idps' | 'battleDeaths';
export interface LiveIndicator {
  code: string; name?: string; origin: Bi; url: string; sourceOrganization?: string; lastUpdated?: string;
  /** Newest year the series has for any country, and how many countries have a value. */
  latestYear?: number; countries?: number;
}
export interface LiveFile {
  source: string; api: string; retrieved: string | null;
  indicators: Record<LiveKey, LiveIndicator>;
  /** ISO3 → series → [value, year]. Money in current US dollars, people as head counts. */
  values: Record<string, Partial<Record<LiveKey, [number, number]>>>;
}

export type RawData = {
  countries: FeatureCollection<Geometry, CountryProps>;
  index: IndexRow[];
  boundaries: FeatureCollection;
  disputed: FeatureCollection<Geometry, DisputedProps>;
  /** Areas the atlas adds to Natural Earth's disputed layer (whole oblasts claimed in annexations), by `id`. */
  disputedExtra: FeatureCollection<Geometry, { id: string; name?: string; source?: string }>;
  disputedRec: DisputedFile;
  disputedPov: DisputedPovFile;
  choke: { points: Chokepoint[]; note?: Bi };
  intel: { countries: Record<string, Intel>; note?: Bi };
  ethnic: FeatureCollection<Geometry, EthnicProps> & { metadata?: unknown };
  relations: {
    edgeTypes: EdgeType[]; edgeKinds: unknown; blocs: Bloc[]; edges: RawEdge[]; bilateral: Record<string, unknown>; weights?: Record<string, Bi>; confidenceNote?: Bi;
  };
  religions: { traditions: Tradition[]; communities?: Community[]; countries: Record<string, CountryReligionRaw>; coverageNote?: Bi; methodNote?: Bi; baseline?: ReligionBaseline; asOf?: string; change?: ReligionChangeRaw };
  resources: { types: ResourceType[]; entries: ResourceEntry[]; sites: Site[]; note?: Bi; coverageNote?: Bi };
  sources: { datasets: Dataset[]; references: Reference[]; [k: string]: unknown };
  timeline: { range: unknown; categories: TimelineCategory[]; events: RawEvent[]; boundaryLimitation?: Bi; linkTypes?: (Bi & { id: string })[]; links?: EventLink[] };
  /** The actors and the drivers load on demand (data/files.ts PARTS): a model built before they arrive has neither. */
  actors?: { note?: Bi; types: (Bi & { id: string })[]; linkTypes: (Bi & { id: string })[]; actors: Actor[]; links: Omit<ActorLink, 'id'>[] };
  drivers?: { note?: Bi; categories: (Bi & { id: string })[]; drivers: Driver[] };
  military: MilitaryFile;
  corrections?: Correction[];
  /** The class of each domain the records cite: primary, official, academic, news or tertiary. */
  sourceClasses?: { classes: SourceClass[]; domains: Record<string, string> };
  figureNotes?: { note?: Bi; countries: Record<string, Partial<Record<LiveKey, FigureNote>>> };
  nuclear: NuclearFile;
  nuclearPlants: NuclearPlantFile;
  live?: LiveFile | null;
} & { [K in (typeof CONFLICT_FILES)[number]]: ConflictFile };

// ---- linked model

export interface CountryReligion extends ReligionRecordBase {
  /** Each tradition's share; a range's midpoint. */
  groups: Record<string, number>;
  /** The traditions given as a range, and the families whose total other estimates put elsewhere (lowest and highest). */
  ranges: Record<string, [number, number]>;
  sorted: [string, number][]; majority: string | null; majorityShare: number;
  /** The two branches whose ranges overlap when neither can be named the largest (the majority is then their family's entry). */
  tied?: [string, string];
  /** Pew's seven groups: each family's total. */
  families: [string, number][]; majorityFamily: string | null; diversity: number;
  /** Each community's figures here. */
  community: Record<string, CommunityShare>;
  /** Pew's share of each family in the change block's two years ([from, to]); a family missing here had none in either. */
  change?: Record<string, [number, number]>;
  /** Pew's followers of each family in both years (null: fewer than 10,000). */
  changeN?: Record<string, FollowerPair>;
}
/** A figure with its year and origin: 'live' = the World Bank open-data refresh, 'ne' = the Natural Earth baseline. */
export interface Stat { v: number; y?: number; src: 'live' | 'ne' }
export interface Country {
  iso3: string; iso2?: string; nameAr?: string; nameEn?: string; nameLong?: string;
  type?: string; sovereign?: string; continent?: string; subregion?: string; regionWb?: string;
  pop?: number; popYear?: number; gdp?: number; gdpYear?: number; income?: string; economy?: string;
  lon?: number; lat?: number; wikidata?: string; areaKm2: number; feature: Feature<Geometry, CountryProps>;
  gdpPerCap: number | null; density: number | null;
  /** pop, gdp (US dollars) and gdpPc as shown, with year and source; humanitarian series only when the refresh has them. */
  stats: Partial<Record<LiveKey, Stat>>;
  /** Sourced caveats on some of those figures, where the figure measures something narrower than it seems. */
  figureNotes: Partial<Record<LiveKey, FigureNote>>;
  nuclear: CountryNuclear;
  /** Its latest military expenditure, where SIPRI publishes one. */
  military: MilSpend | null;
  intel: Intel | null; religion: CountryReligion | null; resources: ResourceEntry[];
  sites: string[]; conflicts: string[]; external: string[]; blocs: string[]; edges: string[]; /** Ties of this state that have ended. */ pastEdges: string[];
  events: string[]; groups: string[]; chokepoints: string[]; neighbors: string[]; disputed: string[];
  /** Disputed areas it is a party to but does not hold. */
  claims: string[];
  /** A sovereign state: a UN member, or the Holy See (see `isState` in build.ts). */
  isState?: boolean;
}
export interface Disputed {
  id: string; nameAr: string; nameEn: string; admin?: string; sovereign?: string; claimant?: string; note?: string;
  subregion?: string; lon?: number; lat?: number; feature: Feature<Geometry, DisputedProps>;
  /** The atlas's own sourced record of the dispute today, when it has one. */
  rec?: DisputedRecord;
  /** Natural Earth's areas only: whom each point of view (geo/disputed_pov.json `povs`) gives it to, '' for shown on its own. */
  pov?: string[];
}
/**
 * Natural Earth's points of view (geo/disputed_pov.json): 31 countries, the UN and the World Bank, and for each disputed
 * area, in the layer's order, the state each of them shows it as part of ('' when shown on its own or as no one's).
 */
export interface DisputedPovFile {
  source: { name: string; url: string; retrieved: string; license: string };
  povs: { code: string; iso3?: string; ar?: string; en?: string }[];
  /** Dependencies' sovereign states (the Falklands → the United Kingdom), for comparing an assignment with the holder. */
  sovereign: Record<string, string>;
  areas: string[][];
}
/**
 * A dispute as the atlas records it (curated/disputed.json): matched to a Natural Earth area by `ne` (its brk_name, and
 * `neAdmin` where two share a name), or an area of its own drawn from `shape` (geo/disputed_extra.json) or at `coords`.
 */
export interface DisputedRecord extends Bi, Provenance {
  id: string; ne?: string; neAdmin?: string; shape?: string; coords?: [number, number];
  status: string;
  /** Who holds it (ISO3), or `selfAdmin` for its own de facto authorities; the states party to the dispute. */
  control?: string[]; selfAdmin?: boolean; parties?: string[];
  /** The atlas's conflicts the dispute is part of. */
  conflictIds?: string[];
  /** International court rulings on it, oldest first, and the UN missions on the ground (ids in the file's `missions`). */
  rulings?: DisputeRuling[]; missions?: string[];
  note: Bi;
}
export interface DisputeRuling extends Bi { year: number; court: string; kind: string; source: string }
export interface UnMission extends Bi { from?: number; to?: number; sources: string[] }
export interface DisputedFile { asOf: string; note?: Bi; missions?: Record<string, UnMission>; areas: DisputedRecord[] }
export interface Conflict extends RawConflict {
  region: string; regionName: Bi; startYear: number | null; rank: number; events: string[]; chokepoints: string[];
  /** Disputed areas tied to it (curated/disputed.json `conflictIds`). */
  disputed: string[];
}
export interface Group {
  id: string; nameAr: string; nameEn: string; family: string; langAr?: string; langEn?: string;
  regionAr?: string; regionEn?: string; countries: string[]; noteAr?: string; noteEn?: string;
  features: Feature<Geometry, EthnicProps>[]; lon: number; lat: number;
}
/** A tie between two states. `evidence` restates its `sources` item by item, with each one's source class. */
export interface Edge extends RawEdge { id: string; evidence?: Evidence[]; confidence?: 'high' | 'medium' | 'low' }
export interface TimelineEvent extends RawEvent { year: number }
export interface SearchEntry { kind: Kind; id: string; ar: string; en: string; subAr: string; subEn: string; n: string }

export interface DB {
  raw: RawData;
  /** The on-demand parts of the data (data/files.ts PARTS) this model holds; the others arrive through data/parts.ts. */
  parts: Set<Part>;
  /** The model itself. React is handed a shallow copy each time a part arrives (so what it worked out from the model is
   *  worked out again); the map and the share links hold this one, which is the one that is changed in place. */
  root: DB;
  corrections: Correction[];
  /** The open-data refresh, or null when the file is missing or has never been filled. */
  live: LiveFile | null;
  nuclear: NuclearFile & { zoneById: Map<string, NuclearZone>; plants: Plant[]; plantSource: NuclearPlantFile['source'] };
  plantById: Map<string, Plant>;
  nsiteById: Map<string, NuclearSite>;
  isUnverified(kind: Kind, id: string): boolean;
  /** The class of a source link, from its domain (or the closest parent domain); null when unclassified. */
  sourceClass(url: string): SourceClass | null;
  features: Feature<Geometry, CountryProps>[];
  countries: Map<string, Country>;
  boundaries: Feature[];
  disputed: Disputed[];
  disputedById: Map<string, Disputed>;
  conflicts: Conflict[];
  conflictById: Map<string, Conflict>;
  conflictsAsOf?: string;
  intelNote?: Bi;
  religion: {
    /** The traditions Pew's groups split into, then the communities (also in traditionById, with their family in familyOf). */
    traditions: Tradition[]; communities: Community[]; traditionById: Map<string, Tradition>; families: typeof import('../config').RELIGION_FAMILIES;
    familyOf: Record<string, string>; coverageNote?: Bi; methodNote?: Bi; baseline?: ReligionBaseline; asOf?: string; countries: Record<string, CountryReligion>;
    /** The two years Pew's change is between, its note and sources (each state's shares are on its record). */
    change?: Omit<ReligionChangeRaw, 'countries' | 'counts'>;
  };
  ethnic: { features: Feature<Geometry, EthnicProps>[]; meta: unknown; groups: Map<string, Group>; families: string[] };
  resources: {
    types: ResourceType[]; typeById: Map<string, ResourceType>; classes: typeof import('../config').RESOURCE_CLASSES;
    classOf: Record<string, string>; entries: ResourceEntry[]; sites: Site[]; note?: Bi; coverageNote?: Bi;
  };
  siteById: Map<string, Site>;
  relations: {
    edgeTypes: EdgeType[]; edgeTypeById: Map<string, EdgeType>; edgeKinds: unknown;
    blocs: Bloc[]; blocById: Map<string, Bloc>; edges: Edge[]; bilateral: Record<string, unknown>;
    /** Ties and blocs that have ended (`validTo`): the year slider brings them back for the years they held. `edges`
     *  and `blocs` are the ones in force today; `allEdges` and `allBlocs` are both together. */
    pastEdges: Edge[]; allEdges: Edge[]; pastBlocs: Bloc[]; allBlocs: Bloc[];
    weights?: Record<string, Bi>; confidenceNote?: Bi;
  };
  military: Omit<MilitaryFile, 'values'>;
  bilateralFor(a: string, b: string): unknown;
  edgesBetween(a: string, b: string): Edge[];
  edgeById: Map<string, Edge>;
  chokepoints: Chokepoint[];
  chokeNote?: Bi;
  chokeById: Map<string, Chokepoint>;
  timeline: {
    range: unknown; categories: TimelineCategory[]; catById: Map<string, TimelineCategory>;
    boundaryLimitation?: Bi; events: TimelineEvent[];
  };
  eventById: Map<string, TimelineEvent>;
  /** The knowledge graph's non-state side: actors, their links, the structured drivers and the links between events. */
  graph: {
    actorTypes: Map<string, Bi>; linkTypes: Map<string, Bi>; driverCats: (Bi & { id: string })[]; eventLinkTypes: Map<string, Bi>;
    actors: Actor[]; actorById: Map<string, Actor>; links: ActorLink[]; drivers: Driver[]; eventLinks: EventLink[];
    actorsOf(conflictId: string): Actor[]; linksOf(conflictId: string): ActorLink[]; driversOf(conflictId: string): Driver[];
    /** Links an entity reference takes part in, either end. */
    linksFor(ref: string): ActorLink[];
    /** Event links into and out of one event. */
    eventLinksFor(eventId: string): EventLink[];
  };
  sources: RawData['sources'];
  datasetById: Map<string, Dataset>;
  referenceById: Map<string, Reference>;
  get(kind: Kind, id: string): unknown;
  exists(kind: Kind, id: string): boolean;
  countriesOf(kind: Kind, id: string): string[];
  anchorOf(kind: Kind, id: string): [number, number] | null;
  nameOf(kind: Kind, id: string, lang: Lang): string;
  searchIndex: SearchEntry[];
  search(q: string, limit?: number): SearchEntry[];
  stats: Record<'countries' | 'conflicts' | 'groups' | 'religionCountries' | 'edges' | 'blocs' | 'events' | 'chokepoints' | 'sites' | 'disputed', number>;
}
