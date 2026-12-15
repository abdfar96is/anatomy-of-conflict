// The Natural disasters lens: the events GDACS rated Orange or Red (United Nations and European Commission; CC BY 4.0),
// loaded on demand. The states GDACS lists as affected are coloured; point-like events get a point.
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
import { DIS_TYPES, buildDisasters, getDisasters, setDisasters, type DisMeta, type DisType, type Disasters, type RawDisasters } from '../src/data/disasters';
import { DIS_BREAKS, DIS_POINT_TYPES, disClass, disCounts, disEvents, disFill, disLine, disOf, disPointColor, disRanked, disSize, disYears } from '../src/features/disasters/model';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { buildScene, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/disasters/strings';
import { fmtDate, fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawDisasters, meta: DisMeta, M: Disasters;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawDisasters>('disasters/disasters.json');
  meta = read<DisMeta>('disasters/meta.json');
  M = buildDisasters(raw, meta);
});
afterEach(() => { atlas.reset(); setDisasters(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, type: DisType = 'all') => {
  const s = initialState();
  return { ...s, lens: 'disasters' as const, lang: 'en' as const, ...over, filters: { ...s.filters, disType: type } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="dx-state"]')!;
const TYPES = ['EQ', 'TC', 'FL', 'VO', 'DR', 'WF'];
// a small file: a Red earthquake in Japan, a named Red cyclone over Japan and the Philippines, an Orange flood in
// India, and an Orange drought over India and Pakistan that began before the window
const toy = (): Disasters => buildDisasters({ since: '2025-12-01', first: 2024, types: TYPES, units: { EQ: 'M', TC: 'km/h', DR: 'km2', WF: 'ha' }, events: [
  [0, 2, '2026-10-02', '2026-10-02', [139.7, 35.7], '', ['JPN'], 7.1],
  [1, 2, '2026-09-10', '2026-09-14', [130, 25], 'HANA-26', ['JPN', 'PHL'], 210],
  [2, 1, '2026-07-01', '2026-07-09', [78, 22], '', ['IND'], 0],
  [4, 1, '2024-05-01', '2026-11-30', [72, 28], 'South Asia-2024', ['IND', 'PAK'], 500000],
], states: {
  JPN: [[2025, [1, 0, 0, 0, 0, 0]], [2026, [1, 1, 0, 0, 0, 0]]],
  PHL: [[2026, [0, 1, 0, 0, 0, 0]]],
  IND: [[2024, [0, 0, 0, 0, 1, 0]], [2026, [0, 0, 1, 0, 0, 0]]],
  PAK: [[2024, [0, 0, 0, 0, 1, 0]]],
}, world: [[2024, [0, 0, 0, 0, 1, 0]], [2025, [1, 0, 0, 0, 0, 0]], [2026, [1, 1, 1, 0, 0, 0]]] }, { ...meta, counts: { events: 4, red: 2, states: 4, all: 5 } });

describe('the file: GDACS\'s Orange and Red alerts', () => {
  test('known shape: the six kinds, events newest first inside the window with states, yearly rows within the world\'s, counts that match', () => {
    expect(raw.since).toMatch(/^\d{4}-\d{2}-01$/);
    expect([...raw.types].sort()).toEqual([...TYPES].sort());
    const touched = new Set<string>();
    raw.events.forEach((e, i) => {
      expect(e).toHaveLength(8);
      expect(raw.types[e[0]], String(i)).toBeDefined();
      expect([1, 2]).toContain(e[1]);
      expect(e[3] >= e[2] && e[3] >= raw.since, String(i)).toBe(true);
      expect(e[6].length, String(i)).toBeGreaterThan(0);
      if (i) expect(e[2] <= raw.events[i - 1]![2]).toBe(true);
      for (const iso of e[6]) { expect(iso).toMatch(/^[A-Z]{3}$/); touched.add(iso); }
    });
    const world = new Map(raw.world);
    for (const rows of Object.values(raw.states)) for (const [y, n] of rows) n.forEach((v, j) => expect(v).toBeLessThanOrEqual(world.get(y)![j]!));
    const all = raw.world.reduce((a, r) => a + r[1].reduce((x, y) => x + y, 0), 0);
    expect([raw.events.length, raw.events.filter((e) => e[1] === 2).length, touched.size, all]).toEqual([meta.counts.events, meta.counts.red, meta.counts.states, meta.counts.all]);
    expect(raw.events.length).toBeGreaterThanOrEqual(20);
    expect(meta.source.license).toBe('CC BY 4.0');
    expect(meta.source.credit).toContain('GDACS');
  });
  test('not part of the first load, and its dataset is recorded', () => {
    expect(Object.values(FILES).join(' ')).not.toContain('disasters/');
    expect(db.datasetById.get('gdacs-alerts')).toBeDefined();
  });
});

describe('reading the events', () => {
  test('a state\'s events are those that list it, of the kind shown; an event counts for every state it lists', () => {
    expect(disOf(toy(), 'JPN', 'all')).toHaveLength(2);
    expect(disOf(toy(), 'JPN', 'EQ')).toHaveLength(1);
    expect(disOf(toy(), 'FRA', 'all')).toHaveLength(0);
    expect(disEvents(toy(), 'DR')).toHaveLength(1);
    expect(Object.fromEntries(disCounts(toy(), 'all'))).toEqual({ JPN: { n: 2, red: 2 }, PHL: { n: 1, red: 1 }, IND: { n: 2, red: 0 }, PAK: { n: 1, red: 0 } });
  });
  test('the most events first, then the most Red, then the code', () => {
    expect(disRanked(toy(), 'all').map((x) => x.iso3)).toEqual(['JPN', 'IND', 'PHL', 'PAK']);
    expect(disRanked(toy(), 'TC').map((x) => x.iso3)).toEqual(['JPN', 'PHL']);
  });
  test('the classes cut at the breaks, and a year without an event is zero', () => {
    expect([1, 2, 3, 4, 5, 7, 8, 20].map(disClass)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]);
    expect(disClass(DIS_BREAKS[3])).toBe(4);
    expect(disYears(toy(), 'JPN', 'all')).toEqual([[2024, 0], [2025, 1], [2026, 2]]);
    expect(disYears(toy(), 'JPN', 'TC')).toEqual([[2024, 0], [2025, 0], [2026, 1]]);
    expect(disYears(toy(), 'FRA', 'all')).toEqual([[2024, 0], [2025, 0], [2026, 0]]);
  });
  test('an event in a line: its kind, the storm\'s name, the level, the start and the source\'s size where it gives one', () => {
    const T = toy(), d = (s: string) => fmtDate(s, 'en');
    expect(disLine(T, T.events[0]!, 'en')).toBe(`Earthquake · Red alert · ${d('2026-10-02')}${tr('en', 'map.sep')}magnitude 7.1`);
    expect(disLine(T, T.events[1]!, 'en')).toContain('HANA-26');
    expect(disLine(T, T.events[1]!, 'en')).toContain('winds up to 210 km/h');
    expect(disSize(T, T.events[2]!, 'en')).toBe('');
    expect(disLine(T, T.events[2]!, 'ar')).toBe(`فيضان · تنبيه برتقالي · ${fmtDate('2026-07-01', 'ar')}`);
  });
});

describe('the lens in the atlas', () => {
  test('the last lens but the oil and gas production lens, in People and identity after Humanitarian funding, base only, no number key, a question, and GDACS on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).at(-2)).toBe('disasters');
    expect(lensKey('disasters')).toBeUndefined();
    expect(BASE_ONLY).toContain('disasters');
    expect(RAIL_GROUPS.find((g) => g.id === 'people')!.items.map((it) => it.id).slice(-2)).toEqual(['aid', 'disasters']);
    expect(LENS_ASK.disasters.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/GDACS.*CC BY 4\.0/);
  });
  test('the link keeps the kind shown', () => {
    const S = lens({}, 'EQ');
    expect(hashToken(S, db)).toContain('disType=EQ');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.disType).toBe('EQ');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with an event of the kind is filled by its class', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setDisasters(M);
    const P = pal();
    for (const ty of DIS_TYPES) {
      const sc = buildScene(db, lens({}, ty), P), want = disRanked(M, ty).filter((x) => db.countries.has(x.iso3));
      expect(sc.fill.size, ty).toBe(want.length);
      for (const { iso3, f } of want) expect(sc.fill.get(iso3)).toBe(disFill(P, disClass(f.n)));
    }
    expect(buildScene(db, lens(), P).fill.size).toBeGreaterThanOrEqual(30);
  });
  test('an earthquake and a flood get a point in their level\'s colour, Red over Orange; a cyclone and a drought get none', () => {
    setDisasters(toy());
    const P = pal(), pts = buildScene(db, lens(), P).points;
    expect(pts.map((p) => [p.id, p.color])).toEqual([['IND', disPointColor(P, 1)], ['JPN', disPointColor(P, 2)]]);
    expect(pts.every((p) => p.kind === 'country' && p.dot)).toBe(true);
    expect(buildScene(db, lens({}, 'TC'), P).points).toHaveLength(0);
    expect(DIS_POINT_TYPES).toEqual(['EQ', 'FL', 'VO', 'WF']);
  });
  test('the timeline does not move it', () => {
    setDisasters(M);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), pal()).fill.size).toBe(buildScene(db, lens(), pal()).fill.size);
  });
  test('pointing at a state gives its count and its latest events; a state with none says so', () => {
    setDisasters(toy());
    const d = fmtDate('2025-12-01', 'en'), tip = tipFor({ kind: 'country', id: 'JPN' }, db, lens());
    expect(tip).toContain(tr('en', 'map.dx.tip', { d, k: 'disasters', n: '2', r: '2' }));
    expect(tip).toContain('HANA-26');
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, lens())).toContain(tr('en', 'map.dx.tip0', { d, k: 'disasters' }));
    expect(tipFor({ kind: 'country', id: 'JPN' }, db, lens({}, 'FL'))).toContain(tr('en', 'map.dx.tip0', { d, k: 'floods' }));
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card (its own chunk) shows the scope first, the kinds, the total, the latest events and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens(), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['disasters/disasters.json', 'disasters/meta.json']);
    expect(getDisasters()).not.toBeNull();
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.dx.scope', { d: fmtDate(raw.since, 'ar') }));
    expect([...card().querySelectorAll('[data-key="disType"]')].map((b) => b.textContent)).toEqual(['الكل', 'زلزال', 'إعصار مداري', 'فيضان', 'ثوران بركاني', 'جفاف', 'حريق غابات']);
    expect(card().querySelector('[data-k="dx-sum"]')!.textContent).toContain(fmtNum(meta.counts.events, 'ar'));
    expect(card().querySelectorAll('[data-k="dx-latest"] li').length).toBeGreaterThan(0);
    expect(card().textContent).toContain(tr('ar', 'map.dx.left'));
    expect(card().querySelector('[data-k="dx-source"]')!.textContent).toMatch(/GDACS.*CC BY 4\.0/);
    act(() => { (card().querySelector('[data-val="EQ"]') as HTMLElement).click(); });
    expect(atlas.get().filters.disType).toBe('EQ');
  });
  test('the list ranks the states; a selected state shows its events, and one with none says so', async () => {
    setDisasters(toy());
    atlas.set(lens());
    act(() => { atlas.select('country', 'JPN'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect([...card().querySelectorAll<HTMLElement>('[data-k="dx-top"] [data-country]')].map((b) => b.dataset.country)).toEqual(['JPN', 'IND', 'PHL', 'PAK']);
    const d = fmtDate('2025-12-01', 'en'), box = () => card().querySelector('[data-k="dx-in"]')!;
    expect(card().querySelector('[data-k="dx-sum"]')!.textContent).toBe(tr('en', 'map.dx.sum', { d, k: 'disasters', n: '4', r: '2', s: '4' }));
    expect(box().textContent).toContain(tr('en', 'map.dx.in', { name: 'Japan', d, k: 'disasters', n: '2', r: '2' }));
    expect(box().textContent).toContain('magnitude 7.1');
    act(() => { atlas.select('country', 'FRA'); });
    expect(box().textContent).toContain(tr('en', 'map.dx.in0', { name: 'France', d, k: 'disasters' }));
  });
  test('the state\'s file asks before loading, then gives the counts, the events and the kinds, and opens the lens; a state never touched says so', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    const iso = disRanked(M, 'all').find((x) => db.countries.has(x.iso3))!.iso3;
    act(() => { atlas.select('country', iso); });
    withDb(<Dossier />);
    await waitFor(() => expect(document.querySelector('[data-act="disasters-load"]')).not.toBeNull());
    act(() => { setDisasters(M); });
    await waitFor(() => expect(document.querySelector('[data-k="dx-count"]')).not.toBeNull());
    const mine = disOf(M, iso, 'all');
    expect(document.querySelector('[data-k="dx-count"]')!.textContent).toBe(fmtNum(mine.length, 'en'));
    expect(document.querySelector('[data-k="dx-red"]')!.textContent).toBe(fmtNum(mine.filter((e) => e[1] === 2).length, 'en'));
    expect(document.querySelector('[data-k="dx-all"]')!.textContent).toBe(fmtNum(disYears(M, iso, 'all').reduce((a, r) => a + r[1], 0), 'en'));
    expect(document.body.textContent).toContain(disLine(M, mine[0]!, 'en'));
    expect(document.body.textContent).toContain(tr('en', 'map.dx.left'));
    act(() => { (document.querySelector('[data-act="disasters-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('disasters');
    const never = [...db.countries.keys()].find((x) => !M.states[x] && !disOf(M, x, 'all').length)!;
    act(() => { atlas.set({ lens: 'overview' }); atlas.select('country', never); });
    await waitFor(() => expect(document.body.textContent).toContain(tr('en', 'dz.dx.none', { a: M.first })));
  });
});
