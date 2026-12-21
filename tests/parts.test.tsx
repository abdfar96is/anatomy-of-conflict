// The on-demand parts of the data (Phase F): the first load holds what the overview map draws; the data of the other
// lenses, files and views (`world`), the actors and drivers (`graph`) and the corrections stay out of it, and a model
// that receives them later is the model the full build gives.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { hashParts } from '../src/app/hash';
import { atlas, bindModel, dropHold, holdState, initialState, retryHold, useAtlas, worldNeeded } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { attachPart, build } from '../src/data/build';
import { CONFLICT_CORE, DEFERRED_FILES, FILES, PACKED, PARTS, type FileKey, type Part } from '../src/data/files';
import { loadAll } from '../src/data/load';
import { hasPart, loadPart, partFailed, partsVersion } from '../src/data/parts';
import type { DB, RawData } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { SourcesView } from '../src/features/views/sources';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const ar = (key: string) => translate('ar', key);
const fileOf = (url: string) => url.replace(/^.*?data\//, '');
const fromDisk = async (url: string) => ({ ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(path.join(DATA_DIR, fileOf(url)), 'utf8')) });
/** The files as read from disk, without those of the parts named (all of them by default: the first load). */
const rawWithout = (parts: Part[] = Object.keys(PARTS) as Part[]): RawData => {
  const raw = readRaw() as unknown as Record<string, unknown>;
  for (const p of parts) for (const k of PARTS[p]) delete raw[k];
  // without the graph, the conflicts are the first load's copy, without their reading text
  if (parts.includes('graph')) Object.assign(raw, JSON.parse(fs.readFileSync(path.join(DATA_DIR, CONFLICT_CORE), 'utf8')));
  return raw as unknown as RawData;
};
const coreRaw = () => rawWithout();
const filesOf = (part: Part): Partial<RawData> => { const raw = readRaw() as unknown as Record<string, unknown>; return Object.fromEntries(PARTS[part].map((k) => [k, raw[k]])) as Partial<RawData>; };
/** A model's data, without its functions: what two models must agree on. */
const dataOf = (db: DB) => {
  const { parts, graph, religion, ...rest } = db;
  const plain = (o: object) => Object.fromEntries(Object.entries(o).filter(([k, v]) => typeof v !== 'function' && k !== 'root'));
  return { ...plain(rest), parts: [...parts].sort(), graph: plain(graph), religion: plain(religion) };
};

let full: DB;
beforeAll(() => { full = build(readRaw()); });
afterEach(() => { bindModel(null); atlas.reset(); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('the first load', () => {
  test('fetches every file but the on-demand ones', async () => {
    const fetched: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { fetched.push(fileOf(url)); return fromDisk(url); }));
    const db = await loadAll();
    const deferred = DEFERRED_FILES.map((k) => FILES[k]);
    // what the overview map draws at rest: the states, their figures and profiles, the borders and disputed areas, and
    // the events and conflicts the year bar marks
    expect(fetched.sort()).toEqual([
      'core/conflicts.json', // the conflicts without their reading text, which comes with the graph (tests/conflict-core.test.ts)
      'curated/country_intel.json', 'curated/disputed.json', 'curated/timeline.json',
      'geo/country_index.json', 'geo/disputed_pov.json', 'geo/world.topo.json', // the shapes come packed (tests/geo-pack.test.ts)
      'live/indicators.json',
    ]);
    expect(fetched.filter((f) => deferred.includes(f as never))).toEqual([]);
    // every file is fetched, packed or left for later
    expect([...fetched.filter((f) => f !== PACKED.file && f !== CONFLICT_CORE), ...Object.values(PACKED.sources), ...deferred].sort()).toEqual(Object.values(FILES).sort());
    // the conflicts are all there for the map and the year bar, their reading text is not
    expect(db.conflicts.every((c) => !('history' in c) && !('status' in c))).toBe(true);
    expect([...db.parts]).toEqual([]);
    expect(db.graph.actors).toEqual([]);
    expect(db.relations.edges).toEqual([]);
    expect(db.conflicts.length).toBe(full.conflicts.length);
    expect(db.timeline.events.length).toBe(full.timeline.events.length);
    expect(db.graph.eventLinks.length).toBe(full.graph.eventLinks.length); // the links between events come with the timeline
  });

  test('brings a part with it when the share link needs one', async () => {
    vi.stubGlobal('fetch', vi.fn(fromDisk));
    const db = await loadAll(() => {}, undefined, ['graph']);
    expect(hasPart(db, 'graph')).toBe(true);
    expect(db.graph.actors.length).toBe(full.graph.actors.length);
    expect(hasPart(db, 'corrections')).toBe(false);
    expect(hasPart(db, 'world')).toBe(false);
    const whole = await loadAll(() => {}, undefined, ['world', 'graph', 'corrections']);
    expect(dataOf(whole)).toEqual(dataOf(build(readRaw(DATA_DIR, { live: true })))); // the weekly figures included, as fetched
  });

  test('a part the link asks for that does not arrive does not fail the load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('actors.json') ? { ok: false, status: 503, json: async () => ({}) } : fromDisk(url))));
    const db = await loadAll(() => {}, undefined, ['graph']);
    expect(hasPart(db, 'graph')).toBe(false);
    expect(db.countries.size).toBe(full.countries.size);
  });

  // The acceptance criterion of Phase F is a first load under 500 KB compressed, script and styles included. This
  // ceiling is the data's share as it stands after batch 3, so that it can only go down: lower it with each batch.
  test('its data files stay under the ceiling reached so far', () => {
    const first = [...Object.entries(FILES).filter(([k]) => !DEFERRED_FILES.includes(k as FileKey) && !(k in PACKED.sources)).map(([, f]) => f), PACKED.file, CONFLICT_CORE];
    const gz = first.reduce((n, f) => n + zlib.gzipSync(fs.readFileSync(path.join(DATA_DIR, f)), { level: 9 }).length, 0);
    expect(gz).toBeLessThan(600_000);
  });

  test('any link needs the world; one that names an actor, a path or a "Why here?" category needs the graph too; no link needs nothing more', () => {
    for (const t of ['actor-hezbollah', 'country-IRN?s=actor-hezbollah', 'view-network?pathFrom=state:IRN&pathTo=actor:hezbollah', 'conflict-sudan?dzPanel=why&whyTab=economic']) expect(hashParts(t)).toEqual(['world', 'graph']);
    for (const t of ['country-IRN', 'conflict-sudan?dzPanel=why', 'view-network', 'lens-religion/sect', 'country-IRN?l=powers&y=1980&t=1']) expect(hashParts(t)).toEqual(['world']);
    expect(hashParts('')).toEqual([]);
  });
});

describe('a part that arrives later', () => {
  test('gives the model the full build gives, in whatever order the parts arrive', () => {
    for (const order of [['world', 'graph', 'corrections'], ['graph', 'corrections', 'world'], ['corrections', 'world', 'graph']] as Part[][]) {
      const db = build(coreRaw());
      for (const p of order) attachPart(db, p, filesOf(p));
      expect(dataOf(db), order.join(' ')).toEqual(dataOf(full));
      const actor = full.graph.actors[0]!;
      expect(db.exists('actor', actor.id)).toBe(true);
      for (const q of [actor.en, 'السعودية', 'nato', 'hormuz', 'Zaporizhzhia']) expect(db.search(q).map((e) => `${e.kind}:${e.id}`)).toEqual(full.search(q).map((e) => `${e.kind}:${e.id}`));
      expect(db.graph.driversOf('sudan')).toEqual(full.graph.driversOf('sudan'));
      expect(db.sourceClass('https://www.un.org/x')).toEqual(full.sourceClass('https://www.un.org/x'));
      expect(db.bilateralFor('IRN', 'SAU')).toEqual(full.bilateralFor('IRN', 'SAU'));
      // attaching twice changes nothing
      attachPart(db, 'world', filesOf('world'));
      expect(db.searchIndex.length).toBe(full.searchIndex.length);
    }
  }, 30_000);

  test('a model built with only some parts says which, and is the full model once the rest is in', () => {
    const db = build(rawWithout(['graph']));
    expect([...db.parts].sort()).toEqual(['corrections', 'world']);
    attachPart(db, 'graph', filesOf('graph'));
    expect(dataOf(db)).toEqual(dataOf(full));
  });

  test('the model keeps its identity; a copy handed to a feature reads the same data and loads into the model', async () => {
    vi.stubGlobal('fetch', vi.fn(fromDisk));
    const db = build(coreRaw()), copy = { ...db };
    expect(copy.root).toBe(db);
    await loadPart(copy, 'world');
    expect(hasPart(db, 'world')).toBe(true);
    expect(db.relations.edges.length).toBe(full.relations.edges.length);
    expect(copy.exists('bloc', 'nato')).toBe(true); // the copy's lookups read the model as it is now
    expect({ ...db }.relations).toBe(db.relations);
  });

  test('is fetched once however many ask, and announced', async () => {
    const fetch = vi.fn(fromDisk);
    vi.stubGlobal('fetch', fetch);
    const db = build(coreRaw()), v = partsVersion();
    await Promise.all([loadPart(db, 'graph'), loadPart(db, 'graph')]);
    await loadPart(db, 'graph');
    expect(fetch).toHaveBeenCalledTimes(PARTS.graph.length); // actors, drivers and the five conflict files, once each
    expect(hasPart(db, 'world')).toBe(false);
    expect(hasPart(db, 'graph')).toBe(true);
    expect(partsVersion()).toBeGreaterThan(v);
  });

  test('a failure is recorded, and asking again loads it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let down = true;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (down ? { ok: false, status: 503, json: async () => ({}) } : fromDisk(url))));
    const db = build(coreRaw());
    await expect(loadPart(db, 'graph')).rejects.toThrow();
    expect(partFailed(db, 'graph')).toBe(true);
    expect(hasPart(db, 'graph')).toBe(false);
    down = false;
    await loadPart(db, 'graph');
    expect(partFailed(db, 'graph')).toBe(false);
    expect(db.graph.drivers.length).toBe(full.graph.drivers.length);
  });
});

describe('the reader', () => {
  const withDb = (db: DB, ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);

  test('a file opened before the actors and drivers are in says so under its heading, then shows its tabs', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { await gate; return fromDisk(url); }));
    const db = build(rawWithout(['graph']));
    withDb(db, <Dossier />);
    act(() => { atlas.select('country', 'IRN', { fly: false }); });
    expect(document.getElementById('dz-title')?.textContent).toBe(db.nameOf('country', 'IRN', 'ar'));
    expect(screen.getByRole('status')).toHaveTextContent(ar('partLoading'));
    expect(document.querySelectorAll('#dossier [role="tab"]').length).toBe(0);
    await act(async () => { release(); await gate; });
    await waitFor(() => expect(document.getElementById('dz-tab-actors')).toBeInTheDocument());
    expect(screen.queryByRole('status')).toBeNull();
    expect(hasPart(db, 'graph')).toBe(true);
  });

  test('a file that does not read them opens at once and fetches nothing', () => {
    const fetch = vi.fn(fromDisk);
    vi.stubGlobal('fetch', fetch);
    const db = build(rawWithout(['graph']));
    withDb(db, <Dossier />);
    act(() => { atlas.select('bloc', 'gcc', { fly: false }); });
    expect(document.getElementById('dz-title')?.textContent).toBe(db.nameOf('bloc', 'gcc', 'ar'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  test('when they do not arrive the file says so, and Retry loads them', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let down = true;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (down ? { ok: false, status: 503, json: async () => ({}) } : fromDisk(url))));
    const db = build(rawWithout(['graph']));
    withDb(db, <Dossier />);
    act(() => { atlas.select('conflict', 'sudan', { fly: false }); });
    expect(await screen.findByRole('alert')).toHaveTextContent(ar('partFailed'));
    down = false;
    act(() => { screen.getByRole('button', { name: ar('retry') }).click(); });
    await waitFor(() => expect(document.querySelectorAll('#dossier [role="tab"]').length).toBeGreaterThan(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('the sources view fetches the corrections when it opens', async () => {
    const fetch = vi.fn(fromDisk);
    vi.stubGlobal('fetch', fetch);
    const db = build(rawWithout(['corrections']));
    withDb(db, <SourcesView />);
    expect(document.querySelector('[data-part="corrections"]')).toHaveTextContent(ar('partLoading'));
    await waitFor(() => expect(document.querySelectorAll('#src-er-h + p + dl > div').length).toBe(full.corrections.length));
    expect(fetch.mock.calls.map(([u]) => fileOf(u as string))).toEqual(['curated/corrections.json']);
  });
});

describe('a state that needs data the first load did not bring', () => {
  const seen = () => { const out: string[] = []; const off = useAtlas.subscribe((s) => out.push(`${s.lens}|${s.selection?.id ?? ''}|${s.view ?? ''}`)); return { out, off }; };

  test('the overview at rest needs nothing more; a lens, a file, a view, a year, a lens layer or a tour does', () => {
    const d = initialState();
    expect(worldNeeded(d)).toBe(false);
    expect(worldNeeded({ ...d, lang: 'en', theme: 'dark', projection: 'flat', filters: { ...d.filters, overviewMode: 'gdp' }, layers: { ...d.layers, labels: false, rivers: true, cities: true } })).toBe(false);
    for (const patch of [{ lens: 'religion' }, { selection: { kind: 'country', id: 'IRN' } }, { view: 'sources' }, { year: 1980 }, { yearFilter: true }, { playing: true },
      { tour: { id: 'energy', step: 0 } }, { compare: ['IRN', null] }, { layers: { ...d.layers, conflicts: true } }, { layers: { ...d.layers, pipelines: true } }] as Partial<typeof d>[]) {
      expect(worldNeeded({ ...d, ...patch }), JSON.stringify(patch)).toBe(true);
    }
  });

  test('is held until the data is in: features keep the state they can draw, a handler reads its own changes back, and all of it applies at once', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { await gate; return fromDisk(url); }));
    const db = build(coreRaw());
    bindModel(db);
    const { out, off } = seen();
    atlas.set({ lang: 'en' }); // needs nothing: applied at once
    expect(out).toEqual(['overview||']);
    expect(holdState()).toBeNull();
    // what a click on a state in another lens does, in one handler
    atlas.set({ lens: 'powers' });
    atlas.setFilter('relWeight', 4);
    atlas.toggleInSet('relTypes', 'rivalry');
    atlas.select('country', 'IRN', { fly: false });
    expect(holdState()).toBe('loading');
    expect(out).toEqual(['overview||']); // nothing a feature can see has changed
    expect(useAtlas.getState().lens).toBe('powers'); // the handler sees what it set
    expect(atlas.get().filters.relWeight).toBe(4);
    expect(atlas.get().filters.relTypes.has('rivalry')).toBe(false);
    release();
    await waitFor(() => expect(holdState()).toBeNull());
    expect(out).toEqual(['overview||', 'powers|IRN|']); // one change, whole
    expect(atlas.get().filters.relWeight).toBe(4);
    expect(atlas.get().lang).toBe('en');
    expect(hasPart(db, 'world')).toBe(true);
    // with the data in, nothing is held any more
    atlas.set({ lens: 'religion' });
    expect(out.at(-1)).toBe('religion|IRN|');
    off();
  });

  test('going back to the overview before the data is in drops the hold', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    bindModel(build(coreRaw()));
    const { out, off } = seen();
    atlas.set({ lens: 'religion' });
    expect(holdState()).toBe('loading');
    atlas.set({ lens: 'overview' });
    expect(holdState()).toBeNull();
    expect(out.every((x) => x === 'overview||')).toBe(true);
    off();
  });

  test('when the data does not arrive the hold says so; Retry loads it and applies the state, Close gives the state up', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let down = true;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (down ? { ok: false, status: 503, json: async () => ({}) } : fromDisk(url))));
    const db = build(coreRaw());
    bindModel(db);
    atlas.openView('timeline');
    await waitFor(() => expect(holdState()).toBe('failed'));
    expect(useAtlas.getState().view).toBe('timeline');
    dropHold();
    expect(holdState()).toBeNull();
    expect(atlas.get().view).toBeNull();
    atlas.openView('timeline');
    expect(holdState()).toBe('failed'); // asked for again only when the reader says so
    down = false;
    retryHold();
    await waitFor(() => expect(holdState()).toBeNull());
    expect(atlas.get().view).toBe('timeline');
  });

  test('with no model bound (a feature under test) nothing is held', () => {
    atlas.set({ lens: 'religion' });
    expect(holdState()).toBeNull();
    expect(atlas.get().lens).toBe('religion');
  });
});
