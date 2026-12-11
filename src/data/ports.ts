// The World Port Index (Pub. 150) of the US National Geospatial-Intelligence Agency: a work of the United States
// government, in the public domain. Built by scripts/build-ports.py and loaded on demand (ports/ports.json, meta.json).
//
// What this is, and is not. It is a navigator's reference: where each port is and what a ship finds there. It
// carries no traffic or trade figure, so it does not say how busy or how important a port is; the "harbor size" is
// the source's own class. Much of it is "not stated": a blank is never read as "no". Names, countries and water
// bodies are as the source writes them, and the country of a port is the source's attribution, not the atlas's.

import type { Bi } from '../i18n/format';

/** The source's harbor size classes, in key order (the last: the source states none). */
export const PORT_SIZES = ['large', 'medium', 'small', 'vsmall', 'none'] as const;
export type PortSize = (typeof PORT_SIZES)[number];
export const PORT_SIZE_LABEL: Record<PortSize, Bi> = {
  large: { ar: 'كبير', en: 'Large' },
  medium: { ar: 'متوسط', en: 'Medium' },
  small: { ar: 'صغير', en: 'Small' },
  vsmall: { ar: 'صغير جداً', en: 'Very small' },
  none: { ar: 'الحجم غير مذكور', en: 'Size not stated' },
};
/** The sequential-scale position of each size's colour (the largest the darkest); `none` is drawn grey. */
export const PORT_TONE: Record<PortSize, number> = { large: 0.95, medium: 0.7, small: 0.45, vsmall: 0.25, none: 0 };

/** The lists of the file's classes, by their index, in both languages ('' is "not stated" and has no label). */
export const PORT_TYPE_LABEL: Bi[] = [
  { ar: 'ساحلي طبيعي', en: 'Coastal (natural)' }, { ar: 'ساحلي بحاجز أمواج', en: 'Coastal (breakwater)' }, { ar: 'ساحلي ببوابات مدّ', en: 'Coastal (tide gates)' },
  { ar: 'نهري طبيعي', en: 'River (natural)' }, { ar: 'نهري بأحواض', en: 'River (basins)' }, { ar: 'نهري ببوابات مدّ', en: 'River (tide gates)' },
  { ar: 'قناة أو بحيرة', en: 'Canal or lake' }, { ar: 'مرسى مكشوف', en: 'Open roadstead' }, { ar: 'ملجأ أعاصير', en: 'Typhoon harbor' },
];
export const PORT_USE_LABEL: Bi[] = [{ ar: 'بضائع', en: 'Cargo' }, { ar: 'صيد', en: 'Fishing' }, { ar: 'عبّارات', en: 'Ferry' }, { ar: 'عسكري', en: 'Military' }];
export const PORT_SHELTER_LABEL: Bi[] = [{ ar: 'ممتازة', en: 'Excellent' }, { ar: 'جيدة', en: 'Good' }, { ar: 'مقبولة', en: 'Fair' }, { ar: 'ضعيفة', en: 'Poor' }, { ar: 'لا حماية', en: 'None' }];
export const PORT_REPAIR_LABEL: Bi[] = [{ ar: 'كبرى', en: 'Major' }, { ar: 'متوسطة', en: 'Moderate' }, { ar: 'محدودة', en: 'Limited' }, { ar: 'طارئة فقط', en: 'Emergency only' }, { ar: 'لا إصلاحات', en: 'None' }];
export const PORT_GRADE_LABEL: Bi[] = [{ ar: 'كبير', en: 'Large' }, { ar: 'متوسط', en: 'Medium' }, { ar: 'صغير', en: 'Small' }, { ar: 'لا يوجد', en: 'None' }];

/** The Yes / No / not stated answers the file keeps, in bit order (scripts/build-ports.py FLAGS). */
export const PORT_FLAGS = ['container', 'roro', 'solid', 'liquid', 'breakbulk', 'oil', 'lng', 'wharves', 'anchorage', 'cranes', 'entry', 'pilot', 'tugs', 'vts', 'security', 'fuel', 'diesel', 'water', 'provisions', 'medical', 'rail', 'airport'] as const;
export type PortFlag = (typeof PORT_FLAGS)[number];
export const PORT_FLAG_LABEL: Record<PortFlag, Bi> = {
  container: { ar: 'حاويات', en: 'Container' }, roro: { ar: 'دحرجة (Ro-Ro)', en: 'Ro-Ro' }, solid: { ar: 'بضائع صبّ جافة', en: 'Solid bulk' },
  liquid: { ar: 'بضائع صبّ سائلة', en: 'Liquid bulk' }, breakbulk: { ar: 'بضائع عامة', en: 'Breakbulk' }, oil: { ar: 'محطة نفط', en: 'Oil terminal' },
  lng: { ar: 'محطة غاز مسال', en: 'LNG terminal' }, wharves: { ar: 'أرصفة', en: 'Wharves' }, anchorage: { ar: 'منطقة رسوّ', en: 'Anchorage' },
  cranes: { ar: 'رافعات حاويات', en: 'Container cranes' }, entry: { ar: 'ميناء دخول أول', en: 'First port of entry' }, pilot: { ar: 'إرشاد إلزامي', en: 'Compulsory pilotage' },
  tugs: { ar: 'قاطرات مساعدة', en: 'Tug assistance' }, vts: { ar: 'خدمة حركة السفن', en: 'Vessel traffic service' }, security: { ar: 'أمن الميناء', en: 'Port security' },
  fuel: { ar: 'زيت وقود', en: 'Fuel oil' }, diesel: { ar: 'ديزل', en: 'Diesel oil' }, water: { ar: 'مياه شرب', en: 'Potable water' },
  provisions: { ar: 'مؤن', en: 'Provisions' }, medical: { ar: 'مرافق طبية', en: 'Medical facilities' }, rail: { ar: 'وصلة سكة حديد', en: 'Rail connection' },
  airport: { ar: 'مطار قريب', en: 'Airport nearby' },
};
/** The cargo facilities the lens can narrow the map to (a port shows when the source answers Yes). */
export const PORT_CARGO = ['container', 'oil', 'lng', 'roro', 'solid', 'liquid'] as const satisfies readonly PortFlag[];
/** How a port's file groups the answers. */
export const PORT_FLAG_GROUPS: { id: string; flags: readonly PortFlag[] }[] = [
  { id: 'cargo', flags: ['container', 'cranes', 'roro', 'solid', 'liquid', 'breakbulk', 'oil', 'lng', 'wharves', 'anchorage'] },
  { id: 'entry', flags: ['entry', 'pilot', 'tugs', 'vts', 'security'] },
  { id: 'supply', flags: ['fuel', 'diesel', 'water', 'provisions', 'medical', 'rail', 'airport'] },
];
/** The measures the file keeps, in metres (scripts/build-ports.py MEASURES). */
export const PORT_MEASURES = ['tide', 'channel', 'anchor', 'pier', 'oilDepth', 'lngDepth', 'length', 'beam', 'draft'] as const;
export type PortMeasure = (typeof PORT_MEASURES)[number];

export interface PortSource { name: string; publisher: string; url: string; license: string; credit: string }
export interface PortMeta {
  source: PortSource; retrieved: string; retrievedFrom: string;
  counts: { ports: number; lands: number; states: number; noState: number; repeatedNumbers: number; bySize: Record<string, number>; stated: Record<string, number> };
}
/** The file's lists and columns: one entry per port in each column. */
export interface RawPorts {
  lands: string[]; iso: string[]; waters: string[]; pubs: { name: string; url: string }[];
  sizes: string[]; types: string[]; uses: string[]; shelter: string[]; repairs: string[]; grades: string[]; flags: string[]; measures: string[];
  id: string[]; n: string[]; an: string[]; lo: string[]; x: number[]; y: number[]; l: number[]; w: number[]; p: number[];
  s: number[]; t: number[]; u: number[]; sh: number[]; rp: number[]; dd: number[]; rw: number[]; fy: number[]; fn: number[];
  tide: number[]; channel: number[]; anchor: number[]; pier: number[]; oilDepth: number[]; lngDepth: number[]; length: number[]; beam: number[]; draft: number[];
}
export interface Port {
  /** The source's World Port Index number (a letter is added where the source uses one number for two ports). */
  id: string; name: string; alt: string; locode: string; coords: [number, number]; size: PortSize;
  /** The country and the water body as the source writes them. */
  land: string; water: string;
  /** The atlas's state for the source's country, where the atlas draws one. */
  iso3?: string;
  /** Indexes into the label lists above; -1 where the source states nothing. */
  type: number; use: number; shelter: number; repairs: number; dryDock: number; railway: number;
  /** The source's answers: true Yes, false No, absent not stated. */
  flags: Partial<Record<PortFlag, boolean>>;
  /** Metres; absent where the source states none. */
  m: Partial<Record<PortMeasure, number>>;
  /** The Sailing Directions volume that describes the port. */
  pub: { name: string; url: string } | null;
}
export interface Ports { ports: Port[]; byId: Map<string, Port>; byState: Map<string, Port[]>; meta: PortMeta }

/** Build the model (pure; exported for tests). */
export function buildPorts(raw: RawPorts, meta: PortMeta): Ports {
  // an index pointing at the list's '' entry (the last) means "not stated"
  const ix = (list: string[], i: number) => (list[i] ? i : -1);
  const ports = raw.id.map((id, i): Port => {
    const flags: Partial<Record<PortFlag, boolean>> = {}, m: Partial<Record<PortMeasure, number>> = {};
    raw.flags.forEach((f, bit) => { if (raw.fy[i]! >> bit & 1) flags[f as PortFlag] = true; else if (raw.fn[i]! >> bit & 1) flags[f as PortFlag] = false; });
    for (const k of PORT_MEASURES) { const v = raw[k][i]!; if (v > 0) m[k] = v / 10; }
    const iso = raw.iso[raw.l[i]!], pub = raw.pubs[raw.p[i]!];
    return {
      id, name: raw.n[i]!, alt: raw.an[i]!, locode: raw.lo[i]!, coords: [raw.x[i]! / 10000, raw.y[i]! / 10000], size: PORT_SIZES[raw.s[i]!] ?? 'none',
      land: raw.lands[raw.l[i]!]!, water: raw.waters[raw.w[i]!] ?? '', ...(iso ? { iso3: iso } : {}),
      type: ix(raw.types, raw.t[i]!), use: ix(raw.uses, raw.u[i]!), shelter: ix(raw.shelter, raw.sh[i]!), repairs: ix(raw.repairs, raw.rp[i]!),
      dryDock: ix(raw.grades, raw.dd[i]!), railway: ix(raw.grades, raw.rw[i]!), flags, m, pub: pub?.name ? pub : null,
    };
  });
  const byState = new Map<string, Port[]>();
  for (const p of ports) if (p.iso3) { const l = byState.get(p.iso3); if (l) l.push(p); else byState.set(p.iso3, [p]); }
  return { ports, byId: new Map(ports.map((p) => [p.id, p])), byState, meta };
}

/** Whether a port passes the lens's switches: its size class is on and, with a facility chosen, the source answers Yes for it. */
export const portShown = (p: Port, sizes: Set<string>, facility: string | null) => sizes.has(p.size) && (!facility || p.flags[facility as PortFlag] === true);
export const visiblePorts = (M: Ports, sizes: Set<string>, facility: string | null) => M.ports.filter((p) => portShown(p, sizes, facility));
/** How many ports the source gives any answer (Yes or No) for a facility. */
export const portsStated = (M: Ports, f: PortFlag) => M.meta.counts.stated[f] ?? 0;

// ---- on-demand loading, shared by the map, the lens card, the layer and the dossier

let state: Ports | null = null;
let loading: Promise<Ports> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getPorts = () => state;
export const portsFailed = () => failed;
export function subscribePorts(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setPorts(m: Ports | null) { state = m; loading = null; failed = false; notify(); }

export function loadPorts(base = import.meta.env.BASE_URL + 'data/'): Promise<Ports> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    loading = Promise.all([get<RawPorts>('ports/ports.json'), get<PortMeta>('ports/meta.json')])
      .then(([raw, meta]) => { state = buildPorts(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
