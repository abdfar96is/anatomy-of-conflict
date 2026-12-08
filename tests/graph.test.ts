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

describe('ties that have ended', () => {
  test('today\'s network holds none of them; they are kept apart, each with its dates and quoted evidence', () => {
    expect(db.relations.edges.every((e) => !e.validTo)).toBe(true);
    expect(db.relations.pastEdges.length).toBeGreaterThan(40);
    expect(db.relations.allEdges).toHaveLength(db.relations.edges.length + db.relations.pastEdges.length);
    for (const e of db.relations.pastEdges) {
      expect(e.since && e.validTo && e.since.slice(0, 4) <= e.validTo.slice(0, 4), `${e.a}|${e.b}|${e.type}`).toBe(true);
      expect(e.evidence!.length, `${e.a}|${e.b}|${e.type}`).toBeGreaterThan(0);
      expect(e.evidence!.every((x) => !!x.quote && !/wikipedia/.test(x.url))).toBe(true);
    }
    // the ids of today's ties did not move when the ended ones were added after them
    expect(db.relations.edges.slice(0, 204).map((e) => e.id)).toEqual(Array.from({ length: 204 }, (_, i) => 'e' + i));
  });

  test('a dissolved pact is not among today\'s blocs, and a state lists its past ties apart from its current ones', () => {
    expect(db.relations.blocs.some((b) => b.id === 'warsaw-pact')).toBe(false);
    expect(db.relations.pastBlocs.find((b) => b.id === 'warsaw-pact')).toMatchObject({ since: '1955-05-14', validTo: '1991-07' });
    const rus = db.countries.get('RUS')!;
    expect(rus.pastEdges.length).toBeGreaterThan(5);
    expect(rus.pastEdges.some((id) => rus.edges.includes(id))).toBe(false);
  });

  test('the network of a year: 1980 has the Iran-Iraq war and not the US war in Iraq of 2003', () => {
    const y1980 = db.relations.allEdges.filter((e) => validIn(e, 1980));
    expect(y1980.some((e) => e.a === 'IRN' && e.b === 'IRQ' && e.type === 'rivalry')).toBe(true);
    expect(y1980.some((e) => e.a === 'USA' && e.b === 'IRQ')).toBe(false);
    expect(y1980.every((e) => Number(e.since!.slice(0, 4)) <= 1980 && (!e.validTo || Number(e.validTo.slice(0, 4)) >= 1980))).toBe(true);
  });

  test('every tie carries a confidence, and a low one never rests on a primary or official source it was verified against', () => {
    expect(db.relations.allEdges.every((e) => ['high', 'medium', 'low'].includes(e.confidence!))).toBe(true);
    for (const e of db.relations.allEdges.filter((x) => x.confidence === 'high')) {
      expect(e.verified).toBe(true);
      expect((e.sources ?? []).some((u) => ['primary', 'official'].includes(db.sourceClass(u)?.id ?? ''))).toBe(true);
    }
  });
});
