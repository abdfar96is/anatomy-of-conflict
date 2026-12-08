// A bloc's own figures: its members' population or GDP added up, and the other blocs it shares members with.

import type { Bloc, DB } from './types';

export interface BlocSum {
  /** The sum of each member's latest figure. */
  v: number;
  /** How many members have a figure. */
  n: number;
  /** The first and last year among the figures added up. */
  years: [number, number] | null;
  /** Its share (percent) of the same sum over every state and territory in the atlas. */
  share: number | null;
  /** Where the figures come from: the open-data refresh, the Natural Earth baseline, or both. */
  src: Set<'live' | 'ne'>;
}
export function blocSum(db: DB, members: readonly string[], key: 'pop' | 'gdp'): BlocSum {
  let v = 0, n = 0, lo = Infinity, hi = -Infinity, world = 0;
  const src = new Set<'live' | 'ne'>();
  for (const iso of members) {
    const s = db.countries.get(iso)?.stats[key];
    if (!s) continue;
    v += s.v; n++; src.add(s.src);
    if (s.y) { lo = Math.min(lo, s.y); hi = Math.max(hi, s.y); }
  }
  for (const c of db.countries.values()) world += c.stats[key]?.v ?? 0;
  return { v, n, years: Number.isFinite(lo) ? [lo, hi] : null, share: n && world ? (100 * v) / world : null, src };
}

/** The other blocs that share members with one, the most shared first; each with the members in both. */
export function blocOverlaps(db: DB, b: Bloc): { bloc: Bloc; shared: string[] }[] {
  const mine = new Set(b.members);
  return db.relations.blocs
    .filter((o) => o.id !== b.id)
    .map((o) => ({ bloc: o, shared: o.members.filter((iso) => mine.has(iso)) }))
    .filter((x) => x.shared.length)
    .sort((x, y) => y.shared.length - x.shared.length);
}
