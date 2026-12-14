// Named military land-use areas mapped in OpenStreetMap, as the Overture Maps Foundation distributes them (ODbL 1.0),
// built by scripts/build-milsites.py and loaded on demand (milsites/sites.json and meta.json).
//
// What this is, and is not. It is what volunteers have mapped and named: its coverage differs widely between states,
// it does not show whether a site is in use today, and it has no reliable field for the state that operates a site.
// The state kept for a site is the one it LIES IN, worked out at build time from the atlas's own outlines; it says
// nothing about whose forces use it, so a foreign base cannot be told from a national one. Names are as mapped.

import type { Bi } from '../i18n/format';

/** The lens's classes, in key order (the build script folds OpenStreetMap's `military=*` values into them). */
export const MIL_CLASSES = ['base', 'airfield', 'naval', 'barracks', 'range', 'training', 'other'] as const;
export type MilClass = (typeof MIL_CLASSES)[number];
export const MIL_CLASS_LABEL: Record<MilClass, Bi> = {
  base: { ar: 'قاعدة', en: 'Base' },
  airfield: { ar: 'مطار عسكري', en: 'Airfield' },
  naval: { ar: 'قاعدة بحرية', en: 'Naval base' },
  barracks: { ar: 'ثكنات', en: 'Barracks' },
  range: { ar: 'ميدان رماية أو منطقة خطر', en: 'Range or danger area' },
  training: { ar: 'منطقة تدريب', en: 'Training area' },
  other: { ar: 'أرض عسكرية دون تصنيف أدق', en: 'Military land, not classed further' },
};
/** The categorical colour slot of each class. */
export const MIL_SLOT: Record<MilClass, number> = { base: 2, airfield: 0, naval: 1, barracks: 4, range: 6, training: 3, other: 7 };
/** The military-style symbol of each class (ui/pictograms.ts): an installation frame in the class's colour with its icon. */
export const MIL_PICTO: Record<MilClass, string> = {
  base: 'milBase', airfield: 'milAirfield', naval: 'milNaval', barracks: 'milBarracks', range: 'milRange', training: 'milTraining', other: 'milOther',
};

export interface MilSource { name: string; publisher: string; url: string; attributionUrl: string; osmUrl: string; license: string; licenseUrl: string; credit: string }
export interface MilMeta {
  source: MilSource; release: string; retrieved: string;
  counts: { sites: number; states: number; noState: number; unnamedLeftOut: number; featureClassesLeftOut: number; underOneHectareLeftOut: number; byClass: Record<string, number> };
}
/** The file's columns: one entry per site in each. */
export interface RawMilsites { release: string; classes: string[]; iso: string[]; id: string[]; n: string[]; x: number[]; y: number[]; t: number[]; a: number[]; c: number[] }
export interface MilSite {
  /** The OpenStreetMap object: n, w or r (node, way, relation) and its number. */
  id: string; name: string; coords: [number, number]; cls: MilClass;
  /** Its mapped area in square kilometres. */
  km2: number;
  /** The state it lies in by the atlas's outlines (not the state that operates it), where one was found. */
  iso3?: string;
}
export interface Milsites { sites: MilSite[]; byId: Map<string, MilSite>; byState: Map<string, MilSite[]>; meta: MilMeta }

/** Build the model (pure; exported for tests). */
export function buildMilsites(raw: RawMilsites, meta: MilMeta): Milsites {
  const sites = raw.id.map((id, i): MilSite => ({
    id, name: raw.n[i]!, coords: [raw.x[i]! / 1000, raw.y[i]! / 1000], cls: (raw.classes[raw.t[i]!] as MilClass | undefined) ?? 'other', km2: raw.a[i]! / 100,
    ...(raw.c[i]! >= 0 ? { iso3: raw.iso[raw.c[i]!]! } : {}),
  }));
  const byState = new Map<string, MilSite[]>();
  for (const s of sites) if (s.iso3) { const l = byState.get(s.iso3); if (l) l.push(s); else byState.set(s.iso3, [s]); }
  return { sites, byId: new Map(sites.map((s) => [s.id, s])), byState, meta };
}

/** The sites of the classes switched on. */
export const visibleMilsites = (M: Milsites, classes: Set<string>) => M.sites.filter((s) => classes.has(s.cls));
/** A site's size class by its mapped area: the lower bounds in square kilometres. */
export const MIL_AREA = [0, 1, 10, 100] as const;
export const milSize = (km2: number) => MIL_AREA.filter((b) => km2 >= b).length - 1;
/** The object's page on openstreetmap.org. */
export const osmUrl = (id: string) => `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[id[0] as 'n' | 'w' | 'r'] ?? 'way'}/${id.slice(1)}`;

// ---- on-demand loading, shared by the map, the lens card, the layer and the dossier

let state: Milsites | null = null;
let loading: Promise<Milsites> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getMilsites = () => state;
export const milsitesFailed = () => failed;
export function subscribeMilsites(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setMilsites(m: Milsites | null) { state = m; loading = null; failed = false; notify(); }

export function loadMilsites(base = import.meta.env.BASE_URL + 'data/'): Promise<Milsites> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    loading = Promise.all([get<RawMilsites>('milsites/sites.json'), get<MilMeta>('milsites/meta.json')])
      .then(([raw, meta]) => { state = buildMilsites(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
