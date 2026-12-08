import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { Legend } from '../src/features/map/Legend';
import { REL_WEIGHTS, buildScene, filteredEdges } from '../src/features/map/engine/scene';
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
