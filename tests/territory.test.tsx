// Phase E batch 2: the "Armed conflicts over territory" lens, from two UCDP datasets (CC BY 4.0), loaded on demand:
// the conflict-years of intrastate conflicts over territory (1946 onwards) and the places of their fighting events
// (1989 onwards). It follows the shared year. It is not a list of separatist movements, and the card says so.
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { KINDS, LENSES, lensKey } from '../src/config';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import type { DB } from '../src/data/types';
import { UCDP_INTENSITY_SHORT, buildUcdp, getUcdp, setUcdp, ucdpActive, ucdpEvents, ucdpPeriods, ucdpPoints, ucdpSize, ucdpTerr, ucdpYear, type Ucdp, type UcdpFile, type UcdpPointsFile } from '../src/data/ucdp';
import { Dossier } from '../src/features/dossier';
import { crossLens } from '../src/features/dossier/crosslens';
import { Legend } from '../src/features/map/Legend';
import { UCDP_R, buildScene, tipFor, ucdpFill, ucdpPointColor } from '../src/features/map/engine/scene';
import { BASE_ONLY, OVERLAY_BY_ID } from '../src/features/map/overlays';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { esc } from '../src/ui/dom';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

let db: DB, file: UcdpFile, pts: UcdpPointsFile, U: Ucdp, LAST: number, P0: number;
beforeAll(() => {
  db = build(readRaw());
  file = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ucdp/territory.json'), 'utf8')) as UcdpFile;
  pts = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ucdp/territory-points.json'), 'utf8')) as UcdpPointsFile;
  U = buildUcdp(file, pts);
  LAST = U.meta.range[1]; P0 = U.meta.pointsRange[0];
});
afterEach(() => { atlas.reset(); setUcdp(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const en = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}) => ({ ...initialState(), lens: 'territory' as const, lang: 'en' as const, ...over });
const at = (year: number) => lens({ year, yearFilter: true });
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="tr-state"]')!;
const serve = () => {
  const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('points') ? pts : file) } as Response));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('the files: UCDP\'s rows and nothing else', () => {
  test('every conflict has a state the atlas knows, an Arabic territory name, ordered years with a level, a type and a side', () => {
    expect(file.conflicts.length).toBe(file.meta.counts.conflicts);
    expect(file.meta.source.license).toBe('CC BY 4.0');
    expect(file.meta.source.url).toBe('https://ucdp.uu.se/downloads/');
    expect(file.meta.source.citations.length).toBeGreaterThanOrEqual(3);
    let years = 0;
    for (const c of file.conflicts) {
      expect(db.countries.has(c.iso), c.id).toBe(true);
      expect(file.meta.terr[c.terr], c.terr).toMatch(/[؀-ۿ]/);
      expect(c.terr).toBe(c.terr.trim());
      expect(c.a).toMatch(/^Government of /);
      c.years.forEach(([y, lvl, type, side], i) => {
        years++;
        expect(y).toBeGreaterThanOrEqual(file.meta.range[0]);
        expect(y).toBeLessThanOrEqual(file.meta.range[1]);
        if (i) expect(y).toBeGreaterThan(c.years[i - 1]![0]);
        expect([1, 2]).toContain(lvl);
        expect([3, 4]).toContain(type);
        expect(c.sides[side]).toBeTruthy();
      });
    }
    expect(years).toBe(file.meta.counts.conflictYears);
    expect(file.meta.range[0]).toBe(1946);
    expect(P0).toBe(1989);
  });

  test('points exist only for listed conflict-years from 1989, and their events add up to the counts the file states', () => {
    let points = 0, drawn = 0, coarse = 0;
    for (const [id, ys] of Object.entries(pts.points)) {
      const c = U.byId.get(id)!;
      expect(c, id).toBeTruthy();
      for (const [y, flat] of Object.entries(ys)) {
        expect(c.byYear.has(+y), `${id}:${y}`).toBe(true);
        expect(+y).toBeGreaterThanOrEqual(P0);
        expect(flat.length % 4).toBe(0);
        for (const p of ucdpPoints(U, id, +y)) { points++; drawn += p.n; expect(Math.abs(p.lat)).toBeLessThanOrEqual(90); expect(p.n).toBeGreaterThan(0); }
      }
    }
    for (const ys of Object.values(pts.coarse)) for (const n of Object.values(ys)) coarse += n;
    expect(points).toBe(file.meta.counts.points);
    expect(drawn).toBe(file.meta.counts.eventsDrawn);
    expect(coarse).toBe(file.meta.counts.eventsCoarse);
    expect(drawn + coarse).toBe(file.meta.counts.events);
  });

  test('they are not part of the first load, and the dataset is registered with its licence and what it is not', () => {
    expect(Object.values(FILES).some((f) => f.includes('ucdp'))).toBe(false);
    const d = db.datasetById.get('ucdp-territory')!;
    expect(d).toBeTruthy();
    expect(JSON.stringify(d)).toContain('CC BY 4.0');
    expect(JSON.stringify(d)).toContain('not a list of separatist movements');
    expect(sourcesFor(db, lens()).join(' | ')).toMatch(/UCDP|Uppsala/);
  });

  test('the model: the year shown, the active conflicts with wars first, periods of consecutive years, size classes', () => {
    expect(ucdpYear(U, { year: 1980, yearFilter: false })).toBe(LAST);
    expect(ucdpYear(U, { year: 1980, yearFilter: true })).toBe(1980);
    expect(ucdpYear(U, { year: 1900, yearFilter: true })).toBe(1946);
    expect(ucdpYear(U, { year: 2090, yearFilter: true })).toBe(LAST);
    const a = ucdpActive(U, LAST);
    expect(a.length).toBe(file.conflicts.filter((c) => c.years.some((y) => y[0] === LAST)).length);
    expect(a.map((c) => c.byYear.get(LAST)![1])).toEqual([...a.map((c) => c.byYear.get(LAST)![1])].sort((x, y) => y - x));
    for (const c of U.conflicts) {
      const ps = ucdpPeriods(c);
      expect(ps.reduce((n, p) => n + (p.to - p.from + 1), 0)).toBe(c.years.length);
      expect(ps[0]!.from).toBe(c.first);
      expect(ps[ps.length - 1]!.to).toBe(c.last);
    }
    expect([1, 4, 5, 19, 20, 99, 100, 5000].map(ucdpSize)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(UCDP_R).toHaveLength(4);
  });
});

describe('the lens in the atlas', () => {
  test('it follows the fifteen lenses before it, without a number key, in Conflict and security, with a layer of its own and a new record kind', () => {
    expect(LENSES.map((l) => l.id as string).indexOf('territory')).toBe(15);
    expect(lensKey('territory')).toBeUndefined();
    expect(BASE_ONLY).not.toContain('territory');
    expect(OVERLAY_BY_ID.territory).toMatchObject({ lens: 'territory', form: 'points', dated: true, interactive: true });
    expect(KINDS).toContain('ucdp');
    const g = RAIL_GROUPS.find((x) => x.id === 'conflict')!;
    expect(g.items.some((it) => it.kind === 'lens' && it.id === 'territory')).toBe(true);
    expect(RAIL_GROUPS.flatMap((x) => x.items).filter((it) => it.kind === 'soon').map((it) => it.id)).toEqual([]);
    const L = LENSES.find((l) => l.id === 'territory')!;
    // the name says what the data is: armed conflicts over territory, not "separatist movements"
    expect(L.en).toBe('Armed conflicts over territory');
    expect(L.ar).toBe('النزاعات المسلحة على الأرض');
    expect(LENS_ASK.territory.ar).toMatch(/[؀-ۿ]/);
  });

  test('links: the lens, and a conflict that brings the lens with it', () => {
    expect(hashToken(lens(), db)).toBe('lens-territory');
    expect(parseHash('lens-territory', db)?.patch?.lens).toBe('territory');
    const id = U.conflicts[0]!.id;
    expect(parseHash(`ucdp-${id}`, db)?.patch).toMatchObject({ lens: 'territory', selection: { kind: 'ucdp', id } });
    setUcdp(U);
    expect(hashToken(lens({ selection: { kind: 'ucdp', id } }), db)).toBe(`ucdp-${id}`);
    expect(db.exists('ucdp', id)).toBe(true);
    expect(db.exists('ucdp', 'nope')).toBe(false);
    expect(db.nameOf('ucdp', id, 'ar')).toContain(U.meta.terr[U.conflicts[0]!.terr]);
    expect(db.countriesOf('ucdp', id)).toEqual([U.conflicts[0]!.iso]);
  });

  test('before the data loads nothing is drawn and no number is shown', () => {
    const sc = buildScene(db, lens(), pal());
    expect(sc.fill.size).toBe(0);
    expect(sc.points).toEqual([]);
    expect(tipFor({ kind: 'country', id: 'IND' }, db, lens())).toContain(esc(en('map.tr.loading')));
  });

  test('with no year chosen the last year is drawn: states by the highest level, a dot per place of events', () => {
    setUcdp(U);
    const P = pal(), sc = buildScene(db, lens(), P), active = ucdpActive(U, LAST);
    const level = new Map<string, number>();
    for (const c of active) level.set(c.iso, Math.max(level.get(c.iso) ?? 0, c.byYear.get(LAST)![1]));
    expect(sc.fill.size).toBe(level.size);
    for (const [iso, lvl] of level) expect(sc.fill.get(iso), iso).toBe(ucdpFill(P, lvl));
    expect(sc.points.length).toBe(active.reduce((n, c) => n + ucdpPoints(U, c.id, LAST).length, 0));
    expect(sc.points.length).toBeGreaterThan(0);
    for (const p of sc.points) { expect(p.kind).toBe('ucdp'); expect(p.dot).toBe(true); expect(p.color).toBe(ucdpPointColor(P)); expect(UCDP_R).toContain(p.r); }
    expect(sc.markers).toEqual([]);
  });

  test('it follows the year: 1995 draws 1995\'s conflicts and places; 1970 has conflicts but no points (events begin in 1989)', () => {
    setUcdp(U);
    const P = pal();
    const s95 = buildScene(db, at(1995), P), a95 = ucdpActive(U, 1995);
    expect(new Set(s95.points.map((p) => p.id))).toEqual(new Set(a95.filter((c) => ucdpPoints(U, c.id, 1995).length).map((c) => c.id)));
    expect(s95.points.length).not.toBe(buildScene(db, lens(), P).points.length);
    const s70 = buildScene(db, at(1970), P), a70 = ucdpActive(U, 1970);
    expect(a70.length).toBeGreaterThan(0);
    expect(s70.fill.size).toBe(new Set(a70.map((c) => c.iso)).size);
    expect(s70.points).toEqual([]);
  });

  test('a selected conflict keeps its places lit; the pointer names the territory, the sides, the year\'s level and events', () => {
    setUcdp(U);
    const c = ucdpActive(U, LAST).find((x) => ucdpPoints(U, x.id, LAST).length)!;
    const sc = buildScene(db, lens({ selection: { kind: 'ucdp', id: c.id } }), pal());
    expect(sc.focus).toEqual({ id: c.id });
    const tip = tipFor({ kind: 'ucdp', id: c.id }, db, lens());
    expect(tip).toContain(esc(c.terr));
    expect(tip).toContain(esc(c.a));
    expect(tip).toContain(esc(en('map.tr.tipYear', { y: LAST, level: UCDP_INTENSITY_SHORT[c.byYear.get(LAST)![1]]!.en })));
    const ev = ucdpEvents(U, c.id, LAST);
    expect(tip).toContain(esc(en('map.tr.tipEvents', { n: fmtNum(ev.drawn + ev.coarse, 'en'), y: LAST })));
    // a state's line counts its conflicts of the year
    const mine = ucdpActive(U, LAST).filter((x) => x.iso === c.iso);
    expect(tipFor({ kind: 'country', id: c.iso }, db, lens())).toContain(fmtNum(mine.length, 'en'));
  });

  test('as a layer over another lens it adds the places only: the base lens keeps the fills', () => {
    setUcdp(U);
    const s = initialState();
    const base = { ...s, lens: 'religion' as const }, over = { ...base, layers: { ...s.layers, territory: true } };
    const P = pal(), a = buildScene(db, base, P), b = buildScene(db, over, P);
    expect([...b.fill]).toEqual([...a.fill]);
    expect(b.points.filter((p) => p.kind === 'ucdp').length).toBe(buildScene(db, lens(), P).points.length);
    expect(a.points.filter((p) => p.kind === 'ucdp')).toEqual([]);
    expect(hashToken(over, db)).toBe('lens-religion?ly=territory');
  });
});

describe('the card', () => {
  test('it fetches the two files once when the lens opens, and a failure offers "try again" with no figure', async () => {
    const fetchMock = serve();
    atlas.set(lens());
    withDb(<Legend />);
    expect(card().dataset.state).toBe('loading');
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['ucdp/territory-points.json', 'ucdp/territory.json']);
    expect(getUcdp()!.conflicts.length).toBe(file.conflicts.length);
  });

  test('a failed fetch says so', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: false, status: 503 } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set(lens());
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('failed'));
    expect(card().textContent).toContain(en('map.tr.failed'));
    const n = fetchMock.mock.calls.length;
    act(() => { q('[data-act="tr-retry"]')[0]!.click(); });
    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(n));
  });

  test.each(['en', 'ar'] as const)('(%s) the year, the levels, the conflicts as rows, what the lens is not, the source and the licence', (lang) => {
    setUcdp(U);
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    const active = ucdpActive(U, LAST);
    expect(card().dataset.year).toBe(String(LAST));
    expect(q('[data-k="tr-list"] .lc-terr-row').map((x) => x.dataset.ucdp)).toEqual(active.map((c) => c.id));
    expect(q('[data-k="tr-list"] .lc-terr-row')[0]!.textContent).toContain(ucdpTerr(U, active[0]!, lang));
    const text = card().textContent!;
    expect(text).toContain(tr(lang, 'map.tr.scope'));
    expect(text).toContain(tr(lang, 'map.tr.last', { y: LAST }));
    expect(text).toContain(tr(lang, 'map.tr.list', { y: LAST, n: fmtNum(active.length, lang) }));
    const drawn = active.reduce((n, c) => n + ucdpEvents(U, c.id, LAST).drawn, 0);
    expect(text).toContain(tr(lang, 'map.tr.events', { n: fmtNum(drawn, lang), y: LAST }));
    expect(q('[data-k="tr-source"] a').map((a) => a.getAttribute('href'))).toEqual([file.meta.source.url, file.meta.source.licenseUrl]);
    // a year before the events begin: the card says there are no points
    act(() => { atlas.set({ year: 1970, yearFilter: true }); });
    expect(card().dataset.year).toBe('1970');
    expect(q('[data-k="tr-early"]')[0]!.textContent).toBe(tr(lang, 'map.tr.early', { y: P0 }));
    expect(q('[data-k="tr-events"]')).toHaveLength(0);
    // a year past the data: the last year is shown and the card says so
    act(() => { atlas.set({ year: LAST + 1, yearFilter: true }); });
    expect(q('[data-k="tr-apart"]')[0]!.textContent).toBe(tr(lang, 'map.tr.after', { y: LAST }));
  });

  test('the wording never calls the records separatist movements, except to say the lens is not a list of them', () => {
    for (const lang of ['ar', 'en'] as const) {
      for (const key of ['map.tr.def', 'map.tr.state', 'map.tr.points', 'map.tr.names', 'map.tr.key', 'map.tr.list', 'dz.tr.what', 'dz.tr.notAtlas']) {
        expect(tr(lang, key, { y: 1, n: 1 }), key).not.toMatch(/separatist movement|الحركات الانفصالية/i);
      }
      expect(tr(lang, 'map.tr.scope')).toMatch(lang === 'ar' ? /ليست هذه قائمة بالحركات الانفصالية/ : /not a list of separatist movements/);
    }
  });

  test('a row opens the conflict\'s file', () => {
    setUcdp(U);
    atlas.set(lens());
    withDb(<Legend />);
    const row = q('[data-k="tr-list"] .lc-terr-row')[0]!;
    act(() => { row.click(); });
    expect(atlas.get().selection).toEqual({ kind: 'ucdp', id: row.dataset.ucdp });
    expect(q('[data-k="tr-list"] .lc-terr-row')[0]).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('the conflict\'s file and the reading panel', () => {
  const panel = () => document.getElementById('dossier')!;

  test.each(['en', 'ar'] as const)('(%s) the territory, the state, the sides as written, the year\'s level and events, the periods and the source', (lang) => {
    setUcdp(U);
    const c = ucdpActive(U, LAST).find((x) => ucdpPoints(U, x.id, LAST).length)!;
    atlas.set({ ...lens(), lang });
    withDb(<Dossier />);
    act(() => { atlas.select('ucdp', c.id, { fly: false }); });
    const text = panel().textContent!;
    expect(text).toContain(ucdpTerr(U, c, lang));
    expect(text).toContain(c.a);
    expect(text).toContain(tr(lang, 'dz.tr.what'));
    expect(text).toContain(tr(lang, 'dz.tr.notAtlas'));
    expect(text).toContain(file.meta.source.citations[0]);
    const ev = ucdpEvents(U, c.id, LAST);
    expect(text).toContain(fmtNum(ev.drawn + ev.coarse, lang));
    expect(panel().querySelectorAll('[data-act="ucdp-period"]')).toHaveLength(ucdpPeriods(c).length);
    expect(panel().querySelector('[data-k="tr-badge"]')!.textContent).toContain(String(LAST));
  });

  test('a period\'s button moves the atlas to that period; a year the conflict is not listed in says so with no figure', () => {
    setUcdp(U);
    const c = U.conflicts.find((x) => ucdpPeriods(x).length > 1 && x.first < 1989)!;
    atlas.set(lens());
    withDb(<Dossier />);
    act(() => { atlas.select('ucdp', c.id, { fly: false }); });
    fireEvent.click(panel().querySelector('[data-act="ucdp-period"]')!);
    const p = ucdpPeriods(c)[0]!;
    expect(atlas.get().yearFilter).toBe(true);
    expect(atlas.get().year).toBeGreaterThanOrEqual(p.from);
    expect(atlas.get().year).toBeLessThanOrEqual(p.to);
    const idle = Array.from({ length: LAST - c.first }, (_, i) => c.first + i).find((y) => !c.byYear.has(y))!;
    act(() => { atlas.set({ year: idle, yearFilter: true }); });
    expect(panel().textContent).toContain(en('dz.tr.idleLong', { y: idle }));
    expect(panel().querySelector('[data-k="tr-badge"]')!.textContent).toBe(en('dz.tr.idle', { y: idle }));
  });

  test('"Across lenses": not loaded until the data is in memory; then a state lists its conflicts of the year', () => {
    const c = ucdpActive(U, LAST)[0]!, sel = { kind: 'country' as const, id: c.iso }, clock = { on: false, year: LAST };
    const sec = (loaded: Parameters<typeof crossLens>[3]) => crossLens(db, sel, clock, loaded).sections.find((s) => s.lens === 'territory')!;
    expect(sec({}).data).toBe('unloaded');
    const got = sec({ ucdp: U });
    const mine = ucdpActive(U, LAST).filter((x) => x.iso === c.iso).map((x) => x.id);
    expect(got.items.map((i) => (i.t === 'rec' ? i.id : '')).sort()).toEqual([...mine].sort());
    expect(got.items.every((i) => i.t === 'rec' && i.kind === 'ucdp' && i.tier === 'linked')).toBe(true);
  });
});
