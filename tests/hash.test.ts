import { afterEach, describe, expect, test, vi } from 'vitest';
import { atlas, initialState, type AtlasState } from '../src/app/store';
import { hashToken, parseHash, startHashSync } from '../src/app/hash';
import { build } from '../src/data/build';
import type { DB, Kind } from '../src/data/types';
import { readRaw } from './helpers/readRaw';

const db: DB = build(readRaw());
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
    ['lens-powers/bloc/nato', { powersMode: 'network', bloc: 'nato', bloc2: null, relWeight: 2 }],
    ['lens-powers/bloc/nato/sco/w4', { bloc: 'nato', bloc2: 'sco', relWeight: 4 }],
    ['lens-powers/bloc/arab-league', { bloc: 'arab-league' }],
    ['lens-powers/w5', { bloc: null, relWeight: 5 }],
  ] as const)('the powers lens keeps its view: %s', (token, f) => {
    const filters = { ...initialState().filters, ...f };
    expect(hashToken(state({ lens: 'powers', filters }))).toBe(token);
    expect(parseHash(token, db)?.patch?.filters).toMatchObject(f);
  });
  test('the Defense spending lens keeps its measure, and the powers lens\'s old spending links open it', () => {
    const f = initialState().filters;
    expect(hashToken(state({ lens: 'defense' }))).toBe('lens-defense');
    expect(hashToken(state({ lens: 'defense', filters: { ...f, milMeasure: 'gdp' } }))).toBe('lens-defense/gdp');
    expect(parseHash('lens-defense/gdp', db)?.patch).toMatchObject({ lens: 'defense', filters: { milMeasure: 'gdp' } });
    expect(parseHash('lens-defense', db)?.patch).toMatchObject({ lens: 'defense', filters: { milMeasure: 'usd' } });
    expect(parseHash('lens-defense/nope', db)?.patch).toMatchObject({ lens: 'defense', filters: { milMeasure: 'usd' } });
    // with the year, the whole state round-trips
    const s = state({ lens: 'defense', year: 1990, yearFilter: true, filters: { ...f, milMeasure: 'gdp', bordersYear: 1990 } });
    expect(hashToken(s)).toBe('lens-defense/gdp?y=1990&t=1');
    expect(parseHash(hashToken(s), db)?.patch).toMatchObject({ lens: 'defense', year: 1990, yearFilter: true, filters: { milMeasure: 'gdp' } });
    // links made while spending was a view of the powers lens: the token form, and the parameter form
    expect(parseHash('lens-powers/spend', db)?.patch).toMatchObject({ lens: 'defense', filters: { milMeasure: 'usd', powersMode: 'network' } });
    expect(parseHash('lens-powers/spend/gdp', db)?.patch).toMatchObject({ lens: 'defense', filters: { milMeasure: 'gdp', powersMode: 'network' } });
    expect(parseHash('country-IRN?l=powers&powersMode=spend&milMeasure=gdp', db)?.patch).toMatchObject({ lens: 'defense', selection: { kind: 'country', id: 'IRN' }, filters: { milMeasure: 'gdp', powersMode: 'network' } });
    // the parameter alone does not move another lens
    expect(parseHash('lens-nuclear?powersMode=spend', db)?.patch).toMatchObject({ lens: 'nuclear' });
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
    // a later stop is in the link, counted from 1; the first stop keeps the plain link
    expect(hashToken(state({ tour: { id: 'energy', step: 2 } }))).toBe('tour-energy-3');
    expect(parseHash('tour-energy-3', db)).toEqual({ tour: 'energy', tourStep: 2 });
    expect(parseHash('tour-energy-1', db)).toEqual({ tour: 'energy' });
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

describe('a link restores the whole state', () => {
  /** Open `token` on a fresh atlas and return the state it leaves. */
  const open = (token: string): AtlasState => {
    atlas.reset();
    const p = parseHash(token, db);
    if (p?.patch) atlas.set(p.patch);
    return atlas.get();
  };
  const cats = () => new Set(db.timeline.categories.map((c) => c.id));
  const F = (f: Partial<AtlasState['filters']>) => ({ ...initialState().filters, timelineCats: cats(), ...f });
  const L = (l: Partial<AtlasState['layers']>) => ({ ...initialState().layers, ...l });
  const WHOLE = ['lens', 'view', 'selection', 'year', 'yearFilter', 'layers', 'filters'] as const;
  const whole = (s: AtlasState) => Object.fromEntries(WHOLE.map((k) => [k, s[k]]));

  const cases: [string, Partial<AtlasState>, string][] = [
    ['a selection in another lens', { lens: 'powers', selection: { kind: 'country', id: 'IRN' }, filters: F({}) }, 'country-IRN?l=powers'],
    ['the year and the map following it', { lens: 'powers', year: 1980, yearFilter: true, filters: F({ bordersYear: 1980 }) }, 'lens-powers?y=1980&t=1'],
    ['layers switched on and off', { lens: 'resources', layers: L({ conflicts: true, labels: false, rivers: true }), filters: F({}) }, 'lens-resources?ly=-labels,conflicts,rivers'],
    ['filters of the network', { lens: 'powers', filters: F({ relTypes: new Set(['alliance', 'military']), relKinds: new Set(['treaty']) }) }, 'lens-powers?relTypes=alliance,military&relKinds=treaty'],
    ['a lens view and filters it does not carry', { lens: 'powers', filters: F({ powersMode: 'align', bloc: 'nato', relBlocOut: true }) }, 'lens-powers/align?bloc=nato&relBlocOut=1'],
    ['a selection with a view open over it', { view: 'network', selection: { kind: 'country', id: 'SAU' }, year: 1991, yearFilter: true, filters: F({ bloc: 'gcc', bordersYear: 1991 }) }, 'country-SAU?v=network&y=1991&t=1&bloc=gcc'],
    ['a comparison with a selection', { view: 'compare', compare: ['SAU', 'IRN'], selection: { kind: 'conflict', id: 'sudan' }, filters: F({}) }, 'compare-SAU-IRN?s=conflict-sudan'],
    ['the borders on a year of their own, before the shared timeline begins', { lens: 'borders', year: 1980, yearFilter: true, filters: F({ bordersYear: 1890 }) }, 'lens-borders?y=1980&t=1&bordersYear=1890'],
    ['a year past the end of the border data', { lens: 'borders', year: 2024, yearFilter: true, filters: F({ bordersYear: 2019 }) }, 'lens-borders?y=2024&t=1'],
    ['the borders’ year with the atlas not following one', { lens: 'borders', filters: F({ bordersYear: 1945 }) }, 'lens-borders?bordersYear=1945'],
    ['an empty set and a cleared choice', { lens: 'conflicts', filters: F({ severity: new Set(), timelineCats: new Set(['cold-war']) }) }, 'lens-conflicts?severity=&timelineCats=cold-war'],
    ['the other lenses’ filters', { lens: 'nuclear', filters: F({ nuclearMode: 'treaties', nuclearTreaty: 'ctbt', nuclearSites: false, overviewMode: 'gdp', resourceClass: 'energy', disputePov: 'CHN', bordersYear: 1945, pipeHalted: true, pipeFuels: new Set(['gas']), industryMode: 'industry', powerSummary: 'coal', ethnicFamily: 'turkic', religionConflicts: false }) },
      ''],
  ];
  test.each(cases.slice(0, -1))('%s', (_n, patch, token) => {
    const s = state(patch);
    expect(hashToken(s, db)).toBe(token);
    expect(whole(open(token))).toEqual(whole(s));
    if (patch.compare) expect(open(token).compare).toEqual(patch.compare);
  });
  test('every filter of every lens survives the round trip', () => {
    const s = state(cases.at(-1)![1]);
    const token = hashToken(s, db);
    for (const k of ['nuclearMode=treaties', 'nuclearTreaty=ctbt', 'nuclearSites=0', 'overviewMode=gdp', 'resourceClass=energy', 'disputePov=CHN', 'bordersYear=1945', 'pipeHalted=1', 'pipeFuels=gas', 'industryMode=industry', 'powerSummary=coal', 'ethnicFamily=turkic', 'religionConflicts=0']) expect(token).toContain(k);
    expect(whole(open(token))).toEqual(whole(s));
  });
  test('a category that exists is needed for the timeline case', () => {
    expect(db.timeline.categories.some((c) => c.id === 'cold-war')).toBe(true);
  });
  test('the default state, and a state the token alone names, stay the old plain links', () => {
    expect(hashToken(state({ filters: F({}) }), db)).toBe('lens-overview');
    expect(hashToken(state({ selection: { kind: 'border', id: '12' }, lens: 'borders', filters: F({}) }), db)).toBe('border-12');
    expect(hashToken(state({ lens: 'powers', filters: F({ bloc: 'nato', relWeight: 4 }) }), db)).toBe('lens-powers/bloc/nato/w4');
  });
  test('a link with parameters sets what it does not mention back to the default', () => {
    atlas.set({ year: 1950, yearFilter: true, layers: L({ conflicts: true }), filters: F({ relWeight: 5 }) });
    const p = parseHash('country-IRN?l=powers', db)!;
    atlas.set(p.patch!);
    const s = atlas.get();
    expect([s.year, s.yearFilter, s.layers.conflicts, s.filters.relWeight, s.lens]).toEqual([2026, false, false, 2, 'powers']);
    // an old link changes only what it names
    atlas.set({ year: 1950, yearFilter: true });
    atlas.set(parseHash('country-SAU', db)!.patch!);
    expect([atlas.get().year, atlas.get().yearFilter, atlas.get().lens]).toEqual([1950, true, 'powers']);
  });
  test('parameters the atlas cannot read are skipped, and the rest of the link holds', () => {
    const s = open('country-IRN?l=nope&y=1700&y2=3&ly=nope,-labels&relWeight=9&bloc=nope&relTypes=alliance,nope&powersMode=x&nuclearSites=yes&s=country-XXX&junk');
    expect(s.selection).toEqual({ kind: 'country', id: 'IRN' });
    expect([s.lens, s.year, s.layers.labels, s.filters.relWeight, s.filters.bloc, s.filters.powersMode, s.filters.nuclearSites]).toEqual(['overview', 2026, false, 2, null, 'network', true]);
    expect([...s.filters.relTypes]).toEqual(['alliance']);
    expect(parseHash('nope-x?y=1980', db)).toBeNull();
  });
  test('the address follows the year, the layers and the filters, and reopening it restores them', () => {
    vi.useFakeTimers();
    history.replaceState(null, '', '#');
    let stop = startHashSync(db);
    atlas.setFilter('timelineCats', cats());
    atlas.set({ lens: 'powers' });
    atlas.select('country', 'IRN', { fly: false });
    atlas.setLayer('conflicts', true);
    atlas.toggleInSet('relKinds', 'assessed');
    expect(location.hash).toBe('#country-IRN?l=powers&ly=conflicts&relKinds=treaty');
    // a moving year is written once it rests
    atlas.set({ yearFilter: true, year: 1979 });
    atlas.set({ year: 1980 });
    expect(location.hash).not.toContain('y=1980');
    vi.advanceTimersByTime(300);
    expect(location.hash).toBe('#country-IRN?l=powers&y=1980&t=1&ly=conflicts&relKinds=treaty');
    // while the timeline plays the address is left alone, and it catches up when play stops
    atlas.set({ playing: true });
    atlas.set({ year: 1985 });
    vi.advanceTimersByTime(300);
    expect(location.hash).toContain('y=1980');
    atlas.set({ playing: false });
    expect(location.hash).toContain('y=1985');
    const want = whole(atlas.get());
    stop();
    // a fresh atlas opened on that address
    atlas.reset();
    stop = startHashSync(db);
    expect(whole(atlas.get())).toEqual(want);
    stop();
    vi.useRealTimers();
  });
});
