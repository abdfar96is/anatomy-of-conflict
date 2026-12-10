// The on-demand parts of the data (Phase F): the actors, the drivers and the corrections stay out of the first load,
// and a model that receives them later is the model the full build gives.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { hashParts } from '../src/app/hash';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { attachPart, build } from '../src/data/build';
import { DEFERRED_FILES, FILES, PARTS, type FileKey } from '../src/data/files';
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
const coreRaw = (): RawData => {
  const raw = readRaw() as unknown as Record<string, unknown>;
  for (const k of DEFERRED_FILES) delete raw[k];
  return raw as unknown as RawData;
};

let full: DB;
beforeAll(() => { full = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('the first load', () => {
  test('fetches every file but the on-demand ones', async () => {
    const fetched: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { fetched.push(fileOf(url)); return fromDisk(url); }));
    const db = await loadAll();
    const deferred = DEFERRED_FILES.map((k) => FILES[k]);
    expect(deferred.sort()).toEqual(['curated/actors.json', 'curated/corrections.json', 'curated/drivers.json']);
    expect(fetched.filter((f) => deferred.includes(f as never))).toEqual([]);
    expect(fetched.sort()).toEqual(Object.entries(FILES).filter(([k]) => !DEFERRED_FILES.includes(k as FileKey)).map(([, f]) => f).sort());
    expect([...db.parts]).toEqual([]);
    expect(db.graph.actors).toEqual([]);
    expect(db.graph.eventLinks.length).toBe(full.graph.eventLinks.length); // the links between events come with the timeline
  });

  test('brings a part with it when the share link needs one', async () => {
    vi.stubGlobal('fetch', vi.fn(fromDisk));
    const db = await loadAll(() => {}, undefined, ['graph']);
    expect(hasPart(db, 'graph')).toBe(true);
    expect(db.graph.actors.length).toBe(full.graph.actors.length);
    expect(hasPart(db, 'corrections')).toBe(false);
  });

  test('a part the link asks for that does not arrive does not fail the load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('actors.json') ? { ok: false, status: 503, json: async () => ({}) } : fromDisk(url))));
    const db = await loadAll(() => {}, undefined, ['graph']);
    expect(hasPart(db, 'graph')).toBe(false);
    expect(db.countries.size).toBe(full.countries.size);
  });

  // The acceptance criterion of Phase F is a first load under 500 KB compressed, script and styles included. This
  // ceiling is the data's share as it stands after batch 1, so that it can only go down: lower it with each batch.
  test('its data files stay under the ceiling reached so far', () => {
    const first = Object.entries(FILES).filter(([k]) => !DEFERRED_FILES.includes(k as FileKey));
    const gz = first.reduce((n, [, f]) => n + zlib.gzipSync(fs.readFileSync(path.join(DATA_DIR, f)), { level: 9 }).length, 0);
    expect(gz).toBeLessThan(1_400_000);
  });

  test('a link that names an actor, a path or a "Why here?" category needs the graph; no other link does', () => {
    for (const t of ['actor-hezbollah', 'country-IRN?s=actor-hezbollah', 'view-network?pathFrom=state:IRN&pathTo=actor:hezbollah', 'conflict-sudan?dzPanel=why&whyTab=economic']) expect(hashParts(t)).toEqual(['graph']);
    for (const t of ['', 'country-IRN', 'conflict-sudan?dzPanel=why', 'view-network', 'lens-religion/sect', 'country-IRN?l=powers&y=1980&t=1']) expect(hashParts(t)).toEqual([]);
  });
});

describe('a part that arrives later', () => {
  test('gives the model the full build gives: the graph, the corrections and the search results in the same order', () => {
    const db = build(coreRaw());
    const raw = readRaw();
    attachPart(db, 'graph', { actors: raw.actors, drivers: raw.drivers });
    attachPart(db, 'corrections', { corrections: raw.corrections });
    expect([...db.parts].sort()).toEqual(Object.keys(PARTS).sort());
    expect(db.graph.actors).toEqual(full.graph.actors);
    expect(db.graph.links).toEqual(full.graph.links);
    expect(db.graph.drivers).toEqual(full.graph.drivers);
    expect(db.graph.driverCats).toEqual(full.graph.driverCats);
    expect([...db.graph.actorTypes]).toEqual([...full.graph.actorTypes]);
    expect(db.graph.driversOf('sudan')).toEqual(full.graph.driversOf('sudan'));
    expect(db.corrections).toEqual(full.corrections);
    expect(db.searchIndex).toEqual(full.searchIndex);
    const actor = full.graph.actors[0]!;
    expect(db.exists('actor', actor.id)).toBe(true);
    expect(db.search(actor.en).map((e) => `${e.kind}:${e.id}`)).toEqual(full.search(actor.en).map((e) => `${e.kind}:${e.id}`));
    // attaching twice changes nothing
    attachPart(db, 'graph', { actors: raw.actors, drivers: raw.drivers });
    expect(db.searchIndex.length).toBe(full.searchIndex.length);
  });

  test('is fetched once however many ask, and announced', async () => {
    const fetch = vi.fn(fromDisk);
    vi.stubGlobal('fetch', fetch);
    const db = build(coreRaw()), v = partsVersion();
    await Promise.all([loadPart(db, 'graph'), loadPart(db, 'graph')]);
    await loadPart(db, 'graph');
    expect(fetch).toHaveBeenCalledTimes(2); // actors and drivers, once each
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
    const db = build(coreRaw());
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
    const db = build(coreRaw());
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
    const db = build(coreRaw());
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
    const db = build(coreRaw());
    withDb(db, <SourcesView />);
    expect(document.querySelector('[data-part="corrections"]')).toHaveTextContent(ar('partLoading'));
    await waitFor(() => expect(document.querySelectorAll('#src-er-h + p + dl > div').length).toBe(full.corrections.length));
    expect(fetch.mock.calls.map(([u]) => fileOf(u as string))).toEqual(['curated/corrections.json']);
  });
});
