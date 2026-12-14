// Sanctions lists by state: how many designations on three official lists are linked to each state. Counts only: the
// atlas keeps no name of any person or entity. Built by scripts/build-sanctions.py from the lists themselves and loaded
// on demand (sanctions/sanctions.json, sanctions/meta.json).
//
// What this is, and is not. A designation is "linked" to a state when the list gives the state as its nationality or
// citizenship, or an address in it; one linked to two states counts for both, one with no country for none. The lists
// are never added together: they share no identifiers, so the same person on two lists cannot be matched. The count is
// not a measure of sanctions ON a state: embargoes and sectoral measures are not lists of names, and a state where
// front companies are registered is linked as much as the state they serve. The UN Security Council's own list is not
// read (its terms forbid redistribution); the EU and UK lists carry its designations and mark them (`un`).

export const SAN_LISTS = ['ofac', 'eu', 'uk'] as const;
export type SanList = (typeof SAN_LISTS)[number];

export interface SanSource { name: string; publisher: string; url: string; data: string; license: string; licenseUrl: string; credit: string }
export interface SanListHead {
  /** The date the list itself carries (its publication or generation date). */
  date: string;
  total: number; linked: number; noLink: number; links: number; unplacedLinks: number; states: number;
  /** Places the list names that the atlas has no state for, with the number of links to each. */
  unplaced: Record<string, number>;
}
export interface SanMeta { sources: Record<SanList, SanSource>; left: { un: string }; retrieved: string; lists: Record<SanList, SanListHead> }
/** A state's figures on one list: designations linked, by kind, those from the UN (null: the list does not say), and
 *  the three largest programmes or regimes among them as the list names them. */
export interface SanFigure { n: number; p: number; e: number; v: number; un: number | null; r: [string, number][] }
export type RawSanctions = Record<SanList, Record<string, SanFigure>>;
export interface Sanctions { lists: RawSanctions; meta: SanMeta }

/** The lower bounds of the classes above the first, in designations. */
export const SAN_BREAKS = [10, 50, 100, 500, 1000] as const;
export const sanClass = (v: number) => SAN_BREAKS.filter((b) => v >= b).length;

export const buildSanctions = (raw: RawSanctions, meta: SanMeta): Sanctions => ({ lists: raw, meta });

/** A state's figures on a list, or null when nothing on it is linked to the state. */
export const sanFigure = (M: Sanctions, iso3: string, list: SanList): SanFigure | null => M.lists[list][iso3] ?? null;
/** The states with a designation linked on the list, the most first (ties by code, so the order is stable). */
export function sanRanked(M: Sanctions, list: SanList): { iso3: string; f: SanFigure }[] {
  return Object.entries(M.lists[list]).map(([iso3, f]) => ({ iso3, f })).filter((x) => x.f.n > 0).sort((a, b) => b.f.n - a.f.n || a.iso3.localeCompare(b.iso3));
}

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Sanctions | null = null;
let loading: Promise<Sanctions> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getSanctions = () => state;
export const sanctionsFailed = () => failed;
export function subscribeSanctions(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setSanctions(m: Sanctions | null) { state = m; loading = null; failed = false; notify(); }

export function loadSanctions(base = import.meta.env.BASE_URL + 'data/'): Promise<Sanctions> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the lens's strings come with the data, for the map's tip
    loading = Promise.all([get<RawSanctions>('sanctions/sanctions.json'), get<SanMeta>('sanctions/meta.json'), import('../features/sanctions/strings')])
      .then(([raw, meta]) => { state = buildSanctions(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
