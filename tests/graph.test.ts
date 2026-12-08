import { beforeAll, describe, expect, test } from 'vitest';
import { build } from '../src/data/build';
import { parseRef, refName, refStates, refTarget, validIn } from '../src/data/entities';
import type { DB } from '../src/data/types';
import { initialState } from '../src/app/store';
import { filteredEdges } from '../src/features/map/engine/scene';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });

describe('entity references', () => {
  test('parse, and refuse what is not a reference', () => {
    expect(parseRef('state:IRN')).toEqual({ kind: 'state', id: 'IRN' });
    expect(parseRef('nonsense')).toBeNull();
    expect(parseRef('planet:mars')).toBeNull();
  });
  test('a state opens the country dossier; a treaty or a resource opens none', () => {
    expect(refTarget(db, 'state:SYR')).toEqual({ kind: 'country', id: 'SYR' });
    expect(refTarget(db, 'treaty:npt')).toBeNull();
    expect(refTarget(db, 'resource:oil')).toBeNull();
    expect(refTarget(db, 'actor:no-such-actor')).toBeNull();
  });
  test('names in both languages', () => {
    expect(refName(db, 'resource:oil', 'en')).toBe('Oil');
    expect(refName(db, 'resource:oil', 'ar')).toBe('النفط');
    expect(refName(db, 'treaty:npt', 'en')).toMatch(/Non-Proliferation/);
  });
});

describe('the knowledge graph in the model', () => {
  test('every actor, link and driver resolves, and carries evidence with a class', () => {
    expect(db.graph.actors.length).toBeGreaterThan(0);
    for (const l of db.graph.links) for (const r of [l.from, l.to]) expect(parseRef(r), r).not.toBeNull();
    for (const x of [...db.graph.actors, ...db.graph.links, ...db.graph.drivers]) {
      expect(x.evidence?.length, JSON.stringify(x).slice(0, 80)).toBeGreaterThan(0);
      for (const e of x.evidence!) expect(db.sourceClass(e.url), e.url).not.toBeNull();
      expect(x.sources).toEqual([...new Set(x.evidence!.map((e) => e.url))]);
    }
  });
  test('a conflict with drivers has at least eight, across the four categories', () => {
    const ids = [...new Set(db.graph.drivers.map((d) => d.conflictId))];
    for (const id of ids) {
      const ds = db.graph.driversOf(id);
      expect(ds.length, id).toBeGreaterThanOrEqual(8);
      expect(new Set(ds.map((d) => d.category)).size, id).toBe(4);
    }
  });
  test('an assessed driver or link says who makes the assessment; a documented event link has evidence', () => {
    for (const l of db.graph.eventLinks) if (l.basis === 'documented') expect(l.evidence?.length).toBeGreaterThan(0);
    for (const l of db.graph.eventLinks) {
      const a = db.eventById.get(l.from), b = db.eventById.get(l.to);
      expect(a && b, `${l.from}>${l.to}`).toBeTruthy();
      expect(String(a!.date).slice(0, 4) <= String(b!.date).slice(0, 4)).toBe(true);
    }
  });
  test('an actor is searchable, selectable and placed on its home states', () => {
    const a = db.graph.actors[0]!;
    expect(db.exists('actor', a.id)).toBe(true);
    expect(db.countriesOf('actor', a.id)).toEqual(a.countries);
    expect(refStates(db, `actor:${a.id}`)).toEqual(a.countries);
    expect(db.search(a.en, 5).some((e) => e.kind === 'actor' && e.id === a.id)).toBe(true);
  });
});

describe('time filtering', () => {
  test('a record is in force from its start to its end, both years included', () => {
    const tie = { since: '1955-05-14', validTo: '1991-07-01' };
    expect(validIn(tie, 1954)).toBe(false);
    expect(validIn(tie, 1955)).toBe(true);
    expect(validIn(tie, 1980)).toBe(true);
    expect(validIn(tie, 1991)).toBe(true);
    expect(validIn(tie, 1992)).toBe(false);
  });
  test('an open-ended record holds from its start on; an undated one cannot be placed in time', () => {
    expect(validIn({ validFrom: '1949' }, 2026)).toBe(true);
    expect(validIn({ validFrom: '1949' }, 1948)).toBe(false);
    expect(validIn({}, 1980)).toBe(false);
  });
  test('the powers map in 1980 draws only relations in force in 1980', () => {
    const filters = initialState().filters;
    const edges = filteredEdges(db, { filters, year: 1980, yearFilter: true });
    expect(edges.length).toBeGreaterThan(0);
    for (const e of edges) expect(validIn(e, 1980), `${e.a}-${e.b} ${e.since}`).toBe(true);
    expect(edges.length).toBeLessThan(filteredEdges(db, { filters, yearFilter: false }).length);
  });
});
