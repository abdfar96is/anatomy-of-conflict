// The Food insecurity lens: the IPC's latest acute food insecurity analysis per state (CC0 on HDX), loaded on demand.
// The lens reads the period in effect today, else the last that ended (hatched), and leaves a state whose analysis
// ended over a year ago uncoloured. The share is of the people analysed, worked out here; every count is the source's.
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { LENSES, lensKey } from '../src/config';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import { FOOD_BREAKS, buildFood, foodClass, foodFigure, foodRanked, foodValue, getFood, setFood, type Food, type FoodMeta, type RawFood } from '../src/data/food';
import { pinToday } from '../src/data/memberships';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { buildScene, foodFill, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/food/strings';
import { fmtNum, fmtPct } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawFood, meta: FoodMeta, M: Food;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawFood>('food/food.json');
  meta = read<FoodMeta>('food/meta.json');
  M = buildFood(raw, meta);
});
afterEach(() => { atlas.reset(); setFood(null); pinToday(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, measure: 'share' | 'people' = 'share') => {
  const s = initialState();
  return { ...s, lens: 'food' as const, lang: 'en' as const, ...over, filters: { ...s.filters, foodMeasure: measure } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="fd-state"]')!;
// a small file whose dates the tests control
const P1 = { k: 'current' as const, from: '2026-01-01', to: '2026-03-31', n: [50, 20, 15, 10, 5] as [number, number, number, number, number], c: 30 };
const P2 = { k: 'first' as const, from: '2026-04-01', to: '2026-09-30', n: [40, 20, 20, 15, 5] as [number, number, number, number, number], c: 40 };
const toy = (): Food => buildFood({ states: { SDN: { a: '2026-01', pop: 200, p: [P1, P2] }, YEM: { a: '2026-01', pop: 0, p: [P1] } } }, meta);

describe('the file: the IPC\'s latest analysis per state', () => {
  test('known shape: codes, one to three periods in order, five phases, the source\'s "3+" within rounding of phases 3 to 5, counts that match', () => {
    const ids = Object.keys(raw.states);
    expect(ids.length).toBe(meta.counts.states);
    let periods = 0;
    for (const [iso, s] of Object.entries(raw.states)) {
      expect(iso).toMatch(/^[A-Z]{3}$/);
      expect(s.a).toMatch(/^\d{4}-\d{2}$/);
      expect(s.p.length).toBeGreaterThan(0);
      for (const p of s.p) {
        expect(p.n).toHaveLength(5);
        expect(p.from <= p.to).toBe(true);
        expect(Math.abs(p.c - (p.n[2] + p.n[3] + p.n[4]))).toBeLessThanOrEqual(Math.max(5, 0.001 * p.c));
      }
      periods += s.p.length;
    }
    expect(periods).toBe(meta.counts.periods);
    expect(meta.source.license).toBe('CC0');
    expect(meta.source.credit).toContain('IPC');
  });
  test('not part of the first load, and its dataset is recorded', () => {
    expect(Object.values(FILES).join(' ')).not.toContain('food/');
    expect(db.datasetById.get('ipc-acute-food-insecurity')).toBeDefined();
  });
});

describe('reading an analysis for today', () => {
  test('the period in effect is read; the share is of the people analysed, the coverage of the population given', () => {
    const f = foodFigure(toy(), 'SDN', '2026-02-10')!;
    expect([f.period.k, f.age, f.people, f.analysed, f.share, f.coverage]).toEqual(['current', 'now', 30, 100, 30, 50]);
    expect(foodFigure(toy(), 'SDN', '2026-05-01')!.period.k).toBe('first');
    expect(foodFigure(toy(), 'YEM', '2026-02-10')!.coverage).toBeNull();
    expect(foodFigure(toy(), 'FRA', '2026-02-10')).toBeNull();
  });
  test('after the last period the last one is kept and marked ended, and after a year it is old and not ranked', () => {
    expect(foodFigure(toy(), 'SDN', '2026-12-15')).toMatchObject({ age: 'ended', people: 40 });
    expect(foodFigure(toy(), 'SDN', '2027-09-30')!.age).toBe('ended');
    expect(foodFigure(toy(), 'SDN', '2027-10-01')!.age).toBe('old');
    expect(foodRanked(toy(), 'people', '2027-10-01').map((x) => x.iso3)).toEqual([]);
    expect(foodRanked(toy(), 'people', '2026-12-15').map((x) => x.iso3)).toEqual(['SDN', 'YEM']);
  });
  test('a projection is not read before it begins when nothing has started yet', () => {
    expect(foodFigure(toy(), 'SDN', '2025-12-01')).toMatchObject({ period: { k: 'current' }, age: 'now' });
  });
  test('the classes cut at the breaks, for both measures', () => {
    expect([0, 5, 19.9, 20, 60].map((v) => foodClass('share', v))).toEqual([0, 1, 2, 3, 5]);
    expect(foodClass('people', FOOD_BREAKS.people[4]!)).toBe(5);
  });
});

describe('the lens in the atlas', () => {
  test('the last lens but the aid lens, in People and identity after Displacement, base only, no number key, a question, and the IPC on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).at(-3)).toBe('food');
    expect(lensKey('food')).toBeUndefined();
    expect(BASE_ONLY).toContain('food');
    const people = RAIL_GROUPS.find((g) => g.id === 'people')!.items.map((it) => it.id);
    expect(people.indexOf('food')).toBe(people.indexOf('displacement') + 1);
    expect(LENS_ASK.food.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/IPC.*CC0/);
  });
  test('the link keeps the measure shown', () => {
    const S = lens({}, 'people');
    expect(hashToken(S, db)).toContain('foodMeasure=people');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.foodMeasure).toBe('people');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with a current or recent analysis is filled by its class, an ended one hatched too', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    pinToday('2026-12-15');
    setFood(M);
    const P = pal();
    for (const m of ['share', 'people'] as const) {
      const sc = buildScene(db, lens({}, m), P), want = foodRanked(M, m).filter((x) => db.countries.has(x.iso3));
      expect(want.length).toBeGreaterThan(20);
      expect(sc.fill.size, m).toBe(want.length);
      for (const { iso3, f } of want) {
        expect(sc.fill.get(iso3)).toBe(foodFill(P, foodClass(m, foodValue(f, m))));
        expect(sc.hatch.has(iso3)).toBe(f.age === 'ended');
      }
    }
  });
  test('the timeline does not move it', () => {
    pinToday('2026-12-15');
    setFood(M);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), pal()).fill.size).toBe(buildScene(db, lens(), pal()).fill.size);
  });
  test('pointing at a state gives the people in phase 3 or worse with their share and the period read; a state without an analysis says so', () => {
    pinToday('2026-12-15');
    setFood(M);
    const f = foodFigure(M, 'HTI')!;
    const tip = tipFor({ kind: 'country', id: 'HTI' }, db, lens());
    expect(tip).toContain(fmtPct(f.share, 'en', 0));
    expect(tip).toContain(tr('en', 'map.fd.k.' + f.period.k));
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, lens())).toContain(tr('en', 'map.fd.tip0'));
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card (its own chunk) shows the scope first, the measures, the hatched key and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens(), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['food/food.json', 'food/meta.json']);
    expect(getFood()).not.toBeNull();
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.fd.scope'));
    expect([...card().querySelectorAll('[data-key="foodMeasure"]')].map((b) => b.textContent)).toEqual(['النسبة', 'العدد']);
    expect(card().textContent).toContain(tr('ar', 'map.fd.endedKey'));
    expect(card().textContent).toContain(tr('ar', 'map.fd.phase5'));
    expect(card().querySelector('[data-k="fd-source"]')!.textContent).toMatch(/IPC.*CC0/);
    act(() => { (card().querySelector('[data-val="people"]') as HTMLElement).click(); });
    expect(atlas.get().filters.foodMeasure).toBe('people');
  });
  test('a selected state shows its figure, the period read and its five phases; a partial analysis says so', async () => {
    pinToday('2026-02-10');
    setFood(toy());
    atlas.set(lens());
    act(() => { atlas.select('country', 'SDN'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    const box = card().querySelector('[data-k="fd-in"]')!;
    expect(box.textContent).toContain(tr('en', 'map.fd.in', { name: 'Sudan', n: '30', p: '30%' }));
    expect(box.querySelectorAll('[data-k="fd-phases"] li')).toHaveLength(5);
    expect(box.textContent).toContain(tr('en', 'map.fd.partial', { p: '50%' }));
  });
  test('the state\'s file asks before loading, then gives the figure, the share, every period, and opens the lens; a state without an analysis says so', async () => {
    pinToday('2026-12-15');
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'HTI'); });
    withDb(<Dossier />);
    await waitFor(() => expect(document.querySelector('[data-act="food-load"]')).not.toBeNull());
    act(() => { setFood(M); });
    await waitFor(() => expect(document.querySelector('[data-k="fd-people"]')).not.toBeNull());
    const f = foodFigure(M, 'HTI')!;
    expect(document.querySelector('[data-k="fd-people"]')!.textContent).toBe(fmtNum(f.people, 'en'));
    expect(document.querySelector('[data-k="fd-share"]')!.textContent).toBe(fmtPct(f.share, 'en', 0));
    expect(document.body.textContent).toContain(tr('en', 'map.fd.phase5'));
    act(() => { (document.querySelector('[data-act="food-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('food');
    act(() => { atlas.set({ lens: 'overview' }); atlas.select('country', 'FRA'); });
    await waitFor(() => expect(document.body.textContent).toContain(tr('en', 'dz.fd.none')));
  });
});
