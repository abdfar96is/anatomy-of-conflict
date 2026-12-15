// Who mines the critical minerals: the US Geological Survey's Mineral Commodity Summaries (MCS) data release, marked
// CC0-1.0 (public domain). Built by scripts/build-minerals.py and loaded on demand (minerals/minerals.json,
// minerals/meta.json).
//
// What this is, and is not. For a fixed list of minerals, each state's MINE (or primary) production in the two years an
// edition covers, and its reserves where USGS gives them, exactly as USGS writes them: a number in USGS's unit, or one of
// its codes where it has none (W withheld to protect company data, NA not available, "-" zero, "small", ">N" more than
// N). A share of the world is worked out here (state / world total) and only from numbers. Mining is not refining: the
// state that mines a mineral is often not the one that processes it, and the lens says so. "Other countries" is
// USGS's own remainder and is never split between states. The export bans and licensing come from the edition's table
// of export controls; which mineral a control names is read from USGS's own words (CONTROL_WORDS), and labelled so.

import { fmtNum, fmtPct, type Bi, type Lang } from '../i18n/format';
import { translate } from '../i18n/strings';

export const MINERAL_IDS = ['lithium', 'cobalt', 'rare-earths', 'graphite', 'nickel', 'copper', 'manganese', 'chromium', 'platinum', 'palladium', 'tungsten', 'bauxite', 'gallium', 'antimony', 'tantalum', 'niobium', 'vanadium', 'tin'] as const;
export type MineralId = (typeof MINERAL_IDS)[number];
export const MIN_MEASURES = ['prod', 'res'] as const;
export type MinMeasure = (typeof MIN_MEASURES)[number];

/** A mineral's name (map.mn.name.<id>, in ../features/minerals/strings.ts, which loads with the data). */
export const mineralName = (id: string, lang: Lang) => translate(lang, 'map.mn.name.' + id);
/** USGS's words that name a mineral in its table of export controls (lower case). A match is a reading of its text. */
export const CONTROL_WORDS: Record<MineralId, RegExp> = {
  lithium: /lithium/, cobalt: /cobalt/, 'rare-earths': /rare earth/, graphite: /graphite/, nickel: /nickel/, copper: /copper/,
  manganese: /manganese/, chromium: /chromite|chromium/, platinum: /platinum|precious metals/, palladium: /palladium|precious metals/,
  tungsten: /tungsten/, bauxite: /bauxite/, gallium: /gallium/, antimony: /antimony/, tantalum: /tantal/, niobium: /niobium|columbite/,
  vanadium: /vanadium/, tin: /\btin\b|cassiterite/,
};

/** A figure as USGS writes it: a number in its unit, or a code (W, NA, "-" zero, "small", ">N"). */
export type MinValue = number | string | null;
/** A state's row: its code (or "other"), production in the earlier and the newer year, reserves, 1 when estimated. */
export type MinRow = [string, MinValue, MinValue, MinValue, 0 | 1];
export interface RawMineral {
  id: MineralId; usgs: string; line: string; unit: string; basis: string | null; critical: boolean;
  world: [number, number]; worldNote: string | null;
  reserves: { of: string; line: string; year: number; unit: string; basis: string | null; world: MinValue } | null;
  rows: MinRow[];
}
export interface MinControl { iso: string; type: string; text: string; url: string | null }
export interface RawMinerals { edition: number; years: [number, number]; minerals: RawMineral[]; controls: MinControl[]; controlsNote: string | null; names: Record<string, string> }
export interface MinSource { name: string; publisher: string; url: string; license: string; licenseUrl: string; credit: string; release?: string; item?: string; citation?: string; doi?: string; rights?: string }
export interface MinMeta { source: MinSource; retrieved: string; counts: { edition: number; year: number; minerals: number; states: number; controls: number } }

/** The hand-written companion (minerals/words.json): each mineral's main uses as USGS lists them (table 6 of MCS 2026,
 *  "Primary applications"), and USGS's units, notes and export-control texts in Arabic, keyed by USGS's English. */
export interface MinWords { use: Record<string, Bi>; basis: Record<string, string>; notes: Record<string, string>; controlTypes: Record<string, string>; controls: Record<string, string> }

export interface Mineral extends RawMineral { byIso: Map<string, MinRow> }
export interface Minerals { edition: number; years: [number, number]; list: Mineral[]; byId: Map<string, Mineral>; controls: MinControl[]; controlsNote: string | null; names: Record<string, string>; meta: MinMeta; words: MinWords }

/** A share of the world, in percent, and how sure it is: exact, "more than" (a state's ">N"), "less than" (a world ">N"). */
export interface MinShare { pct: number; bound: '=' | '>' | '<' }
/** A state's standing in a mineral: its figure as USGS gives it, the share worked out here, and the year. */
export interface MinFigure { v: MinValue; share: MinShare | null; year: number; est: boolean; prev: MinValue }

/** The lower bounds of the share classes above the first, in percent of the world. */
export const MIN_BREAKS = [1, 5, 10, 25, 50] as const;
export const minClass = (pct: number) => MIN_BREAKS.filter((b) => pct >= b).length;

const num = (v: MinValue): number | null => (typeof v === 'number' ? v : null);
const more = (v: MinValue): number | null => (typeof v === 'string' && v.startsWith('>') ? Number(v.slice(1)) : null);

/** Build the model (pure; exported for tests). */
export function buildMinerals(raw: RawMinerals, meta: MinMeta, words: MinWords): Minerals {
  const list = raw.minerals.map((m): Mineral => ({ ...m, byIso: new Map(m.rows.map((r) => [r[0], r])) }));
  return { edition: raw.edition, years: raw.years, list, byId: new Map(list.map((m) => [m.id, m])), controls: raw.controls, controlsNote: raw.controlsNote, names: raw.names, meta, words };
}

/** A part of a whole, in percent, only from numbers; a ">N" on either side makes it a bound. */
export function shareOf(v: MinValue, world: MinValue): MinShare | null {
  const w = num(world) ?? more(world), x = num(v) ?? more(v);
  if (w == null || x == null || w <= 0 || x <= 0) return null;
  const bound = more(v) != null ? '>' : more(world) != null ? '<' : '=';
  return { pct: (x / w) * 100, bound };
}

/** A state's figure in a mineral and measure: production of the newer year (with the earlier one), or reserves. */
export function minFigure(m: Mineral, iso: string, measure: MinMeasure, years: [number, number]): MinFigure | null {
  const r = m.byIso.get(iso);
  if (!r) return null;
  if (measure === 'res') return m.reserves ? { v: r[3], share: shareOf(r[3], m.reserves.world), year: m.reserves.year, est: false, prev: null } : null;
  return { v: r[2], share: shareOf(r[2], m.world[1]), year: years[1], est: r[4] === 1, prev: r[1] };
}

/** The states with a share above zero, the largest first ("other" left out). */
export function minRanked(M: Minerals, m: Mineral, measure: MinMeasure): { iso: string; f: MinFigure }[] {
  return m.rows.flatMap(([iso]) => {
    if (iso === 'other') return [];
    const f = minFigure(m, iso, measure, M.years);
    return f?.share ? [{ iso, f }] : [];
  }).sort((a, b) => b.f.share!.pct - a.f.share!.pct);
}
/** "Other countries" in a measure, as USGS gives it. */
export const minOther = (M: Minerals, m: Mineral, measure: MinMeasure) => minFigure(m, 'other', measure, M.years);

/** How much of the world the largest producer holds, and the largest three together (production, exact shares only). */
export function concentration(M: Minerals, m: Mineral, measure: MinMeasure = 'prod'): { top1: number; top3: number } | null {
  const r = minRanked(M, m, measure).filter((x) => x.f.share!.bound === '=');
  if (!r.length) return null;
  return { top1: r[0]!.f.share!.pct, top3: r.slice(0, 3).reduce((a, x) => a + x.f.share!.pct, 0) };
}

/** The export controls that name a mineral, read from USGS's words (CONTROL_WORDS). */
export const controlsFor = (M: Minerals, id: MineralId) => M.controls.filter((c) => CONTROL_WORDS[id].test(c.text.toLowerCase()));
/** A state's export controls, all of them. */
export const controlsOf = (M: Minerals, iso: string) => M.controls.filter((c) => c.iso === iso);

/** The minerals in which a state has a share of production (or reserves), the largest share first. */
export function mineralsOf(M: Minerals, iso: string, measure: MinMeasure = 'prod'): { m: Mineral; f: MinFigure; rank: number }[] {
  return M.list.flatMap((m) => {
    const f = minFigure(m, iso, measure, M.years);
    if (!f?.share) return [];
    const rank = minRanked(M, m, measure).findIndex((x) => x.iso === iso) + 1;
    return [{ m, f, rank }];
  }).sort((a, b) => b.f.share!.pct - a.f.share!.pct);
}

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Minerals | null = null;
let loading: Promise<Minerals> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getMinerals = () => state;
export const mineralsFailed = () => failed;
export function subscribeMinerals(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setMinerals(m: Minerals | null) { state = m; loading = null; failed = false; notify(); }

export function loadMinerals(base = import.meta.env.BASE_URL + 'data/'): Promise<Minerals> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the lens's words (map.mn.*) come with the data: the map's hover line needs them even before the card shows
    loading = Promise.all([get<RawMinerals>('minerals/minerals.json'), get<MinMeta>('minerals/meta.json'), get<MinWords>('minerals/words.json'), import('../features/minerals/strings')])
      .then(([raw, meta, words]) => { state = buildMinerals(raw, meta, words); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}

// ---- USGS's words in both languages (minerals/words.json). A text USGS adds later and that is not there is shown as
// USGS writes it.

/** A mineral's main uses, as USGS lists them. */
export const usesText = (M: Minerals, id: MineralId, lang: Lang) => M.words.use[id]?.[lang] ?? '';
/** A unit and basis as the release writes it ("metric tons, lithium content"). */
export const unitText = (M: Minerals, m: Pick<RawMineral, 'unit' | 'basis'>, lang: Lang) => {
  const en = m.basis ?? m.unit;
  return lang === 'ar' ? M.words.basis[en] ?? M.words.basis[m.unit] ?? en : en;
};
/** USGS's note on a world total. */
export const noteText = (M: Minerals, n: string | null, lang: Lang) => (n == null ? null : lang === 'ar' ? M.words.notes[n] ?? n : n);
/** A control's kind and text in a language; `asSource` when the text is shown as USGS writes it (no translation yet). */
export function controlText(M: Minerals, c: MinControl, lang: Lang): { type: string; text: string; asSource: boolean } {
  if (lang === 'en') return { type: c.type, text: c.text, asSource: false };
  const text = M.words.controls[`${c.iso}|${c.text}`];
  return { type: M.words.controlTypes[c.type] ?? c.type, text: text ?? c.text, asSource: !text };
}

/** A figure as USGS writes it, in words where it is a code. */
export function fmtMinValue(v: MinValue, lang: Lang): string {
  if (typeof v === 'number') return fmtNum(v, lang);
  const W: Record<string, Bi> = {
    W: { ar: 'محجوب (لحماية بيانات الشركات)', en: 'withheld (company data)' }, NA: { ar: 'غير متاح', en: 'not available' },
    '-': { ar: 'صفر', en: 'zero' }, small: { ar: 'قليل', en: 'small' },
  };
  if (v == null) return lang === 'ar' ? 'لا رقم' : 'no figure';
  if (v.startsWith('>')) return (lang === 'ar' ? 'أكثر من ' : 'more than ') + fmtNum(Number(v.slice(1)), lang);
  return W[v]?.[lang] ?? v;
}
/** A share in percent: a decimal under 10%, "more than" / "less than" where USGS gives a bound. */
export function fmtShare(s: MinShare, lang: Lang): string {
  const p = fmtPct(s.pct, lang, s.pct < 10 ? 1 : 0);
  return s.bound === '=' ? p : (s.bound === '>' ? (lang === 'ar' ? 'أكثر من ' : 'more than ') : (lang === 'ar' ? 'أقل من ' : 'less than ')) + p;
}
