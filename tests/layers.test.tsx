// The multi-layer map (batch C4): the layer registry, what each lens layer draws over the active lens, the keys in the
// lens card, the layers panel, the share link and the shared year.

import { buildUcdp, setUcdp, type Ucdp } from '../src/data/ucdp';
import { buildViolence, setViolence, type RawCells, type Violence } from '../src/data/violence';
import { buildMilsites, setMilsites, type Milsites } from '../src/data/milsites';
import { buildPorts, setPorts, type Ports } from '../src/data/ports';
import fs from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { hashToken, parseHash } from '../src/app/hash';
import { atlas, initialState, useAtlas, type AtlasState, type Layers } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { LENSES } from '../src/config';
import { buildBorders, setBorders, unitsAt, type BorderMeta, type Borders } from '../src/data/borders';
import { build } from '../src/data/build';
import { buildEnergy, setEnergy, type Energy, type EnergyMeta } from '../src/data/energy';
import { buildIndustry, setIndustry, type Facility, type Industry, type IndustryMeta } from '../src/data/industry';
import { buildPower, setPower, type Power, type PowerMeta } from '../src/data/power';
import type { Topology } from '../src/data/topo';
import type { DB } from '../src/data/types';
import { activeConflicts, buildScene, overlayCounts, tiesInTime, visibleNuclear, visiblePipes, visiblePlants, windowEvents, type Scene } from '../src/features/map/engine/scene';
import { Legend } from '../src/features/map/Legend';
import { MapControls } from '../src/features/map/MapControls';
import { BASE_ONLY, OVERLAYS, OVERLAY_BY_ID, activeOverlays, canOverlay, overlayData, startOverlayData, type OverlayId } from '../src/features/map/overlays';
import { sourcesFor } from '../src/features/map/saveImage';
import '../src/i18n/core';
import { pickKey, translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
let db: DB, E: Energy, W: Power, X: Industry, B: Borders, U: Ucdp, MS: Milsites, PT: Ports;
let VI: Violence, VC: RawCells;
const install = () => { setEnergy(E); setPower(W); setIndustry(X); setBorders(B); setUcdp(U); setMilsites(MS); setPorts(PT); setViolence(VI, VC); };
const uninstall = () => { setEnergy(null); setPower(null); setIndustry(null); setBorders(null); setUcdp(null); setMilsites(null); setPorts(null); setViolence(null); };
beforeAll(() => {
  db = build(readRaw());
  E = buildEnergy(read('energy/pipelines.topo.json') as Topology, read('energy/lng.json'), read('energy/meta.json') as EnergyMeta, read('energy/fields.json'));
  W = buildPower(read('power/plants.json'), read('power/meta.json') as PowerMeta);
  X = buildIndustry(read('industry/sites.json') as Facility[], read('industry/meta.json') as IndustryMeta);
  B = buildBorders(read('history/cshapes.topo.json') as Topology, read('history/meta.json') as BorderMeta);
  U = buildUcdp(read('ucdp/territory.json'), read('ucdp/territory-points.json'));
  MS = buildMilsites(read('milsites/sites.json'), read('milsites/meta.json'));
  PT = buildPorts(read('ports/ports.json'), read('ports/meta.json'));
  VI = buildViolence(read('violence/violence.json'), read('violence/meta.json'));
  VC = read('violence/cells.json') as RawCells;
  install();
});
afterEach(() => { atlas.reset(); localStorage.clear(); install(); vi.unstubAllGlobals(); history.replaceState(null, '', '#'); });
afterAll(uninstall);

const IDS = OVERLAYS.map((o) => o.id);
/** No lens layer on (the disputed hatching is on by default). */
const NONE = Object.fromEntries(IDS.map((id) => [id, false])) as Partial<Layers>;
const S = (patch: Partial<AtlasState> = {}, on: OverlayId[] = [], filters: Partial<AtlasState['filters']> = {}): AtlasState => {
  const s = initialState();
  return { ...s, ...patch, layers: { ...s.layers, ...NONE, ...Object.fromEntries(on.map((id) => [id, true])) }, filters: { ...s.filters, ...filters } };
};
const scene = (s: AtlasState) => buildScene(db, s, pal());
const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tick = () => act(() => new Promise<void>((r) => { setTimeout(r, 0); }));
const marks = (sc: Scene) => sc.markers.length + sc.points.length + sc.arcs.length + sc.polys.length + sc.under.length + sc.lines.reduce((n, l) => n + l.items.length, 0);

describe('the layer registry', () => {
  test('every layer is a key of the store’s layers, comes from a lens, and is off at first except the disputed hatching', () => {
    const layers = initialState().layers;
    expect(new Set(IDS).size).toBe(IDS.length);
    for (const o of OVERLAYS) {
      expect(Object.hasOwn(layers, o.id), o.id).toBe(true);
      expect(LENSES.some((l) => l.id === o.lens), o.id).toBe(true);
      expect(layers[o.id], o.id).toBe(o.id === 'disputed');
      expect(OVERLAY_BY_ID[o.id]).toBe(o);
    }
  });

  test('the lenses that only colour the states are a base only; every other lens has one layer', () => {
    expect(BASE_ONLY).toEqual(['overview', 'religion', 'defense', 'arms', 'blocs', 'displacement', 'minerals', 'sanctions', 'food', 'aid', 'peace', 'disasters', 'petro']);
    for (const l of LENSES) expect(OVERLAYS.filter((o) => o.lens === l.id).length, l.id).toBe(BASE_ONLY.includes(l.id) ? 0 : 1);
  });

  test('a layer goes over every lens but its own, and the active ones come in drawing order', () => {
    for (const o of OVERLAYS) for (const l of LENSES) expect(canOverlay(o, l.id)).toBe(o.lens !== l.id);
    const s = S({ lens: 'pipelines' }, ['arcs', 'pipelines', 'chokepoints', 'ethnic']);
    expect(activeOverlays(s).map((o) => o.id)).toEqual(['ethnic', 'chokepoints', 'arcs']);
    expect(activeOverlays(S({ lens: 'overview' }))).toEqual([]);
  });

  test('every layer has a name in Arabic and in English', () => {
    for (const id of IDS) for (const lang of ['ar', 'en'] as const) expect(translate(lang, 'map.lyr.' + id), `${id} ${lang}`).not.toBe('map.lyr.' + id);
    for (const id of IDS) expect(translate('ar', 'map.lyr.' + id)).not.toBe(translate('en', 'map.lyr.' + id));
  });

  test('only the layers whose files are not in the first load name a source, and each says where its data stands', () => {
    expect(OVERLAYS.filter((o) => o.sources).map((o) => o.id)).toEqual(['borders', 'pipelines', 'industry', 'ports', 'milsites', 'territory', 'violence']);
    uninstall();
    const s = S({}, ['pipelines', 'industry', 'borders', 'nuclear']);
    expect(activeOverlays(s).map((o) => overlayData(o, s))).toEqual(['loading', 'loading', 'loading', 'ready']);
    setEnergy(E);
    expect(overlayData(OVERLAY_BY_ID.pipelines, s)).toBe('ready');
    // the industry layer follows the lens's mode: power plants, or mines and heavy industry
    setIndustry(X);
    expect(overlayData(OVERLAY_BY_ID.industry, s)).toBe('loading');
    expect(overlayData(OVERLAY_BY_ID.industry, S({}, ['industry'], { industryMode: 'industry' }))).toBe('ready');
  });
});

describe('what the layers draw', () => {
  test('the base lens keeps the states: its fills, hatching and emphasis are the same with every layer on', () => {
    for (const lens of ['religion', 'overview', 'powers', 'conflicts'] as const) {
      const alone = scene(S({ lens })), all = scene(S({ lens }, IDS));
      expect([...all.fill], lens).toEqual([...alone.fill]);
      expect([...all.hatch], lens).toEqual([...alone.hatch]);
      expect(all.emph, lens).toEqual(alone.emph);
      expect(all.stripes, lens).toEqual(alone.stripes);
      expect(all.far, lens).toEqual(alone.far);
      expect(all.labels, lens).toEqual(alone.labels);
      expect(all.hideCountryLabels, lens).toBe(alone.hideCountryLabels);
      expect(marks(all), lens).toBeGreaterThan(marks(alone));
    }
  });

  test('each layer draws its lens’s marks, and the count it reports is what it drew', () => {
    const lensMarks = (lens: AtlasState['lens'], f: Partial<AtlasState['filters']> = {}) => scene(S({ lens }, [], f));
    for (const o of OVERLAYS) {
      const s = S({ lens: 'overview' }, [o.id]), sc = scene(s), n = overlayCounts(db, s, pal()).get(o.id)!;
      expect(n, o.id).toBeGreaterThan(0);
      expect(marks(sc), o.id).toBeGreaterThan(0);
      expect(sc.fill, o.id).toEqual(scene(S({ lens: 'overview' })).fill);
    }
    const of = (id: OverlayId) => scene(S({ lens: 'overview' }, [id]));
    expect(of('chokepoints').markers.map((m) => [m.kind, m.id])).toEqual(lensMarks('chokepoints').markers.map((m) => [m.kind, m.id]));
    expect(of('chokepoints').markers).toHaveLength(db.chokepoints.length);
    expect(of('resources').markers).toHaveLength(db.resources.sites.length);
    expect(of('events').markers.map((m) => m.id)).toEqual(windowEvents(db, S()).filter((e) => lensMarks('history').markers.some((m) => m.id === e.id)).map((e) => e.id));
    expect(of('conflicts').markers.map((m) => m.id).sort()).toEqual(activeConflicts(db, S()).map((c) => c.id).sort());
    expect(of('arcs').arcs.map((a) => a.id)).toEqual(lensMarks('powers').arcs.map((a) => a.id));
    expect(of('pipelines').lines.flatMap((l) => l.items.map((it) => it.id)).sort()).toEqual(visiblePipes(E, S()).map((p) => p.id).sort());
    expect(of('industry').points).toHaveLength(visiblePlants(W, S()).length);
    expect(of('industry').points.every((p) => p.kind === 'station' && p.keep)).toBe(true);
    expect(scene(S({ lens: 'overview' }, ['industry'], { industryMode: 'industry' })).points.every((p) => p.kind === 'facility')).toBe(true);
    // the reactors and the sites, whatever the nuclear lens's own mode
    const nuc = scene(S({ lens: 'overview' }, ['nuclear'], { nuclearMode: 'treaties', nuclearSites: false }));
    expect(nuc.points).toHaveLength(db.nuclear.plants.length);
    expect(nuc.markers).toHaveLength(db.nuclear.sites!.length);
    expect(nuc.bubbles).toEqual([]);
  });

  test('a lens of filled areas is drawn as outlines or hatching: no fill, and nothing to point at', () => {
    const eth = scene(S({ lens: 'religion' }, ['ethnic'])), own = scene(S({ lens: 'ethnic' }));
    expect(eth.polys).toHaveLength(own.polys.length);
    for (const p of eth.polys) { expect(p.fill).toBeUndefined(); expect(p.stroke).toBeDefined(); expect(p.width).toBeGreaterThan(0); expect(p.kind).toBeUndefined(); expect(p.hatch).toBeUndefined(); }
    expect(eth.polys.map((p) => p.stroke)).toEqual(own.polys.map((p) => p.stroke));
    const bd = scene(S({ lens: 'religion' }, ['borders'], { bordersYear: 1914 }));
    expect(bd.polys).toHaveLength(unitsAt(B, 1914).length);
    for (const p of bd.polys) { expect(p.fill).toBeUndefined(); expect(p.kind).toBeUndefined(); }
    // today's country names stay: the borders lens hides them, its layer does not
    expect(bd.hideCountryLabels).toBeUndefined();
    const dp = scene(S({ lens: 'religion' }, ['disputed']));
    expect(dp.under.length).toBeGreaterThan(50);
    for (const p of dp.under) { expect(p.hatch).toBe(true); expect(p.fill).toBeUndefined(); expect(p.kind).toBeUndefined(); }
  });

  test('a lens does not draw its own layer twice, and two layers keep their own marks side by side', () => {
    const own = scene(S({ lens: 'chokepoints' })), again = scene(S({ lens: 'chokepoints' }, ['chokepoints']));
    expect(again.markers).toHaveLength(own.markers.length);
    const two = scene(S({ lens: 'religion' }, ['pipelines', 'nuclear'], { religionConflicts: false }));
    expect(new Set(two.points.map((p) => p.kind))).toEqual(new Set(['field', 'plant']));
    expect(new Set(two.markers.map((m) => m.kind))).toEqual(new Set(['lng', 'nsite']));
    // the religion lens's own conflict marks are not repeated by the conflicts layer
    const rc = scene(S({ lens: 'religion' }, ['conflicts']));
    const ids = rc.markers.filter((m) => m.kind === 'conflict').map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('a layer whose data is not in draws nothing and reports nothing', () => {
    uninstall();
    const s = S({ lens: 'overview' }, ['pipelines', 'industry', 'borders']);
    expect(marks(scene(s))).toBe(0);
    expect([...overlayCounts(db, s, pal())]).toEqual([['borders', 0], ['pipelines', 0], ['industry', 0]]);
  });

  test('the saved image credits the datasets of every layer on the map', () => {
    const alone = sourcesFor(db, S({ lens: 'religion', lang: 'en' }));
    const more = sourcesFor(db, S({ lens: 'religion', lang: 'en' }, ['pipelines', 'borders', 'conflicts']));
    expect(more.length).toBeGreaterThan(alone.length);
    expect(more.join(' | ')).toContain('Global Energy Monitor');
    for (const line of alone) expect(more).toContain(line);
  });
});

describe('the shared year drives the dated layers', () => {
  const at = (year: number, on: OverlayId[], f: Partial<AtlasState['filters']> = {}) => S({ lens: 'overview', year, yearFilter: true }, on, f);

  test('the registry marks which layers are dated', () => {
    expect(OVERLAYS.filter((o) => o.dated).map((o) => o.id)).toEqual(['borders', 'pipelines', 'industry', 'nuclear', 'events', 'territory', 'violence', 'conflicts', 'arcs']);
  });

  test('relations: only the ties in force that year', () => {
    const ids = (y: number) => scene(at(y, ['arcs'])).arcs.map((a) => a.id).sort();
    const in1980 = new Set(tiesInTime(db, { year: 1980, yearFilter: true }).map((e) => e.id));
    expect(ids(1980).length).toBeGreaterThan(0);
    for (const id of ids(1980)) expect(in1980.has(id), id).toBe(true);
    expect(ids(1980)).not.toEqual(ids(2020));
    expect(ids(1980)).not.toEqual(scene(S({ lens: 'overview' }, ['arcs'])).arcs.map((a) => a.id).sort());
  });

  test('reactors, pipelines and power plants: those standing that year', () => {
    const nuc = scene(at(1980, ['nuclear']));
    expect(nuc.points.map((p) => p.id).sort()).toEqual(visibleNuclear(db, { year: 1980, yearFilter: true }).map((x) => x.p.id).sort());
    expect(nuc.points.length).toBeLessThan(db.nuclear.plants.length);
    // the sites' states are today's: none is drawn for a set year
    expect(nuc.markers).toEqual([]);
    const pipes = (s: AtlasState) => scene(s).lines.reduce((n, l) => n + l.items.length, 0);
    expect(pipes(at(1980, ['pipelines']))).toBe(visiblePipes(E, at(1980, [])).length);
    expect(pipes(at(1980, ['pipelines']))).toBeLessThan(pipes(S({ lens: 'overview' }, ['pipelines'])));
    expect(scene(at(1980, ['industry'])).points).toHaveLength(visiblePlants(W, at(1980, [])).length);
    expect(scene(at(1980, ['industry'])).points.length).toBeLessThan(scene(at(2020, ['industry'])).points.length);
  });

  test('conflicts, events and borders follow it too', () => {
    expect(scene(at(1950, ['conflicts'])).markers.map((m) => m.id).sort()).toEqual(activeConflicts(db, { year: 1950, yearFilter: true }).map((c) => c.id).sort());
    expect(scene(at(1950, ['conflicts'])).markers.length).toBeLessThan(scene(at(2026, ['conflicts'])).markers.length);
    const ev = (y: number) => scene(at(y, ['events'])).markers.map((m) => m.id);
    expect(ev(1950)).not.toEqual(ev(2000));
    // the events layer follows the year even when the map does not filter by it, as its lens does
    expect(scene(S({ lens: 'overview', year: 1950 }, ['events'])).markers.map((m) => m.id)).toEqual(ev(1950));
    // moving the shared year moves the borders' year (the store links them), and the layer draws that year
    atlas.set({ ...S({ lens: 'religion' }, ['borders']), year: 1950, yearFilter: true });
    expect(atlas.get().filters.bordersYear).toBe(1950);
    expect(scene(atlas.get()).polys).toHaveLength(unitsAt(B, 1950).length);
    atlas.set({ year: 1920 });
    expect(scene(atlas.get()).polys).toHaveLength(unitsAt(B, 1920).length);
    expect(unitsAt(B, 1920).length).not.toBe(unitsAt(B, 1950).length);
  });
});

describe('the share link carries the layers', () => {
  const open = (token: string) => { atlas.reset(); const p = parseHash(token, db); if (p?.patch) atlas.set(p.patch); return atlas.get(); };

  test.each(IDS.filter((id) => id !== 'disputed'))('%s goes into the link and comes back', (id) => {
    const s = { ...initialState(), lens: 'religion' as const, layers: { ...initialState().layers, [id]: true } };
    const token = hashToken(s, db);
    expect(token).toBe(`lens-religion?ly=${id}`);
    const back = open(token);
    expect(back.layers).toEqual(s.layers);
    expect(activeOverlays(back).map((o) => o.id)).toContain(id);
  });

  test('several layers, one switched off, with the year: the whole set survives a reload', () => {
    const s = { ...S({ lens: 'powers', year: 1975, yearFilter: true }, ['pipelines', 'nuclear', 'arcs', 'borders']), filters: { ...initialState().filters, bordersYear: 1975 } };
    const token = hashToken(s, db);
    expect(token).toBe('lens-powers?y=1975&t=1&ly=-disputed,arcs,nuclear,pipelines,borders');
    const back = open(token);
    expect(back.layers).toEqual(s.layers);
    expect([back.lens, back.year, back.yearFilter]).toEqual(['powers', 1975, true]);
    // the powers lens is the base: its own layer is in the link but is not drawn twice
    expect(activeOverlays(back).map((o) => o.id)).toEqual(['borders', 'pipelines', 'nuclear']);
    expect(hashToken(back, db)).toBe(token);
  });

  test('a link without layers turns them all off again, and an unknown layer name is skipped', () => {
    atlas.set(S({ lens: 'religion' }, ['pipelines', 'nuclear']));
    const p = parseHash('lens-religion?ly=nope,chokepoints', db)!;
    atlas.set(p.patch!);
    expect(activeOverlays(atlas.get()).map((o) => o.id)).toEqual(['disputed', 'chokepoints']);
  });
});

describe('a layer’s data loads when the layer is turned on, not before', () => {
  const fromDisk = vi.fn((url: string) => {
    const f = url.replace(/^.*\/data\//, '');
    return Promise.resolve({ ok: true, json: () => Promise.resolve(read(f)) });
  });

  test('nothing is fetched for the lens alone; turning a layer on fetches its files once and redraws', async () => {
    uninstall();
    fromDisk.mockClear();
    vi.stubGlobal('fetch', fromDisk);
    atlas.set(S({ lens: 'religion' }));
    const stop = startOverlayData();
    expect(fromDisk).not.toHaveBeenCalled();
    atlas.setLayer('nuclear', true);
    expect(fromDisk).not.toHaveBeenCalled();
    atlas.setLayer('borders', true);
    expect(fromDisk.mock.calls.map((c) => c[0].replace(/^.*\/data\//, '')).sort()).toEqual(['history/cshapes.topo.json', 'history/meta.json']);
    expect(overlayData(OVERLAY_BY_ID.borders, atlas.get())).toBe('loading');
    const before = atlas.get().layers;
    await tick(); await tick();
    expect(overlayData(OVERLAY_BY_ID.borders, atlas.get())).toBe('ready');
    // the scene is rebuilt from the store: the layers object is new, its content the same
    expect(atlas.get().layers).not.toBe(before);
    expect(atlas.get().layers).toEqual(before);
    expect(scene(atlas.get()).polys.length).toBeGreaterThan(100);
    expect(fromDisk).toHaveBeenCalledTimes(2);
    stop();
  });

  test('a link that opens with a layer on loads it at start; a failed load is said, not retried in a loop', async () => {
    uninstall();
    const failing = vi.fn(() => Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve(null) }));
    vi.stubGlobal('fetch', failing);
    atlas.set(parseHash('lens-religion?ly=pipelines', db)!.patch!);
    const stop = startOverlayData();
    expect(failing).toHaveBeenCalledTimes(4);
    await tick(); await tick();
    expect(overlayData(OVERLAY_BY_ID.pipelines, atlas.get())).toBe('failed');
    // nothing of the layer is drawn: the map is the lens alone
    expect(marks(scene(atlas.get()))).toBe(marks(scene({ ...atlas.get(), layers: { ...atlas.get().layers, pipelines: false } })));
    expect(scene(atlas.get()).lines).toEqual([]);
    atlas.setLayer('labels', false);
    expect(failing).toHaveBeenCalledTimes(4);
    stop();
  });
});

describe('the keys in the lens card', () => {
  const keyOf = (id: OverlayId) => document.querySelector<HTMLElement>(`#legend .lc-layer[data-layer-key="${id}"]`);
  const show = (s: AtlasState) => { atlas.set(s); return withDb(<Legend />); };

  test.each(IDS)('%s: on the map with its key, in Arabic and in English', (id) => {
    for (const lang of ['ar', 'en'] as const) {
      const s = S({ lens: 'overview', lang }, [id]);
      const { unmount } = show(s);
      const key = keyOf(id)!;
      expect(key, `${id} ${lang}`).not.toBeNull();
      expect(key.dataset.state).toBe('ready');
      expect(key.querySelector('.ly-name')!.textContent).toBe(translate(lang, 'map.lyr.' + id));
      // the header's count is what the scene draws, and the key has a row for what is drawn
      expect(key.querySelector('.ly-fold .n')!.textContent!.replace(/\D/g, '')).toBe(String(overlayCounts(db, s, pal()).get(id)));
      expect(key.querySelectorAll('.lc-keys li').length).toBeGreaterThan(0);
      for (const li of key.querySelectorAll('.lc-keys li')) expect(li.querySelector('.k-l')!.textContent!.length).toBeGreaterThan(0);
      expect(key.textContent).not.toMatch(/map\.ly\.|map\.lyr\./);
      unmount();
      atlas.reset();
    }
  });

  test('no key without a layer, none for the lens’s own layer, and one per layer otherwise', () => {
    const { unmount } = show(S({ lens: 'religion' }));
    expect(document.querySelector('#legend .lc-layers')).toBeNull();
    expect(document.querySelector('#legend .lc-plus')).toBeNull();
    unmount();
    show(S({ lens: 'chokepoints', lang: 'en' }, ['chokepoints', 'resources', 'arcs']));
    expect([...document.querySelectorAll<HTMLElement>('#legend .lc-layer')].map((x) => x.dataset.layerKey)).toEqual(['resources', 'arcs']);
    expect(document.querySelector<HTMLElement>('#legend .lc-plus')!.dataset.layersN).toBe('2');
    expect(document.querySelector('#legend .lc-layers')!.getAttribute('aria-label')).toBe('Layers on the map');
  });

  test('the card says the layers only share the map: overlap, never cause', () => {
    show(S({ lens: 'religion', lang: 'en' }, ['conflicts', 'pipelines']));
    const note = document.querySelector('#legend .ly-overlap')!.textContent!;
    expect(note).toBe(translate('en', 'map.ly.overlap'));
    expect(note).toMatch(/not evidence that one causes another/);
    expect(translate('ar', 'map.ly.overlap')).toMatch(/ليس دليلاً/);
    // nothing in the layers' keys relates one layer to another
    const text = document.querySelector('#legend .lc-layers')!.textContent!.replace(note, '');
    expect(text).not.toMatch(/because|due to|explains?|leads? to|drives?|caus/i);
  });

  test('documented and assessed ties stay apart in the relations key', () => {
    show(S({ lens: 'overview', lang: 'en' }, ['arcs']));
    const rows = [...keyOf('arcs')!.querySelectorAll('.lc-keys li')].map((li) => li.querySelector('.k-l')!.textContent);
    expect(rows).toContain(translate('en', 'map.kind.treaty'));
    expect(rows).toContain(translate('en', 'map.kind.assessed'));
  });

  test('the ethnic outlines carry the lens’s "indicative" warning', () => {
    show(S({ lens: 'overview', lang: 'ar' }, ['ethnic']));
    const warning = pickKey('ar', db.ethnic.meta as object, 'warning');
    expect(warning.length).toBeGreaterThan(10);
    expect(keyOf('ethnic')!.textContent).toContain(warning);
  });

  test('while a layer’s data loads, and when it failed, the key says so and shows no rows', () => {
    uninstall();
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    show(S({ lens: 'religion', lang: 'en' }, ['pipelines']));
    let key = keyOf('pipelines')!;
    expect(key.dataset.state).toBe('loading');
    expect(key.textContent).toContain(translate('en', 'map.ly.loading'));
    expect(key.querySelector('.lc-keys')).toBeNull();
    expect(key.querySelector('.ly-fold .n')).toBeNull();
    // the data arrives: the key takes its rows
    act(() => { setEnergy(E); useAtlas.setState({ layers: { ...atlas.get().layers } }); });
    key = keyOf('pipelines')!;
    expect(key.dataset.state).toBe('ready');
    expect(key.querySelectorAll('.lc-keys li').length).toBeGreaterThan(3);
  });

  test('a failed layer offers to try again', async () => {
    uninstall();
    const failing = vi.fn(() => Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve(null) }));
    vi.stubGlobal('fetch', failing);
    show(S({ lens: 'religion', lang: 'ar' }, ['industry'], { industryMode: 'industry' }));
    const stop = startOverlayData();
    expect(failing).toHaveBeenCalled();
    await tick(); await tick();
    const key = keyOf('industry')!;
    expect(key.dataset.state).toBe('failed');
    expect(key.textContent).toContain(translate('ar', 'map.ly.failed'));
    expect(key.querySelector('.lc-keys')).toBeNull();
    // nothing is asked for again until the reader asks
    const calls = failing.mock.calls.length;
    act(() => { atlas.setLayer('labels', false); });
    expect(failing.mock.calls.length).toBe(calls);
    fireEvent.click(key.querySelector('[data-act="layer-retry"]')!);
    expect(failing.mock.calls.length).toBeGreaterThan(calls);
    await tick(); await tick();
    expect(keyOf('industry')!.dataset.state).toBe('failed');
    stop();
  });

  test('a dated layer with nothing in the year says so instead of an empty key, and names the year it follows', () => {
    // no power reactor ran in 1940, and the sites are not drawn for a set year
    show(S({ lens: 'overview', lang: 'en', year: 1940, yearFilter: true }, ['nuclear', 'arcs'], { bordersYear: 1940 }));
    expect(overlayCounts(db, atlas.get(), pal()).get('nuclear')).toBe(0);
    const key = keyOf('nuclear')!;
    expect(key.dataset.state).toBe('empty');
    expect(key.textContent).toContain(translate('en', 'map.ly.emptyYear', { y: 1940 }));
    expect(key.querySelector('.lc-keys')).toBeNull();
    act(() => { atlas.set({ year: 1990 }); });
    expect(keyOf('nuclear')!.dataset.state).toBe('ready');
    expect(keyOf('nuclear')!.textContent).toContain(translate('en', 'map.ly.year', { y: 1990 }));
    expect(keyOf('arcs')!.textContent).toContain(translate('en', 'map.ly.year', { y: 1990 }));
  });

  test('the nuclear key says why the sites are not drawn for a set year', () => {
    show(S({ lens: 'overview', lang: 'en', year: 1985, yearFilter: true }, ['nuclear'], { bordersYear: 1985 }));
    expect(keyOf('nuclear')!.textContent).toContain(translate('en', 'map.ly.n.nuclearYear'));
  });

  test('a key folds, and its button takes the layer off the map', () => {
    show(S({ lens: 'religion', lang: 'en' }, ['chokepoints', 'resources']));
    const key = keyOf('chokepoints')!;
    const fold = key.querySelector<HTMLButtonElement>('[data-act="layer-fold"]')!;
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(fold);
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    expect(key.querySelector<HTMLElement>('.ly-body')!.hidden).toBe(true);
    const off = key.querySelector<HTMLButtonElement>('[data-act="layer-off"]')!;
    expect(off.getAttribute('aria-label')).toBe('Remove the layer: Chokepoints');
    fireEvent.click(off);
    expect(atlas.get().layers.chokepoints).toBe(false);
    expect(keyOf('chokepoints')).toBeNull();
    expect(keyOf('resources')).not.toBeNull();
  });

  test('layers that are read from their key say so; the ones that can be opened do not', () => {
    show(S({ lens: 'religion', lang: 'en' }, ['disputed', 'ethnic', 'chokepoints']));
    const readOnly = translate('en', 'map.ly.readOnly');
    expect(keyOf('disputed')!.textContent).toContain(readOnly);
    expect(keyOf('ethnic')!.textContent).toContain(readOnly);
    expect(keyOf('chokepoints')!.textContent).not.toContain(readOnly);
    expect(OVERLAYS.filter((o) => !o.interactive).map((o) => o.id)).toEqual(['disputed', 'ethnic', 'borders']);
  });
});

describe('the layers panel', () => {
  const api = { zoom: () => {}, reset: () => {} };
  const box = (id: string) => document.querySelector<HTMLInputElement>(`#mapctl-layers input[data-layer="${id}"]`)!;

  test('the base map’s layers and every lens layer, each a checkbox that follows the store', () => {
    atlas.set(S({ lens: 'religion', lang: 'en' }, ['disputed']));
    withDb(<MapControls api={api} />);
    for (const id of ['labels', 'graticule', 'boundaries', 'provinces', 'seas', 'rivers', 'cities', ...IDS]) expect(box(id), id).not.toBeNull();
    expect(document.querySelectorAll('#mapctl-layers input[type="checkbox"]')).toHaveLength(7 + IDS.length);
    expect(box('disputed').checked).toBe(true);
    expect(box('pipelines').checked).toBe(false);
    fireEvent.click(box('pipelines'));
    expect(atlas.get().layers.pipelines).toBe(true);
    expect(box('pipelines').checked).toBe(true);
    fireEvent.click(box('pipelines'));
    expect(atlas.get().layers.pipelines).toBe(false);
    const text = document.getElementById('mapctl-layers')!.textContent!;
    expect(text).toContain(translate('en', 'map.ly.lensesHint'));
    expect(text).toContain(translate('en', 'map.ly.baseOnly'));
  });

  test('the active lens’s own layer is shown as on the map already and cannot be switched', () => {
    atlas.set(S({ lens: 'chokepoints', lang: 'ar' }));
    withDb(<MapControls api={api} />);
    expect(box('chokepoints').disabled).toBe(true);
    expect(box('chokepoints').checked).toBe(true);
    expect(box('chokepoints').closest('label')!.textContent).toContain(translate('ar', 'map.ly.isBase'));
    expect(box('resources').disabled).toBe(false);
    expect(atlas.get().layers.chokepoints).toBe(false);
  });

  test('a layer that is loading or failed is tagged in the panel', () => {
    uninstall();
    atlas.set(S({ lens: 'religion', lang: 'en' }, ['pipelines']));
    withDb(<MapControls api={api} />);
    expect(box('pipelines').closest('label')!.querySelector('.ctl-tag')!.textContent).toBe(translate('en', 'map.ly.tagLoading'));
    expect(box('nuclear').closest('label')!.querySelector('.ctl-tag')).toBeNull();
  });
});
