// The Peacekeeping contributions lens: the uniformed personnel each state has in UN missions (UN Peace and Security
// Data Hub; CC BY-IGO on HDX), loaded on demand. The state that sends is coloured; the share of women is worked out here.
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
import { PEACE_MEASURES, buildPeace, getPeace, setPeace, type Peace, type PeaceMeasure, type PeaceMeta, type RawPeace } from '../src/data/peace';
import { PEACE_BREAKS, PEACE_RANK_FLOOR, PEACE_TYPE_KEY, peaceClass, peaceFigure, peaceFill, peaceRank, peaceRanked } from '../src/features/peace/model';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { buildScene, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/peace/strings';
import { fmtDate, fmtNum, fmtPct } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawPeace, meta: PeaceMeta, M: Peace;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawPeace>('peace/peace.json');
  meta = read<PeaceMeta>('peace/meta.json');
  M = buildPeace(raw, meta);
});
afterEach(() => { atlas.reset(); setPeace(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, measure: PeaceMeasure = 'total') => {
  const s = initialState();
  return { ...s, lens: 'peace' as const, lang: 'en' as const, ...over, filters: { ...s.filters, peaceMeasure: measure } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="pk-state"]')!;
const TYPES = ['Troops', 'Staff Officer', 'Experts on Mission', 'Formed Police Units', 'Individual Police'];
// a small file: India with troops and police in two missions, Ghana with fewer people and more women, Norway with
// three observers (two of them women), Jordan with nobody now but a past
const toy = (): Peace => buildPeace({ month: '2026-09', first: 2024, types: TYPES, states: {
  IND: { n: [900, 0, 0, 80, 20], f: [40, 0, 0, 8, 2], m: [['UNMISS', 700], ['UNIFIL', 300]], y: [[2024, 1500], [2025, 1200], [2026, 1000]] },
  GHA: { n: [180, 0, 0, 0, 20], f: [50, 0, 0, 0, 10], m: [['UNIFIL', 200]], y: [[2025, 100], [2026, 200]] },
  NOR: { n: [0, 0, 3, 0, 0], f: [0, 0, 2, 0, 0], m: [['UNTSO', 3]], y: [[2026, 3]] },
  JOR: { n: [0, 0, 0, 0, 0], f: [0, 0, 0, 0, 0], m: [], y: [[2024, 400]] },
}, missions: { UNMISS: 700, UNIFIL: 500, UNTSO: 3 }, world: [[2024, 1900], [2025, 1300], [2026, 1203]] }, { ...meta, counts: { states: 4, contributing: 3, missions: 3, personnel: 1203, women: 112 } });

describe('the file: the UN\'s uniformed personnel per contributing state', () => {
  test('known shape: the five types, counts per type, missions and the latest year that add up, counts that match', () => {
    expect(raw.month).toMatch(/^\d{4}-\d{2}$/);
    expect([...raw.types].sort()).toEqual([...TYPES].sort());
    for (const ty of raw.types) expect(PEACE_TYPE_KEY[ty], ty).toBeDefined();
    const year = Number(raw.month.slice(0, 4));
    let contributing = 0, personnel = 0, women = 0;
    for (const [iso, s] of Object.entries(raw.states)) {
      expect(iso).toMatch(/^[A-Z]{3}$/);
      const n = s.n.reduce((a, b) => a + b, 0);
      expect(s.n).toHaveLength(raw.types.length);
      s.f.forEach((w, i) => expect(w).toBeLessThanOrEqual(s.n[i]!));
      expect(s.m.reduce((a, r) => a + r[1], 0), iso).toBe(n);
      expect(s.y.find((r) => r[0] === year)?.[1] ?? 0, iso).toBe(n);
      s.y.forEach((r, i) => { expect(r[1]).toBeGreaterThan(0); if (i) expect(r[0]).toBeGreaterThan(s.y[i - 1]![0]); });
      if (n) contributing++;
      personnel += n; women += s.f.reduce((a, b) => a + b, 0);
    }
    expect([Object.keys(raw.states).length, contributing, Object.keys(raw.missions).length, personnel, women]).toEqual([meta.counts.states, meta.counts.contributing, meta.counts.missions, meta.counts.personnel, meta.counts.women]);
    expect(Object.values(raw.missions).reduce((a, b) => a + b, 0)).toBe(personnel);
    expect(raw.world.at(-1)).toEqual([year, personnel]);
    expect(meta.source.license).toBe('CC BY-IGO');
    expect(meta.source.credit).toContain('UN Peace and Security Data Hub');
  });
  test('not part of the first load, and its dataset is recorded', () => {
    expect(Object.values(FILES).join(' ')).not.toContain('peace/');
    expect(db.datasetById.get('un-peacekeeping-contributions')).toBeDefined();
  });
});

describe('reading a state\'s figure', () => {
  test('the latest month is added up: military and police apart, the share of women worked out, the missions counted', () => {
    expect(peaceFigure(toy(), 'IND')).toEqual({ total: 1000, military: 900, police: 100, womenN: 50, women: 5, missions: 2 });
    expect(peaceFigure(toy(), 'JOR')).toEqual({ total: 0, military: 0, police: 0, womenN: 0, women: null, missions: 0 });
    expect(peaceFigure(toy(), 'FRA')).toBeNull();
  });
  test('the largest first; a state with nobody serving, or no police, is not ranked in that measure', () => {
    expect(peaceRanked(toy(), 'total').map((x) => x.iso3)).toEqual(['IND', 'GHA', 'NOR']);
    expect(peaceRanked(toy(), 'police').map((x) => x.iso3)).toEqual(['IND', 'GHA']);
    expect(peaceRanked(toy(), 'women').map((x) => x.iso3)).toEqual(['NOR', 'GHA', 'IND']);
    expect([peaceRank(toy(), 'GHA'), peaceRank(toy(), 'JOR'), peaceRank(toy(), 'FRA')]).toEqual([2, null, null]);
  });
  test('the classes cut at the breaks', () => {
    expect([1, 9, 10, 999, 1000, 3000].map((v) => peaceClass('total', v))).toEqual([0, 0, 1, 3, 4, 5]);
    expect([4.9, 5, 30, 66].map((v) => peaceClass('women', v))).toEqual([0, 1, 5, 5]);
    expect(peaceClass('police', PEACE_BREAKS.police[3]!)).toBe(4);
  });
});

describe('the lens in the atlas', () => {
  test('the last lens, in Power and defense, base only, no number key, a question, and the UN on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).at(-1)).toBe('peace');
    expect(lensKey('peace')).toBeUndefined();
    expect(BASE_ONLY).toContain('peace');
    expect(RAIL_GROUPS.find((g) => g.id === 'power')!.items.map((it) => it.id).at(-1)).toBe('peace');
    expect(LENS_ASK.peace.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/UN Peace and Security Data Hub.*CC BY-IGO/);
  });
  test('the link keeps the measure shown', () => {
    const S = lens({}, 'women');
    expect(hashToken(S, db)).toContain('peaceMeasure=women');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.peaceMeasure).toBe('women');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with a figure in the measure is filled by its class', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setPeace(M);
    const P = pal();
    for (const m of PEACE_MEASURES) {
      const sc = buildScene(db, lens({}, m), P), want = peaceRanked(M, m).filter((x) => db.countries.has(x.iso3));
      expect(want.length, m).toBeGreaterThanOrEqual(40);
      expect(sc.fill.size, m).toBe(want.length);
      for (const { iso3, v } of want) expect(sc.fill.get(iso3)).toBe(peaceFill(P, m, peaceClass(m, v)));
    }
  });
  test('the timeline does not move it', () => {
    setPeace(M);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), pal()).fill.size).toBe(buildScene(db, lens(), pal()).fill.size);
  });
  test('pointing at a state gives its personnel, the split, the women and its missions; a state with nobody serving says so', () => {
    setPeace(toy());
    const d = fmtDate('2026-09', 'en'), tip = tipFor({ kind: 'country', id: 'IND' }, db, lens());
    expect(tip).toContain(tr('en', 'map.pk.tip', { d, n: '1,000' }));
    expect(tip).toContain(tr('en', 'map.pk.tipSplit', { mil: '900', pol: '100' }));
    expect(tip).toContain(tr('en', 'map.pk.tipWomen', { n: '50', p: fmtPct(5, 'en', 1) }));
    expect(tip).toContain('UNMISS');
    expect(tipFor({ kind: 'country', id: 'JOR' }, db, lens())).toContain(tr('en', 'map.pk.tip0', { d }));
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, lens())).toContain(tr('en', 'map.pk.tip0', { d }));
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card (its own chunk) shows the scope first, the measures, the totals, the missions and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens(), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['peace/meta.json', 'peace/peace.json']);
    expect(getPeace()).not.toBeNull();
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.pk.scope', { d: fmtDate(raw.month, 'ar') }));
    expect([...card().querySelectorAll('[data-key="peaceMeasure"]')].map((b) => b.textContent)).toEqual(['كل الأفراد', 'الشرطة', 'نسبة النساء']);
    expect(card().querySelector('[data-k="pk-sum"]')!.textContent).toContain(fmtNum(meta.counts.personnel, 'ar'));
    expect(card().querySelector('[data-k="pk-missions"]')!.textContent).toContain(Object.keys(raw.missions)[0]!);
    expect(card().textContent).toContain(tr('ar', 'map.pk.left'));
    expect(card().querySelector('[data-k="pk-source"]')!.textContent).toMatch(/UN Peace and Security Data Hub.*CC BY-IGO/);
    act(() => { (card().querySelector('[data-val="women"]') as HTMLElement).click(); });
    expect(atlas.get().filters.peaceMeasure).toBe('women');
  });
  test('the share-of-women list leaves small contingents out and says so; a selected state shows its figures, and one with a past only says so', async () => {
    setPeace(toy());
    atlas.set(lens({}, 'women'));
    act(() => { atlas.select('country', 'IND'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect([...card().querySelectorAll<HTMLElement>('[data-k="pk-top"] [data-country]')].map((b) => b.dataset.country)).toEqual(['GHA', 'IND']);
    expect(card().textContent).toContain(tr('en', 'map.pk.floor', { v: String(PEACE_RANK_FLOOR) }));
    expect(card().querySelector('[data-k="pk-peak"]')!.textContent).toBe(tr('en', 'map.pk.peak', { y: 2024, n: '1,900', a: 2024 }));
    const d = fmtDate('2026-09', 'en'), box = () => card().querySelector('[data-k="pk-in"]')!;
    expect(box().textContent).toContain(tr('en', 'map.pk.in', { name: 'India', d, n: '1,000', mil: '900', pol: '100', r: '1' }));
    expect(box().textContent).toContain('UNMISS');
    act(() => { atlas.select('country', 'JOR'); });
    expect(box().textContent).toContain(tr('en', 'map.pk.inPast', { name: 'Jordan', d, a: 2024 }));
    act(() => { atlas.select('country', 'FRA'); });
    expect(box().textContent).toContain(tr('en', 'map.pk.in0', { name: 'France', d, a: 2024 }));
  });
  test('the state\'s file asks before loading, then gives the personnel, the women, the rank, the types and missions, and opens the lens; a state never in the file says so', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'IND'); });
    withDb(<Dossier />);
    await waitFor(() => expect(document.querySelector('[data-act="peace-load"]')).not.toBeNull());
    act(() => { setPeace(M); });
    await waitFor(() => expect(document.querySelector('[data-k="pk-total"]')).not.toBeNull());
    const f = peaceFigure(M, 'IND')!;
    expect(document.querySelector('[data-k="pk-total"]')!.textContent).toBe(fmtNum(f.total, 'en'));
    expect(document.querySelector('[data-k="pk-police"]')!.textContent).toBe(fmtNum(f.police, 'en'));
    expect(document.querySelector('[data-k="pk-women"]')!.textContent).toBe(tr('en', 'dz.pk.womenV', { n: fmtNum(f.womenN, 'en'), p: fmtPct(f.women!, 'en', 1) }));
    expect(document.querySelector('[data-k="pk-rank"]')!.textContent).toBe(tr('en', 'dz.pk.rankV', { r: String(peaceRank(M, 'IND')), n: fmtNum(meta.counts.contributing, 'en') }));
    expect(document.body.textContent).toContain(tr('en', 'dz.pk.in'));
    expect(document.body.textContent).toContain(M.states.IND!.m[0]![0]);
    expect(document.body.textContent).toContain(tr('en', 'map.pk.left'));
    act(() => { (document.querySelector('[data-act="peace-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('peace');
    const never = [...db.countries.keys()].find((iso) => !M.states[iso])!;
    act(() => { atlas.set({ lens: 'overview' }); atlas.select('country', never); });
    await waitFor(() => expect(document.body.textContent).toContain(tr('en', 'dz.pk.none', { a: M.first })));
  });
});
