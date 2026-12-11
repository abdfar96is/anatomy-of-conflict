// The container traffic view of the Ports lens: the World Bank indicator IS.SHP.GOOD.TU (data from UNCTAD, CC BY-4.0),
// loaded on demand. One figure per state and year for all of its ports together: never a port's figure, and the card
// and the state's file say so first. A year without a figure stays without one. And the lens's symbols: each harbor
// size class has its own mark, and ship traffic is drawn as graduated circles in the ship type's colour.
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import { CT_BREAKS, buildContainers, ctClass, ctFigure, ctRanked, getContainers, setContainers, type Containers, type CtMeta, type RawContainers } from '../src/data/containers';
import { PORT_SIZES, buildPorts, setPorts, type PortMeta, type Ports, type RawPorts } from '../src/data/ports';
import { PW_BREAKS, buildTraffic, setTraffic, type PwMeta, type RawTraffic, type Traffic } from '../src/data/portwatch';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { PORT_MARK, buildScene, containerFill, shipColor, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { esc } from '../src/ui/dom';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawContainers, meta: CtMeta, C: Containers;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawContainers>('ports/containers.json');
  meta = read<CtMeta>('ports/containers-meta.json');
  C = buildContainers(raw, meta);
});
afterEach(() => { atlas.reset(); setContainers(null); setTraffic(null); setPorts(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}) => { const s = initialState(); return { ...s, lens: 'ports' as const, lang: 'en' as const, filters: { ...s.filters, portView: 'containers' as const }, ...over }; };
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="ct-state"]')!;

describe('the file: the indicator as the World Bank publishes it', () => {
  test('consecutive years, a row per economy, no aggregate, every figure a number or empty, counts that match', () => {
    expect(raw.years.every((y, i) => i === 0 || y === raw.years[i - 1]! + 1)).toBe(true);
    expect(raw.iso.length).toBe(meta.counts.economies);
    expect(new Set(raw.iso).size).toBe(raw.iso.length);
    expect(raw.iso.length).toBeGreaterThan(120);
    // the World Bank's aggregates are left out: no "World", no region, no income group
    for (const code of ['WLD', 'ARB', 'EUU', 'HIC', 'LMY', 'EAS']) expect(raw.iso).not.toContain(code);
    let figures = 0;
    for (const s of C.states) {
      if (!s.series.length) throw new Error(`${s.iso3} has no figure`);
      for (const f of s.series) { if (!(f.teu >= 0) || !raw.years.includes(f.year)) throw new Error(`bad figure for ${s.iso3}`); figures++; }
      if (s.series.some((f, i) => i > 0 && f.year <= s.series[i - 1]!.year)) throw new Error(`${s.iso3} is not oldest first`);
    }
    expect(figures).toBe(meta.counts.figures);
    expect([raw.years[0], raw.years[raw.years.length - 1]]).toEqual([meta.counts.firstYear, meta.counts.lastYear]);
    expect(C.states.filter((s) => ctFigure(s, meta.counts.lastYear)).length).toBe(meta.counts.withLastYear);
  });

  test('the values are the source\'s, unrounded, and a missing year is never filled', () => {
    // a value the API gives with a fraction is kept with it
    expect(raw.v.flat().some((x) => x != null && !Number.isInteger(x))).toBe(true);
    const gappy = C.states.find((s) => s.series[s.series.length - 1]!.year < meta.counts.lastYear)!;
    expect(ctFigure(gappy, meta.counts.lastYear)).toBeNull();
    expect(ctFigure(gappy, null)).toEqual(gappy.series[gappy.series.length - 1]);
    expect(ctFigure(undefined, null)).toBeNull();
  });

  test('the licence is the one the indicator states, the credit names both bodies, the dataset is recorded, and nothing is in the first load', () => {
    expect(meta.source).toMatchObject({ code: 'IS.SHP.GOOD.TU', license: 'CC BY-4.0', url: 'https://data.worldbank.org/indicator/IS.SHP.GOOD.TU' });
    expect(meta.source.credit).toMatch(/World Bank/);
    expect(meta.source.credit).toMatch(/UNCTAD/);
    const d = db.datasetById.get('wb-container-traffic')!;
    expect(d.license).toBe('CC BY-4.0');
    expect(JSON.stringify(d)).toMatch(/not a port/);
    expect(JSON.stringify(d)).toMatch(/لا الميناء/);
    expect(Object.values(FILES).some((f) => f.includes('ports/'))).toBe(false);
  });

  test('the classes: under the first bound is class 0, each bound opens the next', () => {
    expect(ctClass(0)).toBe(0);
    CT_BREAKS.forEach((b, i) => { expect(ctClass(b - 1)).toBe(i); expect(ctClass(b)).toBe(i + 1); });
  });
});

describe('the map', () => {
  test('each state with a figure is filled by its class, the others are not, and no point is drawn', () => {
    setContainers(C);
    const P = pal(), sc = buildScene(db, lens(), P);
    expect(sc.points.length).toBe(0);
    const want = C.states.filter((s) => db.countries.has(s.iso3));
    expect(sc.fill.size).toBe(want.length);
    for (const s of want) expect(sc.fill.get(s.iso3)).toBe(containerFill(P, ctClass(ctFigure(s, null)!.teu)));
  });

  test('with the year on, only that year\'s figures colour the map; outside the series nothing does', () => {
    setContainers(C);
    const P = pal(), y = meta.counts.lastYear;
    expect(buildScene(db, lens({ year: y, yearFilter: true }), P).fill.size).toBe(C.states.filter((s) => db.countries.has(s.iso3) && ctFigure(s, y)).length);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), P).fill.size).toBe(0);
  });

  test('before the data arrives nothing is drawn; pointing at a state gives its figure, its year, and "all of its ports"', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setContainers(C);
    const top = ctRanked(C, null)[0]!;
    const tip = tipFor({ kind: 'country', id: top.s.iso3 }, db, lens());
    expect(tip).toContain(tr('en', 'map.ctn.tip', { v: fmtNum(Math.round(top.f.teu), 'en'), y: top.f.year }));
    expect(tip).toContain(esc(tr('en', 'map.ctn.tipAll')));
    const none = [...db.countries.keys()].find((iso) => !C.byIso.has(iso))!;
    expect(tipFor({ kind: 'country', id: none }, db, lens())).toContain(tr('en', 'map.ctn.tip0'));
  });

  test('the link keeps the view; a saved image credits the World Bank; over another lens the layer is the ports themselves', () => {
    const S = lens();
    expect(hashToken(S, db)).toContain('portView=containers');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.portView).toBe('containers');
    expect(sourcesFor(db, S).join(' ')).toMatch(/UNCTAD.*CC BY-4\.0/);
    setContainers(C);
    setPorts(buildPorts(read<RawPorts>('ports/ports.json'), read<PortMeta>('ports/meta.json')));
    const over = { ...S, lens: 'overview' as const, layers: { ...S.layers, ports: true } };
    expect(buildScene(db, over, pal()).points.some((p) => p.kind === 'port')).toBe(true);
    expect(sourcesFor(db, over).join(' ')).not.toMatch(/UNCTAD/);
  });
});

describe('the card', () => {
  test('the view is asked for with a third switch and fetches its two files once', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    setPorts(buildPorts(read<RawPorts>('ports/ports.json'), read<PortMeta>('ports/meta.json')));
    atlas.set({ ...initialState(), lens: 'ports', lang: 'ar' });
    withDb(<Legend />);
    const chip = q('[data-key="portView"][data-val="containers"]')[0]!;
    expect(chip.textContent).toBe('حركة الحاويات');
    expect(fetchMock).not.toHaveBeenCalled();
    act(() => { chip.click(); });
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['ports/containers-meta.json', 'ports/containers.json']);
    expect(getContainers()!.states.length).toBe(raw.iso.length);
  });

  test.each(['en', 'ar'] as const)('(%s) "a figure for each state, not for each port" comes first; the classes; the largest states; the licence', (lang) => {
    setContainers(C);
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    expect(card().firstElementChild!.textContent).toBe(tr(lang, 'map.ctn.scope'));
    expect(card().firstElementChild!.textContent).toMatch(lang === 'ar' ? /لكل دولة لا لكل ميناء/ : /for each state, not for each port/);
    const ranked = ctRanked(C, null).filter((x) => db.countries.has(x.s.iso3));
    const rows = q('[data-k="ct-top"] [data-country]');
    expect(rows.map((r) => r.dataset.country)).toEqual(ranked.slice(0, rows.length).map((x) => x.s.iso3));
    expect(rows.length).toBeGreaterThan(4);
    const older = ranked.filter((x) => x.f.year < meta.counts.lastYear).length;
    expect(q('[data-k="ct-year"]')[0]!.textContent).toBe(tr(lang, 'map.ctn.latest', { n: fmtNum(ranked.length, lang), y: meta.counts.lastYear, older: fmtNum(older, lang) }));
    act(() => { rows[0]!.click(); });
    expect(atlas.get().selection).toMatchObject({ kind: 'country', id: ranked[0]!.s.iso3 });
    expect(q('[data-k="ct-in"]')[0]!.textContent).toContain(fmtNum(Math.round(ranked[0]!.f.teu), lang));
    const links = [...q('[data-k="ct-source"]')[0]!.querySelectorAll('a')];
    expect(links[0]!.textContent).toBe(meta.source.credit);
    expect(links[1]!.textContent).toBe('CC BY-4.0');
    expect(links[1]!.getAttribute('href')).toBe(meta.source.licenseUrl);
    act(() => { atlas.set({ year: 1990, yearFilter: true }); });
    expect(q('[data-k="ct-year"]')[0]!.textContent).toBe(tr(lang, 'map.ctn.outside', { y: 1990, a: meta.counts.firstYear, b: meta.counts.lastYear }));
  });

  test('no string of the view speaks of a single port\'s figure or ranks states by trade or importance', () => {
    for (const lang of ['ar', 'en'] as const) {
      for (const key of ['map.ctn.scope', 'map.ctn.top', 'map.ctn.topNote', 'map.ctn.in', 'map.ctn.what', 'map.ctn.def', 'map.ctn.tip', 'map.ctn.tipAll', 'dz.ctn.scope', 'dz.ctn.teu', 'dz.ctn.none']) {
        const text = tr(lang, key, { n: 1, v: 1, name: 'X', y: 2024, a: 1, b: 2 });
        expect(text, key).not.toMatch(/most important|busiest|largest trad|الأهم|الأكثر ازدحاماً|أكبر تجارة/i);
      }
      expect(tr(lang, 'map.ctn.scope')).toMatch(lang === 'ar' ? /تُحسب مرتين/ : /counted twice/);
    }
  });
});

describe('the state\'s file', () => {
  const panel = () => document.getElementById('dossier')!;
  const sec = () => panel().querySelector<HTMLElement>('#dz-a-containers, [data-sec="containers"], section[id$="containers"]');

  test.each(['en', 'ar'] as const)('(%s) not loaded, it shows a button and no figure; loaded, the figure with its year, the caveat and the licence', (lang) => {
    const top = ctRanked(C, null)[0]!;
    atlas.set({ ...initialState(), lang });
    withDb(<Dossier />);
    act(() => { atlas.select('country', top.s.iso3, { fly: false }); });
    expect(panel().querySelector('[data-act="containers-load"]')).not.toBeNull();
    expect(panel().querySelector('[data-k="ctn-teu"]')).toBeNull();
    act(() => { setContainers(C); });
    expect(panel().querySelector('[data-act="containers-load"]')).toBeNull();
    expect(panel().querySelector('[data-k="ctn-teu"]')!.textContent).toBe(fmtNum(Math.round(top.f.teu), lang));
    const text = panel().textContent!;
    expect(text).toContain(tr(lang, 'dz.ctn.scope'));
    expect(text).toContain(meta.source.credit);
    expect(text).toContain('CC BY-4.0');
    expect(text).toContain(String(top.f.year));
    expect(sec()).not.toBeUndefined();
    act(() => { panel().querySelector<HTMLElement>('[data-act="containers-map"]')!.click(); });
    expect(atlas.get()).toMatchObject({ lens: 'ports', filters: { portView: 'containers' } });
  });

  test('a state the source has nothing for says so and shows no number', () => {
    const none = [...db.countries.keys()].find((iso) => !C.byIso.has(iso))!;
    setContainers(C);
    atlas.set({ ...initialState(), lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('country', none, { fly: false }); });
    expect(panel().textContent).toContain(tr('en', 'dz.ctn.none', { a: meta.counts.firstYear, b: meta.counts.lastYear }));
    expect(panel().querySelector('[data-k="ctn-teu"]')).toBeNull();
  });
});

describe('the lens\'s symbols', () => {
  test('the index: the largest class carries a light centre, a port of no stated size is a ring, and the key draws the same marks', () => {
    const W: Ports = buildPorts(read<RawPorts>('ports/ports.json'), read<PortMeta>('ports/meta.json'));
    setPorts(W);
    const S = { ...initialState(), lens: 'ports' as const, lang: 'en' as const };
    const sc = buildScene(db, S, pal());
    const of = (size: string) => sc.points.filter((p) => W.byId.get(p.id)!.size === size);
    expect(of('large').every((p) => p.core && !p.hollow)).toBe(true);
    expect(of('none').every((p) => p.hollow && !p.core)).toBe(true);
    expect(of('medium').some((p) => p.core || p.hollow)).toBe(false);
    atlas.set(S);
    withDb(<Legend />);
    expect(q('[data-key="portSizes"] svg').map((g) => g.dataset.mark)).toEqual(PORT_SIZES.map((z) => PORT_MARK[z]));
  });

  test('ship traffic: graduated circles in the ship type\'s colour, one colour per type, the top class with a centre', () => {
    const T: Traffic = buildTraffic(read<RawTraffic>('ports/traffic.json'), read<PwMeta>('ports/traffic-meta.json'));
    setTraffic(T);
    const P = pal(), base = { ...initialState(), lens: 'ports' as const, lang: 'en' as const };
    for (const ship of ['total', 'tanker'] as const) {
      const sc = buildScene(db, { ...base, filters: { ...base.filters, portView: 'traffic', portShip: ship } }, P);
      expect(sc.points.every((p) => p.bubble && p.color === shipColor(P, ship))).toBe(true);
      expect(sc.points.filter((p) => p.core).length).toBe(T.ports.filter((p) => p.calls[ship] >= PW_BREAKS[PW_BREAKS.length - 1]!).length);
    }
  });
});
