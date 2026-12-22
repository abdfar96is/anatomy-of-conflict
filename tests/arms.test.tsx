// Phase E batch 1: the Defense industries lens: SIPRI's Top 100 arms-producing and military services companies for one
// year (curated/arms.json), loaded on demand. SIPRI's fair-use terms allow less than a tenth of a data set, so the
// file holds one year and at most 100 rows. A state's count and sum are worked out in the atlas and labelled so.
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { LENSES, lensKey } from '../src/config';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { ARMS_BREAKS, armsClass, armsCounts, buildArms, getArms, setArms, type Arms, type ArmsFile, type ArmsState } from '../src/data/arms';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { ARMS_SHOWN } from '../src/features/map/DefenseCards';
import { armsFill, buildScene, tipFor } from '../src/features/map/engine/scene';
import { BASE_ONLY, OVERLAYS } from '../src/features/map/overlays';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, LENS_SWATCH, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import { fmtGdp, fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { esc } from '../src/ui/dom';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

// `top` is the list's first state, `some` a state with several companies, `none` a state with no company on the list:
// taken from the file, so a revision of the rows by the publisher does not break the tests.
let db: DB, file: ArmsFile, A: Arms, Y: number, top: ArmsState, some: ArmsState, none: string;
beforeAll(() => {
  db = build(readRaw());
  file = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'curated/arms.json'), 'utf8')) as ArmsFile;
  A = buildArms(file);
  Y = A.meta.year; top = A.states[0]!;
  some = A.states.find((s) => s !== top && s.companies.length >= 2 && s.companies.length <= 8)!;
  none = [...db.countries.keys()].find((iso) => !A.byState.has(iso))!;
});
afterEach(() => { atlas.reset(); setArms(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const en = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}) => ({ ...initialState(), lens: 'arms' as const, lang: 'en' as const, ...over });
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="ar-state"]')!;
const serve = () => {
  const fetchMock = vi.fn((_url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(file) } as Response));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('the file: one year of SIPRI\'s list and nothing more', () => {
  test('a hundred companies ranked 1 to 100 for one year, each with a state the atlas knows or the source\'s multi-state label', () => {
    expect(file.year).toBeGreaterThanOrEqual(2025);
    expect(file.companies).toHaveLength(100);
    expect(file.companies.map((c) => c.rank).sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    for (const c of file.companies) {
      if (c.iso) expect(db.countries.has(c.iso), c.name).toBe(true);
      else expect(c.country).toBe(file.multi.en);
      expect(c.arms).toBeGreaterThan(0);
      if (c.total != null) expect(c.total).toBeGreaterThanOrEqual(c.arms);
      // one year only: a row carries no second year's figure (SIPRI's fair-use limit)
      expect(Object.keys(c).filter((k) => !['rank', 'name', 'country', 'iso', 'arms', 'total', 'notes'].includes(k))).toEqual([]);
      for (const n of c.notes ?? []) expect(file.notes[n]?.ar, `${c.name} note ${n}`).toMatch(/[؀-ۿ]/);
    }
    // The rows' own values are not pinned here: SIPRI revises them through the year and the monthly refresh rewrites
    // them (scripts/build-arms.py --refresh). What must hold is the shape, the single year and the footnotes' texts.
    for (const [n, note] of Object.entries(file.notes)) { expect(note.src, n).toBeTruthy(); expect(note.en, n).toBeTruthy(); }
    expect(file.sourceLine).toMatch(/^Source: SIPRI Arms Industry Database/);
    expect(file.companies.some((c) => !c.iso)).toBe(true);
    expect(file.url).toBe('https://www.sipri.org/databases/armsindustry');
    expect(file.termsUrl).toBe('https://www.sipri.org/about/terms-and-conditions');
  });

  test('it is not part of the first load, and its dataset is registered with SIPRI\'s terms', () => {
    expect(Object.values(FILES).some((f) => f.includes('arms'))).toBe(false);
    const d = db.datasetById.get('sipri-top100')!;
    expect(d).toBeTruthy();
    expect(JSON.stringify(d)).toContain('10 per cent');
    expect(sourcesFor(db, lens()).join(' | ')).toContain('SIPRI');
  });

  test('the model: states by the sum of their companies\' arms revenues, the multi-state companies apart', () => {
    const isos = new Set(file.companies.flatMap((c) => (c.iso ? [c.iso] : [])));
    expect(A.states).toHaveLength(isos.size);
    expect(A.states.map((s) => s.arms)).toEqual([...A.states.map((s) => s.arms)].sort((a, b) => b - a));
    for (const s of A.states) {
      expect(s.companies).toEqual(A.companies.filter((c) => c.iso === s.iso));
      expect(s.arms).toBe(s.companies.reduce((n, c) => n + c.arms, 0));
    }
    expect(A.companies.map((c) => c.rank)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(A.multi).toEqual(A.companies.filter((c) => !c.iso));
    expect(A.total).toBe(file.companies.reduce((n, c) => n + c.arms, 0));
    expect(A.states.reduce((n, s) => n + s.arms, 0) + A.multi.reduce((n, c) => n + c.arms, 0)).toBe(A.total);
    expect([0, 4999, 5000, 60000, 100000].map(armsClass)).toEqual([0, 0, 1, 3, 4]);
    expect(armsCounts(A)).toHaveLength(ARMS_BREAKS.length + 1);
    expect(armsCounts(A).reduce((a, n) => a + n, 0)).toBe(A.states.length);
    // a hand-made list: the model sums and orders whatever the file holds
    const tiny = buildArms({ ...file, companies: [
      { rank: 2, name: 'B', country: 'X', iso: 'FRA', arms: 10 }, { rank: 1, name: 'A', country: 'Y', iso: 'USA', arms: 30 },
      { rank: 3, name: 'C', country: 'X', iso: 'FRA', arms: 25 }, { rank: 4, name: 'D', country: file.multi.en, arms: 7 },
    ] });
    expect(tiny.states.map((s) => [s.iso, s.arms, s.companies.length])).toEqual([['FRA', 35, 2], ['USA', 30, 1]]);
    expect(tiny.multi.map((c) => c.name)).toEqual(['D']);
    expect(tiny.total).toBe(72);
  });
});

describe('the lens in the atlas', () => {
  test('it is a lens after the older ones, without a number key, in Power and defense, a base only, with a question and a strip', () => {
    const ids = LENSES.map((l) => l.id as string);
    expect(ids.indexOf('arms')).toBe(14);
    expect(lensKey('arms')).toBeUndefined();
    expect(BASE_ONLY).toContain('arms');
    expect(OVERLAYS.some((o) => (o.lens as string) === 'arms')).toBe(false);
    const g = RAIL_GROUPS.find((x) => x.id === 'power')!;
    expect(g.items.some((it) => it.kind === 'lens' && it.id === 'arms')).toBe(true);
    expect(RAIL_GROUPS.flatMap((x) => x.items).filter((it) => it.kind === 'soon').map((it) => it.id)).toEqual([]);
    expect(LENS_ASK.arms.ar).toMatch(/[؀-ۿ]/);
    expect(LENS_SWATCH.arms.length).toBeGreaterThan(0);
    const L = LENSES.find((l) => l.id === 'arms')!;
    expect(L.ar).toBe('الصناعات الدفاعية');
    expect(L.sub.ar).toMatch(/[؀-ۿ]/);
  });

  test('its link is #lens-arms and restores the lens', () => {
    expect(hashToken(lens(), db)).toBe('lens-arms');
    expect(parseHash('lens-arms', db)?.patch?.lens).toBe('arms');
  });

  test('before the list loads nothing is coloured and the tooltip says it is loading: no number is shown', () => {
    const sc = buildScene(db, lens(), pal());
    expect(sc.fill.size).toBe(0);
    expect(sc.points ?? []).toEqual([]);
    expect(tipFor({ kind: 'country', id: 'USA' }, db, lens())).toContain(esc(en('map.ar.loading')));
  });

  test('loaded: the list\'s states are filled by class, no point or line is drawn, and a year on the timeline changes nothing', () => {
    setArms(A);
    const P = pal(), sc = buildScene(db, lens(), P);
    expect(sc.fill.size).toBe(A.states.length);
    for (const s of A.states) expect(sc.fill.get(s.iso), s.iso).toBe(armsFill(P, armsClass(s.arms)));
    expect(sc.fill.has(none)).toBe(false);
    expect(sc.markers).toEqual([]);
    expect(sc.arcs).toEqual([]);
    expect([...buildScene(db, lens({ year: 1980, yearFilter: true }), P).fill]).toEqual([...sc.fill]);
    expect(tipFor({ kind: 'country', id: top.iso }, db, lens())).toContain(esc(en('map.ar.tip', { n: fmtNum(top.companies.length, 'en'), v: fmtGdp(top.arms, 'en'), y: Y })));
    expect(tipFor({ kind: 'country', id: none }, db, lens())).toContain(esc(en('map.ar.none', { y: Y })));
  });
});

describe('the card', () => {
  test('it fetches the list once when the lens opens, and says it is loading until then', async () => {
    const fetchMock = serve();
    atlas.set(lens());
    withDb(<Legend />);
    expect(card().dataset.state).toBe('loading');
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toMatch(/curated\/arms\.json$/);
    expect(getArms()!.companies).toHaveLength(100);
  });

  test('a failed fetch says so, shows no figure, and "try again" asks again', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: false, status: 503 } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set(lens());
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('failed'));
    expect(card().textContent).toContain(en('map.ar.failed'));
    expect(card().textContent).not.toMatch(/\$/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    act(() => { q('[data-act="ar-retry"]')[0]!.click(); });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  test.each(['en', 'ar'] as const)('(%s) the classes with their counts, the states, the first companies, the notes and the source', (lang) => {
    setArms(A);
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    expect(q('.lc-keys li')).toHaveLength(ARMS_BREAKS.length + 2);
    expect(q('[data-k="ar-states"] .lc-hub').map((x) => x.dataset.country)).toEqual(A.states.map((s) => s.iso));
    expect(q('[data-k="ar-companies"] li')).toHaveLength(ARMS_SHOWN);
    expect(q('[data-k="ar-companies"] li')[0]!.textContent).toContain(A.companies[0]!.name);
    const text = card().textContent!;
    expect(text).toContain(tr(lang, 'map.ar.note', { y: Y, w: fmtGdp(A.total, lang) }));
    expect(text).toContain(tr(lang, 'map.ar.computed'));
    expect(text).toContain(tr(lang, 'map.ar.hq'));
    expect(text).toContain(tr(lang, 'map.ar.multi', { n: fmtNum(A.multi.length, lang), v: fmtGdp(A.multi.reduce((n, c) => n + c.arms, 0), lang), list: A.multi.map((c) => c.name).join(tr(lang, 'map.sep')) }));
    // the footnotes of the rows shown are printed in the reader's language
    const letters = [...new Set(A.companies.slice(0, ARMS_SHOWN).flatMap((c) => c.notes ?? []))];
    expect(q('[data-k="ar-notes"] li')).toHaveLength(letters.length);
    for (const n of letters) expect(card().textContent).toContain(file.notes[n]![lang]);
    expect(q('[data-k="ar-source"] a').map((a) => a.getAttribute('href'))).toEqual([file.url, file.termsUrl]);
    expect(q('[data-k="ar-today"]')).toHaveLength(0);
    act(() => { atlas.set({ year: 1980, yearFilter: true }); });
    expect(q('[data-k="ar-today"]')[0]!.textContent).toBe(tr(lang, 'map.ar.today', { y: Y }));
  });

  test('"show all" lists the hundred; a state picked from the list narrows the companies to its own; a state without one says so', () => {
    setArms(A);
    atlas.set(lens());
    withDb(<Legend />);
    act(() => { q('[data-act="ar-all"]')[0]!.click(); });
    expect(q('[data-k="ar-companies"] li')).toHaveLength(100);
    act(() => { q(`[data-k="ar-states"] [data-country="${some.iso}"]`)[0]!.click(); });
    expect(atlas.get().selection).toEqual({ kind: 'country', id: some.iso });
    expect(q('[data-k="ar-companies"] li')).toHaveLength(some.companies.length);
    expect(q(`[data-k="ar-states"] [data-country="${some.iso}"]`)[0]).toHaveAttribute('aria-pressed', 'true');
    expect(card().textContent).toContain(en('map.ar.companiesOf', { name: db.countries.get(some.iso)!.nameEn ?? '' }));
    act(() => { atlas.select('country', none, { fly: false }); });
    expect(q('[data-k="ar-none"]')[0]!.textContent).toBe(en('map.ar.noneOf', { name: db.countries.get(none)!.nameEn ?? '', y: Y }));
  });
});

describe('the country file', () => {
  const panel = () => document.getElementById('dz-panel')!;
  const sec = () => panel().querySelector<HTMLElement>('[data-sec="arms"], #dz-sec-arms, [data-id="arms"]') ?? panel();

  test('nothing is fetched to open a state\'s file: the section offers to load the list and shows no figure', () => {
    const fetchMock = serve();
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('country', top.iso, { fly: false }); });
    expect(panel().querySelector('[data-act="arms-load"]')).toBeTruthy();
    expect(panel().textContent).toContain(en('dz.ar.ask'));
    expect(panel().querySelector('[data-k="dz-arms"]')).toBeNull();
    // the file's own trend lines (data/trends.ts) come by themselves; nothing else is fetched
    expect((fetchMock.mock.calls as unknown[][]).filter((c) => !String(c[0]).includes('trends/trends.json'))).toEqual([]);
  });

  test('the button loads the list: the state\'s companies with rank and revenues, the count and the sum labelled as worked out here', async () => {
    const fetchMock = serve();
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('country', some.iso, { fly: false }); });
    fireEvent.click(panel().querySelector('[data-act="arms-load"]')!);
    await waitFor(() => expect(panel().querySelector('[data-k="dz-arms"]')).toBeTruthy());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const rows = [...panel().querySelectorAll('[data-k="dz-arms"] li')];
    expect(rows).toHaveLength(some.companies.length);
    const first = some.companies[0]!;
    expect(rows[0]!.textContent).toContain(first.name);
    expect(rows[0]!.textContent).toContain(fmtGdp(first.arms, 'en'));
    expect(sec().textContent).toContain(en('dz.ar.note', { y: Y }));
    expect(sec().textContent).toContain(fmtGdp(some.arms, 'en'));
    expect(panel().querySelector('[data-k="dz-arms-src"] a')!.getAttribute('href')).toBe(file.url);
    fireEvent.click(panel().querySelector('[data-act="arms-map"]')!);
    expect(atlas.get().lens).toBe('arms');
  });

  test.each(['en', 'ar'] as const)('(%s) a state with no company on the list says so and shows no number of its own', (lang) => {
    setArms(A);
    atlas.set({ lang });
    withDb(<Dossier />);
    act(() => { atlas.select('country', none, { fly: false }); });
    expect(panel().textContent).toContain(tr(lang, 'dz.ar.none', { y: Y }));
    expect(panel().querySelector('[data-k="dz-arms"]')).toBeNull();
  });
});
