// The Humanitarian funding lens: OCHA's response plans per state (FTS requirements and funding, HPC people in need;
// CC BY-IGO on HDX), loaded on demand. Only plans that ask an amount for the state count; the funded share and the gap
// are worked out here; the year shown is set by the build.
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
import { AID_BREAKS, AID_RANK_FLOOR, aidClass, aidFigure, aidRanked, buildAid, getAid, setAid, type Aid, type AidMeasure, type AidMeta, type RawAid } from '../src/data/aid';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { aidFill, buildScene, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/aid/strings';
import { fmtCompact, fmtNum, fmtPct } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawAid, meta: AidMeta, M: Aid;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawAid>('aid/aid.json');
  meta = read<AidMeta>('aid/meta.json');
  M = buildAid(raw, meta);
});
afterEach(() => { atlas.reset(); setAid(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, measure: AidMeasure = 'gap') => {
  const s = initialState();
  return { ...s, lens: 'aid' as const, lang: 'en' as const, ...over, filters: { ...s.filters, aidMeasure: measure } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="hf-state"]')!;
// a small file: Sudan with a plan and needs, Yemen with a small badly funded plan, Chad with needs only, Haiti with an old plan only
const toy = (): Aid => buildAid({ year: 2026, needYear: 2026, states: {
  SDN: { y: [[2025, 400e6, 100e6, 1], [2026, 1000e6, 400e6, 2]], n: [200, 100, 50] },
  YEM: { y: [[2026, 50e6, 5e6, 1]] },
  TCD: { y: [], n: [1000, 400, 300] },
  HTI: { y: [[2024, 300e6, 150e6, 1]] },
} }, meta);

describe('the file: OCHA\'s plans per state', () => {
  test('known shape: codes, plan years in order within the years kept, requirements above 0, counts that match', () => {
    expect(Object.keys(raw.states).length).toBe(meta.counts.states);
    let withPlan = 0, req = 0, fund = 0, inNeed = 0;
    for (const [iso, s] of Object.entries(raw.states)) {
      expect(iso).toMatch(/^[A-Z]{3}$/);
      s.y.forEach((r, i) => {
        expect(r).toHaveLength(4);
        expect(r[1]).toBeGreaterThan(0);
        expect(r[0] <= raw.year && r[0] >= meta.counts.firstYear).toBe(true);
        if (i) expect(r[0]).toBeGreaterThan(s.y[i - 1]![0]);
        if (r[0] === raw.year) { withPlan++; req += r[1]; fund += r[2]; }
      });
      if (s.n) inNeed += s.n[1];
    }
    expect([withPlan, req, fund, inNeed]).toEqual([meta.counts.withPlan, meta.counts.requirements, meta.counts.funding, meta.counts.inNeed]);
    expect(meta.source.license).toBe('CC BY-IGO');
    expect(meta.source.credit).toContain('OCHA');
  });
  test('not part of the first load, and its dataset is recorded', () => {
    expect(Object.values(FILES).join(' ')).not.toContain('aid/');
    expect(db.datasetById.get('ocha-fts-hpc')).toBeDefined();
  });
});

describe('reading a state\'s figure', () => {
  test('the year shown is read: the funded share and the gap are worked out, the needs come from the needs row', () => {
    expect(aidFigure(toy(), 'SDN')).toEqual({ req: 1000e6, fund: 400e6, plans: 2, funded: 40, gap: 600e6, need: 100, targeted: 50, pop: 200 });
    expect(aidFigure(toy(), 'TCD')).toMatchObject({ req: null, funded: null, gap: null, need: 400 });
    expect(aidFigure(toy(), 'HTI')).toBeNull(); // a plan in an earlier year only
    expect(aidFigure(toy(), 'FRA')).toBeNull();
  });
  test('a plan funded beyond its requirements has no gap', () => {
    const T = buildAid({ year: 2026, needYear: null, states: { SDN: { y: [[2026, 100, 150, 1]] } } }, meta);
    expect(aidFigure(T, 'SDN')).toMatchObject({ funded: 150, gap: 0 });
  });
  test('the worst first: the largest gap or need, the least funded; a state without the measure is not ranked', () => {
    expect(aidRanked(toy(), 'gap').map((x) => x.iso3)).toEqual(['SDN', 'YEM']);
    expect(aidRanked(toy(), 'funded').map((x) => x.iso3)).toEqual(['YEM', 'SDN']);
    expect(aidRanked(toy(), 'need').map((x) => x.iso3)).toEqual(['TCD', 'SDN']);
  });
  test('the classes cut at the breaks; for the funded share a darker class is a less funded plan', () => {
    expect([0, 19.9, 20, 79.9, 80, 130].map((v) => aidClass('funded', v))).toEqual([4, 4, 3, 1, 0, 0]);
    expect([0, 50e6, 2e9].map((v) => aidClass('gap', v))).toEqual([0, 1, 5]);
    expect(aidClass('need', AID_BREAKS.need[4]!)).toBe(5);
  });
});

describe('the lens in the atlas', () => {
  test('the last lens but the peacekeeping lens, in People and identity after Food insecurity, base only, no number key, a question, and OCHA on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).at(-4)).toBe('aid');
    expect(lensKey('aid')).toBeUndefined();
    expect(BASE_ONLY).toContain('aid');
    const people = RAIL_GROUPS.find((g) => g.id === 'people')!.items.map((it) => it.id);
    expect(people.indexOf('aid')).toBe(people.indexOf('food') + 1);
    expect(LENS_ASK.aid.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/OCHA.*CC BY-IGO/);
  });
  test('the link keeps the measure shown', () => {
    const S = lens({}, 'funded');
    expect(hashToken(S, db)).toContain('aidMeasure=funded');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.aidMeasure).toBe('funded');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with a figure in the measure is filled by its class', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setAid(M);
    const P = pal();
    for (const m of ['gap', 'funded', 'need'] as const) {
      const sc = buildScene(db, lens({}, m), P), want = aidRanked(M, m).filter((x) => db.countries.has(x.iso3));
      expect(want.length, m).toBeGreaterThanOrEqual(15);
      expect(sc.fill.size, m).toBe(want.length);
      for (const { iso3, v } of want) expect(sc.fill.get(iso3)).toBe(aidFill(P, m, aidClass(m, v)));
    }
  });
  test('the timeline does not move it', () => {
    setAid(M);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), pal()).fill.size).toBe(buildScene(db, lens(), pal()).fill.size);
  });
  test('pointing at a state gives what arrived of what was asked, the gap and the people in need; a state without a plan says so', () => {
    setAid(toy());
    const tip = tipFor({ kind: 'country', id: 'SDN' }, db, lens());
    expect(tip).toContain(tr('en', 'map.hf.tip', { y: 2026, fund: '$' + fmtCompact(400e6, 'en'), req: '$' + fmtCompact(1000e6, 'en'), p: '40%' }));
    expect(tip).toContain(tr('en', 'map.hf.tipGap', { v: '$' + fmtCompact(600e6, 'en') }));
    expect(tip).toContain(tr('en', 'map.hf.tipNeed', { y: 2026, n: fmtCompact(100, 'en') }));
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, lens())).toContain(tr('en', 'map.hf.tip0', { y: 2026 }));
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card (its own chunk) shows the scope first, the measures, the totals and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens(), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['aid/aid.json', 'aid/meta.json']);
    expect(getAid()).not.toBeNull();
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.hf.scope', { y: raw.year }));
    expect([...card().querySelectorAll('[data-key="aidMeasure"]')].map((b) => b.textContent)).toEqual(['الفجوة', 'نسبة التمويل', 'المحتاجون']);
    expect(card().querySelector('[data-k="hf-sum"]')!.textContent).toContain(fmtNum(meta.counts.withPlan, 'ar'));
    expect(card().textContent).toContain(tr('ar', 'map.hf.left'));
    expect(card().querySelector('[data-k="hf-source"]')!.textContent).toMatch(/OCHA.*CC BY-IGO/);
    act(() => { (card().querySelector('[data-val="funded"]') as HTMLElement).click(); });
    expect(atlas.get().filters.aidMeasure).toBe('funded');
  });
  test('the least funded list leaves small plans out and says so; a selected state shows its amounts, its plans and its people in need', async () => {
    setAid(toy());
    atlas.set(lens({}, 'funded'));
    act(() => { atlas.select('country', 'SDN'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect([...card().querySelectorAll<HTMLElement>('[data-k="hf-top"] [data-country]')].map((b) => b.dataset.country)).toEqual(['SDN']);
    expect(card().textContent).toContain(tr('en', 'map.hf.floor', { v: '$' + fmtCompact(AID_RANK_FLOOR, 'en') }));
    const box = card().querySelector('[data-k="hf-in"]')!;
    expect(box.textContent).toContain(tr('en', 'map.hf.in', { name: 'Sudan', y: 2026, req: '$' + fmtCompact(1000e6, 'en'), fund: '$' + fmtCompact(400e6, 'en'), p: '40%' }));
    expect(box.textContent).toContain(tr('en', 'map.hf.plans', { n: '2' }));
    expect(box.textContent).toContain(tr('en', 'map.hf.inNeed', { y: 2026, n: '100', tg: '50' }));
  });
  test('the state\'s file asks before loading, then gives the amounts, the share, the years before, and opens the lens; a state without a plan says so', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'SDN'); });
    withDb(<Dossier />);
    await waitFor(() => expect(document.querySelector('[data-act="aid-load"]')).not.toBeNull());
    act(() => { setAid(M); });
    await waitFor(() => expect(document.querySelector('[data-k="hf-req"]')).not.toBeNull());
    const f = aidFigure(M, 'SDN')!;
    expect(document.querySelector('[data-k="hf-req"]')!.textContent).toBe('$' + fmtCompact(f.req!, 'en'));
    expect(document.querySelector('[data-k="hf-funded"]')!.textContent).toBe(fmtPct(f.funded!, 'en', 0));
    expect(document.querySelector('[data-k="hf-need"]')!.textContent).toBe(fmtNum(f.need!, 'en'));
    expect(document.body.textContent).toContain(tr('en', 'dz.hf.years'));
    expect(document.body.textContent).toContain(tr('en', 'map.hf.left'));
    act(() => { (document.querySelector('[data-act="aid-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('aid');
    act(() => { atlas.set({ lens: 'overview' }); atlas.select('country', 'JPN'); });
    await waitFor(() => expect(document.body.textContent).toContain(tr('en', 'dz.hf.none')));
  });
});
