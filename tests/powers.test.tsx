import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { Legend } from '../src/features/map/Legend';
import { BLOC_OUT_ALPHA, PICK_EMPH_T, REL_WEIGHTS, blocPair, blocTies, buildScene, compareBloc, drawnTies, filteredEdges, pairFills } from '../src/features/map/engine/scene';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const en = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
const powers = (f: Partial<ReturnType<typeof initialState>['filters']> = {}) => {
  const s = initialState();
  return { ...s, lens: 'powers' as const, lang: 'en' as const, filters: { ...s.filters, ...f } };
};

describe('the strength of the ties drawn', () => {
  test('every tie by default; the stronger ones only at 3, 4 or 5 and up', () => {
    const n = (w: number) => db.relations.edges.filter((e) => Number(e.weight) >= w).length;
    expect(REL_WEIGHTS.map((w) => filteredEdges(db, powers({ relWeight: w })).length)).toEqual([204, n(3), n(4), n(5)]);
    expect(filteredEdges(db, powers()).length).toBe(204);
    // with the type and evidence filters
    expect(filteredEdges(db, powers({ relWeight: 4, relKinds: new Set(['assessed']) })).every((e) => e.kind === 'assessed' && Number(e.weight) >= 4)).toBe(true);
    // the map draws them, each with the two states it joins
    const sc = buildScene(db, powers({ relWeight: 4 }), pal());
    expect(sc.arcs).toHaveLength(n(4));
    const e = db.edgeById.get(sc.arcs[0]!.id)!;
    expect(sc.arcs[0]!.ends).toEqual([e.a, e.b]);
  });

  test('the card: a chip for each step with its number of ties, and how many the map shows', () => {
    atlas.set(powers());
    withDb(<Legend />);
    const chip = (w: number) => document.querySelector<HTMLButtonElement>(`#legend [data-key="relWeight"][data-val="${w}"]`)!;
    expect(chip(2).getAttribute('aria-pressed')).toBe('true');
    expect(chip(4).textContent).toContain('⁦4+⁩');
    expect(document.querySelector('#legend .lc-shown')!.textContent).toBe(en('map.pw.shown', { n: 204, all: 204 }));
    act(() => { chip(5).click(); });
    expect(atlas.get().filters.relWeight).toBe(5);
    const n5 = db.relations.edges.filter((e) => Number(e.weight) >= 5).length;
    expect(document.querySelector('#legend .lc-shown')!.textContent).toBe(en('map.pw.shown', { n: n5, all: 204 }));
    expect(Number(chip(5).querySelector('.n')!.textContent)).toBe(n5);
  });
});

describe('a bloc picked keeps the map to it', () => {
  const nato = () => db.relations.blocs.find((b) => b.id === 'nato')!;

  test('the ties among its members, its ties outside it when asked for, and a selected state keeps all its own', () => {
    const m = new Set(nato().members);
    const { inner, outer } = blocTies(db.relations.edges, nato().members);
    expect(inner.length).toBeGreaterThan(0);
    expect(inner.every((e) => m.has(e.a) && m.has(e.b))).toBe(true);
    expect(outer.every((e) => m.has(e.a) !== m.has(e.b))).toBe(true);
    expect(inner.length + outer.length).toBe(db.relations.edges.filter((e) => m.has(e.a) || m.has(e.b)).length);

    const sc = buildScene(db, powers({ bloc: 'nato' }), pal());
    expect(sc.arcs.map((a) => a.id).sort()).toEqual(inner.map((e) => e.id).sort());
    expect(sc.arcs.every((a) => a.alpha === 1)).toBe(true);
    // its members brought forward, the rest dimmed
    expect([...sc.emph!].sort()).toEqual([...m].sort());
    expect(sc.emphT).toBe(PICK_EMPH_T);

    const out = buildScene(db, powers({ bloc: 'nato', relBlocOut: true }), pal());
    expect(out.arcs).toHaveLength(inner.length + outer.length);
    const faint = new Set(outer.map((e) => e.id));
    expect(out.arcs.filter((a) => faint.has(a.id)).every((a) => a.alpha === BLOC_OUT_ALPHA)).toBe(true);
    expect(out.arcs.filter((a) => !faint.has(a.id)).every((a) => a.alpha === 1)).toBe(true);

    // the weight filter still applies within the bloc
    const strong = drawnTies(db, powers({ bloc: 'nato', relWeight: 4 })).edges;
    expect(strong.every((e) => Number(e.weight) >= 4 && m.has(e.a) && m.has(e.b))).toBe(true);

    // a state selected: all its own ties, the bloc still coloured
    const tur = { ...powers({ bloc: 'nato' }), selection: { kind: 'country' as const, id: 'TUR' } };
    const own = db.relations.edges.filter((e) => e.a === 'TUR' || e.b === 'TUR');
    expect(drawnTies(db, tur)).toMatchObject({ mine: true });
    expect(buildScene(db, tur, pal()).arcs).toHaveLength(own.length);
  });

  test('the card: the member key, how many ties run within and without, and the switch for the outside ones', () => {
    const { inner, outer } = blocTies(db.relations.edges, nato().members);
    atlas.set(powers({ bloc: 'nato' }));
    withDb(<Legend />);
    const lines = () => [...document.querySelectorAll('#legend .lc-shown')].map((p) => p.textContent);
    // one line only: the bloc's (the general one would count ties the map does not draw)
    expect(lines()).toEqual([en('map.pw.blocTies', { n: inner.length, m: outer.length })]);
    const btn = () => document.querySelector<HTMLButtonElement>('#legend [data-act="blocOut"]')!;
    expect(btn().getAttribute('aria-pressed')).toBe('false');
    expect(btn().textContent).toBe(en('map.pw.blocOut'));
    act(() => { btn().click(); });
    expect(atlas.get().filters.relBlocOut).toBe(true);
    expect(btn().textContent).toBe(en('map.pw.blocIn'));
    // the bloc dropped: the general line again
    act(() => { atlas.setFilter('bloc', null); });
    expect(lines()).toEqual([en('map.pw.shown', { n: 204, all: 204 })]);
  });
});

describe('two blocs compared', () => {
  const members = (id: string) => db.relations.blocs.find((b) => b.id === id)!.members;

  test('the states of the first only, of both and of the second only, and the ties among them all', () => {
    const { onlyA, both, onlyB } = blocPair(members('nato'), members('eu'));
    expect([onlyA.length, both.length, onlyB.length]).toEqual([9, 23, 4]);
    expect(onlyA).toContain('USA'); expect(both).toContain('FRA'); expect(onlyB).toContain('AUT');
    expect(compareBloc(powers({ bloc: 'nato', bloc2: 'eu' }))).toBe('eu');
    expect(compareBloc(powers({ bloc: 'nato', bloc2: 'nato' }))).toBeNull();
    expect(compareBloc(powers({ bloc2: 'eu' }))).toBeNull();

    const P = pal(), [ca, cb] = pairFills(P);
    const sc = buildScene(db, powers({ bloc: 'nato', bloc2: 'eu' }), P);
    expect([sc.fill.get('USA'), sc.fill.get('AUT'), sc.fill.get('FRA')]).toEqual([ca, cb, ca]);
    expect(sc.stripes.get('FRA')).toBe(cb);
    expect(sc.stripes.has('USA') || sc.stripes.has('AUT')).toBe(false);
    expect(sc.emph!.size).toBe(36);
    const { inner } = blocTies(db.relations.edges, [...sc.emph!]);
    expect(sc.arcs.map((a) => a.id).sort()).toEqual(inner.map((e) => e.id).sort());
    // two blocs with no member in common: the rivals' tie between them is drawn
    const rivals = buildScene(db, powers({ bloc: 'nato', bloc2: 'csto' }), P);
    expect(rivals.stripes.size).toBe(0);
    expect(rivals.arcs.some((a) => a.ends!.includes('USA') && a.ends!.includes('RUS'))).toBe(true);
  });

  test('the card: each other bloc with the members it shares, the three-way key and the shared states named', () => {
    atlas.set(powers({ bloc: 'nato' }));
    withDb(<Legend />);
    const chip = (id: string) => document.querySelector<HTMLButtonElement>(`#legend [data-act="bloc2"][data-val="${id}"]`)!;
    expect(chip('nato')).toBeNull();
    expect(Number(chip('eu').querySelector('.n')!.textContent)).toBe(23);
    expect(Number(chip('csto').querySelector('.n')!.textContent)).toBe(0);
    act(() => { chip('eu').click(); });
    expect(atlas.get().filters.bloc2).toBe('eu');
    expect(chip('eu').getAttribute('aria-pressed')).toBe('true');
    const rows = [...document.querySelectorAll('#legend [data-fold="map.pw.bloc"] .lc-keys li')].map((r) => [r.querySelector('.k-l')!.textContent, r.querySelector('.n')!.textContent]);
    expect(rows).toEqual([[en('map.pw.only', { name: 'NATO' }), '9'], [en('map.pw.both'), '23'], [en('map.pw.only', { name: 'European Union' }), '4']]);
    expect(document.querySelector('#legend .lc-shared')!.textContent).toMatch(/^Shared: .*and 17 more$/);
    // the bloc dropped: the comparison goes with it
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-act="bloc"][data-val="nato"]')!.click(); });
    expect(atlas.get().filters).toMatchObject({ bloc: null, bloc2: null });
    expect(chip('eu')).toBeNull();
  });
});
