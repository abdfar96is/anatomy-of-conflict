// The Displacement lens: UNHCR's Refugee Population Statistics (CC BY 4.0), loaded on demand. Three counts per state
// and year, each the source's own and never added together: people who fled the state, people it hosts, and the
// internally displaced UNHCR protects or assists. Palestine refugees registered with UNRWA are kept apart. The newest
// year is mid-year until UNHCR publishes its end-year figures, and the lens says so.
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
import { DISP_BREAKS, buildDisplacement, dispClass, dispFigure, dispRanked, getDisplacement, setDisplacement, unrwaFigure, type Displacement, type DispMeta, type RawDisplacement } from '../src/data/displacement';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { buildScene, dispFill, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawDisplacement, meta: DispMeta, M: Displacement;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawDisplacement>('displacement/displacement.json');
  meta = read<DispMeta>('displacement/meta.json');
  M = buildDisplacement(raw, meta);
});
afterEach(() => { atlas.reset(); setDisplacement(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, measure: 'fled' | 'hosted' | 'idps' = 'fled') => {
  const s = initialState();
  return { ...s, lens: 'displacement' as const, lang: 'en' as const, ...over, filters: { ...s.filters, dispMeasure: measure } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="dp-state"]')!;
const last = () => raw.years[raw.years.length - 1]!;

describe('the file: UNHCR\'s figures as it publishes them', () => {
  test('consecutive years from 2000, a row per state and count, every figure a count or empty, counts that match', () => {
    expect(raw.years[0]).toBe(2000);
    expect(raw.years.every((y, i) => i === 0 || y === raw.years[i - 1]! + 1)).toBe(true);
    expect(raw.iso.length).toBe(meta.counts.states);
    expect(new Set(raw.iso).size).toBe(raw.iso.length);
    for (const m of ['fled', 'hosted', 'idps'] as const) {
      expect(raw[m]).toHaveLength(raw.iso.length);
      for (const row of raw[m]) { expect(row).toHaveLength(raw.years.length); for (const x of row) if (x !== null && !(x >= 0)) throw new Error(`bad ${m} ${x}`); }
      expect(raw[m].filter((row) => row[row.length - 1] != null).length).toBe(meta.counts.withLastYear[m]);
    }
    expect(raw.midYear === null || raw.midYear === last()).toBe(true);
  });

  test('the licence and credit are UNHCR\'s, the dataset is recorded in both languages, and nothing is in the first load', () => {
    expect(meta.source.license).toBe('CC BY 4.0');
    expect(meta.source.credit).toMatch(/UNHCR/);
    expect(meta.source.licenseUrl).toBe('https://www.unhcr.org/terms-use-datasets');
    const d = db.datasetById.get('unhcr-displacement')!;
    expect(d.license).toBe('CC BY 4.0');
    expect(JSON.stringify(d)).toMatch(/UNRWA/);
    expect(JSON.stringify(d)).toMatch(/الأونروا/);
    expect(Object.values(FILES).some((f) => f.includes('displacement/'))).toBe(false);
  });

  test('UNRWA\'s refugees are kept apart: never in the three counts, given for the places they live, summed for Palestine', () => {
    expect(Object.keys(raw.unrwa).sort()).toEqual(expect.arrayContaining(['JOR', 'LBN', 'PSE', 'SYR']));
    const j = raw.years.length - 1, jor = M.byIso.get('JOR')!;
    expect(unrwaFigure(M, 'JOR', 'hosted', null)!.v).toBe(raw.unrwa.JOR![j]);
    // Jordan's hosted count is UNHCR's alone: far under the UNRWA figure it would reach if the two were added
    expect(jor.v.hosted[j]!).toBeLessThan(raw.unrwa.JOR![j]!);
    const sum = Object.values(raw.unrwa).reduce((a, r) => a + (r[j] ?? 0), 0);
    expect(unrwaFigure(M, 'PSE', 'fled', null)!.v).toBe(sum);
    expect(unrwaFigure(M, 'JOR', 'fled', null)).toBeNull();
    expect(unrwaFigure(M, 'PSE', 'idps', null)).toBeNull();
  });

  test('routes are the newest year\'s, five at most each way, largest first, never a state to itself', () => {
    expect(raw.routes.year).toBe(last());
    for (const dir of ['out', 'in'] as const) for (const [iso, list] of Object.entries(raw.routes[dir])) {
      expect(list.length).toBeLessThanOrEqual(5);
      list.forEach(([o, v], i) => { expect(o).not.toBe(iso); if (i) expect(v).toBeLessThanOrEqual(list[i - 1]![1]); });
    }
  });

  test('the classes: under the first bound is class 0, each bound opens the next; a missing year is never filled', () => {
    expect(dispClass(0)).toBe(0);
    DISP_BREAKS.forEach((b, i) => { expect(dispClass(b - 1)).toBe(i); expect(dispClass(b)).toBe(i + 1); });
    expect(dispFigure(M, M.byIso.get('SYR'), 'fled', 1990)).toBeNull();
    expect(dispFigure(M, undefined, 'fled', null)).toBeNull();
  });
});

describe('the lens in the atlas', () => {
  test('before the minerals, sanctions, violence and food lenses, in People and identity, base only, no number key, a question, and UNHCR on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).slice(-9)).toEqual(['displacement', 'minerals', 'sanctions', 'violence', 'food', 'aid', 'peace', 'disasters', 'petro']);
    expect(lensKey('displacement')).toBeUndefined();
    expect(BASE_ONLY).toContain('displacement');
    expect(RAIL_GROUPS.find((g) => g.id === 'people')!.items.map((it) => it.id)).toContain('displacement');
    expect(LENS_ASK.displacement.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/UNHCR.*CC BY 4\.0/);
  });

  test('the link keeps the count shown', () => {
    const S = lens({}, 'hosted');
    expect(hashToken(S, db)).toContain('dispMeasure=hosted');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.dispMeasure).toBe('hosted');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with someone counted is filled by its class', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setDisplacement(M);
    const P = pal();
    for (const m of ['fled', 'hosted', 'idps'] as const) {
      const sc = buildScene(db, lens({}, m), P);
      const want = dispRanked(M, m, null).filter((x) => db.countries.has(x.s.iso3));
      expect(sc.fill.size, m).toBe(want.length);
      for (const { s, f } of want) expect(sc.fill.get(s.iso3)).toBe(dispFill(P, dispClass(f.v)));
    }
  });

  test('with the year on, that year\'s figures colour the map; outside the series nothing does', () => {
    setDisplacement(M);
    const sc = buildScene(db, lens({ year: 2010, yearFilter: true }), pal());
    expect(sc.fill.size).toBe(dispRanked(M, 'fled', 2010).filter((x) => db.countries.has(x.s.iso3)).length);
    expect(sc.fill.has('SYR')).toBe(true);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), pal()).fill.size).toBe(0);
  });

  test('pointing at a state gives its figure with the year (mid-year when it is), its largest routes, and UNRWA apart', () => {
    setDisplacement(M);
    const f = dispFigure(M, M.byIso.get('SDN'), 'fled', null)!;
    const y = M.midYear === f.year ? tr('en', 'map.dp.mid', { y: f.year }) : String(f.year);
    const tip = tipFor({ kind: 'country', id: 'SDN' }, db, lens());
    expect(tip).toContain(tr('en', 'map.dp.tip.fled', { v: fmtNum(f.v, 'en'), y }));
    expect(tip).toContain('Most live in:');
    expect(tipFor({ kind: 'country', id: 'JOR' }, db, lens({}, 'hosted'))).toContain('Palestine refugees with UNRWA');
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card then shows the scope first, the three counts and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens(), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['displacement/displacement.json', 'displacement/meta.json']);
    expect(getDisplacement()!.states.length).toBe(raw.iso.length);
    const text = card().textContent!;
    expect(text.indexOf('الأونروا')).toBeGreaterThan(-1);
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.dp.scope'));
    expect([...card().querySelectorAll('[data-key="dispMeasure"]')].map((b) => b.textContent)).toEqual(['فرّوا منها', 'تستضيفهم', 'نازحون داخلها']);
    expect(card().querySelector('[data-k="dp-source"]')!.textContent).toContain('CC BY 4.0');
    act(() => { (card().querySelector('[data-val="idps"]') as HTMLElement).click(); });
    expect(atlas.get().filters.dispMeasure).toBe('idps');
  });

  test('a selected state shows its figure and its five largest routes', () => {
    setDisplacement(M);
    atlas.set(lens());
    act(() => { atlas.select('country', 'SDN'); });
    withDb(<Legend />);
    const routes = card().querySelectorAll('[data-k="dp-routes"] li');
    expect(routes.length).toBe(Math.min(5, raw.routes.out.SDN!.length));
  });

  test('the state\'s file asks before loading, then gives the three counts, the routes and the source', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'SYR'); });
    withDb(<Dossier />);
    expect(document.querySelector('[data-act="displacement-load"]')).not.toBeNull();
    act(() => { setDisplacement(M); });
    await waitFor(() => expect(document.querySelector('[data-k="dp-fled"]')).not.toBeNull());
    const f = dispFigure(M, M.byIso.get('SYR'), 'fled', null)!;
    expect(document.querySelector('[data-k="dp-fled"]')!.textContent).toBe(fmtNum(f.v, 'en'));
    expect(document.body.textContent).toContain(tr('en', 'dz.dp.vsAbove'));
    act(() => { (document.querySelector('[data-act="displacement-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('displacement');
  });
});
