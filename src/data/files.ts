// Data files the atlas loads, relative to public/data/. Kept apart from load.ts so Node scripts can import it.

export const FILES = {
  countries: 'geo/countries.json',
  index: 'geo/country_index.json',
  boundaries: 'geo/boundary_lines.json',
  disputed: 'geo/disputed_areas.json',
  disputedExtra: 'geo/disputed_extra.json',
  disputedPov: 'geo/disputed_pov.json',
  disputedRec: 'curated/disputed.json',
  choke: 'curated/chokepoints.json',
  intel: 'curated/country_intel.json',
  ethnic: 'curated/ethnic_groups.json',
  relations: 'curated/relations.json',
  religions: 'curated/religions.json',
  resources: 'curated/resources.json',
  sources: 'curated/sources.json',
  timeline: 'curated/timeline.json',
  actors: 'curated/actors.json',
  drivers: 'curated/drivers.json',
  cAfrica: 'curated/conflicts/africa.json',
  cAmericas: 'curated/conflicts/americas.json',
  cAsia: 'curated/conflicts/asia.json',
  cEurope: 'curated/conflicts/europe.json',
  cMideast: 'curated/conflicts/middle-east.json',
  corrections: 'curated/corrections.json',
  sourceClasses: 'curated/source_classes.json',
  figureNotes: 'curated/figure_notes.json',
  nuclear: 'curated/nuclear.json',
  nuclearPlants: 'curated/nuclear_plants.json',
  military: 'curated/military.json',
  live: 'live/indicators.json',
} as const;

export type FileKey = keyof typeof FILES;
/**
 * The map's shapes as the browser fetches them: the four GeoJSON files packed into one TopoJSON file by
 * scripts/build-geo.ts (nothing simplified; a shared border stored once). The GeoJSON files stay the source: Node
 * scripts and tests read them, and a test checks that the pack decodes to exactly them.
 */
export const PACKED = {
  file: 'geo/world.topo.json',
  sources: { countries: FILES.countries, boundaries: FILES.boundaries, disputed: FILES.disputed, disputedExtra: FILES.disputedExtra },
} as const;
/** Files the atlas can do without: a missing open-data refresh falls back to the Natural Earth figures. */
export const OPTIONAL_FILES: readonly FileKey[] = ['live'];
export const CONFLICT_FILES = ['cMideast', 'cEurope', 'cAsia', 'cAfrica', 'cAmericas'] as const;
/**
 * The conflicts' reading text: what only a conflict's file and the tours show. The first load fetches the five
 * conflict files without it, in one file (CONFLICT_CORE, written by scripts/build-conflict-core.ts); the whole files
 * come with the `graph` part, which a conflict's file asks for anyway.
 */
export const CONFLICT_TEXT = ['history', 'politicalCauses', 'territorialClaims', 'strategicInterests', 'ethnoReligious', 'ethnoReligiousNote', 'dimensionNote', 'status', 'recent', 'sources'] as const;
export const CONFLICT_CORE = 'core/conflicts.json';

/**
 * Files left out of the first load and fetched when the reader first needs them (data/parts.ts). Node scripts and
 * tests still read every file of FILES.
 * - `world`: the thematic data of every lens but the overview and of the files (app/store.ts worldNeeded says when).
 * - `graph`: the knowledge graph's actors and drivers, and the conflicts' reading text (CONFLICT_TEXT), with the first
 *   file that reads them, the network or the search.
 * - `corrections`: with the sources view.
 */
export const PARTS = {
  world: ['choke', 'ethnic', 'relations', 'religions', 'resources', 'sources', 'sourceClasses', 'figureNotes', 'nuclear', 'nuclearPlants', 'military'],
  graph: ['actors', 'drivers', ...CONFLICT_FILES],
  corrections: ['corrections'],
} as const satisfies Record<string, readonly FileKey[]>;
export type Part = keyof typeof PARTS;
export const DEFERRED_FILES: readonly FileKey[] = Object.values(PARTS).flat();
