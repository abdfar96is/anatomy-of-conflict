// The GeoEPR trial (batch C6): the built file, the model and its years, the Ethnic lens's second source on the map and
// in its card, the dossier of a settlement area, the share link, and the credit on a saved image.

import fs from 'node:fs';
import path from 'node:path';
import * as d3 from 'd3';
import { act, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { hashToken, parseHash } from '../src/app/hash';
import { atlas, initialState, type AtlasState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { EPR_DRAWN, EPR_TYPES, EPR_TYPE_LABEL, buildGeoEpr, eprAt, eprAtlasGroup, eprIn, eprName, eprState, eprYear, setGeoEpr, type EprMeta, type GeoEpr } from '../src/data/geoepr';
import type { Topology } from '../src/data/topo';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import '../src/features/dossier/kinds/epr.strings';
import '../src/features/ethnic/strings';
import { buildScene, visibleEpr } from '../src/features/map/engine/scene';
import { Legend } from '../src/features/map/Legend';
import { sourcesFor } from '../src/features/map/saveImage';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
let db: DB, G: GeoEpr, meta: EprMeta;
beforeAll(() => {
  db = build(readRaw());
  meta = read('ethnic/geoepr.meta.json') as EprMeta;
  G = buildGeoEpr(read('ethnic/geoepr.topo.json') as Topology, meta);
});
afterEach(() => { atlas.reset(); localStorage.clear(); setGeoEpr(null); vi.unstubAllGlobals(); history.replaceState(null, '', '#'); });

const en = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
const ar = (key: string, vars?: Record<string, string | number>) => translate('ar', key, vars);
const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const S = (patch: Partial<AtlasState> = {}, filters: Partial<AtlasState['filters']> = {}): AtlasState => ({ ...initialState(), ...patch, filters: { ...initialState().filters, ...filters } });
const q = (sel: string) => document.querySelector<HTMLElement>(sel);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const KURDS_IRQ = '64501000_0';

describe('the built file', () => {
  test('its counts are the meta file’s, every entry is whole, and the source and licence are stated', () => {
    expect(G.entries).toHaveLength(meta.rows.entries);
    expect(G.entries.filter((e) => e.feature)).toHaveLength(meta.rows.withOutline);
    // one row's geometry in the source is slivers with no area (the source records 0 km² for it): kept as a row, not drawn
    expect(meta.rows.outlineLost).toBe(1);
    expect(new Set(G.entries.map((e) => e.id)).size).toBe(G.entries.length);
    // every row of the source is accounted for: one period per row
    expect(G.entries.reduce((n, e) => n + e.periods.length, 0)).toBe(meta.rows.source);
    expect(Object.values(meta.rows.byType).reduce((a, b) => a + b, 0)).toBe(meta.rows.source);
    expect(meta.range).toEqual([1946, 2021]);
    for (const e of G.entries) {
      expect(EPR_TYPES).toContain(e.type);
      expect(e.name).toBeTruthy();
      expect(meta.states[e.state], e.state).toBeTruthy();
      for (const [from, to] of e.periods) { expect(from).toBeLessThanOrEqual(to); expect(from).toBeGreaterThanOrEqual(1946); expect(to).toBeLessThanOrEqual(2021); }
    }
    expect(meta.source.license).toBe('CC BY-NC-SA 4.0');
    expect(meta.source.url).toBe('https://icr.ethz.ch/data/epr/geoepr/');
    expect(meta.source.citation).toContain('Vogt');
    // the types of the codebook, in its order, as the model names them
    expect(meta.types).toHaveLength(EPR_TYPES.length);
    for (const ty of EPR_TYPES) { expect(EPR_TYPE_LABEL[ty].ar).toBeTruthy(); expect(EPR_TYPE_LABEL[ty].en).toBeTruthy(); }
  });

  test('a statewide group carries its state\u2019s outline and the types the source gives no area carry none; an outline is wound the way the map reads it', () => {
    for (const e of G.entries) if (e.type === 'urban' || e.type === 'migrant') expect(e.feature, e.id).toBeNull();
    for (const e of G.entries) if (e.type === 'statewide') expect(e.feature, e.id).not.toBeNull();
    const drawn = G.entries.filter((e) => e.feature);
    // a ring wound the wrong way would cover the rest of the globe
    for (const e of drawn) { const a = d3.geoArea(e.feature!); expect(a, e.id).toBeGreaterThan(0); expect(a, e.id).toBeLessThan(2 * Math.PI); }
    // simplified, not redrawn: half the areas keep nearly all the area the source records
    const R = 6371, ratio = drawn.filter((e) => e.km2).map((e) => (d3.geoArea(e.feature!) * R * R) / e.km2!).sort((a, b) => a - b);
    expect(ratio[Math.floor(ratio.length / 2)]).toBeGreaterThan(0.97);
    expect(ratio[Math.floor(ratio.length / 2)]).toBeLessThan(1.03);
    expect(ratio[Math.floor(ratio.length * 0.05)]).toBeGreaterThan(0.7);
  });

  test('it is not part of the first load', () => {
    const files = fs.readFileSync(path.resolve(__dirname, '../src/data/files.ts'), 'utf8');
    expect(files).not.toContain('geoepr');
    expect(db.exists('epr', KURDS_IRQ)).toBe(false);
    setGeoEpr(G);
    expect(db.exists('epr', KURDS_IRQ)).toBe(true);
  });
});

describe('the model and its years', () => {
  test('a year shows the entries whose periods cover it; outside the data’s range the nearest year is shown', () => {
    expect(eprYear(G, 2026)).toBe(2021);
    expect(eprYear(G, 1900)).toBe(1946);
    expect(eprYear(G, 1980)).toBe(1980);
    expect(eprAt(G, 2026)).toEqual(eprAt(G, 2021));
    const at80 = eprAt(G, 1980);
    expect(at80.length).toBeGreaterThan(0);
    for (const e of at80) expect(e.periods.some(([a, b]) => a <= 1980 && 1980 <= b)).toBe(true);
    for (const e of G.entries) if (!at80.includes(e)) expect(eprIn(e, 1980)).toBe(false);
    // the map changed: states that did not exist in 1980 have no entries then
    expect(at80.some((e) => e.state === 'Kazakhstan')).toBe(false);
    expect(eprAt(G, 2021).some((e) => e.state === 'Kazakhstan')).toBe(true);
    expect(at80.some((e) => e.state === 'Yugoslavia')).toBe(true);
  });

  test('names: Arabic only where the atlas already has the same name; the rest stay as the source writes them', () => {
    const kurds = G.byId.get(KURDS_IRQ)!;
    expect(kurds.name).toBe('Kurds');
    expect(kurds.state).toBe('Iraq');
    expect(eprAtlasGroup(db, kurds)?.id).toBe('kurds');
    expect(eprName(db, kurds, 'ar')).toBe(db.ethnic.groups.get('kurds')!.nameAr);
    expect(eprName(db, kurds, 'en')).toBe('Kurds');
    expect(eprState(G, kurds, 'ar')).toBe(meta.states.Iraq);
    expect(eprState(G, kurds, 'en')).toBe('Iraq');
    const other = G.entries.find((e) => !eprAtlasGroup(db, e))!;
    expect(eprName(db, other, 'ar')).toBe(other.name);
    setGeoEpr(G);
    expect(db.nameOf('epr', KURDS_IRQ, 'ar')).toBe(db.ethnic.groups.get('kurds')!.nameAr);
  });
});

describe('the Ethnic lens’s second source on the map', () => {
  test('the atlas’s own extents by default; GeoEPR’s areas for the year when chosen, and nothing before the data is in', () => {
    const own = buildScene(db, S({ lens: 'ethnic' }), pal());
    expect(own.polys.length).toBe(db.ethnic.features.length);
    expect(own.polys.every((p) => p.kind === 'group')).toBe(true);
    expect(buildScene(db, S({ lens: 'ethnic' }, { ethnicSource: 'geoepr' }), pal()).polys).toEqual([]);
    setGeoEpr(G);
    const now = buildScene(db, S({ lens: 'ethnic' }, { ethnicSource: 'geoepr' }), pal());
    const shown = visibleEpr(S());
    expect(now.polys.map((p) => p.id).sort()).toEqual(shown.map((e) => e.id).sort());
    expect(now.polys.every((p) => p.kind === 'epr')).toBe(true);
    expect(now.labels.filter((l) => l.kind === 'group')).toEqual([]);
    expect(shown).toEqual(eprAt(G, 2021).filter((e) => e.feature && EPR_DRAWN.includes(e.type)));
    // larger areas are drawn first, so a smaller one on top wins the pointer
    const km = now.polys.map((p) => G.byId.get(p.id!)!.km2 ?? 0);
    expect(km).toEqual([...km].sort((a, b) => b - a));
    // the shared year
    const then = buildScene(db, S({ lens: 'ethnic', year: 1980, yearFilter: true }, { ethnicSource: 'geoepr' }), pal());
    expect(then.polys.map((p) => p.id).sort()).toEqual(eprAt(G, 1980).filter((e) => e.feature && EPR_DRAWN.includes(e.type)).map((e) => e.id).sort());
    expect(then.polys.length).not.toBe(now.polys.length);
    // the atlas's own view is untouched by the data being in memory
    expect(buildScene(db, S({ lens: 'ethnic' }), pal()).polys).toEqual(own.polys);
  });

  test('the ethnic layer over another lens stays the atlas’s own extents', () => {
    setGeoEpr(G);
    const s = S({ lens: 'conflicts' }, { ethnicSource: 'geoepr' });
    const sc = buildScene(db, { ...s, layers: { ...s.layers, ethnic: true } }, pal());
    const outlines = sc.polys.filter((p) => !p.hatch && !p.kind);
    expect(outlines).toHaveLength(db.ethnic.features.length);
    expect(sc.polys.some((p) => p.kind === 'epr')).toBe(false);
  });

  test('a selected area is outlined, and a saved image credits the dataset that is on the map', () => {
    setGeoEpr(G);
    const sc = buildScene(db, S({ lens: 'ethnic', selection: { kind: 'epr', id: KURDS_IRQ } }, { ethnicSource: 'geoepr' }), pal());
    expect(sc.selPolys).toHaveLength(1);
    expect(sc.selPolys[0]!.feature).toBe(G.byId.get(KURDS_IRQ)!.feature);
    const credit = (s: AtlasState) => sourcesFor(db, s).join(' | ');
    expect(credit(S({ lens: 'ethnic', lang: 'en' }, { ethnicSource: 'geoepr' }))).toContain('International Conflict Research, ETH Zurich (CC BY-NC-SA 4.0)');
    expect(credit(S({ lens: 'ethnic', lang: 'en' }))).not.toContain('ETH Zurich');
    expect(db.datasetById.get('geoepr-2021')).toBeTruthy();
    // the reference no longer calls the dataset PRIO's
    expect(JSON.stringify(db.referenceById.get('geoepr'))).not.toContain('PRIO');
  });
});

describe('the lens card', () => {
  test('the source is chosen from the card; choosing GeoEPR asks for its two files and says it is loading', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn((u: string) => { asked.push(String(u)); return new Promise(() => {}); }));
    atlas.set({ lang: 'en', lens: 'ethnic' });
    withDb(<Legend />);
    expect(asked).toEqual([]);
    const chip = (id: string) => q(`#legend [data-key="ethnicSource"][data-val="${id}"]`)!;
    expect(chip('atlas')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('geoepr')).toHaveTextContent(en('ep.src.geoepr'));
    fireEvent.click(chip('geoepr'));
    expect(atlas.get().filters.ethnicSource).toBe('geoepr');
    await act(() => Promise.resolve());
    expect(q('#legend [data-k="ep-state"]')).toHaveAttribute('data-state', 'loading');
    expect(q('#legend')).toHaveTextContent(en('ep.loading'));
    expect(asked.map((u) => u.replace(/^.*data\//, '')).sort()).toEqual(['ethnic/geoepr.meta.json', 'ethnic/geoepr.topo.json']);
    // the atlas's own caveat belongs to its own extents
    expect(q('#legend [data-key="ethnicFamily"]')).toBeNull();
  });

  test.each(['en', 'ar'] as const)('with the data in (%s): the year’s counts by type, what has no area, the trial’s terms and the licence', (lang) => {
    setGeoEpr(G);
    atlas.set({ lang, lens: 'ethnic' });
    atlas.setFilter('ethnicSource', 'geoepr');
    withDb(<Legend />);
    const tr = lang === 'en' ? en : ar;
    const card = q('#legend [data-k="ep-state"]')!;
    expect(card).toHaveAttribute('data-state', 'ready');
    expect(card).toHaveAttribute('data-year', '2021');
    const all = eprAt(G, 2021);
    const rows = qa('#legend [data-k="ep-state"] .lc-keys li');
    expect(rows).toHaveLength(EPR_DRAWN.length);
    EPR_DRAWN.forEach((ty, i) => {
      expect(rows[i]).toHaveTextContent(EPR_TYPE_LABEL[ty][lang]);
      expect(Number(rows[i]!.textContent!.replace(/\D/g, ''))).toBe(all.filter((e) => e.type === ty && e.feature).length);
    });
    expect(card).toHaveTextContent(tr('ep.lg.last', { y: 2021 }));
    expect(card).toHaveTextContent(tr('ep.lg.trial'));
    expect(card.querySelector(`a[href="${meta.source.licenseUrl}"]`)).toHaveTextContent('CC BY-NC-SA 4.0');
    expect(card.querySelector(`a[href="${meta.source.url}"]`)).toHaveTextContent('GeoEPR 2021');
    // the year: followed inside the data's range, and said when the atlas's year is beyond it
    act(() => { atlas.set({ year: 1980, yearFilter: true }); });
    expect(q('#legend [data-k="ep-state"]')).toHaveAttribute('data-year', '1980');
    expect(q('#legend [data-k="ep-apart"]')).toBeNull();
    act(() => { atlas.set({ year: 2026 }); });
    expect(q('#legend [data-k="ep-apart"]')).toHaveTextContent(tr('ep.lg.last', { y: 2021 }));
    act(() => { atlas.set({ year: 1920 }); });
    expect(q('#legend [data-k="ep-apart"]')).toHaveTextContent(tr('ep.lg.first', { y: 1946, a: 1920 }));
  });

  test('every string of the trial exists in both languages', () => {
    const keys = ['ep.source', 'ep.src.atlas', 'ep.src.geoepr', 'ep.loading', 'ep.failed', 'ep.retry', 'ep.lg.year', 'ep.lg.last', 'ep.lg.first', 'ep.lg.noArea', 'ep.lg.statewide', 'ep.lg.trial', 'ep.lg.shape', 'ep.lg.names', 'ep.lg.licence',
      'dz.kind.epr', 'ep.dz.state', 'ep.dz.type', 'ep.dz.periods', 'ep.dz.area', 'ep.dz.km2', 'ep.dz.nameNote', 'ep.dz.renamed', 'ep.dz.trial', 'ep.dz.inState', 'ep.dz.inStateNote', 'ep.dz.statewide', 'ep.dz.others', 'ep.dz.othersNote', 'ep.dz.noArea', 'ep.dz.same', 'ep.dz.sameNote', 'ep.dz.atlas', 'ep.dz.atlasNote', 'ep.dz.source', 'ep.dz.codebook', 'ep.dz.show'];
    for (const k of keys) { expect(en(k), k).not.toBe(k); expect(ar(k), k).not.toBe(k); expect(ar(k), k).not.toBe(en(k)); }
  });
});

describe('the dossier of a settlement area', () => {
  test('what the source codes, its source and licence, and the two lists that are matches by name only, said to be so', () => {
    setGeoEpr(G);
    atlas.set({ lang: 'en', lens: 'ethnic' });
    atlas.setFilter('ethnicSource', 'geoepr');
    withDb(<Dossier />);
    act(() => { atlas.select('epr', KURDS_IRQ, { fly: false }); });
    const e = G.byId.get(KURDS_IRQ)!, dz = document.getElementById('dossier')!;
    expect(dz).toHaveAttribute('data-kind', 'epr');
    expect(document.getElementById('dz-title')).toHaveTextContent('Kurds');
    expect(dz).toHaveTextContent(en('dz.kind.epr'));
    expect(dz).toHaveTextContent(en('ep.dz.trial'));
    expect(dz).toHaveTextContent(EPR_TYPE_LABEL[e.type].en);
    expect(qa('#dz-a-periods [data-act="epr-period"]')).toHaveLength(e.periods.length);
    const same = G.entries.filter((o) => o.name === 'Kurds' && o.gw !== e.gw && o.feature && eprIn(o, 2021));
    expect(qa('#dz-a-same [data-sel-kind="epr"]').map((b) => b.dataset.selId).sort()).toEqual(same.map((o) => o.id).sort());
    expect(document.getElementById('dz-a-same')).toHaveTextContent(en('ep.dz.sameNote'));
    expect(q('#dz-a-atlas [data-sel-kind="group"]')).toHaveAttribute('data-sel-id', 'kurds');
    expect(document.getElementById('dz-a-atlas')).toHaveTextContent(en('ep.dz.atlasNote'));
    const src = document.getElementById('dz-a-source')!;
    expect(src.querySelector(`a[href="${meta.source.url}"]`)).not.toBeNull();
    expect(src.querySelector(`a[href="${meta.source.licenseUrl}"]`)).toHaveTextContent('CC BY-NC-SA 4.0');
    expect(src).toHaveTextContent(meta.source.citation);
    // a period sets the atlas's year inside it
    fireEvent.click(q('#dz-a-periods [data-act="epr-period"]')!);
    expect(atlas.get().yearFilter).toBe(true);
    expect(atlas.get().year).toBe(2021);
    // opening the atlas's own file of that name goes back to the atlas's extents
    fireEvent.click(q('#dz-a-atlas [data-sel-kind="group"]')!);
    expect(atlas.get().selection).toEqual({ kind: 'group', id: 'kurds' });
    expect(atlas.get().filters.ethnicSource).toBe('atlas');
  });

  test('an area\u2019s file lists the other groups the source codes in that state, the statewide ones too', () => {
    setGeoEpr(G);
    atlas.set({ lang: 'en', lens: 'ethnic' });
    withDb(<Dossier />);
    // Jordan: the source codes Jordanian Arabs as statewide and Palestinian Arabs with an area inside the state
    act(() => { atlas.select('epr', '66302000_0', { fly: false }); });
    // the atlas shows this area under its own name, says what the source writes, and leaves the outline as built
    expect(document.getElementById('dz-title')).toHaveTextContent('Jordanian Arabs');
    // the change of name is said once, with the source at the foot of the file, and the file leaves the area figure out
    expect(document.getElementById('dz-a-source')).toHaveTextContent(en('ep.dz.renamed', { n: 'Palestinian Arabs' }));
    expect(document.getElementById('dossier')).not.toHaveTextContent(en('ep.dz.area'));
    const e = G.byId.get('66302000_0')!;
    expect([e.name, e.sourceName, e.km2, e.type]).toEqual(['Jordanian Arabs', 'Palestinian Arabs', 21173, 'regionalUrban']);
    expect(G.entries.filter((o) => o.sourceName)).toEqual([e]);
    const sec = document.getElementById('dz-a-in-state')!;
    const jo = G.entries.find((o) => o.name === 'Jordanian Arabs' && o.type === 'statewide' && eprIn(o, 2021))!;
    expect(sec.querySelector(`[data-sel-kind="epr"][data-sel-id="${jo.id}"]`)).toHaveTextContent(`Jordanian Arabs · ${EPR_TYPE_LABEL.statewide.en}`);
    // the statewide group is on the map, over the whole state, and its file says what its area is
    expect(visibleEpr(S()).map((o) => o.id)).toContain(jo.id);
    act(() => { atlas.select('epr', jo.id, { fly: false }); });
    expect(document.getElementById('dossier')).toHaveTextContent(en('ep.dz.statewide'));
    expect(sec).toHaveTextContent(`Christians · ${EPR_TYPE_LABEL.urban.en}`);
    expect(sec).toHaveTextContent(en('ep.dz.inStateNote'));
  });

  test('in Arabic a name the atlas does not have stays in English, and the file says so', () => {
    setGeoEpr(G);
    atlas.set({ lang: 'ar', lens: 'ethnic' });
    withDb(<Dossier />);
    const other = G.entries.find((e) => !eprAtlasGroup(db, e) && e.feature)!;
    act(() => { atlas.select('epr', other.id, { fly: false }); });
    expect(document.getElementById('dz-title')).toHaveTextContent(other.name);
    expect(document.getElementById('dossier')).toHaveTextContent(ar('ep.dz.nameNote'));
    expect(document.getElementById('dossier')).toHaveTextContent(meta.states[other.state]!);
  });
});

describe('the share link', () => {
  test('the source is a filter of the link, and an area’s own link brings the lens and the source with it', () => {
    expect(hashToken(S({ lens: 'ethnic' }, { ethnicSource: 'geoepr' }), db)).toBe('lens-ethnic?ethnicSource=geoepr');
    expect(hashToken(S({ lens: 'ethnic' }), db)).toBe('lens-ethnic');
    expect(parseHash('lens-ethnic?ethnicSource=geoepr', db)!.patch!.filters!.ethnicSource).toBe('geoepr');
    expect(parseHash('lens-ethnic?ethnicSource=other', db)!.patch!.filters!.ethnicSource).toBe('atlas');
    // labelling by language (batch D4) was removed at the owner's request: its links still open the lens, on group names
    expect('ethnicLabel' in initialState().filters).toBe(false);
    expect(parseHash('lens-ethnic/lang', db)!.patch).toMatchObject({ lens: 'ethnic', view: null });
    const old = parseHash('lens-ethnic?ethnicLabel=language&ethnicSource=geoepr', db)!.patch!;
    expect(old.lens).toBe('ethnic');
    expect(old.filters!.ethnicSource).toBe('geoepr');
    expect('ethnicLabel' in old.filters!).toBe(false);
    expect(parseHash('group-druze?l=ethnic&ethnicLabel=language', db)!.patch).toMatchObject({ lens: 'ethnic', selection: { kind: 'group', id: 'druze' } });
    expect(buildScene(db, S({ lens: 'ethnic' }), pal()).labels.find((l) => l.id === 'druze')!.text).toBe(db.ethnic.groups.get('druze')!.nameAr);
    const sel = { kind: 'epr' as const, id: KURDS_IRQ };
    expect(hashToken(S({ lens: 'ethnic', selection: sel }, { ethnicSource: 'geoepr' }), db)).toBe(`epr-${KURDS_IRQ}`);
    // read before the data is in: the link is accepted and the lens loads it
    const back = parseHash(`epr-${KURDS_IRQ}`, db)!;
    expect(back.patch!.selection).toEqual(sel);
    expect(back.patch!.lens).toBe('ethnic');
    expect(back.patch!.filters!.ethnicSource).toBe('geoepr');
    expect(back.fly).toBeUndefined();
    setGeoEpr(G);
    expect(parseHash(`epr-${KURDS_IRQ}`, db)!.fly).toEqual(sel);
    expect(parseHash(`epr-${KURDS_IRQ}?y=1980&t=1`, db)!.patch!.filters!.ethnicSource).toBe('geoepr');
    expect(parseHash('epr-nonsense', db)).toBeNull();
  });
});
