// The Oil and gas production lens: each state's crude oil in EIA's latest month and its natural gas in the latest year
// (U.S. Energy Information Administration; public domain), loaded on demand. Shares, changes and ranks are worked out here.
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
import { PETRO_MEASURES, buildPetro, getPetro, setPetro, type Petro, type PetroMeasure, type PetroMeta, type RawPetro } from '../src/data/petro';
import { PETRO_BREAKS, fmtGas, fmtOil, fmtPetroChange, fmtPetroShare, petroClass, petroFigure, petroFill, petroIsExport, petroIsGas, petroMeasureOf, petroRank, petroRanked, petroWorld, petroYear } from '../src/features/petro/model';
import { yearBefore } from '../src/features/petro/PetroCard';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { buildScene, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/petro/strings';
import { fmtDate, fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawPetro, meta: PetroMeta, M: Petro;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawPetro>('petro/petro.json');
  meta = read<PetroMeta>('petro/meta.json');
  M = buildPetro(raw, meta);
});
afterEach(() => { atlas.reset(); setPetro(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, measure: PetroMeasure = 'oil') => {
  const s = initialState();
  return { ...s, lens: 'petro' as const, lang: 'en' as const, ...over, filters: { ...s.filters, petroMeasure: measure } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="og-state"]')!;
// thirteen months: `first` a year ago, then eleven of `mid`, then `now`
const months = (first: number | null, mid: number | null, now: number | null) => [first, ...Array<number | null>(11).fill(mid), now];
// a small file, 2023 to 2025 and thirteen months to July 2026: Saudi Arabia down a fifth on a year earlier, Norway
// steady with more gas, Qatar a gas producer with a little oil, Jordan with a trickle of both, Sudan with no figure
// this month. Oil exports stop at 2024 (an old year); gas exports reach 2025. The Netherlands only re-exports gas.
const toy = (): Petro => buildPetro({ month: '2026-07', months: 13, year: 2025, gasYear: 2025, expYear: 2024, first: 2023, states: {
  SAU: { o: [9700, 9200, 9500], m: months(10000, 9900, 8000), g: [120, 125, 150], x: [7000, 6000], e: [0, 0, 0] },
  NOR: { o: [1800, 1850, 1900], m: months(1800, 1800, 1800), g: [116, 120, 126], x: [1500, 1600], e: [110, 120, 108] },
  QAT: { o: [1300, 1300, 1300], m: months(190, 190, 200), g: [170, 172, 174], x: [400, 400], e: [125, 125, 130] },
  JOR: { o: [0, 0, 0.4], m: months(0.3, 0.3, 0.4), g: [0.1, 0.1, 0.2], x: [0, 0], e: [0, 0, 0] },
  SDN: { o: [60, 40, 30], m: months(30, 30, null), g: [0, 0, 0], x: [20, null], e: [0, 0, 0] },
  NLD: { o: [0, 0, 0], m: months(0, 0, 0), g: [0, 0, 0], x: [0, 0], e: [10, 10, 12] },
}, world: { o: [13000, 12500, 12730.4], m: months(12020.3, 11900, 10000.4), g: [406.1, 417.1, 450.2], x: [8920, 8000], e: [245, 255, 250] } },
{ ...meta, counts: { states: 6, oil: 4, oilYear: 5, gas: 4, worldOil: 10000.4, worldOilYear: 12730.4, worldGas: 450.2, oilExp: 3, gasExp: 3, worldOilExp: 8000, worldGasExp: 250 } });

describe('the file: EIA\'s production figures per state', () => {
  test('known shape: rows of the right length, numbers or null, states that add up to EIA\'s world figure, counts that match', () => {
    expect(raw.month).toMatch(/^\d{4}-\d{2}$/);
    expect(raw.months).toBeGreaterThanOrEqual(13);
    const len = { o: raw.year - raw.first + 1, m: raw.months, g: raw.gasYear - raw.first + 1, x: raw.expYear - raw.first + 1, e: raw.gasYear - raw.first + 1 }, sum = { o: 0, m: 0, g: 0, x: 0, e: 0 }, made = { o: 0, m: 0, g: 0, x: 0, e: 0 };
    const KEYS = ['o', 'm', 'g', 'x', 'e'] as const;
    expect(raw.expYear).toBeLessThanOrEqual(raw.year);
    for (const [iso, s] of Object.entries({ ...raw.states, world: raw.world })) {
      if (iso !== 'world') expect(iso).toMatch(/^[A-Z]{3}$/);
      for (const k of KEYS) {
        expect(s[k], `${iso} ${k}`).toHaveLength(len[k]);
        for (const v of s[k]) expect(v === null || (typeof v === 'number' && v >= 0), `${iso} ${k}`).toBe(true);
        const v = s[k].at(-1);
        if (iso !== 'world' && v) { sum[k] += v; made[k]++; }
      }
    }
    for (const k of KEYS) expect(Math.abs(sum[k] - raw.world[k].at(-1)!) / raw.world[k].at(-1)!, k).toBeLessThan(0.01);
    const c = meta.counts;
    expect([Object.keys(raw.states).length, made.m, made.o, made.g, raw.world.m.at(-1), raw.world.o.at(-1), raw.world.g.at(-1)]).toEqual([c.states, c.oil, c.oilYear, c.gas, c.worldOil, c.worldOilYear, c.worldGas]);
    expect([made.x, made.e, raw.world.x.at(-1), raw.world.e.at(-1)]).toEqual([c.oilExp, c.gasExp, c.worldOilExp, c.worldGasExp]);
    expect(meta.source.license).toBe('Public domain');
    expect(meta.source.credit).toContain('U.S. Energy Information Administration');
    expect(meta.sourceUpdated).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
  test('not part of the first load, and its dataset is recorded', () => {
    expect(Object.values(FILES).join(' ')).not.toContain('petro/');
    expect(db.datasetById.get('eia-oil-gas-production')).toBeDefined();
  });
});

describe('reading a state\'s figure', () => {
  test('the latest month, the same month a year earlier, the change and the share of the world are worked out; gas by year', () => {
    const f = petroFigure(toy(), 'SAU')!;
    expect([f.oil, f.oilBefore, f.oilYear, f.gas, f.gasBefore]).toEqual([8000, 10000, 9500, 150, 125]);
    expect(f.oilChange).toBeCloseTo(-20);
    expect(f.gasChange).toBeCloseTo(20);
    expect(f.oilShare).toBeCloseTo((8000 / 10000.4) * 100);
    expect(f.gasShare).toBeCloseTo((150 / 450.2) * 100);
    expect(petroFigure(toy(), 'SDN')).toMatchObject({ oil: null, oilChange: null, oilShare: null, oilYear: 30, gas: 0 });
    expect(petroFigure(toy(), 'FRA')).toBeNull();
    expect(petroWorld(toy())).toMatchObject({ oil: 10000.4, oilBefore: 12020.3, gas: 450.2 });
  });
  test('the largest first; a state with no figure or none produced is not ranked in that measure', () => {
    expect(petroRanked(toy(), 'oil').map((x) => x.iso3)).toEqual(['SAU', 'NOR', 'QAT', 'JOR']);
    expect(petroRanked(toy(), 'gas').map((x) => x.iso3)).toEqual(['QAT', 'SAU', 'NOR', 'JOR']);
    expect([petroRank(toy(), 'NOR', 'oil'), petroRank(toy(), 'QAT', 'gas'), petroRank(toy(), 'SDN', 'oil'), petroRank(toy(), 'SDN', 'gas'), petroRank(toy(), 'FRA', 'oil')]).toEqual([2, 1, null, null, null]);
  });
  test('the classes cut at the breaks', () => {
    expect([0.4, 99.9, 100, 999, 1000, 8000, 13000].map((v) => petroClass('oil', v))).toEqual([0, 0, 1, 2, 3, 5, 5]);
    expect([4.9, 5, 150, 1100].map((v) => petroClass('gas', v))).toEqual([0, 1, 4, 5]);
    expect(PETRO_BREAKS.oil).toHaveLength(PETRO_BREAKS.gas.length);
    expect([99, 100, 5000].map((v) => petroClass('oilx', v))).toEqual([0, 1, 5]);
    expect([0.9, 1, 100].map((v) => petroClass('gasx', v))).toEqual([0, 1, 5]);
  });
  test('exports: the last year of each row, the year before, the change and the share of the world\'s exports; a re-exporter counts', () => {
    const f = petroFigure(toy(), 'NOR')!;
    expect([f.oilx, f.oilxBefore, f.gasx, f.gasxBefore]).toEqual([1600, 1500, 108, 120]);
    expect(f.gasxChange).toBeCloseTo(-10);
    expect(f.oilxShare).toBeCloseTo(20);
    expect(f.gasxShare).toBeCloseTo((108 / 250) * 100);
    expect(petroFigure(toy(), 'SDN')).toMatchObject({ oilx: null, oilxChange: null, gasx: 0 });
    expect(petroRanked(toy(), 'oilx').map((x) => x.iso3)).toEqual(['SAU', 'NOR', 'QAT']);
    expect(petroRanked(toy(), 'gasx').map((x) => x.iso3)).toEqual(['QAT', 'NOR', 'NLD']);
    expect([petroRank(toy(), 'SAU', 'gasx'), petroRank(toy(), 'NLD', 'gasx')]).toEqual([null, 3]);
    expect([petroYear(toy(), 'oilx'), petroYear(toy(), 'gasx')]).toEqual([2024, 2025]);
    expect(PETRO_MEASURES.map((m) => [petroIsGas(m), petroIsExport(m)])).toEqual([[false, false], [true, false], [false, true], [true, true]]);
    for (const m of PETRO_MEASURES) expect(petroMeasureOf(petroIsGas(m), petroIsExport(m))).toBe(m);
  });
  test('figures are written in the unit that fits: millions, thousands or single barrels a day; billions or millions of cubic metres', () => {
    expect(fmtOil(9548.8, 'en')).toBe('9.55 million barrels a day');
    expect(fmtOil(620.4, 'en')).toBe('620 thousand barrels a day');
    expect(fmtOil(6.76, 'en')).toBe('6.8 thousand barrels a day');
    expect(fmtOil(0.4, 'en')).toBe('400 barrels a day');
    expect(fmtOil(8000, 'ar')).toBe('8 مليون برميل يومياً');
    expect(fmtOil(8000, 'en', true)).toBe('8 mb/d');
    expect(fmtGas(1112.5, 'en')).toBe('1,113 billion cubic metres');
    expect(fmtGas(62.04, 'en')).toBe('62 billion cubic metres');
    expect(fmtGas(0.2, 'ar')).toBe('200 مليون متر مكعب');
    expect(fmtPetroShare(0.04, 'en')).toBe('under 0.1%');
    expect(fmtPetroShare(11.84, 'en')).toBe('11.8%');
    expect(fmtPetroChange(-20, 'en')).toContain('−20');
    expect(yearBefore('2026-07')).toBe('2025-07');
  });
});

describe('the lens in the atlas', () => {
  test('the last lens, in Energy and economy after the pipelines, base only, no number key, a question, and EIA on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).at(-1)).toBe('petro');
    expect(lensKey('petro')).toBeUndefined();
    expect(BASE_ONLY).toContain('petro');
    const eco = RAIL_GROUPS.find((g) => g.id === 'economy')!.items.map((it) => it.id);
    expect(eco.indexOf('petro')).toBe(eco.indexOf('pipelines') + 1);
    expect(LENS_ASK.petro.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/U\.S\. Energy Information Administration.*Public domain/);
  });
  test('the link keeps the measure shown', () => {
    const S = lens({}, 'gas');
    expect(hashToken(S, db)).toContain('petroMeasure=gas');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.petroMeasure).toBe('gas');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each producer in the measure is filled by its class', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setPetro(M);
    const P = pal();
    for (const m of PETRO_MEASURES) {
      const sc = buildScene(db, lens({}, m), P), want = petroRanked(M, m).filter((x) => db.countries.has(x.iso3));
      expect(want.length, m).toBeGreaterThanOrEqual(petroIsExport(m) ? 40 : 70);
      expect(sc.fill.size, m).toBe(want.length);
      for (const { iso3, v } of want) expect(sc.fill.get(iso3)).toBe(petroFill(P, m, petroClass(m, v)));
    }
  });
  test('the timeline does not move it', () => {
    setPetro(M);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), pal()).fill.size).toBe(buildScene(db, lens(), pal()).fill.size);
  });
  test('pointing at a state gives the measure shown with its share and change, then the other; a state with none says so', () => {
    setPetro(toy());
    const d = fmtDate('2026-07', 'en'), tip = tipFor({ kind: 'country', id: 'SAU' }, db, lens());
    expect(tip).toContain(tr('en', 'map.og.tipOil', { d, v: '8 million barrels a day' }));
    expect(tip).toContain(tr('en', 'map.og.tipShare', { p: '80%' }));
    expect(tip).toContain(tr('en', 'map.og.tipChange', { c: fmtPetroChange(-20, 'en') }));
    expect(tip).toContain(tr('en', 'map.og.tipGas', { y: 2025, v: '150 billion cubic metres' }));
    const gas = tipFor({ kind: 'country', id: 'SAU' }, db, lens({}, 'gas'));
    expect(gas.indexOf(tr('en', 'map.og.tipGas', { y: 2025, v: '150 billion cubic metres' }))).toBeLessThan(gas.indexOf(tr('en', 'map.og.tipOil', { d, v: '8 million barrels a day' })));
    const none = tipFor({ kind: 'country', id: 'FRA' }, db, lens());
    expect(none).toContain(tr('en', 'map.og.tipOil0', { d }));
    expect(none).toContain(tr('en', 'map.og.tipGas0', { y: 2025 }));
    expect(tipFor({ kind: 'country', id: 'SDN' }, db, lens())).toContain(tr('en', 'map.og.tipOil0', { d }));
  });
  test('on the exports tab the tip gives the exports shown with their year and share, then the other product\'s', () => {
    setPetro(toy());
    const tip = tipFor({ kind: 'country', id: 'NOR' }, db, lens({}, 'gasx'));
    expect(tip).toContain(tr('en', 'map.og.tipX.gasx', { y: 2025, v: '108 billion cubic metres' }));
    expect(tip).toContain(tr('en', 'map.og.tipShareX', { p: '43.2%' }));
    expect(tip).toContain(tr('en', 'map.og.tipX.oilx', { y: 2024, v: '1.6 million barrels a day' }));
    expect(tipFor({ kind: 'country', id: 'SAU' }, db, lens({}, 'gasx'))).toContain(tr('en', 'map.og.tipX0.gasx', { y: 2025 }));
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, lens({}, 'oilx'))).toContain(tr('en', 'map.og.tipX0.oilx', { y: 2024 }));
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card (its own chunk) shows the scope first, the measures, the world\'s figure and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens(), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['petro/meta.json', 'petro/petro.json']);
    expect(getPetro()).not.toBeNull();
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.og.scope'));
    expect([...card().querySelectorAll('[data-key="petroMeasure"]')].map((b) => b.textContent)).toEqual(['النفط الخام', 'الغاز الطبيعي']);
    expect(card().querySelector('[data-k="og-sum"]')!.textContent).toBe(tr('ar', 'map.og.sum.oil', { d: fmtDate(raw.month, 'ar'), v: fmtOil(meta.counts.worldOil, 'ar'), n: fmtNum(meta.counts.oil, 'ar') }));
    expect(card().querySelectorAll('[data-k="og-top"] [data-country]').length).toBeGreaterThan(4);
    expect(card().textContent).toContain(tr('ar', 'map.og.left'));
    expect(card().querySelector('[data-k="og-source"]')!.textContent).toMatch(/U\.S\. Energy Information Administration.*Public domain/);
    act(() => { (card().querySelector('[data-val="gas"]') as HTMLElement).click(); });
    expect(atlas.get().filters.petroMeasure).toBe('gas');
    expect(card().querySelector('[data-k="og-sum"]')!.textContent).toBe(tr('ar', 'map.og.sum.gas', { y: raw.gasYear, v: fmtGas(meta.counts.worldGas, 'ar'), n: fmtNum(meta.counts.gas, 'ar') }));
  });
  test('the list is the largest first; the world\'s change is said; a selected state shows its figure, share, rank and change, and one with none says so', async () => {
    setPetro(toy());
    atlas.set(lens());
    act(() => { atlas.select('country', 'SAU'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    const d = fmtDate('2026-07', 'en'), d0 = fmtDate('2025-07', 'en'), box = () => card().querySelector('[data-k="og-in"]')!;
    expect([...card().querySelectorAll<HTMLElement>('[data-k="og-top"] [data-country]')].map((b) => b.dataset.country)).toEqual(['SAU', 'NOR', 'QAT', 'JOR']);
    expect(card().querySelector('[data-k="og-change"]')!.textContent).toBe(tr('en', 'map.og.sumChange', { b: '12.02 million barrels a day', d0, c: fmtPetroChange(((10000.4 - 12020.3) / 12020.3) * 100, 'en') }));
    expect(box().textContent).toContain(tr('en', 'map.og.in.oil', { name: 'Saudi Arabia', d, v: '8 million barrels a day', p: '80%', r: '1' }));
    expect(box().textContent).toContain(tr('en', 'map.og.inChange', { b: '10 million barrels a day', d0, c: fmtPetroChange(-20, 'en') }));
    act(() => { atlas.select('country', 'FRA'); });
    expect(box().textContent).toContain(tr('en', 'map.og.in0.oil', { name: 'France', d }));
    act(() => { atlas.setFilter('petroMeasure', 'gas'); atlas.select('country', 'QAT'); });
    expect(box().textContent).toContain(tr('en', 'map.og.in.gas', { name: 'Qatar', y: 2025, v: '174 billion cubic metres', p: fmtPetroShare((174 / 450.2) * 100, 'en'), r: '1' }));
  });
  test('the exports tab keeps the product, shows the gas exporters with the world\'s change, and warns that the oil exports are of an old year', async () => {
    setPetro(toy());
    atlas.set(lens({}, 'gas'));
    act(() => { atlas.select('country', 'NOR'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    const flow = () => [...card().querySelectorAll<HTMLElement>('[data-key="petroFlow"]')];
    expect(flow().map((b) => [b.dataset.val, b.getAttribute('aria-pressed')])).toEqual([['prod', 'true'], ['exp', 'false']]);
    act(() => { flow()[1]!.click(); });
    expect(atlas.get().filters.petroMeasure).toBe('gasx');
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('en', 'map.og.scopeX'));
    expect(card().querySelector('[data-k="og-old"]')).toBeNull();
    expect([...card().querySelectorAll<HTMLElement>('[data-k="og-top"] [data-country]')].map((b) => b.dataset.country)).toEqual(['QAT', 'NOR', 'NLD']);
    expect(card().querySelector('[data-k="og-sum"]')!.textContent).toBe(tr('en', 'map.og.sum.gasx', { y: 2025, v: '250 billion cubic metres', n: '3' }));
    expect(card().querySelector('[data-k="og-change"]')!.textContent).toBe(tr('en', 'map.og.sumChangeX', { b: '255 billion cubic metres', d0: '2024', c: fmtPetroChange(((250 - 255) / 255) * 100, 'en') }));
    const box = () => card().querySelector('[data-k="og-in"]')!;
    expect(box().textContent).toContain(tr('en', 'map.og.in.gasx', { name: 'Norway', y: 2025, v: '108 billion cubic metres', p: '43.2%', r: '2' }));
    expect(box().textContent).toContain(tr('en', 'map.og.inChangeX', { b: '120 billion cubic metres', y0: '2024', c: fmtPetroChange(-10, 'en') }));
    act(() => { (card().querySelector('[data-key="petroMeasure"][data-val="oilx"]') as HTMLElement).click(); });
    expect(atlas.get().filters.petroMeasure).toBe('oilx');
    expect(card().querySelector('[data-k="og-old"]')!.textContent).toBe(tr('en', 'map.og.old', { y: 2024, y1: fmtDate('2026-07', 'en') }));
    expect(box().textContent).toContain(tr('en', 'map.og.in.oilx', { name: 'Norway', y: 2024, v: '1.6 million barrels a day', p: '20%', r: '2' }));
    act(() => { atlas.select('country', 'JOR'); });
    expect(box().textContent).toContain(tr('en', 'map.og.in0.oilx', { name: 'Jordan', y: 2024 }));
    act(() => { flow()[0]!.click(); });
    expect(atlas.get().filters.petroMeasure).toBe('oil');
  });
  test('the state\'s file asks before loading, then gives the oil, its share, change and rank, the gas, and opens the lens; a state not in the file gets no section', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'SAU'); });
    withDb(<Dossier />);
    await waitFor(() => expect(document.querySelector('[data-act="petro-load"]')).not.toBeNull());
    act(() => { setPetro(M); });
    await waitFor(() => expect(document.querySelector('[data-k="og-oil"]')).not.toBeNull());
    const f = petroFigure(M, 'SAU')!, text = (k: string) => document.querySelector(`[data-k="${k}"]`)!.textContent;
    expect(text('og-oil')).toBe(fmtOil(f.oil!, 'en'));
    expect(text('og-oil-share')).toBe(fmtPetroShare(f.oilShare!, 'en'));
    expect(text('og-oil-change')).toBe(fmtPetroChange(f.oilChange!, 'en'));
    expect(text('og-oil-rank')).toBe(tr('en', 'dz.og.rankV', { r: String(petroRank(M, 'SAU', 'oil')), n: fmtNum(meta.counts.oil, 'en') }));
    expect(text('og-oil-year')).toBe(fmtOil(f.oilYear!, 'en'));
    expect(text('og-gas')).toBe(fmtGas(f.gas!, 'en'));
    expect(text('og-oilx')).toBe(fmtOil(f.oilx!, 'en'));
    expect(text('og-oilx-rank')).toBe(tr('en', 'dz.og.rankV', { r: String(petroRank(M, 'SAU', 'oilx')), n: fmtNum(meta.counts.oilExp, 'en') }));
    expect(document.body.textContent).toContain(tr('en', 'dz.og.oilxOld', { y: M.expYear }));
    expect(document.querySelector('[data-k="og-gasx"]')).toBeNull();
    expect(document.body.textContent).toContain(tr('en', 'dz.og.oilSeries', { a: M.first, b: M.year }));
    expect(document.body.textContent).toContain(tr('en', 'map.og.est'));
    act(() => { (document.querySelector('[data-act="petro-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('petro');
    const never = [...db.countries.keys()].find((iso) => !M.states[iso])!;
    act(() => { atlas.set({ lens: 'overview' }); atlas.select('country', never); });
    await waitFor(() => expect(document.querySelector('[data-act="peace-load"], [data-k="pk-total"]')).not.toBeNull());
    expect(document.querySelector('#dossier [data-sec="petro"], [data-act="petro-map"]')).toBeNull();
  });
});
