// The disputed territories lens: the atlas's records over Natural Earth's layer (curated/disputed.json), the areas it
// adds, the map, the tooltip, the dossiers, search and check-data.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { act, render } from '@testing-library/react';
import * as d3 from 'd3';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { checkData } from '../scripts/check-data';
import { formatJson } from '../scripts/format-json';
import { atlas, initialState, type AtlasState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { DISPUTE_STATUS } from '../src/config';
import { build } from '../src/data/build';
import type { DB, DisputedFile } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { buildScene, tipFor } from '../src/features/map/engine/scene';
import '../src/i18n/core';
import type { Palette } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); });
const file = () => JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'curated/disputed.json'), 'utf8')) as DisputedFile;
const byKey = (id: string) => db.disputed.find((d) => d.rec?.id === id)!;
const P = { land: '#2a3440', landMuted: '#20262e', hatch: '#888888', sel: '#ffcc00', accent2: '#40a0c0', fg3: '#999999', cat: Array(9).fill('#888888'), seq: () => '#555555', status: { good: '#0f0', warn: '#fa0', critical: '#f00' } } as unknown as Palette;
const at = (rest: Partial<AtlasState> = {}): AtlasState => ({ ...initialState(), lens: 'disputed', lang: 'en', ...rest });

describe('the records', () => {
  test('every Natural Earth area has one, with a known state, both languages and a source', () => {
    expect(db.disputed.filter((d) => !d.rec)).toEqual([]);
    for (const a of file().areas) {
      expect(DISPUTE_STATUS[a.status as keyof typeof DISPUTE_STATUS], a.id).toBeTruthy();
      expect(a.note.ar && a.note.en && a.ar && a.en, a.id).toBeTruthy();
      expect(a.sources?.length, a.id).toBeGreaterThan(0);
    }
  });

  test("the atlas's names replace Natural Earth's wrong Arabic ones", () => {
    const ar = (id: string) => byKey(id).nameAr;
    expect(ar('rockall')).toBe('صخرة روكال');
    expect(ar('patagonian-ice-field')).toBe('حقل الجليد الباتاغوني الجنوبي');
    expect(ar('tiran-sanafir')).toBe('جزيرتا تيران وصنافير');
    expect(ar('badis')).toBe('حجرة بادس');
    expect(ar('wake')).not.toBe(ar('spratlys'));
    expect(ar('dmz-north')).not.toBe(ar('dmz-south'));
  });

  test('where Natural Earth is out of date, the record gives the state today', () => {
    expect(byKey('hans-island').rec).toMatchObject({ status: 'settled', control: ['DNK', 'CAN'] });
    expect(byKey('tiran-sanafir').rec).toMatchObject({ status: 'settled', control: ['SAU'] });
    expect(byKey('nagorno-karabakh').rec).toMatchObject({ status: 'settled', control: ['AZE'] });
    expect(byKey('undof-zone').rec).toMatchObject({ status: 'occupied', control: ['ISR'] });
    // the two Western Sahara areas share a name and are told apart by their administrator
    expect(byKey('western-sahara-morocco').admin).toBe('Morocco');
    expect(byKey('western-sahara-free-zone').admin).toBe('Western Sahara');
  });

  test('the areas Natural Earth lacks: the Tunbs as a point, two oblasts as shapes; Donetsk and Luhansk drawn whole', () => {
    const tunbs = db.disputedById.get('tunbs')!;
    expect(tunbs.feature.geometry.type).toBe('Point');
    expect(tunbs.rec).toMatchObject({ control: ['IRN'], parties: ['ARE', 'IRN'] });
    expect(db.countries.get('IRN')!.disputed).toContain('tunbs');
    for (const id of ['zaporizhzhia-oblast', 'kherson-oblast']) expect(db.disputedById.get(id)!.feature.geometry.type, id).toMatch(/Polygon/);
    // Kramatorsk, held by Ukraine, lies outside the 2014 "People's Republic" but inside the oblast Russia claims
    expect(d3.geoContains(byKey('donetsk-oblast').feature, [37.56, 48.72])).toBe(true);
    expect(byKey('donetsk-oblast').nameEn).toBe('Donetsk Oblast');
  });
});

describe('the map and the tooltip', () => {
  test('shapes are hatched areas, the Tunbs a marker; a selected point gets the ring', () => {
    const sc = buildScene(db, at(), P);
    expect(sc.polys.filter((p) => p.kind === 'disputed')).toHaveLength(db.disputed.length - 1);
    expect(sc.markers.some((m) => m.kind === 'disputed' && m.id === 'tunbs')).toBe(true);
    expect(buildScene(db, at({ selection: { kind: 'disputed', id: 'tunbs' } }), P).selRing).toMatchObject({ kind: 'disputed', id: 'tunbs' });
    // in other lenses the overlay layer hatches the shapes only
    expect(buildScene(db, { ...at(), lens: 'overview' }, P).under).toHaveLength(db.disputed.length - 1);
  });

  test('the tooltip gives the state of the dispute and who holds the area', () => {
    const tip = (id: string) => tipFor({ kind: 'disputed', id }, db, at());
    expect(tip(byKey('crimea').id)).toContain('Occupation or annexation not recognised internationally');
    expect(tip(byKey('crimea').id)).toContain('Held by Russia');
    expect(tip(byKey('abkhazia').id)).toContain('its own de facto authorities');
  });
});

describe('the dossiers and search', () => {
  test("an area's file: names, state, holder, parties, the account and its sources, and Natural Earth's note", () => {
    atlas.set({ lang: 'en' });
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('disputed', byKey('abu-musa').id, { fly: false }); });
    const panel = document.getElementById('dz-panel')!;
    expect(panel.textContent).toContain('Diplomatic claim, no fighting');
    expect(panel.querySelector('[data-sel-kind="country"][data-sel-id="IRN"]')).not.toBeNull();
    expect(panel.querySelector('[data-sel-kind="country"][data-sel-id="ARE"]')).not.toBeNull();
    expect(panel.textContent).toContain('Canada, in a joint statement with the UAE');
    expect([...panel.querySelectorAll('.dz-pv a')].map((a) => a.getAttribute('href'))).toContain('https://en.wikipedia.org/wiki/Abu_Musa');
    expect(panel.querySelector('.dz-quote')!.textContent).toContain('Claimed by UAE');
    // an added islet says it is only a point
    act(() => { atlas.select('disputed', 'tunbs', { fly: false }); });
    expect(document.getElementById('dz-panel')!.textContent).toContain('marked with a point');
  });

  test('search finds the areas by their Arabic names', () => {
    expect(db.search('طنب').some((e) => e.kind === 'disputed' && e.id === 'tunbs')).toBe(true);
    expect(db.search('حجرة بادس').some((e) => e.kind === 'disputed' && e.id === byKey('badis').id)).toBe(true);
  });
});

describe('check-data on the records', () => {
  let dir: string;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-disputed-'));
    fs.cpSync(DATA_DIR, dir, { recursive: true });
    const f = path.join(dir, 'curated/disputed.json');
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    d.areas[0].ne = 'Atlantis';
    d.areas[1].control = ['QQQ'];
    d.areas.find((a: { id: string }) => a.id === 'tunbs').shape = 'no-such-shape';
    d.areas.push({ ...d.areas[2], id: 'again' });
    fs.writeFileSync(f, formatJson(d));
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('reports an unknown area, state, shape, and two records for one area', () => {
    const msgs = checkData(dir).map((p) => `${p.path} › ${p.message}`);
    expect(msgs).toEqual(expect.arrayContaining([
      'areas[0].ne › matches no Natural Earth disputed area',
      'areas[1].control[0] › unknown country code',
      expect.stringMatching(/^areas\[\d+\]\.shape › no such shape/),
      expect.stringMatching(/^areas\[\d+\]\.ne › the same Natural Earth area as areas\[2\]$/),
    ]));
  });
});
