// Where one state's figure sits among all the states' figures, for the small strip under a figure in the state's
// summary. The strip is a line-up, not a ruler: a point's place along it is the share of states with a smaller figure,
// so the world's median is always the middle and a few giants or specks cannot squeeze everyone else to one end.

export interface Placed { v: number; lo: number; hi: number; world: number; region: number | null; n: number; nRegion: number; /** every state's figure, smallest first */ sorted: number[] }

export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** A region's median is given only when at least this many of its states have the figure. */
export const REGION_MIN = 5;

/** `rows` are every state's [value, region]; values that are missing or not above zero are left out. Null when the
 *  state itself has no figure or fewer than three states have one. */
export function placeOf(rows: readonly { v: number | null | undefined; region?: string | null }[], mine: number | null | undefined, region?: string | null): Placed | null {
  const ok = rows.filter((r): r is { v: number; region?: string | null } => typeof r.v === 'number' && r.v > 0);
  if (typeof mine !== 'number' || !(mine > 0) || ok.length < 3) return null;
  const all = ok.map((r) => r.v), reg = region ? ok.filter((r) => r.region === region).map((r) => r.v) : [];
  return { v: mine, lo: Math.min(...all, mine), hi: Math.max(...all, mine), world: median(all), region: reg.length >= REGION_MIN ? median(reg) : null, n: all.length, nRegion: reg.length, sorted: [...all].sort((a, b) => a - b) };
}

/** 0 to 1 along the strip: the share of states whose figure is smaller, states with the very same figure counted
 *  half (so the median sits at 0.5). */
export function placeAt(p: Pick<Placed, 'sorted'>, v: number): number {
  let below = 0, same = 0;
  for (const x of p.sorted) { if (x < v) below++; else if (x === v) same++; }
  return p.sorted.length ? (below + same / 2) / p.sorted.length : 0.5;
}
