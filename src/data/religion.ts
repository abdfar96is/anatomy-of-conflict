// Religion records (curated/religions.json): Pew's 2020 composition with the branches a source gives. A share is a
// number or, where the sources disagree, a range [low, high]; the map and the totals use a range's midpoint.

import { RELIGION_COMMUNITIES, RELIGION_FAMILIES } from '../config';
import type { CommunityShare, Country, CountryReligion, CountryReligionRaw, ReligionShare } from './types';

const FAMILY = new Map(RELIGION_FAMILIES.map((f) => [f.id, f]));
const MEMBER_OF: Record<string, string> = Object.fromEntries(RELIGION_FAMILIES.flatMap((f) => f.members.map((m) => [m, f.id])));
/** The religion family of a tradition or of a community (the family of the tradition it is drawn under). */
export const FAMILY_OF: Record<string, string> = {
  ...MEMBER_OF, ...Object.fromEntries(Object.entries(RELIGION_COMMUNITIES).map(([c, parent]) => [c, MEMBER_OF[parent]!])),
};
export const isCommunity = (id: string) => id in RELIGION_COMMUNITIES;

export const mid = (v: ReligionShare): number => (Array.isArray(v) ? (v[0] + v[1]) / 2 : v);
const span = (v: ReligionShare): [number, number] => (Array.isArray(v) ? v : [v, v]);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** The record with midpoints, ranges, family totals, the largest tradition and the diversity of Pew's seven groups. */
export function resolveReligion(v: CountryReligionRaw): CountryReligion {
  const groups: Record<string, number> = {}, ranges: Record<string, [number, number]> = {};
  for (const [tid, s] of Object.entries(v.groups)) {
    groups[tid] = mid(s);
    if (Array.isArray(s)) ranges[tid] = s;
  }
  const sorted = Object.entries(groups).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]);
  const fam: Record<string, number> = {};
  for (const [tid, p] of sorted) { const f = MEMBER_OF[tid] ?? 'other'; fam[f] = (fam[f] ?? 0) + p; }
  const families = Object.entries(fam).map(([f, p]): [string, number] => [f, round1(p)]).sort((a, b) => b[1] - a[1]);
  // other estimates of a family's total widen its range: the lowest and the highest of Pew's and theirs
  for (const e of v.estimates ?? []) {
    for (const [f, s] of Object.entries(e.groups)) {
      const [lo, hi] = span(s), base = ranges[f] ?? [fam[f] ?? 0, fam[f] ?? 0];
      ranges[f] = [Math.min(base[0], lo), Math.max(base[1], hi)];
    }
  }
  // the largest tradition; when the two largest are branches of one family whose ranges overlap, neither can be named,
  // so the family's own entry stands for it with the family's total
  let majority = sorted[0]?.[0] ?? null, majorityShare = sorted[0]?.[1] ?? 0, tied: [string, string] | undefined;
  const second = sorted[1];
  if (majority && second && MEMBER_OF[majority] && MEMBER_OF[majority] === MEMBER_OF[second[0]]) {
    const a = span(v.groups[majority]!), b = span(v.groups[second[0]]!);
    if (a[0] <= b[1] && b[0] <= a[1]) {
      const f = FAMILY.get(MEMBER_OF[majority]!)!;
      tied = [majority, second[0]];
      majority = f.members[0]!; majorityShare = fam[f.id] ?? 0;
    }
  }
  const diversity = 1 - families.reduce((s, [, p]) => s + (p / 100) ** 2, 0); // Gini–Simpson over Pew's seven groups
  // communities: the span of their estimates; an upper bound alone is drawn at that bound
  const community: Record<string, CommunityShare> = {};
  for (const [cid, ests] of Object.entries(v.communities ?? {})) {
    const lo = Math.min(...ests.map((e) => span(e.share)[0])), hi = Math.max(...ests.map((e) => span(e.share)[1]));
    const upTo = ests.every((e) => e.max);
    const c: CommunityShare = { lo: upTo ? 0 : lo, hi, mid: upTo ? hi : (lo + hi) / 2, upTo };
    // every estimate above Pew's total for the community's religion: Pew counts its members under another group
    const famTotal = fam[FAMILY_OF[cid] ?? ''] ?? 0;
    if (!upTo && lo > famTotal + 0.1) c.above = round1(famTotal);
    community[cid] = c;
  }
  return { ...v, groups, ranges, sorted, majority, majorityShare, tied, families, majorityFamily: families[0]?.[0] ?? null, diversity, community };
}

/** The decimals a share is written with: one under 10, and one just under 100 (a rounded 100% would hide the minorities). */
export const shareDigits = (v: number) => (v < 10 || (v >= 99 && v < 100) ? 1 : 0);

/** The largest religion: its id, its total and the decimals to write it with. */
export function largestReligion(r: CountryReligion): { id: string; share: number; digits: number } | null {
  const [id, share] = r.families[0] ?? [];
  if (!id || share === undefined) return null;
  return { id, share, digits: shareDigits(share) };
}

/** The largest branch of a religion in a state: its tradition; the religion's own entry where its largest part is the
 *  share no source splits; or, when its two largest branches' ranges overlap, both (`tied`). Null where the religion has
 *  no followers here. */
export function largestBranch(r: CountryReligion, family: string): { id: string; tied?: [string, string] } | null {
  const f = FAMILY.get(family);
  if (!f) return null;
  const ms = f.members.filter((m) => (r.groups[m] ?? 0) > 0).sort((a, b) => r.groups[b]! - r.groups[a]!);
  const [a, b] = ms;
  if (!a) return null;
  if (a !== f.members[0] && b && b !== f.members[0]) {
    const x = r.ranges[a] ?? [r.groups[a]!, r.groups[a]!], y = r.ranges[b] ?? [r.groups[b]!, r.groups[b]!];
    if (x[0] <= y[1] && y[0] <= x[1]) return { id: f.members[0]!, tied: [a, b] };
  }
  return { id: a };
}

/** What the share map can show: each family's total, the branches of the families that have them, and the communities. */
export const SHARE_OPTIONS: { id: string; family: string; branch: boolean; community?: true }[] = [
  ...RELIGION_FAMILIES.flatMap((f) => [
    { id: f.id, family: f.id, branch: false },
    ...f.members.slice(1).map((m) => ({ id: m, family: f.id, branch: true })),
  ]),
  ...Object.keys(RELIGION_COMMUNITIES).map((c) => ({ id: c, family: FAMILY_OF[c]!, branch: false, community: true as const })),
];
export const DEFAULT_SHARE = 'islam';
/** A share-map choice that no longer exists (a saved state from an older release) falls back to Islam. */
export const shareId = (id: string) => (SHARE_OPTIONS.some((o) => o.id === id) ? id : DEFAULT_SHARE);

/** The family a share-map choice belongs to (a family is its own). */
export const familyOfShare = (id: string) => (FAMILY.has(id) ? id : FAMILY_OF[id] ?? id);

/** A family's share in Pew's two years and the change in points (to a tenth, as shown); null where the state has none. */
export function religionChange(r: CountryReligion, family: string): { from: number; to: number; d: number } | null {
  if (!r.change) return null;
  const [from, to] = r.change[family] ?? [0, 0];
  return { from, to, d: Math.round((to - from) * 10) / 10 };
}

/** A family's total or a branch's share in percent; null where the state's followers of that family are not split
 *  into branches by any source. */
export function religionShare(r: CountryReligion, id: string): number | null {
  if (FAMILY.has(id)) return r.families.find(([f]) => f === id)?.[1] ?? 0;
  if (isCommunity(id)) return r.community[id]?.mid ?? null; // a community with no figure here is unknown

  if (r.groups[id] !== undefined) return r.groups[id]!;
  const base = FAMILY.get(FAMILY_OF[id] ?? '')?.members[0];
  return base && base !== id && (r.groups[base] ?? 0) > 0 ? null : 0;
}

/** Where the sources disagree: each share the atlas holds as a range (a religion's total or a branch's share), the widest
 *  first, with its width in points to a tenth. Empty where it holds one figure for each, which is not to say the sources
 *  agree: often there is only one. */
export function religionSpread(r: CountryReligion): { id: string; lo: number; hi: number; w: number }[] {
  return Object.entries(r.ranges).map(([id, [lo, hi]]) => ({ id, lo, hi, w: Math.round((hi - lo) * 10) / 10 }))
    .sort((a, b) => b.w - a.w || a.id.localeCompare(b.id));
}

/** The Sunni/Shia balance: the Shia share of the Muslims split into the two (0 all Sunni, 1 all Shia), with each share and
 *  range. Null where no source gives both. */
export function sectBalance(r: CountryReligion): { shia: number; sunni: number; t: number } | null {
  const su = r.groups.sunni, sh = r.groups.shia;
  if (su === undefined || sh === undefined || su + sh <= 0) return null;
  return { sunni: su, shia: sh, t: sh / (su + sh) };
}

/** The world's make-up worked out from the atlas, not Pew's own global figure: each state's shares (a range at its
 *  midpoint) times its population, summed over the states that have both, largest first; with the number of states, the
 *  people counted and the span of the population years used. */
export function worldMix(countries: Iterable<Pick<Country, 'pop' | 'popYear' | 'religion'>>) {
  const sum: Record<string, number> = {};
  let pop = 0, n = 0, y0 = Infinity, y1 = -Infinity;
  for (const c of countries) {
    if (!c.religion || !c.pop) continue;
    n++; pop += c.pop;
    if (c.popYear) { y0 = Math.min(y0, c.popYear); y1 = Math.max(y1, c.popYear); }
    for (const [f, p] of c.religion.families) sum[f] = (sum[f] ?? 0) + (c.pop * p) / 100;
  }
  const rows = Object.entries(sum).map(([id, v]) => ({ id, share: pop ? (v / pop) * 100 : 0 })).sort((a, b) => b.share - a.share);
  return { rows, n, pop, years: y0 <= y1 ? (y0 === y1 ? String(y0) : `${y0}–${y1}`) : '' };
}

/** The World Bank's seven regions, in the order the card lists them when sizes tie (it lists them by population). */
export const RELIGION_REGIONS = [
  { id: 'East Asia & Pacific', ar: 'شرق آسيا والمحيط الهادئ', en: 'East Asia & Pacific' },
  { id: 'South Asia', ar: 'جنوب آسيا', en: 'South Asia' },
  { id: 'Sub-Saharan Africa', ar: 'أفريقيا جنوب الصحراء', en: 'Sub-Saharan Africa' },
  { id: 'Europe & Central Asia', ar: 'أوروبا وآسيا الوسطى', en: 'Europe & Central Asia' },
  { id: 'Latin America & Caribbean', ar: 'أمريكا اللاتينية والكاريبي', en: 'Latin America & Caribbean' },
  { id: 'Middle East & North Africa', ar: 'الشرق الأوسط وشمال أفريقيا', en: 'Middle East & North Africa' },
  { id: 'North America', ar: 'أمريكا الشمالية', en: 'North America' },
] as const;

/** Each region's make-up, worked out as the world's is (shares × population), the most populous region first. */
export function regionMix(countries: Iterable<Pick<Country, 'iso3' | 'pop' | 'popYear' | 'religion' | 'regionWb'>>) {
  const by = new Map<string, Pick<Country, 'iso3' | 'pop' | 'popYear' | 'religion' | 'regionWb'>[]>();
  for (const c of countries) if (c.religion && c.pop && c.regionWb) { const l = by.get(c.regionWb); if (l) l.push(c); else by.set(c.regionWb, [c]); }
  return RELIGION_REGIONS.filter((g) => by.has(g.id))
    .map((g) => ({ region: g, isos: by.get(g.id)!.map((c) => c.iso3), ...worldMix(by.get(g.id)!) }))
    .sort((a, b) => b.pop - a.pop);
}
