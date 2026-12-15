// Acute food insecurity by state: the IPC's latest analysis for each state it covers (Integrated Food Security Phase
// Classification; figures by the National IPC Technical Working Groups), as published on the Humanitarian Data Exchange
// under CC0. Built by scripts/build-food.py and loaded on demand (food/food.json, food/meta.json).
//
// What this is, and is not. Each state's LATEST analysis only, not a history, and only for the states where an IPC
// analysis was made (about fifty): a state without one is not thereby food secure. An analysis gives people per phase
// (1 minimal, 2 stressed, 3 crisis, 4 emergency, 5 catastrophe) for a current period and up to two projections; the
// lens reads the period in effect today, else the last one that ended, and says which. An analysis does not always
// cover the whole population, so the share is of the people analysed (worked out here), with the coverage beside it.
// Phase 5 counts people in catastrophe; a famine is declared for an area by the IPC's own review, never read off here.

import { todayIso } from './memberships';

export const FOOD_MEASURES = ['share', 'people'] as const;
export type FoodMeasure = (typeof FOOD_MEASURES)[number];
export const FOOD_PERIODS = ['current', 'first', 'second'] as const;
export type FoodPeriodKey = (typeof FOOD_PERIODS)[number];

export interface FoodSource { name: string; publisher: string; url: string; site: string; license: string; licenseUrl: string; credit: string }
export interface FoodMeta {
  source: FoodSource; retrieved: string;
  counts: { states: number; periods: number; oldestAnalysis: string; newestAnalysis: string; lastPeriodEnd: string };
}
/** A period of an analysis: its dates, the people in phases 1 to 5, and the source's count in phase 3 or worse. */
export interface FoodPeriod { k: FoodPeriodKey; from: string; to: string; n: [number, number, number, number, number]; c: number }
/** A state's latest analysis: its month ("YYYY-MM"), the population it gives (0 when it gives none), its periods in order. */
export interface FoodState { a: string; pop: number; p: FoodPeriod[] }
export interface RawFood { states: Record<string, FoodState> }
export interface Food { states: Record<string, FoodState>; meta: FoodMeta }

/** How current the period read is: in effect today; ended within a year (shown, marked); ended longer ago (not drawn). */
export type FoodAge = 'now' | 'ended' | 'old';
export interface FoodFigure {
  period: FoodPeriod; age: FoodAge;
  /** People in phase 3 or worse (the source's figure). */
  people: number;
  /** The people analysed: the five phases added up (worked out here). */
  analysed: number;
  /** People in phase 3 or worse as a share of the people analysed, in percent (worked out here). */
  share: number;
  /** The people analysed as a share of the population the analysis gives, in percent, capped at 100; null when it gives none. */
  coverage: number | null;
}

/** The lower bounds of the classes above the first: percent of the people analysed, and people. */
export const FOOD_BREAKS: Record<FoodMeasure, readonly number[]> = { share: [5, 10, 20, 30, 50], people: [100_000, 500_000, 1_000_000, 5_000_000, 10_000_000] };
export const foodClass = (m: FoodMeasure, v: number) => FOOD_BREAKS[m].filter((b) => v >= b).length;
export const foodValue = (f: FoodFigure, m: FoodMeasure) => (m === 'share' ? f.share : f.people);

export const buildFood = (raw: RawFood, meta: FoodMeta): Food => ({ states: raw.states, meta });

const yearBefore = (d: string) => `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`;

/** A state's figure for today: the period in effect, else the last that ended (a projection not yet begun is never read
 *  ahead of its time unless nothing else exists). Null when the state has no analysis. */
export function foodFigure(M: Food, iso3: string, today = todayIso()): FoodFigure | null {
  const s = M.states[iso3];
  if (!s?.p.length) return null;
  const inEffect = s.p.find((p) => p.from <= today && today <= p.to);
  const ended = s.p.filter((p) => p.to < today).sort((a, b) => (a.to < b.to ? 1 : -1))[0];
  const period = inEffect ?? ended ?? s.p[0]!;
  const age: FoodAge = period.to >= today ? 'now' : period.to >= yearBefore(today) ? 'ended' : 'old';
  const analysed = period.n.reduce((a, b) => a + b, 0);
  return {
    period, age, people: period.c, analysed,
    share: analysed ? (period.c / analysed) * 100 : 0,
    coverage: s.pop > 0 ? Math.min(100, (analysed / s.pop) * 100) : null,
  };
}
/** The states drawn (a period in effect or ended within a year), the largest first in the measure (ties by code). */
export function foodRanked(M: Food, m: FoodMeasure, today = todayIso()): { iso3: string; f: FoodFigure }[] {
  return Object.keys(M.states).flatMap((iso3) => { const f = foodFigure(M, iso3, today); return f && f.age !== 'old' ? [{ iso3, f }] : []; })
    .sort((a, b) => foodValue(b.f, m) - foodValue(a.f, m) || a.iso3.localeCompare(b.iso3));
}

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Food | null = null;
let loading: Promise<Food> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getFood = () => state;
export const foodFailed = () => failed;
export function subscribeFood(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setFood(m: Food | null) { state = m; loading = null; failed = false; notify(); }

export function loadFood(base = import.meta.env.BASE_URL + 'data/'): Promise<Food> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the lens's strings come with the data, for the map's tip and the state's file
    loading = Promise.all([get<RawFood>('food/food.json'), get<FoodMeta>('food/meta.json'), import('../features/food/strings')])
      .then(([raw, meta]) => { state = buildFood(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
