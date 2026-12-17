// Guided tours: short stories stitched from entities that exist in the data.
// A step sets the lens, selects one entity (the map flies to it) and shows that entity's own text, trimmed.
// This file holds the tour list (shared with the shell's tours menu and palette) and the player's helpers.

import { atlas, type Filters } from '../../app/store';
import { SEVERITY, type LensId } from '../../config';
import type { DB, Kind } from '../../data/types';
import type { Bi, Lang } from '../../i18n/format';
import { registerStrings } from '../../i18n/strings';
import { sevVar } from '../../ui/palette';

registerStrings({
  ar: {
    'kind.country': 'دولة',
    'kind.conflict': 'نزاع',
    'kind.group': 'مجموعة عرقية',
    'kind.religion': 'ديانة',
    'kind.choke': 'ممرّ',
    'kind.disputed': 'إقليم متنازع عليه',
    'kind.event': 'حدث',
    'kind.bloc': 'تكتّل',
    'kind.site': 'موقع مورد',
    'kind.plant': 'محطة نووية', 'kind.nsite': 'منشأة نووية', 'kind.ucdp': 'نزاع على أرض (UCDP)', 'kind.milsite': 'موقع عسكري (OpenStreetMap)', 'kind.port': 'ميناء', 'kind.pwport': 'ميناء (PortWatch)', 'kind.actor': 'فاعل غير دولتي', 'kind.epr': 'منطقة استيطان في GeoEPR',
    'kind.border': 'وحدة تاريخية',
    'kind.pipeline': 'خط أنابيب',
    'kind.lng': 'محطة غاز مسال',
    'kind.field': 'حقل نفط أو غاز',
    'kind.station': 'محطة كهرباء',
    'kind.facility': 'منجم أو مصنع',
  },
  en: {
    'kind.country': 'Country',
    'kind.conflict': 'Conflict',
    'kind.group': 'Ethnic group',
    'kind.religion': 'Religion',
    'kind.choke': 'Chokepoint',
    'kind.disputed': 'Disputed territory',
    'kind.event': 'Event',
    'kind.bloc': 'Bloc',
    'kind.site': 'Resource site',
    'kind.plant': 'Nuclear plant', 'kind.nsite': 'Nuclear site', 'kind.ucdp': 'Conflict over territory (UCDP)', 'kind.milsite': 'Military site (OpenStreetMap)', 'kind.port': 'Port', 'kind.pwport': 'Port (PortWatch)', 'kind.actor': 'Non-state actor', 'kind.epr': 'GeoEPR settlement area',
    'kind.border': 'Historical unit',
    'kind.pipeline': 'Pipeline',
    'kind.lng': 'LNG terminal',
    'kind.field': 'Oil or gas field',
    'kind.station': 'Power plant',
    'kind.facility': 'Mine or plant',
  },
});

// The tour card's markup and texts (TourCard.tsx) are not in the first load: they arrive with the file panel's code,
// which the first stop of a tour asks for (features/layout/dossier.ts), and report here. The player waits for them.
let cardCode: unknown = null;
const cardWaiters = new Set<() => void>();
/** The card's code once it is in (null before); called with the code, it records it and tells whoever waits. */
export function tourCard<T>(code?: T): T | null {
  if (code) { cardCode = code; for (const fn of cardWaiters) fn(); cardWaiters.clear(); }
  return cardCode as T | null;
}
export function whenTourCard(fn: () => void): () => void { cardWaiters.add(fn); return () => { cardWaiters.delete(fn); }; }

export interface TourDef {
  id: string; kind: Kind; lens: LensId; icon: string; ar: string; en: string; desc: Bi; ids: readonly string[]; years?: boolean;
  /** The lens's view at a stop, by id: the map changes what it shows as the tour moves. */
  views?: Readonly<Record<string, Partial<Filters>>>;
}
export interface TourStep { kind: Kind; id: string; lens: LensId; year: number | null; filters?: Partial<Filters> }
export interface Tour extends TourDef { steps: TourStep[] }

// Each tour lists ids of one kind; ids missing from the data are skipped at runtime.
export const TOURS: readonly TourDef[] = [
  {
    id: 'energy', kind: 'choke', lens: 'chokepoints', icon: 'anchor',
    ar: 'شرايين الطاقة', en: 'Energy arteries',
    desc: { ar: 'سبعة ممرّات بحرية يعبرها معظم نفط العالم وتجارته، ومدى هشاشتها اليوم.', en: 'Seven sea lanes that carry most of the world’s oil and trade, and how exposed they are today.' },
    ids: ['hormuz', 'bab-al-mandab', 'suez', 'malacca', 'bosphorus', 'panama', 'cape-of-good-hope'],
  },
  {
    id: 'mideast', kind: 'conflict', lens: 'conflicts', icon: 'flame',
    ar: 'صدوع الشرق الأوسط', en: 'Middle East fault lines',
    desc: { ar: 'سبعة ملفّات مترابطة من غزة إلى الخليج: من يواجه من، وأين يقف كل ملف الآن.', en: 'Seven linked files from Gaza to the Gulf: who faces whom, and where each one stands now.' },
    ids: ['israel-palestine', 'lebanon-israel', 'syria-transition', 'iraq-kurdistan', 'iran-us-israel', 'yemen', 'gulf-security'],
  },
  {
    id: 'europe', kind: 'conflict', lens: 'conflicts', icon: 'flag',
    ar: 'حروب أوروبا الساخنة والمجمّدة', en: 'Europe’s hot and frozen wars',
    desc: { ar: 'من أوكرانيا إلى البلقان: حرب مفتوحة ونزاعات لم تُحسم منذ تفكّك الاتحاد السوفييتي ويوغوسلافيا.', en: 'From Ukraine to the Balkans: an open war and disputes left unsettled by the breakup of the USSR and Yugoslavia.' },
    ids: ['russia-ukraine', 'georgia-breakaway', 'transnistria', 'armenia-azerbaijan', 'kosovo-serbia', 'bosnia'],
  },
  {
    id: 'asia', kind: 'conflict', lens: 'conflicts', icon: 'target',
    ar: 'نقاط الاشتعال في آسيا', en: 'Asia’s flashpoints',
    desc: { ar: 'مضائق وحدود وأقاليم تتقاطع فيها مصالح القوى الكبرى، من تايوان إلى كشمير.', en: 'Straits, borders and regions where great-power interests meet, from Taiwan to Kashmir.' },
    ids: ['taiwan-strait', 'south-china-sea', 'korean-peninsula', 'kashmir', 'myanmar', 'xinjiang'],
  },
  {
    id: 'africa', kind: 'conflict', lens: 'conflicts', icon: 'alert',
    ar: 'أفريقيا: الحروب المنسيّة', en: 'Africa: the forgotten wars',
    desc: { ar: 'ستّ حروب بعيدة عن العناوين رغم حجم ضحاياها ونازحيها.', en: 'Six wars far from the headlines despite their toll in lives and displacement.' },
    ids: ['sudan', 'sahel', 'drc-east', 'ethiopia', 'somalia', 'south-sudan'],
  },
  {
    id: 'century', kind: 'event', lens: 'history', icon: 'clock', years: true,
    ar: 'قرن في عشر محطات', en: 'A century in ten stops',
    desc: { ar: 'من الحرب العالمية الأولى إلى اليوم: عشرة أحداث رسمت خريطة نزاعات الحاضر.', en: 'From the First World War to today: ten events that drew the map of present-day conflicts.' },
    ids: ['wwi', 'sykes-picot', 'wwii', 'india-partition', 'israel-1948', 'africa-year', 'iran-revolution', 'soviet-collapse', 'arab-spring', 'ukraine-invasion'],
  },
  {
    id: 'religion', kind: 'country', lens: 'religion', icon: 'pie',
    ar: 'الدين والنزاع', en: 'Religion and conflict',
    desc: { ar: 'خمس دول يتقاطع فيها المذهب مع السياسة والسلاح، وتتبدّل الخريطة عند كل محطة لتُظهر الطائفة المعنيّة.', en: 'Five states where sect meets politics and arms; at each stop the map changes to show the community concerned.' },
    ids: ['LBN', 'IRQ', 'BHR', 'SYR', 'YEM'],
    // Lebanon and Bahrain on the Sunni/Shia balance; Iraq, Syria and Yemen on the share of the community their conflict touches
    views: {
      LBN: { religionMode: 'sect' },
      IRQ: { religionMode: 'share', religionTradition: 'yazidi', religionMeasure: 'pct' },
      BHR: { religionMode: 'sect' },
      SYR: { religionMode: 'share', religionTradition: 'alawite', religionMeasure: 'pct' },
      YEM: { religionMode: 'share', religionTradition: 'zaydi', religionMeasure: 'pct' },
    },
  },
  {
    id: 'minerals', kind: 'country', lens: 'minerals', icon: 'pick',
    ar: 'معادن العصر الجديد', en: 'Minerals of the new age',
    desc: { ar: 'سبع دول تمسك كل منها بمعدن تقوم عليه البطاريات والإلكترونيات، وتتبدّل الخريطة عند كل محطة لتُظهر معدنها.', en: 'Seven states that each hold a mineral batteries and electronics depend on; at each stop the map changes to show that mineral.' },
    ids: ['COD', 'IDN', 'CHN', 'CHL', 'AUS', 'ZAF', 'BRA'],
    views: {
      COD: { mineral: 'cobalt', minMeasure: 'prod' },
      IDN: { mineral: 'nickel', minMeasure: 'prod' },
      CHN: { mineral: 'rare-earths', minMeasure: 'prod' },
      CHL: { mineral: 'copper', minMeasure: 'prod' },
      AUS: { mineral: 'lithium', minMeasure: 'prod' },
      ZAF: { mineral: 'platinum', minMeasure: 'prod' },
      BRA: { mineral: 'niobium', minMeasure: 'prod' },
    },
  },
  {
    id: 'petro', kind: 'country', lens: 'petro', icon: 'derrick',
    ar: 'كبار النفط والغاز', en: 'The oil and gas giants',
    desc: { ar: 'سبع دول تتصدّر إنتاج النفط والغاز أو تصديرهما، وتنتقل الخريطة بين النفط والغاز بحسب المحطة.', en: 'Seven states that lead in producing or exporting oil and gas; the map moves between oil and gas with the stop.' },
    ids: ['USA', 'SAU', 'RUS', 'IRQ', 'IRN', 'QAT', 'NOR'],
    views: {
      USA: { petroMeasure: 'oil' }, SAU: { petroMeasure: 'oil' }, RUS: { petroMeasure: 'gas' }, IRQ: { petroMeasure: 'oil' },
      IRN: { petroMeasure: 'gas' }, QAT: { petroMeasure: 'gasx' }, NOR: { petroMeasure: 'gasx' },
    },
  },
  {
    id: 'displacement', kind: 'country', lens: 'displacement', icon: 'people',
    ar: 'خرائط النزوح الكبرى', en: 'The great displacements',
    desc: { ar: 'سبع دول بين أكبر مصادر اللجوء والنزوح الداخلي وأكبر مستضيفيه، بأرقام مفوضية اللاجئين.', en: 'Seven states among the largest sources of refugees and internal displacement and their largest hosts, on UNHCR’s figures.' },
    ids: ['SDN', 'SYR', 'UKR', 'AFG', 'VEN', 'COL', 'DEU'],
    views: {
      SDN: { dispMeasure: 'idps' }, SYR: { dispMeasure: 'fled' }, UKR: { dispMeasure: 'fled' }, AFG: { dispMeasure: 'fled' },
      VEN: { dispMeasure: 'fled' }, COL: { dispMeasure: 'hosted' }, DEU: { dispMeasure: 'hosted' },
    },
  },
  {
    id: 'sanctions', kind: 'country', lens: 'sanctions', icon: 'lock',
    ar: 'خريطة العقوبات', en: 'The sanctions map',
    desc: { ar: 'ستّ دول يرتبط بها أكبر عدد من المدرجين على قوائم واشنطن وبروكسل ولندن، وتتبدّل القائمة بحسب المحطة.', en: 'Six states tied to the most parties listed by Washington, Brussels and London; the list changes with the stop.' },
    ids: ['RUS', 'IRN', 'PRK', 'BLR', 'SYR', 'MEX'],
    views: {
      RUS: { sanList: 'ofac' }, IRN: { sanList: 'ofac' }, PRK: { sanList: 'eu' }, BLR: { sanList: 'eu' }, SYR: { sanList: 'uk' }, MEX: { sanList: 'ofac' },
    },
  },
];

const warned = new Set<string>();

/** Tours with their steps resolved against the model; ids that do not exist are dropped (and reported once). */
export function availableTours(db: DB): Tour[] {
  return TOURS.map((tr) => {
    const steps: TourStep[] = [];
    for (const id of tr.ids) {
      if (!db.exists(tr.kind, id)) {
        if (!warned.has(tr.id + id)) { warned.add(tr.id + id); console.warn(`[atlas] tour "${tr.id}": no ${tr.kind} "${id}" in the data, step skipped`); }
        continue;
      }
      const year = tr.years ? (db.get(tr.kind, id) as { year?: number } | undefined)?.year ?? null : null;
      const filters = tr.views?.[id];
      steps.push({ kind: tr.kind, id, lens: tr.lens, year, ...(filters ? { filters } : {}) });
    }
    return { ...tr, steps };
  }).filter((tr) => tr.steps.length >= 2);
}

/** "7 محطات" / "7 stops" with Arabic number agreement. */
export function stepsLabel(n: number, lang: Lang = atlas.get().lang): string {
  if (lang !== 'ar') return n === 1 ? '1 stop' : `${n} stops`;
  if (n === 1) return 'محطة واحدة';
  if (n === 2) return 'محطتان';
  return n >= 3 && n <= 10 ? `${n} محطات` : `${n} محطة`;
}

/** How long autoplay stays on a stop: time to read its text (about 15 characters a second), within 7 to 20 seconds. */
export const autoMs = (chars: number): number => Math.round(Math.max(7000, Math.min(20000, 4000 + chars * 65)));

/** The step index the player shows for state.tour.step: clamped to the tour's steps. */
export const stepIndex = (tr: Tour, step: number): number => Math.max(0, Math.min(tr.steps.length - 1, step | 0));

/** Trim to about `max` characters: a whole sentence when one ends late enough, else a word boundary + ellipsis. */
export function trimCaption(text: string | null | undefined, max = 280): string {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const head = s.slice(0, max + 1);
  let end = -1;
  for (const m of head.matchAll(/[.!?؟؛](?=\s|$)/g)) if (m.index + 1 <= max && m.index + 1 >= max * 0.55) end = m.index + 1;
  if (end > 0) return s.slice(0, end);
  const cut = head.lastIndexOf(' ', max);
  return s.slice(0, cut > max * 0.5 ? cut : max).replace(/[\s,،;؛:–—-]+$/, '') + '…';
}

export interface MarkPart { tag: 'circle' | 'rect' | 'path'; attrs: Record<string, string | number> }

const C = 'currentColor';
const MARKS: Record<string, MarkPart[]> = {
  pulse: [{ tag: 'circle', attrs: { cx: 6, cy: 6, r: 2.4, fill: C } }, { tag: 'circle', attrs: { cx: 6, cy: 6, r: 5, fill: 'none', stroke: C, strokeWidth: 1.2 } }],
  disc: [{ tag: 'circle', attrs: { cx: 6, cy: 6, r: 4.2, fill: C } }],
  square: [{ tag: 'rect', attrs: { x: 2, y: 2, width: 8, height: 8, rx: 1, fill: C } }],
  ring: [{ tag: 'circle', attrs: { cx: 6, cy: 6, r: 3.8, fill: 'none', stroke: C, strokeWidth: 2 } }],
  diamond: [{ tag: 'path', attrs: { d: 'M6 1.2 10.8 6 6 10.8 1.2 6z', fill: C } }],
  dashed: [{ tag: 'circle', attrs: { cx: 6, cy: 6, r: 4, fill: 'none', stroke: C, strokeWidth: 1.6, strokeDasharray: '2 1.6' } }],
  dot: [{ tag: 'circle', attrs: { cx: 6, cy: 6, r: 2.4, fill: C } }],
  hollow: [{ tag: 'circle', attrs: { cx: 6, cy: 6, r: 4, fill: 'none', stroke: C, strokeWidth: 1.2 } }],
};

/** Severity marker: the map's shape encoding, in the severity color. The player draws it as <svg class="sev-mk">. */
export function sevMark(sevId: string): { color: string; parts: MarkPart[] } | null {
  const shape = SEVERITY.find((s) => s.id === sevId)?.shape;
  const parts = shape ? MARKS[shape] : undefined;
  return parts ? { color: sevVar(sevId), parts } : null;
}
