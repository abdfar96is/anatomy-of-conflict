import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState, type AtlasState } from '../src/app/store';
import { hashToken, parseHash, startHashSync } from '../src/app/hash';
import { build } from '../src/data/build';
import type { DB, Kind } from '../src/data/types';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); history.replaceState(null, '', '#'); });

const state = (patch: Partial<AtlasState>): AtlasState => ({ ...initialState(), ...patch });

describe('share-link tokens round-trip', () => {
  test.each([
    ['country', 'SAU'], ['conflict', 'gulf-security'], ['group', 'kurds'], ['religion', 'sunni'], ['choke', 'hormuz'],
    ['disputed', '0'], ['event', 'halabja'], ['bloc', 'gcc'],
  ] as [Kind, string][])('%s-%s', (kind, id) => {
    const token = hashToken(state({ selection: { kind, id } }));
    expect(token).toBe(`${kind}-${id}`);
    expect(parseHash(token, db)?.patch).toEqual({ selection: { kind, id }, view: null });
  });
  test('site (first site id)', () => {
    const id = db.resources.sites[0]!.id;
    expect(parseHash(`site-${id}`, db)?.patch?.selection).toEqual({ kind: 'site', id });
  });
  test('lens', () => {
    expect(hashToken(state({ lens: 'conflicts' }))).toBe('lens-conflicts');
    expect(parseHash('lens-conflicts', db)?.patch).toEqual({ lens: 'conflicts', view: null, selection: null });
    // the religion lens's default view: the majority map by religion
    expect(hashToken(state({ lens: 'religion' }))).toBe('lens-religion');
    const p = parseHash('lens-religion', db)!.patch!;
    expect([p.lens, p.view, p.selection, p.filters?.religionMode, p.filters?.religionBranches]).toEqual(['religion', null, null, 'majority', '']);
  });
  test.each([
    ['lens-religion/share/hindu', { religionMode: 'share', religionTradition: 'hindu' }],
    ['lens-religion/share/druze', { religionMode: 'share', religionTradition: 'druze' }],
    ['lens-religion/share/islam/count', { religionMode: 'share', religionTradition: 'islam', religionMeasure: 'count' }],
    ['lens-religion/branches/islam', { religionMode: 'majority', religionBranches: 'islam' }],
    ['lens-religion/sect', { religionMode: 'sect' }],
    ['lens-religion/diversity', { religionMode: 'diversity' }],
    ['lens-religion/second', { religionMode: 'second' }],
    ['lens-religion/communities', { religionMode: 'communities' }],
    ['lens-religion/disagree', { religionMode: 'disagree' }],
    ['lens-religion/change/christianity', { religionMode: 'change', religionTradition: 'christianity' }],
  ] as const)('the religion lens keeps its view: %s', (token, f) => {
    const filters = { ...initialState().filters, ...f };
    expect(hashToken(state({ lens: 'religion', filters }))).toBe(token);
    expect(parseHash(token, db)?.patch?.filters).toMatchObject(f);
  });
  test.each([
    ['lens-powers/align', { powersMode: 'align' }],
    ['lens-powers/spend', { powersMode: 'spend', milMeasure: 'usd' }],
    ['lens-powers/spend/gdp', { powersMode: 'spend', milMeasure: 'gdp' }],
    ['lens-powers/bloc/nato', { powersMode: 'network', bloc: 'nato', bloc2: null, relWeight: 2 }],
    ['lens-powers/bloc/nato/sco/w4', { bloc: 'nato', bloc2: 'sco', relWeight: 4 }],
    ['lens-powers/bloc/arab-league', { bloc: 'arab-league' }],
    ['lens-powers/w5', { bloc: null, relWeight: 5 }],
  ] as const)('the powers lens keeps its view: %s', (token, f) => {
    const filters = { ...initialState().filters, ...f };
    expect(hashToken(state({ lens: 'powers', filters }))).toBe(token);
    expect(parseHash(token, db)?.patch?.filters).toMatchObject(f);
  });
  test('a powers link with no view, or an unknown one, is the whole network', () => {
    const whole = { powersMode: 'network', bloc: null, bloc2: null, relWeight: 2 };
    expect(hashToken(state({ lens: 'powers' }))).toBe('lens-powers');
    expect(parseHash('lens-powers', db)?.patch?.filters).toMatchObject(whole);
    expect(parseHash('lens-powers/bloc/nope', db)?.patch?.filters).toMatchObject(whole);
    expect(parseHash('lens-powers/spend/nope', db)?.patch?.filters).toMatchObject(whole);
    // a bloc is not compared with itself
    expect(parseHash('lens-powers/bloc/nato/nato', db)?.patch?.filters).toMatchObject({ bloc: 'nato', bloc2: null });
  });
  test('an unknown religion view falls back to the majority map; the other lenses take no suffix', () => {
    expect(parseHash('lens-religion/share/nope', db)?.patch?.filters).toMatchObject({ religionMode: 'majority', religionBranches: '' });
    // the change map takes a religion family, not a branch
    expect(parseHash('lens-religion/change/sunni', db)?.patch?.filters).toMatchObject({ religionMode: 'majority' });
    expect(parseHash('lens-conflicts/share/hindu', db)?.patch).toEqual({ lens: 'conflicts', view: null, selection: null });
  });
  test('changing the religion view rewrites the link', () => {
    history.replaceState(null, '', '#lens-religion');
    const stop = startHashSync(db);
    atlas.setFilter('religionMode', 'share');
    atlas.setFilter('religionTradition', 'sunni');
    expect(location.hash).toBe('#lens-religion/share/sunni');
    atlas.setFilter('religionMode', 'sect');
    expect(location.hash).toBe('#lens-religion/sect');
    stop();
  });
  test('view', () => {
    expect(hashToken(state({ view: 'network' }))).toBe('view-network');
    expect(parseHash('view-network', db)?.patch).toEqual({ view: 'network' });
  });
  test('compare', () => {
    expect(hashToken(state({ view: 'compare', compare: ['SAU', 'IRN'] }))).toBe('compare-SAU-IRN');
    expect(parseHash('compare-SAU-IRN', db)?.patch).toEqual({ view: 'compare', compare: ['SAU', 'IRN'] });
  });
  test('tour', () => {
    expect(hashToken(state({ tour: { id: 'energy', step: 0 } }))).toBe('tour-energy');
    expect(parseHash('tour-energy', db)).toEqual({ tour: 'energy' });
  });
});

describe('bad links are ignored', () => {
  test.each(['country-', 'compare-USA', 'compare-USA-XXX', 'lens-nope', 'nothing', ''])('%s', (token) => {
    expect(parseHash(token, db)).toBeNull();
  });
  test('a malformed escape does not throw and leaves state alone', () => {
    history.replaceState(null, '', '#%E0%A4%A');
    const before = atlas.get();
    const stop = startHashSync(db);
    expect(atlas.get()).toEqual(before);
    stop();
  });
  test('a valid link at start selects the record and the hash follows state', () => {
    history.replaceState(null, '', '#country-SAU');
    const stop = startHashSync(db);
    expect(atlas.get().selection).toEqual({ kind: 'country', id: 'SAU' });
    atlas.set({ selection: { kind: 'conflict', id: 'sudan' } });
    expect(location.hash).toBe('#conflict-sudan');
    stop();
  });
});

describe('hash sync robustness (M1 review minors)', () => {
  test('stop() cancels the pending map flight from the start link', async () => {
    const { on } = await import('../src/app/events');
    vi.useFakeTimers();
    const flights: unknown[] = [];
    const off = on('flyto', (p) => flights.push(p));
    history.replaceState(null, '', '#conflict-sudan');
    const stop = startHashSync(db);
    stop();
    vi.advanceTimersByTime(200);
    off();
    vi.useRealTimers();
    expect(flights).toEqual([]);
  });
  test('a blocked history API does not break state changes', () => {
    const stop = startHashSync(db);
    const spy = vi.spyOn(history, 'replaceState').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(() => atlas.set({ lens: 'religion' })).not.toThrow();
    expect(location.hash).toBe('#lens-religion');
    spy.mockRestore();
    stop();
  });
});
