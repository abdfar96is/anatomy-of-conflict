// Phase E batch 3: the "Military sites in OpenStreetMap" lens: named military land-use areas mapped by OpenStreetMap's
// volunteers, as Overture Maps distributes them (ODbL), loaded on demand. It is not a verified list of bases, it cannot
// say who operates a site, and the lens, its layer and each site's file say so. No state is ever filled by it.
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
import { MIL_CLASSES, MIL_CLASS_LABEL, MIL_PICTO, buildMilsites, getMilsites, milSize, osmUrl, setMilsites, visibleMilsites, type MilMeta, type Milsites, type RawMilsites } from '../src/data/milsites';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { crossLens } from '../src/features/dossier/crosslens';
import { Legend } from '../src/features/map/Legend';
import { MILSITE_R, MILSITE_RP, buildScene, milsiteColor, tipFor } from '../src/features/map/engine/scene';
import { BASE_ONLY, OVERLAY_BY_ID } from '../src/features/map/overlays';
import { sourcesFor } from '../src/features/map/saveImage';
import { RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { esc } from '../src/ui/dom';
import { pal } from '../src/ui/palette';
import { PICTO } from '../src/ui/pictograms';
import { DATA_DIR, readRaw } from './helpers/readRaw';

let db: DB, raw: RawMilsites, meta: MilMeta, M: Milsites;
beforeAll(() => {
  db = build(readRaw());
  raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'milsites/sites.json'), 'utf8')) as RawMilsites;
  meta = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'milsites/meta.json'), 'utf8')) as MilMeta;
  M = buildMilsites(raw, meta);
});
afterEach(() => { atlas.reset(); setMilsites(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const en = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}) => ({ ...initialState(), lens: 'milsites' as const, lang: 'en' as const, ...over });
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="ms-state"]')!;

describe('the file: what was mapped, with the credit the licence requires', () => {
  test('columns of one length, OpenStreetMap ids, known classes and states, areas of a hectare or more, counts that match', () => {
    const n = raw.id.length;
    expect(n).toBe(meta.counts.sites);
    expect(n).toBeGreaterThan(1000);
    for (const k of ['n', 'x', 'y', 't', 'a', 'c'] as const) expect(raw[k].length, k).toBe(n);
    expect(raw.classes).toEqual([...MIL_CLASSES]);
    expect(new Set(raw.id).size).toBe(n);
    for (const iso of raw.iso) expect(db.countries.has(iso), iso).toBe(true);
    for (const s of M.sites) {
      if (!/^[nwr]\d+$/.test(s.id) || !s.name || s.km2 < 0.01 || Math.abs(s.coords[1]) > 90) throw new Error(`bad site ${s.id}`);
    }
    for (const c of MIL_CLASSES) expect(M.sites.filter((s) => s.cls === c).length, c).toBe(meta.counts.byClass[c]);
    expect(M.sites.filter((s) => !s.iso3).length).toBe(meta.counts.noState);
    expect(raw.release).toBe(meta.release);
    expect(meta.release).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
  });

  test('the ODbL credit and licence are in the file, the dataset is registered with its limits, and it is not in the first load', () => {
    expect(meta.source.credit).toContain('© OpenStreetMap contributors');
    expect(meta.source.license).toBe('ODbL 1.0');
    expect(meta.source.licenseUrl).toBe('https://opendatacommons.org/licenses/odbl/1-0/');
    const d = db.datasetById.get('osm-military')!;
    expect(d).toBeTruthy();
    expect(JSON.stringify(d)).toContain('not a verified list of bases');
    expect(JSON.stringify(d)).toContain('© OpenStreetMap contributors');
    expect(sourcesFor(db, lens()).join(' | ')).toContain('OpenStreetMap');
    expect(Object.values(FILES).some((f) => f.includes('milsites'))).toBe(false);
  });

  test('the model: a site lies in one state or none, sizes by mapped area, and a link to the object on openstreetmap.org', () => {
    let n = 0;
    for (const [iso, list] of M.byState) { n += list.length; expect(list.every((s) => s.iso3 === iso)).toBe(true); }
    expect(n).toBe(meta.counts.sites - meta.counts.noState);
    expect([0.01, 0.99, 1, 9, 10, 99, 100, 9000].map(milSize)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(osmUrl('w123')).toBe('https://www.openstreetmap.org/way/123');
    expect(osmUrl('r9')).toBe('https://www.openstreetmap.org/relation/9');
    expect(osmUrl('n5')).toBe('https://www.openstreetmap.org/node/5');
    expect(visibleMilsites(M, new Set(['naval'])).every((s) => s.cls === 'naval')).toBe(true);
    for (const c of MIL_CLASSES) expect(MIL_CLASS_LABEL[c].ar).toMatch(/[؀-ۿ]/);
  });
});

describe('the lens in the atlas', () => {
  test('it follows the territory lens, in Conflict and security, with a layer and a record kind; nothing is left under development', () => {
    const ids = LENSES.map((l) => l.id as string);
    expect(ids[ids.indexOf('territory') + 1]).toBe('milsites');
    expect(lensKey('milsites')).toBeUndefined();
    expect(BASE_ONLY).not.toContain('milsites');
    expect(OVERLAY_BY_ID.milsites).toMatchObject({ lens: 'milsites', form: 'points', dated: false, interactive: true });
    expect(KINDS).toContain('milsite');
    expect(RAIL_GROUPS.find((g) => g.id === 'conflict')!.items.some((it) => it.kind === 'lens' && it.id === 'milsites')).toBe(true);
    expect(RAIL_GROUPS.flatMap((g) => g.items).filter((it) => it.kind === 'soon')).toEqual([]);
    const L = LENSES.find((l) => l.id === 'milsites')!;
    // the owner asked (2026-12-11) for OpenStreetMap to leave the lens's name: the subtitle now says what the data is,
    // OpenStreetMap's map and not a list of bases
    expect(L.en).toBe('Military sites');
    expect(L.ar).toBe('مواقع عسكرية');
    expect(L.sub.en).toBe('What OpenStreetMap\'s volunteers mapped, not a verified list of bases');
    expect(L.sub.ar).toContain('OpenStreetMap');
    expect(L.sub.ar).toMatch(/لا قائمة قواعد موثّقة/);
  });

  test('links: the lens, the classes switched off, and a site that brings the lens with it', () => {
    expect(hashToken(lens(), db)).toBe('lens-milsites');
    const s = initialState();
    const some = { ...lens(), filters: { ...s.filters, milsiteClasses: new Set(['naval', 'airfield']) } };
    const token = hashToken(some, db);
    expect(token).toMatch(/^lens-milsites\?milsiteClasses=/);
    expect([...parseHash(token, db)!.patch!.filters!.milsiteClasses].sort()).toEqual(['airfield', 'naval']);
    const id = M.sites[0]!.id;
    expect(parseHash(`milsite-${id}`, db)?.patch).toMatchObject({ lens: 'milsites', selection: { kind: 'milsite', id } });
    expect(parseHash('milsite-x1', db)?.patch?.selection ?? null).toBeNull();
    setMilsites(M);
    expect(hashToken(lens({ selection: { kind: 'milsite', id } }), db)).toBe(`milsite-${id}`);
    expect(db.nameOf('milsite', id, 'ar')).toBe(M.sites[0]!.name);
  });

  test('before the data loads nothing is drawn; loaded, a square or military symbol per site and never a filled state', () => {
    expect(buildScene(db, lens(), pal()).points).toEqual([]);
    expect(tipFor({ kind: 'country', id: 'USA' }, db, lens())).toContain(esc(en('map.ms.loading')));
    setMilsites(M);
    const P = pal(), sc = buildScene(db, lens(), P);
    expect(sc.points.length).toBe(M.sites.length);
    expect(sc.fill.size).toBe(0);
    const p = sc.points[0]!, site = M.byId.get(p.id)!;
    expect(p).toMatchObject({ kind: 'milsite', square: true, color: milsiteColor(P, site.cls), r: MILSITE_R[milSize(site.km2)], rp: MILSITE_RP[milSize(site.km2)], picto: MIL_PICTO[site.cls] });
    expect(p.dot).toBeFalsy();
    // every class has its own symbol, defined in the shared pictogram set (so the map and the key draw the same one)
    expect(new Set(MIL_CLASSES.map((c) => MIL_PICTO[c])).size).toBe(MIL_CLASSES.length);
    for (const c of MIL_CLASSES) expect(PICTO[MIL_PICTO[c]]?.length).toBeGreaterThan(2);
    // the largest sites come last, so they are drawn on top
    expect(sc.points.every((q, i) => i === 0 || sc.points[i - 1]!.v! <= q.v!)).toBe(true);
    // a class switched off leaves the map; a year on the timeline changes nothing (the sites carry no dates)
    const s = initialState();
    const navalOnly = buildScene(db, { ...lens(), filters: { ...s.filters, milsiteClasses: new Set(['naval']) } }, P);
    expect(navalOnly.points.length).toBe(meta.counts.byClass.naval);
    expect(buildScene(db, lens({ year: 1980, yearFilter: true }), P).points.length).toBe(sc.points.length);
  });

  test('the pointer: a site by its name, class and where it lies; a state by how many mapped sites lie inside it', () => {
    setMilsites(M);
    const site = M.sites.find((s) => s.iso3)!;
    const tip = tipFor({ kind: 'milsite', id: site.id }, db, lens());
    expect(tip).toContain(esc(site.name));
    expect(tip).toContain(esc(MIL_CLASS_LABEL[site.cls].en));
    expect(tip).toContain(esc(en('map.ms.tipSrc')));
    expect(tipFor({ kind: 'country', id: site.iso3! }, db, lens())).toContain(esc(en('map.ms.tip', { n: fmtNum(M.byState.get(site.iso3!)!.length, 'en') })));
  });

  test('as a layer it adds its dots over another lens and leaves that lens\'s fills alone', () => {
    setMilsites(M);
    const s = initialState(), base = { ...s, lens: 'religion' as const }, over = { ...base, layers: { ...s.layers, milsites: true } };
    const P = pal(), a = buildScene(db, base, P), b = buildScene(db, over, P);
    expect([...b.fill]).toEqual([...a.fill]);
    expect(b.points.filter((p) => p.kind === 'milsite').length).toBe(M.sites.length);
    expect(hashToken(over, db)).toBe('lens-religion?ly=milsites');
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
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['milsites/meta.json', 'milsites/sites.json']);
    expect(getMilsites()!.sites.length).toBe(raw.id.length);
  });

  test.each(['en', 'ar'] as const)('(%s) the caveat comes first; the classes with counts are switches; the credit and the licence are shown', (lang) => {
    setMilsites(M);
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    // what the data is not, before anything else in the card
    expect(card().firstElementChild!.textContent).toBe(tr(lang, 'map.ms.scope'));
    const chips = q('[data-key="milsiteClasses"]');
    expect(chips.map((c) => c.dataset.val)).toEqual([...MIL_CLASSES]);
    expect(q('[data-k="ms-count"]')[0]!.textContent).toBe(tr(lang, 'map.ms.count', { n: fmtNum(M.sites.length, lang), all: fmtNum(M.sites.length, lang) }));
    act(() => { chips.find((c) => c.dataset.val === 'other')!.click(); });
    expect(atlas.get().filters.milsiteClasses.has('other')).toBe(false);
    expect(q('[data-k="ms-count"]')[0]!.textContent).toBe(tr(lang, 'map.ms.count', { n: fmtNum(M.sites.length - meta.counts.byClass.other!, lang), all: fmtNum(M.sites.length, lang) }));
    const links = q('[data-k="ms-source"] a');
    expect(links[0]!.textContent).toBe(meta.source.credit);
    expect(links.map((a) => a.getAttribute('href'))).toEqual([meta.source.osmUrl, meta.source.licenseUrl, meta.source.attributionUrl]);
    // no ranking of states is offered: counts of mapped sites would be read as a measure of strength
    expect(q('.lc-hubs')).toHaveLength(0);
    act(() => { atlas.set({ year: 1990, yearFilter: true }); });
    expect(q('[data-k="ms-today"]')[0]!.textContent).toBe(tr(lang, 'map.ms.today', { r: meta.release }));
  });

  test('a state selected: how many mapped sites lie inside it, and that lying inside is not being operated by', () => {
    setMilsites(M);
    const iso = [...M.byState.keys()][0]!, none = [...db.countries.keys()].find((x) => !M.byState.has(x))!;
    atlas.set({ ...lens(), selection: { kind: 'country', id: iso } });
    withDb(<Legend />);
    expect(q('[data-k="ms-in"]')[0]!.textContent).toBe(en('map.ms.in', { n: fmtNum(M.byState.get(iso)!.length, 'en'), name: db.countries.get(iso)!.nameEn ?? '' }));
    act(() => { atlas.select('country', none, { fly: false }); });
    expect(q('[data-k="ms-in"]')[0]!.textContent).toContain('This does not mean it has no military sites');
  });

  test('no string of the lens calls the records verified, or says a state operates or hosts them', () => {
    for (const lang of ['ar', 'en'] as const) {
      for (const key of ['map.ms.scope', 'map.ms.in', 'map.ms.in0', 'map.ms.what', 'map.ms.state', 'map.ms.tip', 'map.ly.n.milsites', 'dz.ms.what', 'dz.ms.stateTip', 'dz.ms.limits', 'dz.xl.n.milsites']) {
        const text = tr(lang, key, { n: 1, name: 'X', u: 1, s: 1 });
        expect(text, key).not.toMatch(/foreign base of|operated by X|hosts|تستضيف|تابعة لـ/i);
      }
      expect(tr(lang, 'map.ms.scope')).toMatch(lang === 'ar' ? /ليست قائمة موثّقة/ : /not a verified list/);
    }
  });
});

describe('a site\'s file and the reading panel', () => {
  const panel = () => document.getElementById('dossier')!;

  test.each(['en', 'ar'] as const)('(%s) the name as mapped, the class, where it lies, the caveat, the OpenStreetMap record and the credit', (lang) => {
    setMilsites(M);
    const site = M.sites.find((s) => s.iso3 && s.cls === 'airfield')!;
    atlas.set({ ...lens(), lang });
    withDb(<Dossier />);
    act(() => { atlas.select('milsite', site.id, { fly: false }); });
    const text = panel().textContent!;
    expect(text).toContain(site.name);
    expect(text).toContain(MIL_CLASS_LABEL.airfield[lang]);
    expect(text).toContain(tr(lang, 'dz.ms.what'));
    expect(text).toContain(tr(lang, 'dz.ms.limits'));
    expect(text).toContain(meta.source.credit);
    expect(panel().querySelector('[data-k="ms-osm"] a')!.getAttribute('href')).toBe(osmUrl(site.id));
  });

  test('"Across lenses" counts the mapped sites lying in a state and lists none; unloaded until the data is in memory', () => {
    const iso = [...M.byState.keys()][0]!, sel = { kind: 'country' as const, id: iso }, clock = { on: false, year: 2026 };
    const sec = (loaded: Parameters<typeof crossLens>[3]) => crossLens(db, sel, clock, loaded).sections.find((s) => s.lens === 'milsites')!;
    expect(sec({}).data).toBe('unloaded');
    const got = sec({ milsites: M });
    expect(got.items).toEqual([]);
    expect(got.counts).toEqual([{ key: 'dz.xl.n.milsites', n: M.byState.get(iso)!.length }]);
  });
});
