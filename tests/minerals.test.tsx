// The Critical minerals lens: the US Geological Survey's Mineral Commodity Summaries data release (CC0 1.0), loaded on
// demand. Each state's share of world mine production (or reserves) of a mineral, worked out from USGS's numbers only:
// its codes (withheld, not available, zero, more than) stay codes, "other countries" is never split, and the export
// controls USGS lists are linked to a mineral by the words of its table.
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
  MINERAL_IDS, MIN_BREAKS, mineralName, buildMinerals, concentration, controlText, controlsFor, controlsOf, fmtMinValue, fmtShare,
  getMinerals, minClass, minFigure, minRanked, mineralsOf, setMinerals, shareOf, type MinMeta, type MinWords, type Minerals, type RawMinerals,
} from '../src/data/minerals';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { MIN_CONTROL_DASH, buildScene, minFill, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/minerals/strings';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawMinerals, meta: MinMeta, words: MinWords, M: Minerals;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawMinerals>('minerals/minerals.json');
  meta = read<MinMeta>('minerals/meta.json');
  words = read<MinWords>('minerals/words.json');
  M = buildMinerals(raw, meta, words);
});
afterEach(() => { atlas.reset(); setMinerals(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, mineral = 'lithium', minMeasure: 'prod' | 'res' = 'prod') => {
  const s = initialState();
  return { ...s, lens: 'minerals' as const, lang: 'en' as const, ...over, filters: { ...s.filters, mineral, minMeasure } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="mn-state"]')!;
const mineral = (id: string) => M.byId.get(id)!;

describe('the file: USGS\'s figures as it publishes them', () => {
  test('the eighteen minerals of the lens in order, two consecutive years before the edition, counts that match', () => {
    expect(raw.minerals.map((m) => m.id)).toEqual([...MINERAL_IDS]);
    expect(raw.years[1]).toBe(raw.years[0] + 1);
    expect(raw.edition).toBe(raw.years[1] + 1);
    expect(meta.counts.minerals).toBe(18);
    expect(meta.counts.controls).toBe(raw.controls.length);
    for (const id of MINERAL_IDS) { expect(mineralName(id, 'ar')).toMatch(/[؀-ۿ]/); expect(mineralName(id, 'en')).toMatch(/^[A-Z]/); expect(words.use[id]!.ar).toMatch(/[؀-ۿ]/); expect(words.use[id]!.en).toMatch(/^[a-z]/); }
    // every unit and note of the edition has its Arabic
    for (const m of raw.minerals) { expect(words.basis[m.basis ?? m.unit], m.id).toBeTruthy(); if (m.worldNote) expect(words.notes[m.worldNote], m.id).toBeTruthy(); }
  });

  test('every value is a number or one of USGS\'s codes, and no state mines more than the world', () => {
    for (const m of raw.minerals) for (const [iso, p0, p1, r] of m.rows) {
      for (const v of [p0, p1, r]) expect(v === null || typeof v === 'number' || /^(W|NA|-|small|>\d+(\.\d+)?)$/.test(v), `${m.id} ${iso} ${v}`).toBe(true);
      if (typeof p1 === 'number') expect(p1).toBeLessThanOrEqual(m.world[1]);
    }
  });

  test('the licence is USGS\'s public domain dedication, the dataset is recorded in both languages, and nothing is in the first load', () => {
    expect(meta.source.rights).toMatch(/CC0/);
    expect(meta.source.license).toMatch(/CC0/);
    expect(meta.source.credit).toMatch(/Geological Survey/);
    const d = db.datasetById.get('usgs-mcs-minerals')!;
    expect(d.license).toMatch(/CC0/);
    expect(JSON.stringify(d)).toMatch(/هيئة المسح الجيولوجي/);
    expect(Object.values(FILES).some((f) => f.includes('minerals/'))).toBe(false);
  });

  test('shares are worked out from numbers only: codes give none, a bound stays a bound, "other countries" is not a state', () => {
    expect(shareOf(50, 200)).toEqual({ pct: 25, bound: '=' });
    expect(shareOf('W', 200)).toBeNull();
    expect(shareOf('-', 200)).toBeNull();
    expect(shareOf(10, '>100')).toEqual({ pct: 10, bound: '<' });
    expect(shareOf('>10', 100)).toEqual({ pct: 10, bound: '>' });
    // US lithium output is withheld: no share, and no colour
    const li = mineral('lithium');
    expect(minFigure(li, 'USA', 'prod', M.years)!.v).toBe('W');
    expect(minFigure(li, 'USA', 'prod', M.years)!.share).toBeNull();
    expect(minRanked(M, li, 'prod').some((x) => x.iso === 'other' || x.iso === 'USA')).toBe(false);
    expect(fmtMinValue('W', 'ar')).toContain('محجوب');
    expect(fmtMinValue('>9100000', 'en')).toBe('more than 9,100,000');
    expect(fmtShare({ pct: 12.34, bound: '<' }, 'en')).toBe('less than 12%');
  });

  test('the classes: under the first bound is class 0, each bound opens the next', () => {
    expect(minClass(0.2)).toBe(0);
    MIN_BREAKS.forEach((b, i) => { expect(minClass(b - 0.01)).toBe(i); expect(minClass(b)).toBe(i + 1); });
  });

  test('cobalt: Congo (Kinshasa) mines most of it, as USGS\'s figures say, and its export quota is linked to cobalt', () => {
    const co = mineral('cobalt'), r = minRanked(M, co, 'prod');
    expect(r[0]!.iso).toBe('COD');
    const row = co.byIso.get('COD')!;
    expect(r[0]!.f.share!.pct).toBeCloseTo(((row[2] as number) / co.world[1]) * 100, 6);
    expect(concentration(M, co)!.top1).toBeCloseTo(r[0]!.f.share!.pct, 6);
    expect(controlsFor(M, 'cobalt').map((c) => c.iso)).toEqual(expect.arrayContaining(['COD', 'NAM']));
    expect(controlsFor(M, 'gallium').map((c) => c.iso)).toEqual(['CHN']);
  });

  test('every control has an Arabic type and text for the 2026 edition, and a new text would be shown as USGS writes it', () => {
    for (const c of M.controls) { const x = controlText(M, c, 'ar'); expect(x.asSource, c.iso).toBe(false); expect(x.type).toMatch(/[؀-ۿ]/); }
    expect(controlText(M, { iso: 'XXX', type: 'Export ban', text: 'Something new (2027).', url: null }, 'ar')).toEqual({ type: 'حظر تصدير', text: 'Something new (2027).', asSource: true });
  });
});

describe('the lens in the atlas', () => {
  test('the last lens but the sanctions, violence and food lenses, in Energy and economy after Strategic resources, base only, no number key, a question, and USGS on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).slice(-8)).toEqual(['minerals', 'sanctions', 'violence', 'food', 'aid', 'peace', 'disasters', 'petro']);
    expect(lensKey('minerals')).toBeUndefined();
    expect(BASE_ONLY).toContain('minerals');
    const eco = RAIL_GROUPS.find((g) => g.id === 'economy')!.items.map((it) => it.id);
    expect(eco.indexOf('minerals')).toBe(eco.indexOf('resources') + 1);
    expect(LENS_ASK.minerals.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/Geological Survey.*CC0/);
  });

  test('the link keeps the mineral and the measure', () => {
    const S = lens({}, 'cobalt', 'res');
    expect(hashToken(S, db)).toContain('mineral=cobalt');
    const p = parseHash(hashToken(S, db), db)!.patch!.filters!;
    expect(p.mineral).toBe('cobalt');
    expect(p.minMeasure).toBe('res');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with a share is filled by its class, and controls get a dashed border', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setMinerals(M);
    const P = pal();
    for (const id of MINERAL_IDS) for (const measure of ['prod', 'res'] as const) {
      const m = mineral(id);
      const sc = buildScene(db, lens({}, id, measure), P);
      const want = m.reserves || measure === 'prod' ? minRanked(M, m, measure).filter((x) => db.countries.has(x.iso)) : [];
      expect(sc.fill.size, `${id} ${measure}`).toBe(want.length);
      for (const { iso, f } of want) expect(sc.fill.get(iso)).toBe(minFill(P, minClass(f.share!.pct)));
    }
    const sc = buildScene(db, lens({}, 'gallium'), P);
    const o = sc.outlines.find((x) => x.dash === MIN_CONTROL_DASH)!;
    expect(o.iso3).toEqual(['CHN']);
  });

  test('pointing at a state gives its share with the year, a code in words, and its export control', () => {
    setMinerals(M);
    const co = minFigure(mineral('cobalt'), 'COD', 'prod', M.years)!;
    const tip = tipFor({ kind: 'country', id: 'COD' }, db, lens({}, 'cobalt'));
    expect(tip).toContain(tr('en', 'map.mn.tip.prod', { name: 'Cobalt', p: fmtShare(co.share!, 'en'), y: M.years[1] }));
    expect(tip).toContain('Export quota');
    expect(tipFor({ kind: 'country', id: 'USA' }, db, lens())).toContain('withheld');
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, lens())).toContain('table for Lithium production');
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card shows the scope first, the mineral picker, the controls and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : String(url).includes('words') ? words : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens({}, 'rare-earths'), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['minerals/meta.json', 'minerals/minerals.json', 'minerals/words.json']);
    expect(getMinerals()!.list.length).toBe(18);
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.mn.scope'));
    expect(card().querySelectorAll('[data-act="mineral"] option')).toHaveLength(18);
    const top = card().querySelectorAll<HTMLElement>('[data-k="mn-top"] [data-country]');
    expect(top[0]!.dataset.country).toBe('CHN');
    expect([...card().querySelectorAll<HTMLElement>('[data-k="mn-ctl"] [data-country]')].map((b) => b.dataset.country)).toEqual(controlsFor(M, 'rare-earths').map((c) => c.iso));
    expect(card().querySelector('[data-k="mn-source"]')!.textContent).toContain('CC0');
    act(() => { (card().querySelector('[data-val="res"]') as HTMLElement).click(); });
    expect(atlas.get().filters.minMeasure).toBe('res');
  });

  test('gallium has no reserves: asking for them says so and keeps production', () => {
    setMinerals(M);
    atlas.set(lens({}, 'gallium', 'res'));
    withDb(<Legend />);
    expect(card().textContent).toContain(tr('en', 'map.mn.noRes', { name: 'Gallium' }));
    expect(card().querySelector('[data-val="prod"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('the state\'s file asks before loading, then lists its minerals with share and rank, its controls and the source', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'CHN'); });
    withDb(<Dossier />);
    expect(document.querySelector('[data-act="minerals-load"]')).not.toBeNull();
    act(() => { setMinerals(M); });
    await waitFor(() => expect(document.querySelector('[data-k="mn-prod"]')).not.toBeNull());
    const mine = mineralsOf(M, 'CHN');
    expect(document.querySelectorAll('[data-k="mn-prod"] li')).toHaveLength(mine.length);
    expect(document.body.textContent).toContain(controlText(M, controlsOf(M, 'CHN')[0]!, 'en').text);
    act(() => { (document.querySelector('[data-act="minerals-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('minerals');
    expect(atlas.get().filters.mineral).toBe(mine[0]!.m.id);
  });
});
