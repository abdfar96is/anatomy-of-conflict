// GeoEPR 2021 (ETH Zurich, CC BY-NC-SA 4.0): the settlement areas of politically relevant ethnic groups, state by
// state, 1946 to 2021. A trial beside the atlas's own indicative extents, which stay: the Ethnic lens can show either.
// Loaded on demand (ethnic/geoepr.topo.json, built by scripts/build-geoepr.ts, and its meta file).
//
// The rows are the dataset's: its group names (English, as coded), its states (Gleditsch-Ward), its settlement types
// and its periods. Nothing is matched to the atlas's own groups or states beyond an identical name.

import type { Feature, MultiPolygon, Polygon } from 'geojson';
import type { Bi, Lang } from '../i18n/format';
import { topoFeatures, type Topology } from './topo';
import type { DB } from './types';

/** The codebook's settlement types, in its order (a row stores the index). */
export const EPR_TYPES = ['regional', 'urban', 'regionalUrban', 'migrant', 'dispersed', 'statewide', 'aggregate'] as const;
export type EprType = (typeof EPR_TYPES)[number];
export const EPR_TYPE_LABEL: Record<EprType, Bi> = {
  regional: { ar: 'متمركزة في إقليم', en: 'Regionally based' },
  urban: { ar: 'حضرية', en: 'Urban' },
  regionalUrban: { ar: 'إقليمية وحضرية', en: 'Regional and urban' },
  migrant: { ar: 'متنقّلة', en: 'Migrant' },
  dispersed: { ar: 'متفرّقة', en: 'Dispersed' },
  statewide: { ar: 'على امتداد الدولة', en: 'Statewide' },
  aggregate: { ar: 'مجموعة جامعة', en: 'Aggregate' },
};

export interface EprSource { name: string; publisher: string; released: string; url: string; file: string; codebook: string; license: string; licenseUrl: string; citation: string }
export interface EprMeta {
  source: EprSource; range: [number, number]; types: string[];
  /** Arabic names of the dataset's states (null where the atlas has none). */
  states: Record<string, string | null>;
  rows: { source: number; byType: Record<string, number>; entries: number; withOutline: number; outlineLost: number };
  simplification: { toleranceDeg: number; gridDeg: number; minRingSqDeg: number; pointsSource: number; pointsKept: number };
}
interface RawProps { id: string; g: number; n: string; s: string; gw: number; t: number; p: [number, number][]; km?: number }

/** One group in one state with one outline (or none), and the periods the dataset gives it. */
export interface EprEntry {
  id: string; groupId: number; name: string;
  /** The name the dataset writes, kept only where the atlas shows another (see EPR_RENAMED). */
  sourceName?: string;
  state: string; gw: number; type: EprType;
  periods: [number, number][];
  /** The area the dataset records for the outline, in square kilometres. */
  km2?: number;
  /** Its settlement area (for a statewide group, its state's own outline as the dataset gives it); null for the types the dataset gives none. */
  feature: Feature<Polygon | MultiPolygon, { id: string }> | null;
}
export interface GeoEpr { entries: EprEntry[]; byId: Map<string, EprEntry>; meta: EprMeta }

/**
 * Names the atlas shows in place of the dataset's, by the dataset's group id: the owner's editorial choice. The built
 * file keeps the dataset's name, the outline is untouched, and the area's file states the change (the licence, CC
 * BY-NC-SA, asks that changes be indicated).
 * - 66302000: the area GeoEPR codes in Jordan as "Palestinian Arabs" is shown as "Jordanian Arabs" (17 December 2026).
 */
export const EPR_RENAMED: Readonly<Record<number, string>> = { 66302000: 'Jordanian Arabs' };

/** Build the model from the TopoJSON and its metadata (pure; exported for tests). */
export function buildGeoEpr(topo: Topology, meta: EprMeta): GeoEpr {
  const shapes = new Map(topoFeatures<RawProps>(topo, 'groups').map((f) => [f.properties.id, f.geometry]));
  const entries = (topo.objects.groups?.geometries ?? []).map((g): EprEntry => {
    const p = g.properties as unknown as RawProps, geometry = shapes.get(p.id);
    const renamed = EPR_RENAMED[p.g];
    return {
      id: p.id, groupId: p.g, name: renamed ?? p.n, ...(renamed ? { sourceName: p.n } : {}), state: p.s, gw: p.gw, type: EPR_TYPES[p.t]!, periods: p.p, ...(p.km ? { km2: p.km } : {}),
      feature: geometry ? { type: 'Feature', properties: { id: p.id }, geometry } : null,
    };
  });
  return { entries, byId: new Map(entries.map((e) => [e.id, e])), meta };
}

/** The year the data shows for a year of the atlas: its own range, so today is shown as its last year. */
export const eprYear = (G: GeoEpr, year: number) => Math.min(G.meta.range[1], Math.max(G.meta.range[0], year));
export const eprIn = (e: EprEntry, year: number) => e.periods.some(([from, to]) => from <= year && year <= to);
/** The entries in force in a year (clamped to the data's range). */
export function eprAt(G: GeoEpr, year: number): EprEntry[] {
  const y = eprYear(G, year);
  return G.entries.filter((e) => eprIn(e, y));
}
/** A state's name: Arabic where the atlas has one for the dataset's state, else as the dataset writes it. */
export const eprState = (G: GeoEpr, e: EprEntry, lang: Lang) => (lang === 'ar' ? G.meta.states[e.state] ?? e.state : e.state);

/** The atlas's own group that carries exactly the same English name, if any: a match of names and nothing more. */
export const eprAtlasGroup = (db: DB, e: EprEntry) => [...db.ethnic.groups.values()].find((g) => g.nameEn === e.name) ?? null;
/**
 * A group's name. The dataset names its groups in English only: in Arabic the atlas's own name is used where one of
 * its groups carries exactly the same English name, and otherwise the name stays as the dataset writes it.
 */
export const eprName = (db: DB, e: EprEntry, lang: Lang) => (lang === 'ar' ? eprAtlasGroup(db, e)?.nameAr ?? e.name : e.name);
/** The settlement types the dataset draws an area for; a statewide group's area is its state's own outline. */
export const EPR_DRAWN: readonly EprType[] = ['statewide', 'regional', 'regionalUrban', 'aggregate'];
/** The categorical colour slot of each drawn type. */
export const EPR_SLOT: Record<string, number> = { statewide: 2, regional: 1, regionalUrban: 4, aggregate: 5 };

// ---- on-demand loading, shared by the map, the lens card and the dossier

let state: GeoEpr | null = null;
let loading: Promise<GeoEpr> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getGeoEpr = () => state;
export const geoEprFailed = () => failed;
export function subscribeGeoEpr(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setGeoEpr(g: GeoEpr | null) { state = g; failed = false; notify(); }

export function loadGeoEpr(base = import.meta.env.BASE_URL + 'data/'): Promise<GeoEpr> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    loading = Promise.all([
      fetch(base + 'ethnic/geoepr.topo.json').then((r) => { if (!r.ok) throw new Error(`geoepr: HTTP ${r.status}`); return r.json() as Promise<Topology>; }),
      fetch(base + 'ethnic/geoepr.meta.json').then((r) => { if (!r.ok) throw new Error(`geoepr meta: HTTP ${r.status}`); return r.json() as Promise<EprMeta>; }),
    ]).then(([topo, meta]) => { state = buildGeoEpr(topo, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
