// The shared year on every surface outside the map: the pure time filters, then the dossier, the full timeline and
// the network, each checked against the data's own dates. The map's year filter is tested in graph, powers, nuclear,
// power and industry tests.

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { validIn } from '../src/data/entities';
import { egoOf, linkPool } from '../src/data/paths';
import {
  CLOCK_OFF, blocsOf, conflictsInTime, driversInTime, eventLinksInTime, eventsInTime, heldIn, inForce, linksInTime, partiesInTime, tiesAmong, tiesOf,
  type Clock,
} from '../src/data/time';
import type { ActorLink, DB, Driver, Kind } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { ViewPanel } from '../src/features/views';
import { TimelineView } from '../src/features/views/timeline';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { cleanup(); atlas.reset(); localStorage.clear(); vi.restoreAllMocks(); });

const Y = 1980;
const AT: Clock = { on: true, year: Y };
const en = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const q = (sel: string) => document.querySelector<HTMLElement>(sel);
const startYear = (d?: string) => Number((d ?? '').slice(0, 4));

describe('time filters', () => {
  const span = (id: string, since?: string, validTo?: string) => ({ id, since, validTo });

  test('a span is in force from its start year to its end year, both included', () => {
    const pool = [span('early', '1955', '1991'), span('ends-that-year', '1970', '1980-03'), span('starts-that-year', '1980-09-22'), span('later', '1981'), span('over', '1920', '1979'), span('open', '1945')];
    const r = inForce(pool, AT);
    expect(r.shown.map((x) => x.id)).toEqual(['early', 'ends-that-year', 'starts-that-year', 'open']);
    expect(r).toMatchObject({ undated: 0, outside: 2 });
  });

  test('a record with no start date is never placed: it is left out and counted, even when it has an end date', () => {
    const r = inForce([span('a', '1950'), span('no-start'), span('end-only', undefined, '1990')], AT);
    expect(r.shown.map((x) => x.id)).toEqual(['a']);
    expect(r).toMatchObject({ undated: 2, outside: 0 });
  });

  test('validFrom is read before since (actor links)', () => {
    expect(inForce([{ validFrom: '1982', validTo: '2000' }, { validFrom: '1979' }], AT).shown).toHaveLength(1);
  });

  test('a driver shows once begun and stays after its period; one that cannot be placed is counted', () => {
    const d = (id: string, from?: string, to?: string) => ({ id, from, to }) as Driver;
    const r = driversInTime([d('ran-its-course', '1947', '1949'), d('ongoing', '1967-06'), d('later', '1990'), d('ended-before', undefined, '1975'), d('end-ahead', undefined, '1995'), d('no-dates')], AT);
    expect(r.shown.map((x) => x.id)).toEqual(['ran-its-course', 'ongoing', 'ended-before']);
    expect(r).toMatchObject({ undated: 2, outside: 1 });
  });

  test('events show up to the year, conflicts from their start year', () => {
    expect(eventsInTime([{ year: 1979 }, { year: 1980 }, { year: 1981 }], AT)).toMatchObject({ shown: [{ year: 1979 }, { year: 1980 }], outside: 1, undated: 0 });
    expect(conflictsInTime([{ startYear: 1948 }, { startYear: 2011 }, { startYear: null }], AT).shown).toEqual([{ startYear: 1948 }, { startYear: null }]);
  });

  test('a party shows only when a dated link in force that year names it', () => {
    const l = (from: string, to: string, validFrom?: string, validTo?: string) => ({ from, to, validFrom, validTo }) as ActorLink;
    const links = [l('state:IRN', 'actor:a', '1979'), l('state:USA', 'actor:b', '1990'), l('state:SYR', 'actor:c'), l('state:ISR', 'actor:d', '1970', '1975')];
    const refs = ['state:IRN', 'actor:a', 'state:USA', 'actor:b', 'state:SYR', 'actor:c', 'state:ISR', 'actor:d', 'actor:unlinked'];
    const r = partiesInTime(refs, links, AT);
    expect(r.shown).toEqual(['state:IRN', 'actor:a']);
    expect(r.undated).toBe(7);
  });

  test('with the year off every list is the atlas\'s own and nothing is counted as left out', () => {
    const pool = [span('a'), span('b', '2020')];
    expect(linksInTime(pool as unknown as ActorLink[], CLOCK_OFF)).toEqual({ shown: pool, undated: 0, outside: 0 });
    expect(driversInTime([{ id: 'x' } as Driver], CLOCK_OFF).shown).toHaveLength(1);
    expect(eventsInTime([{ year: 2025 }], CLOCK_OFF).shown).toHaveLength(1);
    expect(partiesInTime(['actor:x'], [], CLOCK_OFF).shown).toEqual(['actor:x']);
    expect(heldIn({ since: '2001' }, CLOCK_OFF)).toBe(true);
    expect(heldIn({ since: '2001' }, AT)).toBe(false);
  });
});

describe('the atlas\'s own records in 1980', () => {
  test('every state\'s ties: only ones begun by 1980 and not ended before it; today\'s network with the year off', () => {
    let shown = 0;
    for (const c of db.countries.values()) {
      const r = tiesOf(db, c.iso3, AT);
      for (const e of r.shown) {
        expect(startYear(e.since)).toBeLessThanOrEqual(Y);
        if (e.validTo) expect(startYear(e.validTo)).toBeGreaterThanOrEqual(Y);
      }
      shown += r.shown.length;
      expect(tiesOf(db, c.iso3, CLOCK_OFF).shown.map((e) => e.id).sort()).toEqual([...c.edges].sort());
    }
    // each tie has two ends
    expect(shown).toBe(2 * db.relations.allEdges.filter((e) => validIn(e, Y)).length);
    expect(shown).toBeGreaterThan(0);
  });

  test('ended ties come back for the years they held, and undated ties are counted, not shown', () => {
    const ended = db.relations.pastEdges.find((e) => validIn(e, Y))!;
    expect(tiesOf(db, ended.a, AT).shown).toContain(ended);
    expect(tiesOf(db, ended.a, CLOCK_OFF).shown).not.toContain(ended);
    const undated = db.relations.edges.find((e) => !e.since)!;
    const r = tiesOf(db, undated.a, AT);
    expect(r.shown).not.toContain(undated);
    expect(r.undated).toBeGreaterThan(0);
  });

  test('blocs: a dissolved pact is listed in 1980, a bloc founded later is not', () => {
    const at = blocsOf(db, 'RUS', AT).shown.map((b) => b.id), now = blocsOf(db, 'RUS', CLOCK_OFF).shown.map((b) => b.id);
    expect(at).toContain('warsaw-pact');
    expect(now).not.toContain('warsaw-pact');
    for (const id of at) expect(validIn(db.relations.blocById.get(id)!, Y)).toBe(true);
    const later = db.relations.blocs.find((b) => b.members.includes('RUS') && startYear(b.since) > Y)!;
    expect(now).toContain(later.id);
    expect(at).not.toContain(later.id);
  });

  test('a bloc\'s inner ties, actor links, drivers and event links all hold to the year', () => {
    const pact = db.relations.blocById.get('warsaw-pact')!;
    for (const e of tiesAmong(db, pact.members, AT).shown) expect(validIn(e, Y)).toBe(true);
    for (const l of linksInTime(db.graph.links, AT).shown) expect(validIn(l, Y)).toBe(true);
    const dr = driversInTime(db.graph.drivers, AT);
    for (const d of dr.shown) expect(startYear(d.from ?? d.to)).toBeLessThanOrEqual(Y);
    expect(dr.shown.length + dr.undated + dr.outside).toBe(db.graph.drivers.length);
    for (const l of eventLinksInTime(db, db.graph.eventLinks, AT).shown) {
      expect(db.eventById.get(l.from)!.year).toBeLessThanOrEqual(Y);
      expect(db.eventById.get(l.to)!.year).toBeLessThanOrEqual(Y);
    }
  });
});

// ---------------------------------------------------------------- the dossier

const withDb = () => render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
const pick = (kind: Kind, id: string) => act(() => { atlas.select(kind, id, { fly: false }); });
const tab = (id: string) => { fireEvent.click(document.getElementById(`dz-tab-${id}`)!); };
const tabCount = (id: string) => Number(document.querySelector(`#dz-tab-${id} .n`)?.textContent);
const at1980 = () => { atlas.set({ lang: 'en', year: Y, yearFilter: true }); };
const body = () => document.getElementById('dz-panel')!;

describe('the dossier follows the shared year', () => {
  test('a state\'s relations in 1980: the ties in force then, each with its period, and a count of the undated', () => {
    at1980();
    withDb();
    pick('country', 'IRN');
    const r = tiesOf(db, 'IRN', AT);
    expect(r.shown.length).toBeGreaterThan(0);
    expect(r.undated).toBeGreaterThan(0);
    expect(tabCount('relations')).toBe(r.shown.length);
    tab('relations');
    expect(qa('#dz-panel .dz-rel').map((el) => el.dataset.hl).sort()).toEqual(r.shown.map((e) => (e.a === 'IRN' ? e.b : e.a)).sort());
    expect(document.getElementById('dz-a-past')).toBeNull();
    expect(body()).toHaveTextContent(en('dz.tm.ties', { y: Y }));
    expect(body()).toHaveTextContent(en('dz.tm.undated', { n: r.undated }));
    expect(body()).toHaveTextContent(en('dz.tm.outside', { y: Y, n: r.outside }));
    expect(qa('#dz-panel .dz-rel-h .dz-date').length).toBe(r.shown.length);
  });

  test('the banner names the year and its button turns the filter off, bringing today\'s lists back', () => {
    at1980();
    withDb();
    pick('country', 'IRN');
    expect(q('.dz-time')).toHaveTextContent(en('dz.tm.banner', { y: Y }));
    tab('relations');
    const c = db.countries.get('IRN')!;
    fireEvent.click(q('[data-act="year-off"]')!);
    expect(atlas.get().yearFilter).toBe(false);
    expect(q('.dz-time')).toBeNull();
    expect(qa('#dz-panel .dz-rel')).toHaveLength(c.edges.length + c.pastEdges.length);
    expect(tabCount('relations')).toBe(c.edges.length + c.pastEdges.length);
    expect(body()).not.toHaveTextContent(en('dz.tm.ties', { y: Y }));
  });

  test('moving the year re-filters the open file', () => {
    at1980();
    withDb();
    pick('country', 'IRN');
    const a = tabCount('relations');
    act(() => { atlas.set({ year: 2020 }); });
    expect(tabCount('relations')).toBe(tiesOf(db, 'IRN', { on: true, year: 2020 }).shown.length);
    expect(tabCount('relations')).not.toBe(a);
    expect(q('.dz-time')).toHaveTextContent('2020');
  });

  test('a state\'s blocs, conflicts and events in 1980', () => {
    at1980();
    withDb();
    pick('country', 'RUS');
    const chips = () => qa('#dz-a-blocs [data-sel-kind="bloc"]').map((b) => b.dataset.selId);
    expect(chips()).toEqual(blocsOf(db, 'RUS', AT).shown.map((b) => b.id));
    expect(chips()).toContain('warsaw-pact');
    expect(document.getElementById('dz-a-blocs')).toHaveTextContent(en('dz.tm.members'));
    const c = db.countries.get('RUS')!;
    const cfs = conflictsInTime([...new Set([...c.conflicts, ...c.external])].map((id) => db.conflictById.get(id)!), AT);
    expect(cfs.outside).toBeGreaterThan(0);
    expect(tabCount('conflicts')).toBe(cfs.shown.length);
    const evs = eventsInTime(c.events.map((id) => db.eventById.get(id)!), AT);
    expect(evs.outside).toBeGreaterThan(0);
    expect(tabCount('history')).toBe(evs.shown.length);
    tab('history');
    expect(qa('#dz-panel [data-sel-kind="event"]').map((b) => b.dataset.selId)).toEqual(evs.shown.map((e) => e.id));
    expect(body()).toHaveTextContent(en('dz.tm.after', { y: Y, n: evs.outside }));
    act(() => { atlas.set({ yearFilter: false }); });
    expect(chips()).not.toContain('warsaw-pact');
    expect(tabCount('history')).toBe(c.events.length);
  });

  test('a conflict in 1980: its links in force, the parties those links name, its drivers begun and its events so far', () => {
    // a file where the year both keeps and drops links
    const cf = db.conflicts.find((c) => { const l = linksInTime(db.graph.linksOf(c.id), AT); return l.shown.length > 0 && l.outside > 0 && l.undated > 0; })!;
    expect(cf).toBeTruthy();
    const pool = db.graph.linksOf(cf.id), links = linksInTime(pool, AT), parties = partiesInTime(cf.actors ?? [], pool, AT);
    const drivers = driversInTime(db.graph.driversOf(cf.id), AT), events = eventsInTime((cf.events ?? []).map((id) => db.eventById.get(id)!), AT);
    at1980();
    withDb();
    pick('conflict', cf.id);
    tab('parties');
    expect(qa('#dz-a-links .dz-kg-link')).toHaveLength(links.shown.length);
    expect(document.getElementById('dz-a-links')).toHaveTextContent(en('dz.tm.undated', { n: links.undated }));
    expect(document.getElementById('dz-a-links')).toHaveTextContent(en('dz.tm.outside', { y: Y, n: links.outside }));
    expect(qa('#dz-a-actors .chip')).toHaveLength(parties.shown.length);
    expect(document.getElementById('dz-a-actors')).toHaveTextContent(en('dz.tm.parties', { y: Y, n: parties.undated }));
    // the drivers are under "Why here?", one category at a time
    expect(tabCount('why')).toBe(drivers.shown.length);
    tab('why');
    const seen: string[] = [];
    for (const b of qa('#dz-panel [data-wy]')) { fireEvent.click(b); seen.push(...qa('#dz-panel .dz-kg-driver').map((el) => el.id.replace('dz-driver-', ''))); }
    expect(seen.sort()).toEqual(drivers.shown.map((d) => d.id).sort());
    if (drivers.undated) expect(body()).toHaveTextContent(en('dz.tm.undated', { n: drivers.undated }));
    tab('related');
    expect(qa('#dz-panel [data-sel-kind="event"]').map((b) => b.dataset.selId)).toEqual(events.shown.map((e) => e.id));
    // and with the year off the file is whole again
    act(() => { atlas.set({ yearFilter: false }); });
    tab('parties');
    expect(qa('#dz-a-links .dz-kg-link')).toHaveLength(pool.length);
    expect(qa('#dz-a-actors .chip')).toHaveLength((cf.actors ?? []).length);
    expect(tabCount('why')).toBe(db.graph.driversOf(cf.id).length);
  });

  test('a conflict that began after 1980 says so, and only then', () => {
    const late = db.conflicts.find((c) => (c.startYear ?? 0) > Y)!, early = db.conflicts.find((c) => c.startYear && c.startYear <= Y)!;
    at1980();
    withDb();
    pick('conflict', late.id);
    expect(document.getElementById('dz-a-time')).toHaveTextContent(String(Y));
    pick('conflict', early.id);
    expect(document.getElementById('dz-a-time')).toBeNull();
    pick('conflict', late.id);
    act(() => { atlas.set({ yearFilter: false }); });
    expect(document.getElementById('dz-a-time')).toBeNull();
  });

  test('an actor\'s links and conflicts in 1980', () => {
    const a = db.graph.actors.find((x) => { const l = linksInTime(db.graph.linksFor(`actor:${x.id}`), AT); return l.shown.length > 0 && l.shown.length < db.graph.linksFor(`actor:${x.id}`).length; })!;
    expect(a).toBeTruthy();
    const pool = db.graph.linksFor(`actor:${a.id}`), links = linksInTime(pool, AT);
    const conf = conflictsInTime(a.conflictIds.map((id) => db.conflictById.get(id)!), AT);
    at1980();
    withDb();
    pick('actor', a.id);
    expect(qa('#dz-a-links .dz-kg-link')).toHaveLength(links.shown.length);
    expect(qa('#dz-a-conflicts [data-sel-kind="conflict"]')).toHaveLength(conf.shown.length);
    act(() => { atlas.set({ yearFilter: false }); });
    expect(qa('#dz-a-links .dz-kg-link')).toHaveLength(pool.length);
  });

  test('a bloc in 1980: the ties among its members then, and a warning on a bloc that did not exist yet', () => {
    // a bloc in force in 1980 whose inner ties that year differ from today's
    const pact = db.relations.allBlocs.find((b) => { const n = tiesAmong(db, b.members, AT).shown.length; return validIn(b, Y) && n > 0 && n !== tiesAmong(db, b.members, CLOCK_OFF).shown.length; })!;
    expect(pact).toBeTruthy();
    const inner = tiesAmong(db, pact.members, AT);
    at1980();
    withDb();
    pick('bloc', pact.id);
    expect(qa('#dz-a-inner .dz-rel')).toHaveLength(inner.shown.length);
    expect(document.getElementById('dz-a-time')).toBeNull();
    const later = db.relations.blocs.find((b) => startYear(b.since) > Y)!;
    pick('bloc', later.id);
    expect(document.getElementById('dz-a-time')).toHaveTextContent(en('dz.tm.blocOff', { y: Y }));
    expect(qa('#dz-a-inner .dz-rel')).toHaveLength(tiesAmong(db, later.members, AT).shown.length);
    act(() => { atlas.set({ yearFilter: false }); });
    expect(document.getElementById('dz-a-time')).toBeNull();
    expect(qa('#dz-a-inner .dz-rel')).toHaveLength(tiesAmong(db, later.members, CLOCK_OFF).shown.length);
  });

  test('an event\'s links to events that had not happened by 1980 are held back', () => {
    const e = db.timeline.events.find((x) => { const l = eventLinksInTime(db, db.graph.eventLinksFor(x.id), AT); return l.shown.length > 0 && l.outside > 0; })!;
    expect(e).toBeTruthy();
    const lt = eventLinksInTime(db, db.graph.eventLinksFor(e.id), AT);
    at1980();
    withDb();
    pick('event', e.id);
    expect(qa('#dz-a-links .dz-kg-link')).toHaveLength(lt.shown.length);
    expect(document.getElementById('dz-a-links')).toHaveTextContent(en('dz.tm.after', { y: Y, n: lt.outside }));
    act(() => { atlas.set({ yearFilter: false }); });
    expect(qa('#dz-a-links .dz-kg-link')).toHaveLength(lt.shown.length + lt.outside);
  });

  test('kinds with no dated records carry no year banner; the Arabic strings exist', () => {
    atlas.set({ year: Y, yearFilter: true });
    withDb();
    pick('choke', 'hormuz');
    expect(q('.dz-time')).toBeNull();
    pick('country', 'IRN');
    expect(q('.dz-time')).toHaveTextContent(translate('ar', 'dz.tm.banner', { y: Y }));
    expect(q('[data-act="year-off"]')).toHaveTextContent('اعرض كل السنوات');
  });
});

// ---------------------------------------------------------------- the views

describe('the views follow the shared year', () => {
  test('the full timeline in 1980 lists only what had happened by then, and says how much it hides', () => {
    atlas.setFilter('timelineCats', new Set(db.timeline.categories.map((c) => c.id)));
    atlas.set({ lang: 'en' });
    render(<DbContext.Provider value={db}><TimelineView /></DbContext.Provider>);
    // the rows the view lists with the year off (an event outside the chart's range is not among them)
    const listed = qa('.tl-row').map((b) => db.eventById.get(b.dataset.id!)!), all = db.timeline.events.length;
    const by = listed.filter((e) => e.year <= Y);
    expect(listed.length).toBeGreaterThan(100);
    expect(q('.tl-until')).toBeNull();
    act(() => { atlas.set({ year: Y, yearFilter: true }); });
    expect(qa('.tl-row').map((b) => b.dataset.id).sort()).toEqual(by.map((e) => e.id).sort());
    expect(by.length).toBeLessThan(listed.length);
    expect(q('.tl-until')).toHaveTextContent(en('tl.until', { y: Y, n: all - db.timeline.events.filter((e) => e.year <= Y).length }));
    act(() => { atlas.set({ year: 1990 }); });
    expect(qa('.tl-row')).toHaveLength(listed.filter((e) => e.year <= 1990).length);
  });

  test('the network in 1980 lists exactly the ties in force that year', () => {
    atlas.set({ year: Y, yearFilter: true });
    render(<DbContext.Provider value={db}><main id="stage"><ViewPanel /></main><div id="tooltip" role="tooltip" hidden /></DbContext.Provider>);
    act(() => { atlas.openView('network'); });
    const want = db.relations.allEdges.filter((e) => validIn(e, Y)).map((e) => e.id).sort();
    expect(qa('.net-li').map((li) => li.dataset.edge!).sort()).toEqual(want);
    expect(q('.net-caption')).toHaveTextContent(String(Y));
  });

  test('one change of the year reaches the dossier, the timeline and the network together', () => {
    atlas.setFilter('timelineCats', new Set(db.timeline.categories.map((c) => c.id)));
    atlas.set({ lang: 'en', year: 2000, yearFilter: true });
    render(
      <DbContext.Provider value={db}>
        <Dossier /><TimelineView /><main id="stage"><ViewPanel /></main><div id="tooltip" role="tooltip" hidden />
      </DbContext.Provider>,
    );
    act(() => { atlas.select('country', 'IRN', { fly: false }); atlas.openView('network'); });
    act(() => { atlas.set({ year: Y }); });
    expect(tabCount('relations')).toBe(tiesOf(db, 'IRN', AT).shown.length);
    const rows = qa('.tl-row').map((b) => db.eventById.get(b.dataset.id!)!.year);
    expect(rows.length).toBeGreaterThan(0);
    expect(Math.max(...rows)).toBeLessThanOrEqual(Y);
    // with Iran selected the network is Iran's own: its ties and actor links in force that year
    const ego = egoOf(linkPool(db, AT).links, 'state:IRN');
    expect(ego.links.filter((l) => l.source === 'tie')).toHaveLength(tiesOf(db, 'IRN', AT).shown.length);
    expect(qa('.net-li').map((li) => li.dataset.edge!).sort()).toEqual(ego.links.map((l) => l.id).sort());
    // and the whole network, asked for, still lists every tie in force that year
    fireEvent.click(q('.net-scope [data-scope="full"]')!);
    expect(qa('.net-li')).toHaveLength(db.relations.allEdges.filter((e) => validIn(e, Y)).length);
  });
});
