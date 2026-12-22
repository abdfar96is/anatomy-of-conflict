// Phase D batch 2: the Defense spending lens: each state's latest published figure (curated/military.json). SIPRI's
// terms do not allow the yearly series to be republished without its permission, and the owner chose not to ask for
// it, so the lens does not follow the year and says so.
import { act, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { LENSES } from '../src/config';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { MIL_BREAKS, buildScene, milClass, milCounts, milFill, tipFor } from '../src/features/map/engine/scene';
import { BASE_ONLY } from '../src/features/map/overlays';
import { sourcesFor } from '../src/features/map/saveImage';
import '../src/i18n/core';
import { fmtGdp, fmtPct } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const en = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, f: Partial<ReturnType<typeof initialState>['filters']> = {}) => {
  const s = initialState();
  return { ...s, lens: 'defense' as const, lang: 'en' as const, ...over, filters: { ...s.filters, ...f } };
};
const at = (year: number, f: Partial<ReturnType<typeof initialState>['filters']> = {}) => lens({ year, yearFilter: true }, f);
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="ml-state"]')!;

describe('the lens shows the latest figures only', () => {
  test('a year chosen on the timeline changes nothing on the map, the card says so, and nothing is fetched', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error('no fetch expected')));
    vi.stubGlobal('fetch', fetchMock);
    const P = pal();
    expect([...buildScene(db, at(1980), P).fill]).toEqual([...buildScene(db, lens(), P).fill]);
    atlas.set(at(1980));
    withDb(<Legend />);
    await waitFor(() => expect(document.querySelector('[data-k="ml-source"]')).not.toBeNull()); // the card is a chunk of its own
    expect(card().textContent).toContain(en('map.ml.today'));
    expect(fetchMock).not.toHaveBeenCalled();
    act(() => { atlas.set({ yearFilter: false }); });
    expect(card().textContent).not.toContain(en('map.ml.today'));
  });

  test('a state\'s file offers no history and still says its figure is the latest one', () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error('no fetch expected')));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ lang: 'en', year: 1980, yearFilter: true });
    withDb(<Dossier />);
    act(() => { atlas.select('country', 'SAU', { fly: false }); });
    const panel = document.getElementById('dz-panel')!;
    expect(panel.querySelector('[data-act="df-history"], [data-k="df-hist"], [data-k="df-year"]')).toBeNull();
    expect(panel.textContent).toContain(en('dz.df.today', { y: db.countries.get('SAU')!.military!.y }));
    // the file's own trend lines (data/trends.ts) come by themselves; nothing else is fetched
    expect((fetchMock.mock.calls as unknown[][]).filter((c) => !String(c[0]).includes('trends/trends.json'))).toEqual([]);
  });

  test('with no year chosen each state with a published figure is filled by its class', () => {
    const P = pal(), sc = buildScene(db, lens(), P);
    const have = [...db.countries.values()].filter((c) => c.military);
    expect(have.length).toBe(156);
    expect(sc.fill.size).toBe(have.length);
    expect(sc.arcs).toEqual([]);
    expect(sc.fill.get('USA')).toBe(milFill(P, MIL_BREAKS.usd.length, 'usd'));
    expect(sc.fill.has('PRK')).toBe(false);
    // Kosovo has a figure in the source under Our World in Data's own code, and is shown
    expect(db.countries.get('KOS')!.military).toEqual({ y: 2025, usd: 217296560, gdp: 1.85 });
    expect(sc.fill.has('KOS')).toBe(true);
    // classes: lower bounds, the first below the first break
    expect([0, 1e9 - 1, 1e9, 60e9, 100e9].map((v) => milClass(v, 'usd'))).toEqual([0, 0, 1, 4, 5]);
    expect([0.5, 1, 2.9, 5, 40].map((v) => milClass(v, 'gdp'))).toEqual([0, 1, 2, 4, 4]);
    expect(milCounts(db, 'usd').reduce((a, n) => a + n, 0)).toBe(have.length);
    const ukr = db.countries.get('UKR')!;
    expect(buildScene(db, lens({}, { milMeasure: 'gdp' }), P).fill.get('UKR')).toBe(milFill(P, milClass(ukr.military!.gdp!, 'gdp'), 'gdp'));
    expect(have.every((c) => c.military!.usd < db.military.world.usd && c.military!.y >= 2021)).toBe(true);
    expect(db.military.url).toMatch(/^https:\/\/ourworldindata\.org\//);
  });

  test('the tooltip gives the figure, its year and the share of GDP; a state without one says so', () => {
    const usa = db.countries.get('USA')!.military!;
    const tip = tipFor({ kind: 'country', id: 'USA' }, db, lens());
    expect(tip).toContain(en('map.ml.tip', { v: fmtGdp(usa.usd / 1e6, 'en'), y: usa.y }));
    expect(tip).toContain(en('map.ml.tipGdp', { p: fmtPct(usa.gdp!, 'en', 1) }));
    expect(tipFor({ kind: 'country', id: 'PRK' }, db, lens())).toContain(en('map.ml.none'));
    // with a year chosen the tooltip still gives the latest figure with its own year
    expect(tipFor({ kind: 'country', id: 'USA' }, db, at(1980))).toContain(en('map.ml.tip', { v: fmtGdp(usa.usd / 1e6, 'en'), y: usa.y }));
  });
});

describe('the lens in the atlas', () => {
  test('it is a lens of its own, after the thirteen older lenses, with the number keys on the ten lenses before it, and a base only', () => {
    const ids = LENSES.map((l) => l.id as string);
    expect(ids.indexOf('defense')).toBe(13);
    expect(ids.slice(0, 10)).toEqual(['overview', 'conflicts', 'religion', 'ethnic', 'disputed', 'powers', 'nuclear', 'resources', 'chokepoints', 'history']);
    expect(BASE_ONLY).toContain('defense');
    const L = LENSES.find((l) => l.id === 'defense')!;
    expect(L.ar).toMatch(/[؀-ۿ]/);
    expect(L.sub.ar).toMatch(/[؀-ۿ]/);
  });

  test('a saved image credits SIPRI', () => {
    expect(db.datasetById.get('sipri-milex')).toBeTruthy();
    expect(sourcesFor(db, lens()).join(' | ')).toContain('SIPRI');
  });

  test.each(['en', 'ar'] as const)('the card with no year: the measure, the classes with their counts, the highest spenders, the source (%s)', async (lang) => {
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    await waitFor(() => expect(document.querySelector('[data-k="ml-source"]')).not.toBeNull()); // the card is a chunk of its own
    expect(q('.lc-keys li')).toHaveLength(MIL_BREAKS.usd.length + 2);
    expect(q('.lc-hub').map((x) => x.dataset.country).slice(0, 3)).toEqual(['USA', 'CHN', 'RUS']);
    expect(card().textContent).toContain(tr(lang, 'map.ml.note', { y: db.military.world.y, w: fmtGdp(db.military.world.usd / 1e6, lang) }));
    expect(q('[data-k="ml-source"] a')[0]!.getAttribute('href')).toBe(db.military.url);
    act(() => { q('[data-key="milMeasure"][data-val="gdp"]')[0]!.click(); });
    expect(atlas.get().filters.milMeasure).toBe('gdp');
    expect(q('.lc-keys li')).toHaveLength(MIL_BREAKS.gdp.length + 2);
    expect(q('.lc-hub')[0]!.dataset.country).toBe('UKR');
    expect(q('[data-k="ml-source"] a')[0]!.getAttribute('href')).toBe(db.military.urlGdp);
  });

});
