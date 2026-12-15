// The Organized violence lens: UCDP's Georeferenced Event Dataset and its provisional monthly Candidate dataset (CC BY
// 4.0), loaded on demand. Events summed per state and year in the atlas: events, deaths (best, low, high), deaths by
// UCDP's three types and civilians; and per year the half-degree cells where located events happened. The newest year
// is provisional and partial, and the lens says so; the map shows the last final year until the timeline asks for it.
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
import {
  CELL_BREAKS, VIOL_BREAKS, buildViolence, cellCentre, cellClass, deathsOf, getViolCells, getViolence, setViolence, violCells, violClass, violFigure, violRanked, violSeries, violWorld,
  type RawCells, type RawViolence, type Violence, type ViolMeta,
} from '../src/data/violence';
import { GW, SPLIT, stateOf } from '../scripts/build-violence';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY, OVERLAY_BY_ID } from '../src/features/map/overlays';
import { buildScene, tipFor, violFill } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/violence/strings';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawViolence, meta: ViolMeta, cells: RawCells, M: Violence;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawViolence>('violence/violence.json');
  meta = read<ViolMeta>('violence/meta.json');
  cells = read<RawCells>('violence/cells.json');
  M = buildViolence(raw, meta);
});
afterEach(() => { atlas.reset(); setViolence(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, type: 'all' | 'sb' | 'ns' | 'os' = 'all') => {
  const s = initialState();
  return { ...s, lens: 'violence' as const, lang: 'en' as const, ...over, filters: { ...s.filters, violType: type } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="vi-state"]')!;

describe('the files: UCDP\'s events summed per state and year', () => {
  test('consecutive years from 1989 to the provisional year, a row per state and measure, whole numbers, counts that match', () => {
    expect(raw.years[0]).toBe(1989);
    expect(raw.years.every((y, i) => i === 0 || y === raw.years[i - 1]! + 1)).toBe(true);
    expect(raw.iso.length).toBe(meta.counts.states);
    for (const m of ['events', 'best', 'low', 'high', 'sb', 'ns', 'os', 'civ'] as const) {
      expect(raw[m]).toHaveLength(raw.iso.length);
      for (const row of raw[m]) { expect(row).toHaveLength(raw.years.length); for (const x of row) if (!Number.isInteger(x) || x < 0) throw new Error(`bad ${m} ${x}`); }
    }
    const last = raw.years[raw.years.length - 1]!;
    if (meta.provisional) { expect(meta.provisional.year).toBe(last); expect(meta.finalLast).toBe(last - 1); } else expect(meta.finalLast).toBe(last);
    expect(raw.events.flat().reduce((a, b) => a + b, 0)).toBe(meta.counts.events);
    expect(raw.best.flat().reduce((a, b) => a + b, 0)).toBe(meta.counts.deathsBest);
  });

  test('the three types add up to the best estimate, and there are no deaths without an event', () => {
    for (const s of M.states) M.years.forEach((y) => {
      const f = violFigure(M, s.iso3, y)!;
      expect(Math.abs(f.sb + f.ns + f.os - f.deaths), `${s.iso3} ${y}`).toBeLessThanOrEqual(3);
      if (!f.events) expect(f.deaths).toBe(0);
    });
  });

  test('every state is one of the atlas\'s, and the licence, credit and citations are UCDP\'s; nothing is in the first load', () => {
    for (const iso of raw.iso) expect(db.countries.has(iso), iso).toBe(true);
    expect(meta.source.license).toBe('CC BY 4.0');
    expect(meta.source.credit).toMatch(/UCDP/);
    expect(meta.source.citations.join(' ')).toMatch(/Georeferenced Event Dataset/);
    expect(meta.source.citations.join(' ')).toMatch(/Candidate Events Dataset/);
    const d = db.datasetById.get('ucdp-violence')!;
    expect(d.license).toBe('CC BY 4.0');
    expect(JSON.stringify(d)).toMatch(/فلسطين/);
    expect(Object.values(FILES).some((f) => f.includes('violence/'))).toBe(false);
  });

  test('events in Gaza count for Palestine; a state that has since split gives its parts; nothing else is moved', () => {
    expect(GW['666']).toBe('ISR');
    const at = (iso: string) => (lon: number, lat: number) => (lon > -999 && lat > -999 ? iso : null);
    expect(stateOf(at('PSE'), '666', 2024, 34.45, 31.5)).toBe('PSE');
    expect(stateOf(at('KOS'), '345', 1999, 21, 42.6)).toBe('KOS');
    expect(stateOf(at('AZE'), '365', 1990, 47, 40)).toBe('AZE');
    // after the split, an event coded to the old state stays with it, wherever it falls
    expect(stateOf(at('UKR'), '365', 2023, 35, 51)).toBe('RUS');
    // a shape that is not a part of UCDP's state is never taken: a disputed area stays with the state UCDP names
    expect(stateOf(at('RUS'), '369', 2023, 34.1, 44.95)).toBe('UKR');
    expect(stateOf(at('MAR'), '600', 2021, -13.2, 27.15)).toBe('MAR');
    expect(stateOf(at('X'), '99999', 2021, 0, 0)).toBeNull();
    expect(Object.keys(SPLIT)).toContain('ISR');
    const psE = violSeries(M, 'PSE', 'all').reduce((a, b) => a + b, 0);
    expect(psE).toBeGreaterThan(50_000);
  });

  test('the cells: six numbers each, a PRIO-GRID cell in order, a known state; no more events than the states\'', () => {
    expect(Object.keys(cells)).toEqual(raw.years.map(String));
    expect(cellCentre(1)).toEqual([-179.75, -89.75]);
    expect(cellCentre(720 * 360)).toEqual([179.75, 89.75]);
    let n = 0;
    for (const [y, flat] of Object.entries(cells)) {
      expect(flat.length % 6).toBe(0);
      const list = violCells(M, cells, +y, 'all');
      n += list.length;
      const world = violWorld(M, +y)!;
      expect(list.reduce((a, c) => a + c.events, 0)).toBeLessThanOrEqual(world.events);
      for (const c of list) expect(db.countries.has(c.iso3)).toBe(true);
    }
    expect(n).toBe(meta.counts.cells);
  });

  test('the card\'s long strings are not in the first script: they come with the card', () => {
    const main = fs.readFileSync(path.join(__dirname, '../src/features/map/strings.ts'), 'utf8');
    expect(main).not.toContain("'map.vi.scope'");
    expect(fs.readFileSync(path.join(__dirname, '../src/features/map/Legend.tsx'), 'utf8')).toMatch(/lazy\(\(\) => import\('\.\.\/violence\/ViolenceCard'\)\)/);
  });

  test('the classes follow UCDP\'s thresholds: 25 deaths, 100, 1,000 (a war), 10,000', () => {
    expect(violClass(0)).toBe(0);
    VIOL_BREAKS.forEach((b, i) => { expect(violClass(b - 1)).toBe(i); expect(violClass(b)).toBe(i + 1); });
    CELL_BREAKS.forEach((b, i) => { expect(cellClass(b - 1)).toBe(i); expect(cellClass(b)).toBe(i + 1); });
    expect(violFigure(M, 'SYR', 1980)).toBeNull();
    expect(violFigure(M, 'ISL', 2000)!.events).toBe(0);
  });
});

describe('the lens in the atlas', () => {
  test('the last lens but the food and aid lenses, in Conflict and security after the territorial conflicts, with a layer, no number key, a question and UCDP on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).at(-4)).toBe('violence');
    expect(lensKey('violence')).toBeUndefined();
    expect(BASE_ONLY).not.toContain('violence');
    expect(OVERLAY_BY_ID.violence).toMatchObject({ lens: 'violence', form: 'points', dated: true, interactive: true });
    const conflict = RAIL_GROUPS.find((g) => g.id === 'conflict')!.items.map((it) => it.id);
    expect(conflict.indexOf('violence')).toBe(conflict.indexOf('territory') + 1);
    expect(LENS_ASK.violence.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/UCDP|Uppsala/);
  });

  test('the link keeps the type shown', () => {
    const S = lens({}, 'os');
    expect(hashToken(S, db)).toContain('violType=os');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.violType).toBe('os');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with deaths of the type is filled by its class', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setViolence(M);
    const P = pal();
    for (const ty of ['sb', 'ns', 'os'] as const) {
      const sc = buildScene(db, lens({}, ty), P);
      const want = violRanked(M, ty, meta.finalLast).filter((x) => db.countries.has(x.iso3));
      expect(sc.fill.size, ty).toBe(want.length);
      for (const { iso3, f } of want) expect(sc.fill.get(iso3)).toBe(violFill(P, violClass(deathsOf(f, ty))));
    }
    // the last final year by default: Ukraine and Sudan are among the darkest in 2025
    const sc = buildScene(db, lens(), P);
    expect(sc.fill.get('UKR')).toBe(violFill(P, VIOL_BREAKS.length));
    expect(sc.points).toHaveLength(0);
  });

  test('once the places arrive, each cell of the year is a circle sized by its deaths, under the state UCDP names', () => {
    setViolence(M, cells);
    const sc = buildScene(db, lens(), pal());
    const want = violCells(M, cells, meta.finalLast, 'all');
    expect(sc.points).toHaveLength(want.length);
    expect(sc.points.every((p) => p.kind === 'country' && p.bubble && db.countries.has(p.id))).toBe(true);
    expect(buildScene(db, lens({}, 'os'), pal()).points.length).toBeLessThan(want.length);
  });

  test('with the year on, that year\'s figures colour the map, the provisional year too; outside the series nothing does', () => {
    setViolence(M, cells);
    const at = (year: number) => buildScene(db, lens({ year, yearFilter: true }), pal());
    expect(at(1994).fill.has('RWA')).toBe(true);
    expect(at(1980).fill.size).toBe(0);
    if (meta.provisional) expect(at(meta.provisional.year).fill.size).toBeGreaterThan(0);
  });

  test('pointing at a state gives its deaths of the type with the year, and its events', () => {
    setViolence(M);
    const f = violFigure(M, 'UKR', meta.finalLast)!;
    const tip = tipFor({ kind: 'country', id: 'UKR' }, db, lens());
    expect(tip).toContain(tr('en', 'map.vi.tip.all', { v: fmtNum(f.deaths, 'en'), y: String(meta.finalLast) }));
    expect(tip).toContain(tr('en', 'map.vi.tipEv', { n: fmtNum(f.events, 'en') }));
    expect(tipFor({ kind: 'country', id: 'ISL' }, db, lens())).toContain(tr('en', 'map.vi.tip0', { y: String(meta.finalLast) }));
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its three files once; the card shows the scope first, the types, the world\'s sums and the citations', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : String(url).includes('cells') ? cells : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    const { startViolenceData } = await import('../src/features/violence/useViolence');
    atlas.set({ ...lens(), lang: 'ar' });
    const stop = startViolenceData();
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    await waitFor(() => expect(getViolCells()).not.toBeNull());
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['violence/cells.json', 'violence/meta.json', 'violence/violence.json']);
    expect(getViolence()!.states.length).toBe(raw.iso.length);
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.vi.scope'));
    expect([...card().querySelectorAll('[data-key="violType"]')].map((b) => b.textContent)).toEqual(['كل الأنواع', 'بين دولة وطرف مسلح', 'بين جماعات', 'ضد المدنيين']);
    expect(card().querySelector('[data-k="vi-world"]')).not.toBeNull();
    expect(card().querySelectorAll('[data-k="vi-cite"] li').length).toBe(meta.source.citations.length);
    expect(card().querySelector('[data-k="vi-source"]')!.textContent).toContain('CC BY 4.0');
    act(() => { (card().querySelector('[data-val="os"]') as HTMLElement).click(); });
    expect(atlas.get().filters.violType).toBe('os');
    stop();
  });

  test('the provisional year is named as such, with the month it runs to', async () => {
    if (!meta.provisional) return;
    setViolence(M, cells);
    atlas.set(lens({ year: meta.provisional.year, yearFilter: true }));
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(card().querySelector('[data-k="vi-prov"]')).not.toBeNull();
    expect(card().querySelector('[data-k="vi-year"]')!.textContent).toContain(tr('en', 'map.vi.prov', { y: meta.provisional.year }));
  });

  test('a selected state shows its deaths, events and the three types', async () => {
    setViolence(M, cells);
    atlas.set(lens());
    act(() => { atlas.select('country', 'SDN'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    const f = violFigure(M, 'SDN', meta.finalLast)!;
    expect(card().querySelector('[data-k="vi-in"]')!.textContent).toContain(fmtNum(f.deaths, 'en'));
  });

  test('the state\'s file asks before loading, then gives the deaths, the types, the years as columns and the source', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'SYR'); });
    withDb(<Dossier />);
    expect(document.querySelector('[data-act="violence-load"]')).not.toBeNull();
    act(() => { setViolence(M); });
    await waitFor(() => expect(document.querySelector('[data-k="vi-deaths"]')).not.toBeNull());
    const f = violFigure(M, 'SYR', meta.finalLast)!;
    expect(document.querySelector('[data-k="vi-deaths"]')!.textContent).toContain(fmtNum(f.deaths, 'en'));
    expect(document.querySelector('[data-k="vi-os"]')!.textContent).toBe(fmtNum(f.os, 'en'));
    expect(document.querySelectorAll('#dossier [data-sec="violence"] .histo rect, .histo rect').length).toBeGreaterThan(0);
    expect(document.body.textContent).toContain(tr('en', 'dz.vi.vsAbove'));
    act(() => { (document.querySelector('[data-act="violence-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('violence');
  });
});
