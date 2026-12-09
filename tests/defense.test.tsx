// Phase D batch 2: the Defense spending lens: each state's latest figure, or the figures of the year chosen from the
// yearly series (military/series.json), which is loaded on demand; and the year-by-year history in a state's file.
import { act, fireEvent, render } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { LENSES } from '../src/config';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { MIL_RANGE, getMilSeries, milAt, milSeriesPublished, milShown, milView, milWorld, milYears, setMilSeries, setMilSeriesPublished, type MilSeries } from '../src/data/milseries';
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

// The yearly series is not in the repository (SIPRI's terms; see `milSeriesPublished`). The tests of it run where the
// file has been built locally with scripts/build-military-series.ts, and are skipped elsewhere.
const SERIES = path.join(__dirname, '..', 'public', 'data', 'military', 'series.json');
const hasSeries = fs.existsSync(SERIES);
let db: DB, M: MilSeries;
beforeAll(() => {
  db = build(readRaw());
  if (hasSeries) M = JSON.parse(fs.readFileSync(SERIES, 'utf8')) as MilSeries;
});
afterEach(() => { atlas.reset(); localStorage.clear(); setMilSeries(null); setMilSeriesPublished(false); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
/** Switch the series on for one group of tests. */
const withSeries = () => { beforeEach(() => { setMilSeriesPublished(true); }); };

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

describe.skipIf(!hasSeries)('the yearly series file (built locally, not published)', () => {
  test('covers the stated range, names its source, and holds only states the atlas knows', () => {
    expect(M.range).toEqual([...MIL_RANGE]);
    expect(M.url).toBe(db.military.url);
    expect(M.urlGdp).toBe(db.military.urlGdp);
    expect(M.unit).toBe(db.military.unit);
    expect(M.lastUpdated).toBe(db.military.lastUpdated);
    for (const iso of Object.keys(M.values)) expect(db.countries.has(iso), iso).toBe(true);
    for (const v of Object.values(M.values)) for (const s of [v.usd, v.gdp]) {
      if (!s) continue;
      expect(s.from).toBeGreaterThanOrEqual(MIL_RANGE[0]);
      expect(s.from + s.v.length - 1).toBeLessThanOrEqual(MIL_RANGE[1]);
      // a span starts and ends on a year with a value
      expect(s.v[0]).not.toBeNull();
      expect(s.v.at(-1)).not.toBeNull();
    }
  });

  test('its latest year is the figure the atlas already shows for every state, and the world total agrees', () => {
    const latest = db.raw.military.values;
    expect(Object.keys(latest).length).toBe(156);
    for (const [iso, v] of Object.entries(latest)) {
      expect(milAt(M, iso, v.y, 'usd'), iso).toBe(v.usd);
      if (v.gdp != null) expect(milAt(M, iso, v.y, 'gdp'), iso).toBe(v.gdp);
      // and it is the state's last year in the series
      expect(milYears(M, iso, 'usd').at(-1)!.y, iso).toBe(v.y);
    }
    expect(milWorld(M, db.military.world.y)).toBe(db.military.world.usd);
    expect(milWorld(M, 1970)).toBeNull();
  });

  test('former states are listed with their years and given to no present state', () => {
    expect(M.former.map((x) => x.en).sort()).toEqual(['Czechoslovakia', 'East Germany', 'USSR', 'Yemen Arab Republic']);
    for (const x of M.former) { expect(x.ar).toMatch(/[؀-ۿ]/); expect(x.from).toBeLessThanOrEqual(x.to); }
    // Russia's own series starts after the USSR's ends; Germany's does not absorb East Germany's
    const ussr = M.former.find((x) => x.en === 'USSR')!;
    expect(milYears(M, 'RUS', 'usd')[0]!.y).toBeGreaterThan(ussr.to);
    expect(milAt(M, 'RUS', ussr.to, 'usd')).toBeNull();
  });

  test('a year the source leaves empty is empty: nothing is filled in', () => {
    const gappy = Object.entries(M.values).find(([, v]) => v.usd?.v.includes(null))!;
    expect(gappy).toBeTruthy();
    const [iso, v] = gappy, i = v.usd!.v.indexOf(null);
    expect(milAt(M, iso, v.usd!.from + i, 'usd')).toBeNull();
    expect(milYears(M, iso, 'usd').some((x) => x.y === v.usd!.from + i)).toBe(false);
  });
});

describe('the lens as published: the latest figures only', () => {
  test('the yearly series is off, so a year chosen changes nothing and nothing is fetched', () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error('no fetch expected')));
    vi.stubGlobal('fetch', fetchMock);
    expect(milSeriesPublished()).toBe(false);
    expect(milView({ year: 1980, yearFilter: true })).toEqual({ kind: 'latest' });
    expect(milView({ year: 1930, yearFilter: true })).toEqual({ kind: 'latest' });
    const P = pal();
    expect([...buildScene(db, at(1980), P).fill]).toEqual([...buildScene(db, lens(), P).fill]);
    atlas.set(at(1980));
    withDb(<Legend />);
    expect(card().dataset.view).toBe('latest');
    expect(card().textContent).toContain(en('map.ml.today'));
    expect(card().textContent).not.toContain(en('map.ml.hint', { a: MIL_RANGE[0], b: MIL_RANGE[1] }));
    expect(fetchMock).not.toHaveBeenCalled();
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
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('with no year chosen each state with a published figure is filled by its class', () => {
    const P = pal(), sc = buildScene(db, lens(), P);
    const have = [...db.countries.values()].filter((c) => c.military);
    expect(have.length).toBe(156);
    expect(sc.fill.size).toBe(have.length);
    expect(sc.arcs).toEqual([]);
    expect(getMilSeries()).toBeNull();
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

describe.skipIf(!hasSeries)('what the lens shows with the yearly series on', () => {
  withSeries();
  test('the view: the latest figures with no year or one after the series, the year inside it, nothing before it', () => {
    expect(milView({ year: 1990, yearFilter: false })).toEqual({ kind: 'latest' });
    expect(milView({ year: MIL_RANGE[1] + 1, yearFilter: true })).toEqual({ kind: 'latest' });
    expect(milView({ year: 1990, yearFilter: true })).toEqual({ kind: 'year', year: 1990 });
    expect(milView({ year: MIL_RANGE[0], yearFilter: true })).toEqual({ kind: 'year', year: MIL_RANGE[0] });
    expect(milView({ year: 1930, yearFilter: true })).toEqual({ kind: 'before', year: 1930 });
  });

  test('with a year chosen only that year\'s figures colour the map', () => {
    setMilSeries(M);
    const P = pal(), sc = buildScene(db, at(1980), P);
    const have = Object.keys(M.values).filter((iso) => milAt(M, iso, 1980, 'usd') != null);
    expect(have.length).toBeGreaterThan(50);
    expect([...sc.fill.keys()].sort()).toEqual(have.sort());
    for (const iso of have) expect(sc.fill.get(iso)).toBe(milFill(P, milClass(milAt(M, iso, 1980, 'usd')!, 'usd'), 'usd'));
    // Russia has no figure of its own in 1980 (the USSR is a former state), and no later state is coloured early
    expect(sc.fill.has('RUS')).toBe(false);
    expect(sc.fill.has('SSD')).toBe(false);
    expect(milCounts(db, 'usd', { kind: 'year', year: 1980 }, M).reduce((a, n) => a + n, 0)).toBe(have.length);
    // the other measure has its own coverage
    const g = buildScene(db, at(1980, { milMeasure: 'gdp' }), P);
    expect(g.fill.size).toBe(Object.keys(M.values).filter((iso) => milAt(M, iso, 1980, 'gdp') != null).length);
  });

  test('before the series is loaded, and before it begins, nothing is coloured', () => {
    expect(buildScene(db, at(1980), pal()).fill.size).toBe(0);
    setMilSeries(M);
    expect(buildScene(db, at(1930), pal()).fill.size).toBe(0);
    // a year after the series shows the latest figures, as with no year
    expect(buildScene(db, at(MIL_RANGE[1] + 1), pal()).fill.size).toBe(156);
  });

  test('the tooltip gives the figure and its year, the year\'s when one is chosen, and says when there is none', () => {
    const usa = db.countries.get('USA')!.military!;
    const tip = tipFor({ kind: 'country', id: 'USA' }, db, lens());
    expect(tip).toContain(en('map.ml.tip', { v: fmtGdp(usa.usd / 1e6, 'en'), y: usa.y }));
    expect(tip).toContain(en('map.ml.tipGdp', { p: fmtPct(usa.gdp!, 'en', 1) }));
    expect(tipFor({ kind: 'country', id: 'PRK' }, db, lens())).toContain(en('map.ml.none'));
    expect(tipFor({ kind: 'country', id: 'USA' }, db, at(1980))).toContain(en('map.ml.loading'));
    setMilSeries(M);
    expect(tipFor({ kind: 'country', id: 'USA' }, db, at(1980))).toContain(en('map.ml.tip', { v: fmtGdp(milAt(M, 'USA', 1980, 'usd')! / 1e6, 'en'), y: 1980 }));
    expect(tipFor({ kind: 'country', id: 'RUS' }, db, at(1980))).toContain(en('map.ml.noneYear', { y: 1980 }));
    expect(tipFor({ kind: 'country', id: 'USA' }, db, at(1930))).toContain(en('map.ml.before', { y: MIL_RANGE[0] }));
  });

  test('a state\'s shown figure carries the year it is for', () => {
    const usa = db.countries.get('USA')!;
    expect(milShown(usa, 'usd', { kind: 'latest' }, null)).toEqual({ v: usa.military!.usd, y: usa.military!.y });
    expect(milShown(usa, 'usd', { kind: 'year', year: 1980 }, null)).toBeNull();
    expect(milShown(usa, 'usd', { kind: 'year', year: 1980 }, M)).toEqual({ v: milAt(M, 'USA', 1980, 'usd'), y: 1980 });
    expect(milShown(usa, 'usd', { kind: 'before', year: 1930 }, M)).toBeNull();
  });
});

describe('the lens in the atlas', () => {
  test('it is a lens of its own, last on the rail so the number keys keep their lenses, and a base only', () => {
    const ids = LENSES.map((l) => l.id as string);
    expect(ids.at(-1)).toBe('defense');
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

  test.each(['en', 'ar'] as const)('the card with no year: the measure, the classes with their counts, the highest spenders, the source (%s)', (lang) => {
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    expect(card().dataset.state).toBe('ready');
    expect(card().dataset.view).toBe('latest');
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

describe.skipIf(!hasSeries)('the card with the yearly series on', () => {
  withSeries();
  test('the card with a year: that year\'s counts and spenders, the world total when there is one, former states named', () => {
    setMilSeries(M);
    atlas.set(at(1989));
    withDb(<Legend />);
    expect(card().dataset.view).toBe('year');
    expect(card().dataset.year).toBe('1989');
    const n = Object.keys(M.values).filter((iso) => milAt(M, iso, 1989, 'usd') != null).length;
    expect(card().textContent).toContain(en('map.ml.yearNote', { y: 1989, n }));
    expect(card().textContent).toContain(en('map.ml.yearWorld', { w: fmtGdp(milWorld(M, 1989)! / 1e6, 'en') }));
    expect(q('.lc-hub')[0]!.dataset.country).toBe('USA');
    expect(q('.lc-hub').map((x) => x.dataset.country)).not.toContain('RUS');
    for (const name of ['USSR', 'Czechoslovakia', 'East Germany', 'Yemen Arab Republic']) expect(card().textContent).toContain(name);
    // a year before the world total begins says so and gives none
    act(() => { atlas.set({ year: 1970 }); });
    expect(card().textContent).toContain(en('map.ml.yearNoWorld', { y: M.world!.from }));
    expect(card().textContent).not.toContain('USSR');
    // in Arabic the former states carry their Arabic names
    act(() => { atlas.set({ year: 1989, lang: 'ar' }); });
    expect(card().textContent).toContain('الاتحاد السوفيتي');
  });

  test('the card outside the series: before it begins there are no figures, after it ends the latest ones', () => {
    setMilSeries(M);
    atlas.set(at(1930));
    withDb(<Legend />);
    expect(card().dataset.state).toBe('before');
    expect(card().textContent).toContain(en('map.ml.beforeNote', { y: MIL_RANGE[0], a: 1930 }));
    expect(q('.lc-hub')).toHaveLength(0);
    act(() => { atlas.set({ year: MIL_RANGE[1] + 1 }); });
    expect(card().dataset.view).toBe('latest');
    expect(card().textContent).toContain(en('map.ml.after', { y: MIL_RANGE[1] }));
  });

  test('the series is fetched only once a year is chosen; a failure offers to try again', async () => {
    const fetchMock = vi.fn((_url: string) => Promise.resolve({ ok: false, status: 503 } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set(lens());
    withDb(<Legend />);
    expect(fetchMock).not.toHaveBeenCalled();
    await act(async () => { atlas.set({ year: 1980, yearFilter: true }); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('military/series.json');
    expect(card().dataset.state).toBe('failed');
    expect(card().textContent).toContain(en('map.ml.failed'));
    // it does not ask again by itself; the button does, and the map follows once the file is in
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockImplementation(() => Promise.resolve({ ok: true, json: () => Promise.resolve(M) } as Response));
    await act(async () => { q('[data-act="ml-retry"]')[0]!.click(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(card().dataset.state).toBe('ready');
    expect(buildScene(db, atlas.get(), pal()).fill.size).toBeGreaterThan(50);
  });
});

describe.skipIf(!hasSeries)('the history in a state\'s file, with the yearly series on', () => {
  withSeries();
  const panel = () => document.getElementById('dz-panel')!;
  const open = (iso: string, lang: 'ar' | 'en' = 'en') => { atlas.set({ lang }); withDb(<Dossier />); act(() => { atlas.select('country', iso, { fly: false }); }); };

  test('nothing is fetched for a file alone: the history is offered behind a button', () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(M) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    open('SAU');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(panel().querySelector('[data-act="df-history"]')!.textContent).toContain(en('dz.df.histBtn', { a: MIL_RANGE[0], b: MIL_RANGE[1] }));
    expect(panel().querySelector('[data-k="df-hist"]')).toBeNull();
  });

  test('asked for, it loads and draws a column a year with the highest year named', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(M) } as Response)));
    open('SAU');
    await act(async () => { fireEvent.click(panel().querySelector('[data-act="df-history"]')!); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
    const h = panel().querySelector<HTMLElement>('[data-k="df-hist"]')!;
    expect(h.dataset.state).toBe('ready');
    const ys = milYears(M, 'SAU', 'usd'), peak = ys.reduce((b, x) => (x.v > b.v ? x : b));
    expect(h.textContent).toContain(en('dz.df.histH', { a: ys[0]!.y, b: ys.at(-1)!.y }));
    expect(h.textContent).toContain(en('dz.df.histPeak', { v: fmtGdp(peak.v / 1e6, 'en'), y: peak.y }));
    expect(h.textContent).toContain(en('dz.df.histNote'));
  });

  test.each(['en', 'ar'] as const)('with a year chosen the file gives that year\'s figures beside the latest (%s)', (lang) => {
    setMilSeries(M);
    atlas.set({ year: 1990, yearFilter: true });
    open('SAU', lang);
    const y = panel().querySelector('[data-k="df-year"]')!;
    expect(y.textContent).toContain(tr(lang, 'dz.df.inYear', { y: 1990 }));
    expect(y.textContent).toContain(fmtGdp(milAt(M, 'SAU', 1990, 'usd')! / 1e6, lang));
    expect(y.textContent).toContain(tr(lang, 'dz.df.inYearGdp', { p: fmtPct(milAt(M, 'SAU', 1990, 'gdp')!, lang, 1) }));
    // the latest figure stays labelled as the latest
    expect(panel().textContent).toContain(tr(lang, 'dz.df.today', { y: db.countries.get('SAU')!.military!.y }));
  });

  test('a year with no figure, and a year outside the series, say so and give no number', () => {
    setMilSeries(M);
    atlas.set({ year: 1980, yearFilter: true });
    open('RUS');
    expect(panel().querySelector('[data-k="df-year"]')!.textContent).toBe(en('dz.df.noYear', { y: 1980 }));
    act(() => { atlas.set({ year: 1930 }); });
    expect(panel().querySelector('[data-k="df-year"]')!.textContent).toBe(en('dz.df.outYear', { y: 1930, a: MIL_RANGE[0], b: MIL_RANGE[1] }));
  });

  test('a state with a share of GDP only has no dollar history and says so', () => {
    setMilSeries(M);
    const gdpOnly = Object.entries(M.values).find(([, v]) => !v.usd && v.gdp)![0];
    open(gdpOnly);
    expect(db.countries.get(gdpOnly)!.military).toBeNull();
    const h = panel().querySelector<HTMLElement>('[data-k="df-hist"]')!;
    expect(h.dataset.state).toBe('empty');
    expect(h.textContent).toContain(en('dz.df.histNone'));
  });
});
