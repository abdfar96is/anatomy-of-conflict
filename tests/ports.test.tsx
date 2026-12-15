// The Ports lens: the World Port Index (Pub. 150) of the US National Geospatial-Intelligence Agency, a public-domain
// navigator's reference, loaded on demand. Every value is the source's; "not stated" is never read as "no"; the index
// carries no traffic figure and the lens, its layer and each port's file say so. No state is ever filled by it.
import { act, render, waitFor } from '@testing-library/react';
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
import {
  PORT_CARGO, PORT_FLAGS, PORT_FLAG_LABEL, PORT_MEASURES, PORT_SIZES, PORT_SIZE_LABEL, PORT_TYPE_LABEL, PORT_USE_LABEL, PORT_SHELTER_LABEL, PORT_REPAIR_LABEL, PORT_GRADE_LABEL,
  buildPorts, getPorts, setPorts, visiblePorts, type PortMeta, type Ports, type RawPorts,
} from '../src/data/ports';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { crossLens } from '../src/features/dossier/crosslens';
import { Legend } from '../src/features/map/Legend';
import { PORT_R, buildScene, portColor, tipFor } from '../src/features/map/engine/scene';
import { BASE_ONLY, OVERLAY_BY_ID } from '../src/features/map/overlays';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { esc } from '../src/ui/dom';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

let db: DB, raw: RawPorts, meta: PortMeta, M: Ports;
beforeAll(() => {
  db = build(readRaw());
  raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ports/ports.json'), 'utf8')) as RawPorts;
  meta = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ports/meta.json'), 'utf8')) as PortMeta;
  M = buildPorts(raw, meta);
});
afterEach(() => { atlas.reset(); setPorts(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const en = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}) => ({ ...initialState(), lens: 'ports' as const, lang: 'en' as const, ...over });
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="pt-state"]')!;
const AR = /[؀-ۿ]/;

describe('the file: the index as the source writes it', () => {
  test('columns of one length, unique port numbers, known states, the lists the lens expects, counts that match', () => {
    const n = raw.id.length;
    expect(n).toBe(meta.counts.ports);
    expect(n).toBeGreaterThan(1000);
    for (const k of ['n', 'an', 'lo', 'x', 'y', 'l', 'w', 'p', 's', 't', 'u', 'sh', 'rp', 'dd', 'rw', 'fy', 'fn', ...PORT_MEASURES] as const) expect(raw[k].length, k).toBe(n);
    expect(new Set(raw.id).size).toBe(n);
    expect(raw.flags).toEqual([...PORT_FLAGS]);
    expect(raw.measures).toEqual([...PORT_MEASURES]);
    expect(raw.sizes.length).toBe(PORT_SIZES.length);
    // every class the file can name has a label in both languages (the last entry of each list is "not stated")
    for (const [list, labels] of [[raw.types, PORT_TYPE_LABEL], [raw.uses, PORT_USE_LABEL], [raw.shelter, PORT_SHELTER_LABEL], [raw.repairs, PORT_REPAIR_LABEL], [raw.grades, PORT_GRADE_LABEL]] as const) {
      expect(list.at(-1)).toBe('');
      expect(labels.length).toBe(list.length - 1);
      for (const l of labels) expect(l.ar).toMatch(AR);
    }
    for (const iso of raw.iso) if (iso) expect(db.countries.has(iso), iso).toBe(true);
    for (const p of M.ports) {
      if (!/^\d+[a-z]?$/.test(p.id) || !p.name || !p.land || Math.abs(p.coords[1]) > 90 || Math.abs(p.coords[0]) > 180) throw new Error(`bad port ${p.id}`);
    }
    expect(M.ports.filter((p) => !p.iso3).length).toBe(meta.counts.noState);
    const sizeKey = { large: 'Large', medium: 'Medium', small: 'Small', vsmall: 'Very Small', none: 'Not stated' } as const;
    for (const z of PORT_SIZES) expect(M.ports.filter((p) => p.size === z).length, z).toBe(meta.counts.bySize[sizeKey[z]]);
  });

  test('"not stated" is kept apart from "no": an answer is true, false or absent, and the meta file counts the answers', () => {
    for (const f of PORT_FLAGS) {
      const stated = M.ports.filter((p) => p.flags[f] != null).length;
      expect(stated, f).toBe(meta.counts.stated[f]);
      expect(PORT_FLAG_LABEL[f].ar).toMatch(AR);
    }
    // no column answers both Yes and No for a port
    raw.fy.forEach((y, i) => { if (y & raw.fn[i]!) throw new Error(`port ${raw.id[i]} answers a flag both ways`); });
    // a measure the source leaves at zero is absent, never 0
    for (const p of M.ports) for (const m of PORT_MEASURES) if (p.m[m] != null && !(p.m[m]! > 0)) throw new Error(`port ${p.id} ${m}`);
    // most ports have no answer on containers: the lens must not read that as "no container facility"
    expect(M.ports.filter((p) => p.flags.container == null).length).toBeGreaterThan(M.ports.length / 2);
  });

  test('the source is named with its licence, the dataset is registered with its limits, and it is not in the first load', () => {
    expect(meta.source.credit).toContain('World Port Index');
    expect(meta.source.publisher).toContain('National Geospatial-Intelligence Agency');
    expect(meta.source.license).toMatch(/Public domain/);
    expect(meta.retrievedFrom).toMatch(/^https:\/\/msi\.nga\.mil\//);
    const d = db.datasetById.get('nga-wpi')!;
    expect(d).toBeTruthy();
    expect(JSON.stringify(d)).toContain('no traffic or cargo figure');
    expect(sourcesFor(db, lens()).join(' | ')).toContain('National Geospatial-Intelligence Agency');
    expect(Object.values(FILES).some((f) => f.includes('ports/'))).toBe(false);
  });

  test('the model: a port is under one atlas state or none, and the switches narrow the ports shown', () => {
    let n = 0;
    for (const [iso, list] of M.byState) { n += list.length; expect(list.every((p) => p.iso3 === iso)).toBe(true); }
    expect(n).toBe(meta.counts.ports - meta.counts.noState);
    const all = new Set<string>(PORT_SIZES);
    expect(visiblePorts(M, all, null).length).toBe(M.ports.length);
    expect(visiblePorts(M, new Set(['large']), null).every((p) => p.size === 'large')).toBe(true);
    const lng = visiblePorts(M, all, 'lng');
    expect(lng.length).toBeGreaterThan(0);
    expect(lng.every((p) => p.flags.lng === true)).toBe(true);
    for (const z of PORT_SIZES) expect(PORT_SIZE_LABEL[z].ar).toMatch(AR);
  });
});

describe('the lens in the atlas', () => {
  test('it comes before the blocs, displacement, minerals, sanctions, violence and food lenses, in Energy and economy, with a layer and a record kind, and a question on its card', () => {
    expect(LENSES.map((l) => l.id as string).slice(-11)).toEqual(['ports', 'blocs', 'displacement', 'minerals', 'sanctions', 'violence', 'food', 'aid', 'peace', 'disasters', 'petro']);
    expect(lensKey('ports')).toBeUndefined();
    expect(BASE_ONLY).not.toContain('ports');
    expect(OVERLAY_BY_ID.ports).toMatchObject({ lens: 'ports', form: 'points', dated: false, interactive: true });
    expect(KINDS).toContain('port');
    expect(RAIL_GROUPS.find((g) => g.id === 'economy')!.items.some((it) => it.kind === 'lens' && it.id === 'ports')).toBe(true);
    const L = LENSES.find((l) => l.id === 'ports')!;
    expect(L.ar).toBe('الموانئ');
    expect(L.sub.en).toBe('Port index, ship traffic, container traffic');
    expect(LENS_ASK.ports.ar).toMatch(AR);
  });

  test('links: the lens, the sizes switched off, a facility, and a port that brings the lens with it', () => {
    expect(hashToken(lens(), db)).toBe('lens-ports');
    const s = initialState();
    const some = { ...lens(), filters: { ...s.filters, portSizes: new Set(['large', 'medium']), portFacility: 'container' } };
    const token = hashToken(some, db);
    expect(token).toMatch(/^lens-ports\?/);
    const back = parseHash(token, db)!.patch!.filters!;
    expect([...back.portSizes].sort()).toEqual(['large', 'medium']);
    expect(back.portFacility).toBe('container');
    // a facility the lens does not offer is dropped
    expect(parseHash('lens-ports?portFacility=casino', db)!.patch!.filters!.portFacility).toBeNull();
    const id = M.ports[0]!.id;
    expect(parseHash(`port-${id}`, db)?.patch).toMatchObject({ lens: 'ports', selection: { kind: 'port', id } });
    expect(parseHash('port-x1', db)?.patch?.selection ?? null).toBeNull();
    setPorts(M);
    expect(hashToken(lens({ selection: { kind: 'port', id } }), db)).toBe(`port-${id}`);
    expect(db.nameOf('port', id, 'ar')).toBe(M.ports[0]!.name);
  });

  test('before the data loads nothing is drawn; loaded, a dot per port by the source\'s size class and never a filled state', () => {
    expect(buildScene(db, lens(), pal()).points).toEqual([]);
    expect(tipFor({ kind: 'country', id: 'USA' }, db, lens())).toContain(esc(en('map.pt.loading')));
    setPorts(M);
    const P = pal(), sc = buildScene(db, lens(), P);
    expect(sc.points.length).toBe(M.ports.length);
    expect(sc.fill.size).toBe(0);
    for (const p of [sc.points[0]!, sc.points.at(-1)!]) {
      const port = M.byId.get(p.id)!;
      expect(p).toMatchObject({ kind: 'port', dot: true, color: portColor(P, port.size), r: PORT_R[port.size] });
    }
    // the large harbors are drawn last, on top of the small ones
    expect(M.byId.get(sc.points.at(-1)!.id)!.size).toBe('large');
    // a size switched off leaves the map; a facility keeps only the ports answered Yes; a year changes nothing
    const s = initialState();
    const large = buildScene(db, { ...lens(), filters: { ...s.filters, portSizes: new Set(['large']) } }, P);
    expect(large.points.length).toBe(meta.counts.bySize.Large);
    const oil = buildScene(db, { ...lens(), filters: { ...s.filters, portFacility: 'oil' } }, P);
    expect(oil.points.length).toBe(M.ports.filter((p) => p.flags.oil === true).length);
    expect(buildScene(db, lens({ year: 1980, yearFilter: true }), P).points.length).toBe(sc.points.length);
  });

  test('the pointer: a port by its name, size class and country; a state by how many ports are listed under it', () => {
    setPorts(M);
    const port = M.ports.find((p) => p.iso3)!, off = M.ports.find((p) => !p.iso3)!;
    const tip = tipFor({ kind: 'port', id: port.id }, db, lens());
    expect(tip).toContain(esc(port.name));
    expect(tip).toContain(esc(PORT_SIZE_LABEL[port.size].en));
    expect(tip).toContain(esc(en('map.pt.tipSrc')));
    // a territory the atlas does not draw keeps the name the source writes
    expect(tipFor({ kind: 'port', id: off.id }, db, lens())).toContain(esc(off.land));
    expect(tipFor({ kind: 'country', id: port.iso3! }, db, lens())).toContain(esc(en('map.pt.tip', { n: fmtNum(M.byState.get(port.iso3!)!.length, 'en') })));
  });

  test('as a layer it adds its dots over another lens and leaves that lens\'s fills alone', () => {
    setPorts(M);
    const s = initialState(), base = { ...s, lens: 'religion' as const }, over = { ...base, layers: { ...s.layers, ports: true } };
    const P = pal(), a = buildScene(db, base, P), b = buildScene(db, over, P);
    expect([...b.fill]).toEqual([...a.fill]);
    expect(b.points.filter((p) => p.kind === 'port').length).toBe(M.ports.length);
    expect(hashToken(over, db)).toBe('lens-religion?ly=ports');
  });
});

describe('the card', () => {
  test('it fetches the two files once, and says it is loading until then', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set(lens());
    withDb(<Legend />);
    expect(card().dataset.state).toBe('loading');
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['ports/meta.json', 'ports/ports.json']);
    expect(getPorts()!.ports.length).toBe(raw.id.length);
  });

  test.each(['en', 'ar'] as const)('(%s) what the index is not comes first; sizes are switches; a facility narrows and says how many ports the source answers for', (lang) => {
    setPorts(M);
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    expect(card().firstElementChild!.textContent).toBe(tr(lang, 'map.pt.scope'));
    const sizes = q('[data-key="portSizes"]');
    expect(sizes.map((c) => c.dataset.val)).toEqual([...PORT_SIZES]);
    const count = () => q('[data-k="pt-count"]')[0]!.textContent;
    expect(count()).toBe(tr(lang, 'map.pt.count', { n: fmtNum(M.ports.length, lang), all: fmtNum(M.ports.length, lang) }));
    act(() => { sizes.find((c) => c.dataset.val === 'vsmall')!.click(); });
    expect(atlas.get().filters.portSizes.has('vsmall')).toBe(false);
    expect(count()).toBe(tr(lang, 'map.pt.count', { n: fmtNum(M.ports.length - meta.counts.bySize['Very Small']!, lang), all: fmtNum(M.ports.length, lang) }));
    const cargo = q('[data-key="portFacility"]');
    expect(cargo.map((c) => c.dataset.val)).toEqual(['', ...PORT_CARGO]);
    expect(q('[data-k="pt-stated"]')).toHaveLength(0);
    act(() => { cargo.find((c) => c.dataset.val === 'container')!.click(); });
    expect(atlas.get().filters.portFacility).toBe('container');
    expect(q('[data-k="pt-stated"]')[0]!.textContent).toBe(tr(lang, 'map.pt.stated', { f: PORT_FLAG_LABEL.container[lang], n: fmtNum(meta.counts.stated.container!, lang), all: fmtNum(M.ports.length, lang) }));
    act(() => { q('[data-key="portFacility"]')[0]!.click(); });
    expect(atlas.get().filters.portFacility).toBeNull();
    const src = q('[data-k="pt-source"]')[0]!;
    expect(src.querySelector('a')!.textContent).toBe(meta.source.credit);
    expect(src.querySelector('a')!.getAttribute('href')).toBe(meta.source.url);
    expect(src.textContent).toContain(tr(lang, 'map.pt.licence'));
    // no ranking of states is offered: the number of ports listed is not a measure of trade
    expect(q('.lc-hubs')).toHaveLength(0);
    act(() => { atlas.set({ year: 1990, yearFilter: true }); });
    expect(q('[data-k="pt-today"]')[0]!.textContent).toBe(tr(lang, 'map.pt.today', { d: meta.retrieved }));
  });

  test('a state selected: how many of the ports shown the source lists under it', () => {
    setPorts(M);
    const iso = [...M.byState.keys()][0]!, none = [...db.countries.keys()].find((x) => !M.byState.has(x))!;
    atlas.set({ ...lens(), selection: { kind: 'country', id: iso } });
    withDb(<Legend />);
    expect(q('[data-k="pt-in"]')[0]!.textContent).toBe(en('map.pt.in', { n: fmtNum(M.byState.get(iso)!.length, 'en'), name: db.countries.get(iso)!.nameEn ?? '' }));
    act(() => { atlas.select('country', none, { fly: false }); });
    expect(q('[data-k="pt-in"]')[0]!.textContent).toBe(en('map.pt.in0', { n: '0', name: db.countries.get(none)!.nameEn ?? '' }));
  });

  test('no string of the lens ranks ports by trade or calls one the busiest, and the scope says what the index is not', () => {
    for (const lang of ['ar', 'en'] as const) {
      for (const key of ['map.pt.scope', 'map.pt.in', 'map.pt.in0', 'map.pt.what', 'map.pt.size', 'map.pt.state', 'map.pt.tip', 'map.ly.n.ports', 'dz.pt.what', 'dz.pt.sizeTip', 'dz.pt.limits', 'dz.xl.n.ports', 'dz.xl.n.portsBig']) {
        const text = tr(lang, key, { n: 1, name: 'X' });
        expect(text, key).not.toMatch(/busiest|most important|largest by trade|الأكثر ازدحاماً|الأهم/i);
      }
      expect(tr(lang, 'map.pt.scope')).toMatch(lang === 'ar' ? /لا يحمل أرقام حركة/ : /no traffic or trade figure/);
    }
  });
});

describe('a port\'s file and the reading panel', () => {
  const panel = () => document.getElementById('dossier')!;

  test.each(['en', 'ar'] as const)('(%s) the name as the source writes it, its classes, its country per the source, the source and its limits', (lang) => {
    setPorts(M);
    const port = M.ports.find((p) => p.iso3 && p.size === 'large' && p.type >= 0 && p.m.channel != null && p.pub)!;
    atlas.set({ ...lens(), lang });
    withDb(<Dossier />);
    act(() => { atlas.select('port', port.id, { fly: false }); });
    const text = panel().textContent!;
    expect(text).toContain(port.name);
    expect(text).toContain(PORT_SIZE_LABEL.large[lang]);
    expect(text).toContain(PORT_TYPE_LABEL[port.type]![lang]);
    expect(text).toContain(tr(lang, 'dz.pt.what'));
    expect(text).toContain(tr(lang, 'dz.pt.limits'));
    expect(text).toContain(tr(lang, 'dz.pt.m.channel'));
    expect(text).toContain(meta.source.credit);
    expect(panel().querySelector('[data-k="pt-pub"]')!.textContent).toContain(port.pub!.name);
  });

  test('the facilities tab answers each entry Yes, No or not stated, as the source does', () => {
    setPorts(M);
    const port = M.ports.find((p) => p.flags.container === true && p.flags.lng === false && p.flags.vts == null)!;
    expect(port).toBeTruthy();
    atlas.set(lens());
    withDb(<Dossier />);
    act(() => { atlas.select('port', port.id, { fly: false }); });
    const tab = [...panel().querySelectorAll<HTMLElement>('[role="tab"]')].find((b) => b.textContent === en('dz.pt.t.fac'))!;
    act(() => { tab.click(); });
    const cell = (f: string) => panel().querySelector<HTMLElement>(`[data-flag="${f}"]`)!;
    expect(cell('container').textContent).toBe(en('dz.pt.yes'));
    expect(cell('lng').textContent).toBe(en('dz.pt.no'));
    expect(cell('vts').textContent).toBe(en('dz.pt.none'));
    expect(panel().querySelectorAll('[data-flag]')).toHaveLength(PORT_FLAGS.length);
  });

  test('"Across lenses" counts the ports listed under a state and lists none; unloaded until the data is in memory', () => {
    const iso = [...M.byState.keys()][0]!, sel = { kind: 'country' as const, id: iso }, clock = { on: false, year: 2026 };
    const sec = (loaded: Parameters<typeof crossLens>[3]) => crossLens(db, sel, clock, loaded).sections.find((s) => s.lens === 'ports')!;
    expect(sec({}).data).toBe('unloaded');
    const got = sec({ ports: M }), mine = M.byState.get(iso)!;
    expect(got.items).toEqual([]);
    expect(got.counts).toEqual([{ key: 'dz.xl.n.ports', n: mine.length }, { key: 'dz.xl.n.portsBig', n: mine.filter((p) => p.size === 'large' || p.size === 'medium').length }]);
  });
});
