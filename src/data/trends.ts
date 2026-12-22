// A state's population, GDP and GDP per person for every year since 2000, for the small trend lines in its file's
// summary, and its world rank on the latest figures. The yearly numbers are the World Bank's open series (the same
// three the weekly refresh reads the latest year of), built by scripts/build-trends.py into trends/trends.json and
// loaded on demand when a state's file opens, so the first load does not carry them.
//
// What the lines are, and are not. Population is a head count. GDP and GDP per person are in CURRENT US dollars, so
// their lines move with prices and exchange rates as well as with the economy: a currency's fall shows as a drop.
// A year the series does not cover is a gap in the line, never a zero.

export const TREND_KEYS = ['pop', 'gdp', 'gdpPc'] as const;
export type TrendKey = (typeof TREND_KEYS)[number];

export interface TrendSource { name: string; publisher: string; url: string; license: string; licenseUrl: string; series: Record<TrendKey, string>; updated: Partial<Record<TrendKey, string | null>> }
/** series[key][iso3] holds one number per year of `years`, null where the series has none: population in thousands,
 *  GDP in millions of current US dollars, GDP per person in whole current US dollars. */
export interface Trends { source: TrendSource; retrieved: string; years: number[]; series: Record<TrendKey, Record<string, (number | null)[]>> }

/** What one kept number stands for, in the unit the state's own figure uses. */
const UNIT: Record<TrendKey, number> = { pop: 1000, gdp: 1e6, gdpPc: 1 };

export interface TrendPoint { y: number; v: number }
/** A state's yearly values in real units (people, US dollars), years without a value left out; null under two points. */
export function trendOf(T: Trends | null, key: TrendKey, iso3: string): TrendPoint[] | null {
  const row = T?.series[key]?.[iso3];
  if (!T || !row) return null;
  const out: TrendPoint[] = [];
  row.forEach((v, i) => { if (v != null) out.push({ y: T.years[i]!, v: v * UNIT[key] }); });
  return out.length > 1 ? out : null;
}

/** The change from the first point to the last, as a share of the first (0.5 = half as much again). */
export const trendChange = (pts: TrendPoint[]): number => pts[pts.length - 1]!.v / pts[0]!.v - 1;

/** Where a state stands among the states that have the figure, 1 = largest. States with the same value share a
 *  place; null when the state has no figure. */
export function rankOf(list: readonly { iso3: string; stats?: Partial<Record<TrendKey, { v: number }>> }[], key: TrendKey, iso3: string): { n: number; of: number } | null {
  const mine = list.find((c) => c.iso3 === iso3)?.stats?.[key]?.v;
  if (mine == null) return null;
  let n = 1, of = 0;
  for (const c of list) {
    const v = c.stats?.[key]?.v;
    if (v == null) continue;
    of++;
    if (v > mine) n++;
  }
  return { n, of };
}

// ---- on-demand loading, for the state's file

let state: Trends | null = null;
let loading: Promise<Trends> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getTrends = () => state;
export const trendsFailed = () => failed;
export function subscribeTrends(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-read file. */
export function setTrends(m: Trends | null) { state = m; loading = null; failed = false; notify(); }

export function loadTrends(base = import.meta.env.BASE_URL + 'data/'): Promise<Trends> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    loading = fetch(base + 'trends/trends.json')
      .then((r) => { if (!r.ok) throw new Error(`trends/trends.json: HTTP ${r.status}`); return r.json() as Promise<Trends>; })
      .then((m) => { if (!m || !Array.isArray(m.years) || !m.series) throw new Error('trends/trends.json: not the expected shape'); state = m; notify(); return m; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
