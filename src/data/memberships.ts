// Membership of international blocs as spells (blocs/memberships.json, loaded on demand by the Blocs lens): for each
// state in each bloc a start, an end, a status and the evidence it rests on. Hand-curated from each bloc's own page,
// its treaty depositary or a primary text; Wikidata is used only to cross-check.
//
// What this is, and is not. Membership as the source records it, not alignment, power or a defence commitment: a
// dialogue like the Quad and a designation like the US major non-NATO allies are blocs here too, and each bloc's note
// says what binds its members. A date the source does not give is left out, never guessed: a spell with no start
// shows in today's view only, and with the year on it is counted as undated, never placed. A state that no longer
// exists is shown at its continuator when it has one (the Soviet Union at Russia); one without a single successor
// (Czechoslovakia, Austria-Hungary) is named in the bloc's note and coloured nowhere.

import type { Bi } from '../i18n/format';
import type { Evidence } from './types';

export const BLOC_CATS = ['military', 'economic', 'political'] as const;
export type BlocCat = (typeof BLOC_CATS)[number];
export const BLOC_CAT_LABEL: Record<BlocCat, Bi> = {
  military: { ar: 'تحالفات عسكرية وأمنية', en: 'Military and security alliances' },
  economic: { ar: 'تكتلات اقتصادية وتجارية', en: 'Economic and trade blocs' },
  political: { ar: 'منظمات إقليمية وسياسية', en: 'Regional and political organisations' },
};

/** A member in good standing; one whose participation it froze itself; one the bloc or a partner suspended; one that
 *  has given notice to leave, which has not yet taken effect (still a member, so counted); one invited that has not
 *  confirmed (counted in the bloc's list, never in the map's count). */
export type SpellStatus = 'member' | 'frozen' | 'suspended' | 'withdrawing' | 'invited';
export const SPELL_STATUSES: readonly SpellStatus[] = ['member', 'frozen', 'suspended', 'withdrawing', 'invited'];
export const SPELL_LABEL: Record<SpellStatus, Bi> = {
  member: { ar: 'عضو', en: 'Member' },
  frozen: { ar: 'عضوية جمّدتها الدولة', en: 'Participation frozen by the state' },
  suspended: { ar: 'عضوية معلّقة', en: 'Membership suspended' },
  withdrawing: { ar: 'أعلنت انسحابها ولم يسرِ بعد', en: 'Notice of withdrawal given, not yet in effect' },
  invited: { ar: 'مدعوّة لم تؤكّد انضمامها', en: 'Invited, not confirmed' },
};

export interface Spell {
  iso: string;
  /** ISO date, year-month or year; absent when the source gives no start. */
  from?: string;
  to?: string;
  status: SpellStatus;
  /** Indexes into the bloc's evidence. */
  src: number[];
  note?: Bi;
}
export interface RawSpell extends Omit<Spell, 'status'> { status?: SpellStatus }
export interface MBloc {
  id: string; ar: string; en: string; category: BlocCat;
  since: string; validTo?: string; wikidata?: string; note?: Bi;
  evidence: Evidence[]; spells: Spell[];
  lastChecked: string; verified: boolean;
  /** "outside": picked, the bloc is shown from outside, every state by its standing (the International Criminal Court,
   *  where who is not a party, and who left, is the news). */
  view?: 'outside';
}
export interface RawMemberships { datasetId: string; note: Bi; statuses: string[]; categories: string[]; blocs: (Omit<MBloc, 'spells'> & { spells: RawSpell[] })[] }
export interface Memberships { blocs: MBloc[]; byId: Map<string, MBloc>; note: Bi }

/** Build the model (pure; exported for tests). Spells keep the file's order within a bloc, sorted by start. */
export function buildMemberships(raw: RawMemberships): Memberships {
  const blocs = raw.blocs.map((b): MBloc => ({
    ...b,
    spells: b.spells.map((s) => ({ ...s, status: s.status ?? 'member' })).sort((a, c) => (a.from ?? '').localeCompare(c.from ?? '')),
  }));
  return { blocs, byId: new Map(blocs.map((b) => [b.id, b])), note: raw.note };
}

export const yearOf = (d?: string): number | null => (d && /^\d{4}/.test(d) ? Number(d.slice(0, 4)) : null);

/** A bloc in being: today (not dissolved), or in a year (founded by then, not dissolved before it). */
export function blocLives(b: MBloc, year: number | null): boolean {
  if (year == null) return !b.validTo;
  const a = yearOf(b.since), z = yearOf(b.validTo);
  return a != null && a <= year && (z == null || z >= year);
}

/** Today, as an ISO date (UTC): what "today" means for a spell with a date still ahead. Tests pin it. */
let pinnedToday: string | null = null;
export const todayIso = () => pinnedToday ?? new Date().toISOString().slice(0, 10);
/** For tests: fix today's date (null: the clock's again). */
export function pinToday(d: string | null) { pinnedToday = d; }
/** A date reached by today. A year or a month alone counts from its first day, and an absent date as long ago. So a
 *  notice of withdrawal recorded with the day it takes effect keeps the state in until that day, then lets it go, with
 *  nobody editing the file on the day. */
export const reached = (d: string | undefined, today = todayIso()) => !d || d <= today;

/** A spell in force: today (begun by today, not ended by it), or in a year (begun by then, not ended before it; both
 *  years count). */
export function spellIn(s: Spell, year: number | null): boolean {
  if (year == null) return reached(s.from) && !(s.to && reached(s.to));
  const a = yearOf(s.from), z = yearOf(s.to);
  return a != null && a <= year && (z == null || z >= year);
}

export interface InYear {
  /** Each member state and the spell that holds in the year (the latest begun, when two meet in one year). */
  members: Map<string, Spell>;
  /** Spells with no start that would otherwise hold: counted, never placed (year on only). */
  undated: number;
}
/** A bloc's members today, or in a year. */
export function membersIn(b: MBloc, year: number | null): InYear {
  const members = new Map<string, Spell>();
  let undated = 0;
  if (!blocLives(b, year)) return { members, undated };
  for (const s of b.spells) {
    if (year != null && !s.from && !s.to) { undated++; continue; }
    if (spellIn(s, year)) members.set(s.iso, s);
  }
  return { members, undated };
}

/** The blocs of a category in being today, or in a year. */
export const blocsIn = (M: Memberships, cat: BlocCat, year: number | null) => M.blocs.filter((b) => b.category === cat && blocLives(b, year));

/** How many blocs of a category each state is in, today or in a year (any status counts). */
export function countByState(M: Memberships, cat: BlocCat, year: number | null): Map<string, number> {
  const n = new Map<string, number>();
  for (const b of blocsIn(M, cat, year)) for (const [iso, s] of membersIn(b, year).members) if (s.status !== 'invited') n.set(iso, (n.get(iso) ?? 0) + 1);
  return n;
}

/** The blocs of a category a state is in, today or in a year, with the spell that holds. */
export function blocsOfState(M: Memberships, cat: BlocCat, iso: string, year: number | null): { bloc: MBloc; spell: Spell }[] {
  return blocsIn(M, cat, year).flatMap((bloc) => { const spell = membersIn(bloc, year).members.get(iso); return spell ? [{ bloc, spell }] : []; });
}

/** A state's standing toward a bloc shown from outside: never a member, withdrawn, notice given, or a member. */
export const STANDINGS = ['never', 'withdrew', 'withdrawing', 'party'] as const;
export type Standing = (typeof STANDINGS)[number];
export const STANDING_LABEL: Record<Standing, Bi> = {
  never: { ar: 'لم تصبح طرفاً قط', en: 'Never a party' },
  withdrew: { ar: 'انسحبت', en: 'Withdrew' },
  withdrawing: { ar: 'أعلنت انسحابها ولم يسرِ بعد', en: 'Notice of withdrawal given, not yet in effect' },
  party: { ar: 'طرف', en: 'Party' },
};
/** Each state's standing toward a bloc, today or in a year: the states given (the sovereign states), and any other
 *  with a spell. A state whose spells have all ended by then withdrew; one with none begun by then was never in it.
 *  Empty while the bloc is not in being. */
export function standingIn(b: MBloc, year: number | null, states: Iterable<string>): Map<string, Standing> {
  const out = new Map<string, Standing>();
  if (!blocLives(b, year)) return out;
  const { members } = membersIn(b, year);
  const begun = new Set(b.spells.filter((s) => (year == null ? reached(s.from) : (yearOf(s.from) ?? Infinity) <= year)).map((s) => s.iso));
  for (const iso of new Set([...states, ...begun])) {
    const s = members.get(iso);
    out.set(iso, s ? (s.status === 'withdrawing' ? 'withdrawing' : 'party') : begun.has(iso) ? 'withdrew' : 'never');
  }
  return out;
}
/** The year a state's last spell in a bloc ended, by a year or today. */
export const leftIn = (b: MBloc, iso: string, year: number | null) =>
  Math.max(...b.spells.filter((s) => s.iso === iso && s.to && (year != null || reached(s.to))).map((s) => yearOf(s.to) ?? -Infinity).filter((y) => year == null || y <= year), -Infinity);

export interface StateRecord { cat: BlocCat; now: { bloc: MBloc; spell: Spell }[]; left: { bloc: MBloc; spell: Spell }[] }
/** A state's record across the blocs, today or in a year, by category: the blocs it is in, with the spell that holds,
 *  and those it had left by then (or that had dissolved), with its last spell. Categories with neither are left out. */
export function recordOf(M: Memberships, iso: string, year: number | null): StateRecord[] {
  return BLOC_CATS.map((cat): StateRecord => {
    const now = blocsOfState(M, cat, iso, year);
    const inNow = new Set(now.map((x) => x.bloc.id));
    const left = M.blocs.filter((b) => b.category === cat && !inNow.has(b.id)).flatMap((bloc) => {
      const had = bloc.spells.filter((s) => s.iso === iso && s.to && (year == null ? reached(s.to) : (yearOf(s.from) ?? Infinity) <= year && ((yearOf(s.to) ?? Infinity) < year || !blocLives(bloc, year))));
      return had.length ? [{ bloc, spell: had[had.length - 1]! }] : [];
    });
    return { cat, now, left };
  }).filter((r) => r.now.length || r.left.length);
}

/** The count classes of the overview map: 1, 2, 3, then 4 or more. */
export const COUNT_CLASSES = 4;
/** The lowest count of each class, per category: the military blocs are few, so 1, 2, 3, 4 or more; the economic ones
 *  many, so 1–2, 3–4, 5–7, 8 or more (else nearly every state would sit in the top class). The political ones are many
 *  too, but most states sit in three to six of them, so 1–2, 3, 4, 5 or more keeps the four classes apart. */
export const CLASS_FLOORS: Record<BlocCat, readonly number[]> = { military: [1, 2, 3, 4], economic: [1, 3, 5, 8], political: [1, 3, 4, 5] };
export const countClass = (n: number, cat: BlocCat = 'military') => {
  const f = CLASS_FLOORS[cat];
  let c = 0;
  for (let i = 0; i < f.length; i++) if (n >= f[i]!) c = i;
  return c;
};

/** The year the lens reads: the timeline's while it is on, else none (today). */
export const blocYear = (S: { year: number; yearFilter: boolean }) => (S.yearFilter ? S.year : null);

// ---- on-demand loading, shared by the map and the lens card

let state: Memberships | null = null;
let loading: Promise<Memberships> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getMemberships = () => state;
export const membershipsFailed = () => failed;
export function subscribeMemberships(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setMemberships(m: Memberships | null) { state = m; loading = null; failed = false; notify(); }

export function loadMemberships(base = import.meta.env.BASE_URL + 'data/'): Promise<Memberships> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    loading = fetch(base + 'blocs/memberships.json')
      .then((r) => { if (!r.ok) throw new Error(`blocs/memberships.json: HTTP ${r.status}`); return r.json() as Promise<RawMemberships>; })
      .then((raw) => { state = buildMemberships(raw); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
