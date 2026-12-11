// The ports table of IMF PortWatch (the International Monetary Fund with the University of Oxford), used with the
// IMF's permission. Built by scripts/build-portwatch.py and loaded on demand (ports/traffic.json, traffic-meta.json).
//
// What this is, and is not. Every figure is the source's ESTIMATE from ship tracking signals (AIS): the yearly
// average number of ships calling at a port over 2019-2025, its dominant traded industries and its share of its
// country's maritime trade. None is an official statistic, and the source says so. The country of a port is the
// source's attribution and wording. The match to a port of the World Port Index is worked out at build time, two
// ways only (the same UN/LOCODE, or each other's nearest port within 15 km), and is labelled with its basis.

import type { Bi } from '../i18n/format';

/** The source's ship categories, in key order: all ships, then its five categories. */
export const PW_SHIPS = ['total', 'container', 'dryBulk', 'general', 'roro', 'tanker'] as const;
export type PwShip = (typeof PW_SHIPS)[number];
export const PW_SHIP_LABEL: Record<PwShip, Bi> = {
  total: { ar: 'كل السفن', en: 'All ships' },
  container: { ar: 'سفن حاويات', en: 'Container ships' },
  dryBulk: { ar: 'ناقلات صبّ جاف', en: 'Dry bulk carriers' },
  general: { ar: 'سفن بضائع عامة', en: 'General cargo ships' },
  roro: { ar: 'سفن دحرجة (Ro-Ro)', en: 'Ro-Ro ships' },
  tanker: { ar: 'ناقلات (نفط وسوائل)', en: 'Tankers' },
};
/** The source's thirteen industries (groups of HS sections), by the file's index. */
export const PW_INDUSTRY_LABEL: Bi[] = [
  { ar: 'حيوانات ومنتجات حيوانية', en: 'Animal & animal products' }, { ar: 'منتجات نباتية', en: 'Vegetable products' },
  { ar: 'أغذية مصنّعة ومشروبات', en: 'Prepared foodstuffs & beverages' }, { ar: 'منتجات معدنية (منها النفط والخامات)', en: 'Mineral products' },
  { ar: 'كيماويات وصناعات مرتبطة', en: 'Chemical & allied industries' }, { ar: 'بلاستيك ومطاط وجلود', en: 'Plastics, rubber, leather' },
  { ar: 'أخشاب ومنتجاتها', en: 'Wood & wood products' }, { ar: 'منسوجات وأحذية', en: 'Textiles & footwear' },
  { ar: 'حجر وزجاج', en: 'Stone & glass' }, { ar: 'معادن', en: 'Metals' },
  { ar: 'آلات ومعدات كهربائية', en: 'Machinery & electrical equipment' }, { ar: 'مركبات ومعدات نقل', en: 'Vehicles & equipment' },
  { ar: 'متفرقات', en: 'Miscellaneous' },
];
/** The lower bounds of the size classes, in ships calling a year. */
export const PW_BREAKS = [1, 50, 200, 1000, 5000] as const;
export const pwClass = (calls: number) => PW_BREAKS.filter((b) => calls >= b).length - 1;

export interface PwSource { name: string; publisher: string; url: string; termsUrl: string; license: string; credit: string; period: string }
export interface PwMeta {
  source: PwSource; retrieved: string;
  counts: { ports: number; lands: number; matchedByLocode: number; matchedByPosition: number; unmatched: number; callsTotal: number };
}
/** The file's lists and columns: one entry per port in each column. */
export interface RawTraffic {
  lands: string[]; iso: string[]; industries: string[]; ships: string[];
  id: string[]; n: string[]; lo: string[]; x: number[]; y: number[]; l: number[];
  total: number[]; container: number[]; dryBulk: number[]; general: number[]; roro: number[]; tanker: number[];
  i1: number[]; i2: number[]; i3: number[]; si: number[]; se: number[]; w: string[]; wb: number[]; wk: number[];
}
export interface PwPort {
  /** PortWatch's own id. */
  id: string; name: string; locode: string; coords: [number, number];
  /** The country as the source writes it, and the ISO code the source gives it. */
  land: string; iso3: string;
  /** The yearly average number of ships calling, 2019-2025, as the source estimates it. */
  calls: Record<PwShip, number>;
  /** Indexes into PW_INDUSTRY_LABEL, the most dominant first. */
  industries: number[];
  /** Its share of its country's maritime imports and exports, in per cent; absent where the source gives none. */
  shareImport?: number; shareExport?: number;
  /** The port of the World Port Index matched to it, on what basis, and how far apart the two positions are. */
  wpi?: { id: string; basis: 'locode' | 'near'; km: number };
}
export interface Traffic { ports: PwPort[]; byId: Map<string, PwPort>; byState: Map<string, PwPort[]>; byWpi: Map<string, PwPort>; meta: PwMeta }

/** Build the model (pure; exported for tests). */
export function buildTraffic(raw: RawTraffic, meta: PwMeta): Traffic {
  const ports = raw.id.map((id, i): PwPort => ({
    id, name: raw.n[i]!, locode: raw.lo[i]!, coords: [raw.x[i]! / 10000, raw.y[i]! / 10000], land: raw.lands[raw.l[i]!]!, iso3: raw.iso[raw.l[i]!]!,
    calls: { total: raw.total[i]!, container: raw.container[i]!, dryBulk: raw.dryBulk[i]!, general: raw.general[i]!, roro: raw.roro[i]!, tanker: raw.tanker[i]! },
    industries: [raw.i1[i]!, raw.i2[i]!, raw.i3[i]!].filter((x) => x >= 0),
    ...(raw.si[i]! >= 0 ? { shareImport: raw.si[i]! / 100 } : {}), ...(raw.se[i]! >= 0 ? { shareExport: raw.se[i]! / 100 } : {}),
    ...(raw.w[i] ? { wpi: { id: raw.w[i]!, basis: raw.wb[i] === 0 ? 'locode' as const : 'near' as const, km: raw.wk[i]! / 10 } } : {}),
  }));
  const byState = new Map<string, PwPort[]>(), byWpi = new Map<string, PwPort>();
  for (const p of ports) {
    const l = byState.get(p.iso3); if (l) l.push(p); else byState.set(p.iso3, [p]);
    if (p.wpi) byWpi.set(p.wpi.id, p);
  }
  return { ports, byId: new Map(ports.map((p) => [p.id, p])), byState, byWpi, meta };
}

const ship = (s: string): PwShip => ((PW_SHIPS as readonly string[]).includes(s) ? s as PwShip : 'total');
/** The ports with at least one ship of the category calling a year, the busiest first. */
export const visibleTraffic = (M: Traffic, s: string) => { const k = ship(s); return M.ports.filter((p) => p.calls[k] > 0).sort((a, b) => b.calls[k] - a.calls[k]); };
export const pwCalls = (p: PwPort, s: string) => p.calls[ship(s)];

// ---- on-demand loading, shared by the map, the lens card, the layer and the dossiers

let state: Traffic | null = null;
let loading: Promise<Traffic> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getTraffic = () => state;
export const trafficFailed = () => failed;
export function subscribeTraffic(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setTraffic(m: Traffic | null) { state = m; loading = null; failed = false; notify(); }

export function loadTraffic(base = import.meta.env.BASE_URL + 'data/'): Promise<Traffic> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    loading = Promise.all([get<RawTraffic>('ports/traffic.json'), get<PwMeta>('ports/traffic-meta.json')])
      .then(([raw, meta]) => { state = buildTraffic(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
