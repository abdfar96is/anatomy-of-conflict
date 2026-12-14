// The cross-lens panel's model: for the selected record, what each other lens records at the same place. Pure: it
// reads the linked model and whatever on-demand data is already loaded, and fetches nothing.
//
// It answers one question only: which records share this place. A record is `linked` when the data itself ties it to
// the selection (a `conflictIds` entry, a state's own lists), and `place` when it merely lies in the same states.
// Neither is a cause: nothing here relates one lens's records to another's beyond sharing the place. Causes live in
// the sourced drivers and event links (data/why.ts).

import type { Energy } from '../../data/energy';
import type { Industry } from '../../data/industry';
import { ucdpYear, type Ucdp } from '../../data/ucdp';
import type { Milsites } from '../../data/milsites';
import { violFigure, violYear, type Violence } from '../../data/violence';
import type { Ports } from '../../data/ports';
import { inYear, type Power } from '../../data/power';
import { blocsOf, conflictsInTime, eventsInTime, inForce, type Clock, type InTime } from '../../data/time';
import type { Bloc, Conflict, DB, Edge, Kind, ResourceEntry } from '../../data/types';
import { unitsInYear } from '../map/engine/scene';
import { OVERLAYS, type OverlayId } from '../map/overlays';

export type Sel = { kind: Kind; id: string };
/** The kinds of record the panel can take as "this place". */
export const CROSS_KINDS: readonly Kind[] = ['country', 'conflict', 'disputed', 'choke', 'event', 'group', 'actor', 'site', 'plant', 'nsite'];

/** `linked`: the data ties the record to the selection. `place`: it is recorded in the same states and no more. */
export type Tier = 'linked' | 'place';
/** How a record stands to a selected state, where the data says: party or ground, outside power; holder, claimant. */
export type Role = 'party' | 'external' | 'holds' | 'claims';
export type CrossItem = { tier: Tier; role?: Role } & (
  | { t: 'rec'; kind: Kind; id: string }
  | { t: 'tie'; edge: Edge }
  | { t: 'res'; entry: ResourceEntry }
);
/** `unloaded`: the lens's files are not in memory, so nothing is known. `unlinked`: its records carry no link to a place. */
export type CrossData = 'ready' | 'unloaded' | 'unlinked';
export interface CrossSection {
  lens: OverlayId;
  data: CrossData;
  items: CrossItem[];
  /** Records it counts without listing them (power plants, industrial sites, LNG terminals, fields), by label key. */
  counts: { key: string; n: number }[];
  /** With the year on: left out for want of a start date, and dated but outside the year. */
  undated: number; outside: number;
  /** With the year on: this lens's records carry no dates, so they are shown as they stand today. */
  asToday: boolean;
}
export interface CrossLens { states: string[]; sections: CrossSection[] }
/** The on-demand data already in memory; a missing one is reported as not loaded, never as empty. */
export interface Loaded { energy?: Energy | null; power?: Power | null; industry?: Industry | null; ucdp?: Ucdp | null; milsites?: Milsites | null; ports?: Ports | null; violence?: Violence | null }

const uniq = <T>(xs: T[]) => [...new Set(xs)];

/** The states a selection stands on. A disputed area stands on those that hold it and those party to the dispute. */
export function placeStates(db: DB, sel: Sel): string[] {
  if (sel.kind === 'disputed') {
    return [...db.countries.values()].filter((c) => c.disputed.includes(sel.id) || c.claims.includes(sel.id)).map((c) => c.iso3);
  }
  return uniq(db.countriesOf(sel.kind, sel.id)).filter((iso) => db.countries.has(iso));
}

/** The conflict files a record names itself (`conflictIds`), or that name it. */
function ownConflicts(db: DB, sel: Sel): string[] {
  if (sel.kind === 'conflict') return [];
  if (sel.kind === 'disputed') return db.disputedById.get(sel.id)?.rec?.conflictIds ?? [];
  if (sel.kind === 'site') return [];
  const x = db.get(sel.kind, sel.id) as { conflictIds?: string[] } | undefined;
  return x?.conflictIds ?? [];
}

type Draft = Pick<CrossSection, 'items'> & Partial<Omit<CrossSection, 'lens' | 'items'>>;
const rec = (tier: Tier, kind: Kind, id: string, role?: Role): CrossItem => ({ t: 'rec', tier, kind, id, ...(role ? { role } : {}) });
const timed = <T>(x: InTime<T>) => ({ undated: x.undated, outside: x.outside });

/**
 * What every lens records at the selection's place, in the registry's order with the conflicts first. The lens of the
 * selection's own kind still appears: it lists the other records of that lens there, never the selection itself.
 */
export function crossLens(db: DB, sel: Sel, clock: Clock, loaded: Loaded = {}): CrossLens {
  const states = placeStates(db, sel), S = new Set(states);
  const inS = (isos?: string[] | null) => (isos ?? []).some((i) => S.has(i));
  const country = sel.kind === 'country' ? db.countries.get(sel.id) : undefined;
  const cfId = sel.kind === 'conflict' ? sel.id : null;
  const self = (kind: Kind, id: string) => sel.kind === kind && sel.id === id;
  // a state's own records are tied to it by the data; for any other selection the tie is a `conflictIds` entry
  const tierOf = (conflictIds?: string[] | null): Tier => (country || (cfId && (conflictIds ?? []).includes(cfId)) ? 'linked' : 'place');
  const byTier = (a: CrossItem, b: CrossItem) => Number(b.tier === 'linked') - Number(a.tier === 'linked');
  const year = { yearFilter: clock.on, year: clock.year };

  const build: Record<OverlayId, () => Draft> = {
    conflicts() {
      const own = new Set(ownConflicts(db, sel)), ext = new Set(country?.external ?? []);
      const pool = db.conflicts.filter((c) => !self('conflict', c.id) && (own.has(c.id) || ext.has(c.id) || inS(c.countries)));
      const t = conflictsInTime(pool, clock);
      const item = (c: Conflict) => (country
        ? rec('linked', 'conflict', c.id, country.conflicts.includes(c.id) ? 'party' : 'external')
        : rec(own.has(c.id) ? 'linked' : 'place', 'conflict', c.id));
      return { items: t.shown.map(item).sort(byTier), ...timed(t) };
    },
    disputed() {
      const linked = new Set(cfId ? db.conflictById.get(cfId)?.disputed ?? [] : []);
      const items: CrossItem[] = [];
      for (const d of db.disputed) {
        if (self('disputed', d.id)) continue;
        const holds = states.some((i) => db.countries.get(i)!.disputed.includes(d.id)), claims = states.some((i) => db.countries.get(i)!.claims.includes(d.id));
        if (country) { if (holds || claims) items.push(rec('linked', 'disputed', d.id, holds ? 'holds' : 'claims')); }
        else if (linked.has(d.id)) items.push(rec('linked', 'disputed', d.id));
        else if (holds || claims) items.push(rec('place', 'disputed', d.id));
      }
      return { items: items.sort(byTier), asToday: clock.on };
    },
    ethnic() {
      const items = [...db.ethnic.groups.values()].filter((g) => !self('group', g.id) && inS(g.countries)).map((g) => rec(country ? 'linked' : 'place', 'group', g.id));
      return { items, asToday: clock.on };
    },
    // the ports the World Port Index lists under the place's states (the source's attribution of a port to a country):
    // counted, with the ports of its two largest size classes counted apart
    ports() {
      const M = loaded.ports;
      if (!M) return { items: [], data: 'unloaded' };
      const mine = states.flatMap((iso) => M.byState.get(iso) ?? []);
      return { items: [], counts: [{ key: 'dz.xl.n.ports', n: mine.length }, { key: 'dz.xl.n.portsBig', n: mine.filter((p) => p.size === 'large' || p.size === 'medium').length }], asToday: clock.on };
    },
    // mapped military sites lying in the place's states: counted, not listed (there can be thousands), and the state
    // is where a site lies, not who operates it
    milsites() {
      const M = loaded.milsites;
      if (!M) return { items: [], data: 'unloaded' };
      return { items: [], counts: [{ key: 'dz.xl.n.milsites', n: states.reduce((n, iso) => n + (M.byState.get(iso)?.length ?? 0), 0) }], asToday: clock.on };
    },
    // UCDP's territorial conflicts located in the place's states (the state whose government is a party), for the
    // year the data shows; the dataset is not matched to the atlas's own conflict files
    territory() {
      const U = loaded.ucdp;
      if (!U) return { items: [], data: 'unloaded' };
      const pool = U.conflicts.filter((x) => S.has(x.iso) && !self('ucdp', x.id));
      const y = ucdpYear(U, { year: clock.year, yearFilter: clock.on });
      const shown = pool.filter((x) => x.byYear.has(y));
      return { items: shown.map((x) => rec(country ? 'linked' : 'place', 'ucdp', x.id)), outside: pool.length - shown.length };
    },
    // organized violence in the place's states (UCDP's events summed per state), for the year the data shows: counted,
    // events and deaths by the best estimate; nothing ties an event to the selected record beyond the state
    violence() {
      const M = loaded.violence;
      if (!M) return { items: [], data: 'unloaded' };
      const y = violYear(M, { year: clock.year, yearFilter: clock.on }), fs = states.map((iso) => violFigure(M, iso, y)).filter((f) => !!f);
      return { items: [], counts: [{ key: 'dz.xl.n.violEvents', n: fs.reduce((a, f) => a + f.events, 0) }, { key: 'dz.xl.n.violDeaths', n: fs.reduce((a, f) => a + f.deaths, 0) }] };
    },
    // a historical unit is matched to today's states only by where their label points fall: an approximation for
    // orientation, not a recorded link, so the panel lists none
    borders: () => ({ items: [], data: 'unlinked' }),
    pipelines() {
      const E = loaded.energy;
      if (!E) return { items: [], data: 'unloaded' };
      // one row per system: a system is drawn as several segments, and the first one in the place stands for it
      const pool = E.pipes.filter((p) => inS(p.countries));
      const shown = pool.filter((p) => inYear(year, p.year));
      const seen = new Set<string>(), items: CrossItem[] = [];
      for (const p of shown) { if (!seen.has(p.system)) { seen.add(p.system); items.push(rec(country ? 'linked' : 'place', 'pipeline', p.id)); } }
      const lng = E.lng.filter((x) => !!x.iso3 && S.has(x.iso3) && inYear(year, x.year ?? x.yearPlanned)).length;
      const fields = E.fields.filter((f) => inS(f.countries) && inYear(year, f.start)).length;
      const undated = clock.on ? pool.filter((p) => !p.year).length : 0;
      return {
        items, counts: [{ key: 'dz.xl.n.segments', n: shown.length }, { key: 'dz.xl.n.lng', n: lng }, { key: 'dz.xl.n.fields', n: fields }],
        undated, outside: clock.on ? pool.length - shown.length - undated : 0,
      };
    },
    industry() {
      const P = loaded.power, I = loaded.industry;
      if (!P && !I) return { items: [], data: 'unloaded' };
      const counts: { key: string; n: number }[] = [];
      let undated = 0, outside = 0;
      if (P) {
        const pool = P.plants.filter((p) => !!p.iso3 && S.has(p.iso3));
        const shown = pool.filter((p) => inYear(year, p.start, p.end));
        counts.push({ key: 'dz.xl.n.plants', n: shown.length });
        if (clock.on) { const u = pool.filter((p) => !p.start).length; undated += u; outside += pool.length - shown.length - u; }
      }
      if (I) {
        const pool = I.sites.filter((f) => !!f.c && S.has(f.c));
        const shown = pool.filter((f) => inYear(year, f.y));
        counts.push({ key: 'dz.xl.n.facilities', n: shown.length });
        if (clock.on) { const u = pool.filter((f) => !f.y).length; undated += u; outside += pool.length - shown.length - u; }
      }
      return { items: [], counts, undated, outside };
    },
    nuclear() {
      const items: CrossItem[] = [];
      let undated = 0, outside = 0;
      for (const p of db.nuclear.plants) {
        if (self('plant', p.id) || !(S.has(p.iso3) || (cfId && p.conflictIds?.includes(cfId)))) continue;
        if (clock.on && !unitsInYear(p, clock.year).length) { if (p.units.some((u) => u.from != null)) outside++; else undated++; continue; }
        items.push(rec(tierOf(p.conflictIds), 'plant', p.id));
      }
      for (const x of db.nuclear.sites ?? []) {
        if (self('nsite', x.id) || !(S.has(x.iso3) || (cfId && x.conflictIds?.includes(cfId)))) continue;
        if (clock.on && !(x.from != null && x.from <= clock.year && (x.to == null || x.to >= clock.year))) { if (x.from != null) outside++; else undated++; continue; }
        items.push(rec(tierOf(x.conflictIds), 'nsite', x.id));
      }
      return { items: items.sort(byTier), undated, outside };
    },
    resources() {
      const items: CrossItem[] = [];
      for (const s of db.resources.sites) if (!self('site', s.id) && S.has(s.iso3)) items.push(rec(country ? 'linked' : 'place', 'site', s.id));
      for (const e of db.resources.entries) {
        if (S.has(e.iso3) || (cfId && e.conflictIds?.includes(cfId))) items.push({ t: 'res', tier: tierOf(e.conflictIds), entry: e });
      }
      return { items: items.sort(byTier), asToday: clock.on };
    },
    chokepoints() {
      const items = db.chokepoints.filter((p) => !self('choke', p.id) && (inS(p.borderStates) || (cfId && p.conflictIds?.includes(cfId))))
        .map((p) => rec(tierOf(p.conflictIds), 'choke', p.id));
      return { items: items.sort(byTier), asToday: clock.on };
    },
    events() {
      const pool = db.timeline.events.filter((e) => !self('event', e.id) && (inS(e.countries) || (cfId && e.conflictIds?.includes(cfId))));
      const t = eventsInTime(pool, clock);
      return { items: t.shown.map((e) => rec(tierOf(e.conflictIds), 'event', e.id)).sort(byTier), ...timed(t) };
    },
    // the ties of a single state, or among the states of a place; and for a state the blocs that list it
    arcs() {
      const of = (e: Edge) => (states.length === 1 ? S.has(e.a) || S.has(e.b) : S.has(e.a) && S.has(e.b));
      const t: InTime<Edge> = clock.on ? inForce(db.relations.allEdges.filter(of), clock) : { shown: db.relations.edges.filter(of), undated: 0, outside: 0 };
      const tier: Tier = country ? 'linked' : 'place';
      const ties: CrossItem[] = [...t.shown].sort((a, b) => Number(b.weight ?? 0) - Number(a.weight ?? 0)).map((edge) => ({ t: 'tie', tier, edge }));
      const b: InTime<Bloc> = country ? blocsOf(db, country.iso3, clock) : { shown: [], undated: 0, outside: 0 };
      return { items: [...b.shown.map((x) => rec('linked', 'bloc', x.id)), ...ties], undated: t.undated + b.undated, outside: t.outside + b.outside };
    },
  };

  const order: OverlayId[] = ['conflicts', ...OVERLAYS.map((o) => o.id).filter((id) => id !== 'conflicts')];
  const sections = order.map((lens): CrossSection => ({ lens, data: 'ready', counts: [], undated: 0, outside: 0, asToday: false, ...build[lens]() }));
  return { states, sections };
}

/** How many records a section accounts for: the ones it lists, or the ones it only counts. */
export const sectionCount = (s: CrossSection) => (s.items.length || s.counts.reduce((a, c) => a + c.n, 0));
