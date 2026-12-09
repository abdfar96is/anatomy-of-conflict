// SIPRI's yearly military expenditure by state since 1949 (military/series.json), as Our World in Data publishes it:
// the Defense spending lens with a year chosen, and the history chart of a state's file. Loaded on first use.
// curated/military.json holds the same dataset's latest year and comes with the first load.
// The series is switched off and its file is not in the repository until SIPRI permits it: see `milSeriesPublished`.

import type { Bi } from '../i18n/format';
import type { Country } from './types';

/** One measure of one state, from its first year with a value: a year the source leaves empty is null. */
export interface MilSpan { from: number; v: (number | null)[] }
export interface MilSeries {
  datasetId: string; source: Bi; citation: string; url: string; urlGdp: string; unit: string; lastUpdated: string; retrieved: string;
  range: [number, number];
  /** SIPRI's world total, from the first year it publishes one. */
  world: MilSpan | null;
  /** States in the source that no longer exist: not given to any present state, and not drawn. */
  former: (Bi & { from: number; to: number })[];
  values: Record<string, { usd?: MilSpan; gdp?: MilSpan }>;
}
export type MilMeasure = 'usd' | 'gdp';

const at = (s: MilSpan | null | undefined, year: number): number | null => (s ? s.v[year - s.from] ?? null : null);
/** A state's figure for one year in one measure; null when the source has none for that year. */
export const milAt = (M: MilSeries, iso: string, year: number, m: MilMeasure): number | null => at(M.values[iso]?.[m], year);
export const milWorld = (M: MilSeries, year: number): number | null => at(M.world, year);
/** The years of one measure of one state that have a value, oldest first. */
export function milYears(M: MilSeries, iso: string, m: MilMeasure): { y: number; v: number }[] {
  const s = M.values[iso]?.[m];
  return s ? s.v.flatMap((v, i) => (v == null ? [] : [{ y: s.from + i, v }])) : [];
}

/**
 * What the lens shows: with no year chosen, or one after the series ends, each state's latest figure (`latest`); with a
 * year inside the series, that year's figures (`year`); with a year before it begins, nothing (`before`).
 */
export type MilView = { kind: 'latest' } | { kind: 'year'; year: number } | { kind: 'before'; year: number };
/** The first and last year of the series. Known before the file loads: the validator checks the file against them. */
export const MIL_RANGE: readonly [number, number] = [1949, 2025];
/**
 * Whether the yearly series is published with the atlas. It is not: SIPRI's terms allow reproducing under a tenth of a
 * data set without its permission, and the series is two whole tables of its database, so military/series.json is not
 * in the repository. Until SIPRI's permission is on file (docs/handoff.md) the lens shows each state's latest figure in
 * every year, says so, and fetches nothing. With permission: build the file (scripts/build-military-series.ts), commit
 * it, and set this to true.
 */
let published = false;
export const milSeriesPublished = () => published;
/** For tests, which exercise the series when the file has been built locally. */
export function setMilSeriesPublished(on: boolean) { published = on; }

export function milView(S: { year: number; yearFilter: boolean }): MilView {
  if (!published || !S.yearFilter || S.year > MIL_RANGE[1]) return { kind: 'latest' };
  return S.year < MIL_RANGE[0] ? { kind: 'before', year: S.year } : { kind: 'year', year: S.year };
}

/** A state's figure in the view: its latest one, or the year's once the series is in; null when there is none to show. */
export function milShown(c: Country | undefined, m: MilMeasure, view: MilView, M: MilSeries | null): { v: number; y: number } | null {
  if (!c || view.kind === 'before') return null;
  if (view.kind === 'latest') { const v = m === 'usd' ? c.military?.usd : c.military?.gdp; return v == null ? null : { v, y: c.military!.y }; }
  const v = M ? milAt(M, c.iso3, view.year, m) : null;
  return v == null ? null : { v, y: view.year };
}

// ---- on-demand loading, shared by the map, the lens card and the country file

let state: MilSeries | null = null;
let loading: Promise<MilSeries> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getMilSeries = () => state;
export const milSeriesFailed = () => failed;
export function subscribeMilSeries(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-read file. */
export function setMilSeries(m: MilSeries | null) { state = m; failed = false; loading = null; notify(); }

export function loadMilSeries(base = import.meta.env.BASE_URL + 'data/'): Promise<MilSeries> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    loading = fetch(base + 'military/series.json')
      .then((r) => { if (!r.ok) throw new Error(`military series: HTTP ${r.status}`); return r.json() as Promise<MilSeries>; })
      .then((m) => { state = m; notify(); return m; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
