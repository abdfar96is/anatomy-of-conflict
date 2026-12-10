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
/** Files the atlas can do without: a missing open-data refresh falls back to the Natural Earth figures. */
export const OPTIONAL_FILES: readonly FileKey[] = ['live'];
export const CONFLICT_FILES = ['cMideast', 'cEurope', 'cAsia', 'cAfrica', 'cAmericas'] as const;

/**
 * Files left out of the first load and fetched when the reader first needs them (data/parts.ts): the knowledge
 * graph's actors and drivers with the first record opened, the network or the search; the corrections with the
 * sources view. Node scripts and tests still read every file of FILES.
 */
export const PARTS = { graph: ['actors', 'drivers'], corrections: ['corrections'] } as const satisfies Record<string, readonly FileKey[]>;
export type Part = keyof typeof PARTS;
export const DEFERRED_FILES: readonly FileKey[] = Object.values(PARTS).flat();
