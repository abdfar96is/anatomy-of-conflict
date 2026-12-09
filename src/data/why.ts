// The "Why here?" panel's model: the sourced reasons the data records for a selection, and nothing else. A reason is
// a structured driver (curated/drivers.json: one checkable claim with its evidence, in one of four categories) or a
// sourced link between two timeline events. Nothing is derived from where records lie: sharing a place is not a
// cause, so a selection no driver names has no reasons here, and the panel says so.

import { disputedRefId } from './entities';
import { driversInTime, eventLinksInTime, type Clock, type InTime } from './time';
import type { DB, Driver, EventLink, Kind } from './types';

/** The kinds of record a driver can name, and so the kinds the panel is offered on. */
export const WHY_KINDS: readonly Kind[] = ['country', 'conflict', 'disputed', 'choke', 'event', 'group', 'actor'];

/** A selection as the drivers name it (`state:IRN`, `conflict:sudan`, a disputed area by its record's id). */
export const whyRef = (db: DB, sel: { kind: Kind; id: string }): string =>
  (sel.kind === 'disputed' ? `disputed:${disputedRefId(db, sel.id)}` : `${sel.kind === 'country' ? 'state' : sel.kind}:${sel.id}`);

export interface Why {
  /** The drivers in play, with the year's account; `pool` is how many the data holds for the selection in all. */
  drivers: InTime<Driver>; pool: number;
  /** The shown drivers under each category of the data, in the data's order. */
  byCategory: { id: string; drivers: Driver[] }[];
  /** Sourced links between timeline events the data ties to the selection. `precededBy` is sequence, not cause. */
  eventLinks: InTime<EventLink>;
  /** Links between those events that carry no evidence (sequence-only assessments): left out of the panel, and counted. */
  unsourcedLinks: number;
}

/** The drivers recorded for a selection: a conflict's own, or for any other record the drivers of any file that name it. */
export function driversFor(db: DB, sel: { kind: Kind; id: string }): Driver[] {
  if (sel.kind === 'conflict') return db.graph.driversOf(sel.id);
  const ref = whyRef(db, sel);
  return db.graph.drivers.filter((d) => d.entities.includes(ref));
}

/** Every event link the data ties to a selection: an event's own, or those touching the events a conflict or a state lists. */
function allEventLinks(db: DB, sel: { kind: Kind; id: string }): EventLink[] {
  if (sel.kind === 'event') return db.graph.eventLinksFor(sel.id);
  const ids = sel.kind === 'conflict' ? db.conflictById.get(sel.id)?.events : sel.kind === 'country' ? db.countries.get(sel.id)?.events : undefined;
  if (!ids?.length) return [];
  const set = new Set(ids);
  return db.graph.eventLinks.filter((l) => set.has(l.from) || set.has(l.to));
}
const sourced = (l: EventLink) => !!l.evidence?.length;
/**
 * The event links the panel shows: the sourced ones. A few `precededBy` links are sequence-only assessments with no
 * evidence attached; they stay in the event's own file, labelled, and are not offered here as reasons.
 */
export const eventLinksFor = (db: DB, sel: { kind: Kind; id: string }): EventLink[] => allEventLinks(db, sel).filter(sourced);

export function whyHere(db: DB, sel: { kind: Kind; id: string }, clock: Clock): Why {
  const all = driversFor(db, sel), drivers = driversInTime(all, clock);
  return {
    drivers, pool: all.length,
    byCategory: db.graph.driverCats.map((c) => ({ id: c.id, drivers: drivers.shown.filter((d) => d.category === c.id) })),
    eventLinks: eventLinksInTime(db, eventLinksFor(db, sel), clock),
    unsourcedLinks: allEventLinks(db, sel).filter((l) => !sourced(l)).length,
  };
}
