// The shared year, applied to dated records outside the map: the dossier's ties, blocs, links, drivers and events, and
// the full timeline. With the year filter off every list is the atlas's own (today's network, every event). With it
// on, a list holds only what the year allows, and says how many records it left out because they give no start date.
// Nothing here guesses a date: a record that cannot be placed in time is counted, never placed.

import { validIn } from './entities';
import type { ActorLink, Bloc, Conflict, DB, Driver, Edge, EventLink, TimelineEvent } from './types';

/** The year control as the surfaces read it. */
export interface Clock { on: boolean; year: number }
export const CLOCK_OFF: Clock = { on: false, year: 0 };

/** A list in time: what shows, how many of the pool give no start date, and how many are dated but outside the year. */
export interface InTime<T> { shown: T[]; undated: number; outside: number }

const yearOf = (d?: string | number | null): number | null => {
  if (typeof d === 'number') return Number.isFinite(d) ? d : null;
  const m = /^(\d{4})/.exec(d ?? '');
  return m ? Number(m[1]) : null;
};

function split<T>(pool: T[], keep: (x: T) => boolean, dated: (x: T) => boolean): InTime<T> {
  const shown = pool.filter(keep);
  const undated = pool.filter((x) => !keep(x) && !dated(x)).length;
  return { shown, undated, outside: pool.length - shown.length - undated };
}
const all = <T>(list: T[]): InTime<T> => ({ shown: list, undated: 0, outside: 0 });

/** Records that hold for a span (ties, blocs, actor links): in force in the year, by `validFrom` or `since` and `validTo`. */
export function inForce<T extends { since?: string; validFrom?: string; validTo?: string }>(pool: T[], c: Clock): InTime<T> {
  return split(pool, (x) => validIn(x, c.year), (x) => yearOf(x.validFrom ?? x.since) != null);
}

/** A state's ties: today's, or with the year on the ones in force then, ended ties included. */
export function tiesOf(db: DB, iso: string, c: Clock): InTime<Edge> {
  const of = (e: Edge) => e.a === iso || e.b === iso;
  return c.on ? inForce(db.relations.allEdges.filter(of), c) : all(db.relations.edges.filter(of));
}

/** The blocs a state is listed in: today's, or with the year on the ones in force then (dissolved pacts included). */
export function blocsOf(db: DB, iso: string, c: Clock): InTime<Bloc> {
  const of = (b: Bloc) => b.members.includes(iso);
  return c.on ? inForce(db.relations.allBlocs.filter(of), c) : all(db.relations.blocs.filter(of));
}

/** The ties among a set of states (a bloc's members): today's, or the ones in force in the year. */
export function tiesAmong(db: DB, members: string[], c: Clock): InTime<Edge> {
  const set = new Set(members), of = (e: Edge) => set.has(e.a) && set.has(e.b);
  return c.on ? inForce(db.relations.allEdges.filter(of), c) : all(db.relations.edges.filter(of));
}

/** Actor links (who backs or fights whom): every link, or with the year on the ones in force then. */
export function linksInTime(links: ActorLink[], c: Clock): InTime<ActorLink> {
  return c.on ? inForce(links, c) : all(links);
}

/**
 * Drivers are causes, and a cause that has run its course is still a cause: with the year on, a driver shows once it
 * had begun (`from`), or when it gives only an end (`to`) that the year has already passed. One with neither, or with
 * only an end still ahead, cannot be placed and is left out.
 */
export function driversInTime(drivers: Driver[], c: Clock): InTime<Driver> {
  if (!c.on) return all(drivers);
  const begun = (d: Driver) => { const f = yearOf(d.from), t = yearOf(d.to); return f != null ? f <= c.year : t != null && t <= c.year; };
  return split(drivers, begun, (d) => yearOf(d.from) != null);
}

/** Events are points in time: with the year on, the ones that had happened by it. */
export function eventsInTime<T extends Pick<TimelineEvent, 'year'>>(events: T[], c: Clock): InTime<T> {
  return c.on ? split(events, (e) => e.year <= c.year, () => true) : all(events);
}

/** A link between two events shows once both had happened. */
export function eventLinksInTime(db: DB, links: EventLink[], c: Clock): InTime<EventLink> {
  if (!c.on) return all(links);
  const by = (id: string) => { const e = db.eventById.get(id); return !!e && e.year <= c.year; };
  return split(links, (l) => by(l.from) && by(l.to), () => true);
}

/** Conflicts, as the map filters them: with the year on, the ones begun by it; a file with no start year stays. */
export function conflictsInTime<T extends Pick<Conflict, 'startYear'>>(list: T[], c: Clock): InTime<T> {
  return c.on ? split(list, (x) => !(x.startYear && x.startYear > c.year), () => true) : all(list);
}

/**
 * A conflict's parties carry no dates of their own. With the year on, a party shows only when one of the conflict's
 * dated links in force that year names it; the rest are counted as undated.
 */
export function partiesInTime(refs: string[], links: ActorLink[], c: Clock): InTime<string> {
  if (!c.on) return all(refs);
  const named = new Set(inForce(links, c).shown.flatMap((l) => [l.from, l.to]));
  const shown = refs.filter((r) => named.has(r));
  return { shown, undated: refs.length - shown.length, outside: 0 };
}

/** Was a record that holds for a span in force in the clock's year? Always true with the year off. */
export const heldIn = (x: { since?: string; validFrom?: string; validTo?: string }, c: Clock) => !c.on || validIn(x, c.year);
