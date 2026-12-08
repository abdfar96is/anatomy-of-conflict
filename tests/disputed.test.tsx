// The disputed territories lens: the atlas's records over Natural Earth's layer (curated/disputed.json), the areas it
// adds, the map, the tooltip, the dossiers, search and check-data.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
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
import { InViewList } from '../src/features/map/InView';
import { setInView } from '../src/features/map/inview';
import { Legend } from '../src/features/map/Legend';
import { buildScene, povClass, tipFor } from '../src/features/map/engine/scene';
import '../src/i18n/core';
import type { Palette } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); });
const file = () => JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'curated/disputed.json'), 'utf8')) as DisputedFile;
const byKey = (id: string) => db.disputed.find((d) => d.rec?.id === id)!;
const SEV = { war: '#f05a4f', 'armed-conflict': '#f0904b', 'state-collapse': '#d0487a', 'high-tension': '#e8b23a', repression: '#a184e8', frozen: '#6fb3d9', 'post-conflict': '#6fae98', political: '#94a3ad' };
const P = { land: '#2a3440', landMuted: '#20262e', hatch: '#888888', sel: '#ffcc00', accent2: '#40a0c0', fg3: '#999999', cat: Array(9).fill('#888888'), sev: SEV, seq: () => '#555555', status: { good: '#0f0', warn: '#fa0', critical: '#f00' } } as unknown as Palette;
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

describe('the state of each dispute on the map', () => {
  const poly = (sc: ReturnType<typeof buildScene>, key: string) => sc.polys.find((p) => p.kind === 'disputed' && p.id === byKey(key).id)!;

  test("each area is tinted and hatched in its state's colour; settled ones are muted", () => {
    const sc = buildScene(db, at(), P);
    expect(poly(sc, 'crimea')).toMatchObject({ fill: SEV['armed-conflict'], hatchColor: SEV['armed-conflict'], hatch: true });
    expect(poly(sc, 'donetsk-oblast').hatchColor).toBe(SEV.war);
    expect(poly(sc, 'transnistria').hatchColor).toBe(SEV.frozen);
    expect(poly(sc, 'falklands').hatchColor).toBe(SEV.political);
    expect(poly(sc, 'hans-island')).toMatchObject({ hatchColor: P.fg3, fillAlpha: 0.08 });
    expect(sc.markers.find((m) => m.id === 'tunbs')!.color).toBe(SEV.political);
  });

  test('the card hides a state of dispute; a selected area stays drawn', () => {
    const s = initialState();
    const noClaims = { ...at(), filters: { ...s.filters, disputeStatus: new Set([...s.filters.disputeStatus].filter((x) => x !== 'claim')) } };
    const sc = buildScene(db, noClaims, P);
    expect(sc.polys.some((p) => p.id === byKey('falklands').id)).toBe(false);
    expect(sc.polys.some((p) => p.id === byKey('crimea').id)).toBe(true);
    expect(buildScene(db, { ...noClaims, selection: { kind: 'disputed', id: byKey('falklands').id } }, P).polys.some((p) => p.id === byKey('falklands').id)).toBe(true);
  });

  test('a selected state: what it holds outlined, what it claims dashed, and the tooltip counts both', () => {
    const sc = buildScene(db, at({ selection: { kind: 'country', id: 'IND' } }), P);
    const out = (key: string) => sc.selPolys.find((p) => p.feature === byKey(key).feature);
    expect(out('jammu-kashmir')).toMatchObject({ width: 2, dash: undefined });
    expect(out('aksai-chin')).toMatchObject({ dash: [4, 3] });
    const are = buildScene(db, at({ selection: { kind: 'country', id: 'ARE' } }), P);
    expect(are.selPolys.find((p) => p.feature === byKey('abu-musa').feature)!.dash).toEqual([4, 3]);
    expect(are.markers.find((m) => m.id === 'tunbs' && m.shape === 'ring')).toBeTruthy();
    const tip = tipFor({ kind: 'country', id: 'ARE' }, db, at());
    expect(tip).toContain('Holds no disputed areas');
    expect(tip).toContain('Claims 2 it does not hold');
  });

  test('the card: a chip per state with its count, and the selected state\'s holdings and claims', () => {
    atlas.set({ lens: 'disputed', lang: 'en' });
    render(<DbContext.Provider value={db}><Legend /></DbContext.Provider>);
    const legend = document.getElementById('legend')!;
    const chip = legend.querySelector('[data-key="disputeStatus"][data-val="fighting"]')!;
    expect(chip.textContent).toBe(`Fighting under way${db.disputed.filter((d) => d.rec?.status === 'fighting').length}`);
    fireEvent.click(chip);
    expect(atlas.get().filters.disputeStatus.has('fighting')).toBe(false);
    expect(legend.textContent).toContain('Pick a state');
    act(() => { atlas.select('country', 'MAR', { fly: false }); });
    expect(legend.textContent).toContain('Claimed, not held');
    expect(screen.getAllByText('Held').length).toBeGreaterThan(0);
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
    expect(panel.textContent).toContain('Canada and the UAE called for an end to the occupation');
    expect([...panel.querySelectorAll('.dz-pv a')].map((a) => a.getAttribute('href'))).toContain('https://en.wikipedia.org/wiki/Abu_Musa');
    expect(panel.querySelector('.dz-quote')!.textContent).toContain('Claimed by UAE');
    // an added islet says it is only a point
    act(() => { atlas.select('disputed', 'tunbs', { fly: false }); });
    expect(document.getElementById('dz-panel')!.textContent).toContain('marked with a point');
  });

  test('areas and conflicts link both ways, and a state lists what it claims', () => {
    expect(db.conflictById.get('kashmir')!.disputed).toEqual(expect.arrayContaining(['jammu-kashmir', 'aksai-chin', 'gilgit-baltistan'].map((k) => byKey(k).id)));
    expect(db.countries.get('ARE')!.claims).toEqual(expect.arrayContaining([byKey('abu-musa').id, 'tunbs']));
    expect(db.countries.get('IRN')!.claims).not.toContain('tunbs');
    atlas.set({ lang: 'en' });
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('disputed', byKey('crimea').id, { fly: false }); });
    expect(document.querySelector('#dz-panel [data-sel-kind="conflict"][data-sel-id="russia-ukraine"]')).not.toBeNull();
    act(() => { atlas.select('conflict', 'western-sahara', { fly: false }); });
    fireEvent.click(screen.getByRole('tab', { name: /^Related/ }));
    const ids = [...document.querySelectorAll('#dz-panel [data-sel-kind="disputed"]')].map((x) => x.getAttribute('data-sel-id'));
    expect(ids.sort()).toEqual([byKey('western-sahara-morocco').id, byKey('western-sahara-free-zone').id].sort());
    act(() => { atlas.select('country', 'MAR', { fly: false }); });
    expect(document.querySelector(`#dz-panel [data-sel-kind="disputed"][data-sel-id="${byKey('ceuta').id}"]`)).not.toBeNull();
  });

  test('search finds the areas by their Arabic names', () => {
    expect(db.search('طنب').some((e) => e.kind === 'disputed' && e.id === 'tunbs')).toBe(true);
    expect(db.search('حجرة بادس').some((e) => e.kind === 'disputed' && e.id === byKey('badis').id)).toBe(true);
  });
});

describe('names on the map, the In view list, rulings and missions', () => {
  test('each area is named on the map, the largest first, and the In view list can find it', () => {
    const sc = buildScene(db, at(), P);
    const pin = (key: string) => sc.pins.find((p) => p.text === byKey(key).nameEn)!;
    expect(pin('western-sahara-morocco')).toMatchObject({ big: true });
    expect(pin('western-sahara-morocco').pri).toBeGreaterThan(pin('gibraltar').pri);
    expect(sc.pins.find((p) => p.text === 'Greater and Lesser Tunbs')).toBeTruthy();
    // the areas carry a point inside them for the list; Arabic names in Arabic
    expect(sc.polys.find((p) => p.id === byKey('crimea').id)!.at).toEqual([byKey('crimea').lon, byKey('crimea').lat]);
    expect(buildScene(db, { ...at(), lang: 'ar' }, P).pins.some((p) => p.text === 'شبه جزيرة القرم')).toBe(true);
  });

  test('the In view list names the areas in the frame, the largest first, with their state', () => {
    atlas.set({ lang: 'en', lens: 'disputed' });
    render(<DbContext.Provider value={db}><InViewList /></DbContext.Provider>);
    act(() => setInView([
      { kind: 'disputed', id: byKey('gibraltar').id, r: 5, v: 6 },
      { kind: 'disputed', id: byKey('western-sahara-morocco').id, r: 5, v: 200000 },
    ]));
    expect([...document.querySelectorAll('.iv-name')].map((x) => x.textContent)).toEqual(['Western Sahara (west of the berm)', 'Gibraltar']);
    expect(document.querySelector('.iv-sub')!.textContent).toBe('Fighting under way · Morocco');
    setInView([]);
  });

  test("an area's file lists the court rulings in order and the UN missions with their years", () => {
    atlas.set({ lang: 'en' });
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('disputed', byKey('chagos').id, { fly: false }); });
    const dates = [...document.querySelectorAll('#dz-panel .dz-tl .dz-date')].map((x) => x.textContent);
    expect(dates).toEqual(['2019 · International Court of Justice · Advisory opinion', '2021 · International Tribunal for the Law of the Sea · Judgment']);
    act(() => { atlas.select('disputed', byKey('western-sahara-morocco').id, { fly: false }); });
    const m = document.querySelector('#dz-panel .dz-missions li')!;
    expect(m.textContent).toContain('MINURSO');
    expect(m.textContent).toContain('1991–2026');
    expect(m.textContent).toContain('Ended');
    expect(document.querySelector('#dz-panel .dz-tl .dz-date')!.textContent).toContain('1975');
  });
});

describe("the map as a state sees it (Natural Earth's points of view)", () => {
  const cls = (key: string, pov: string) => povClass(db, byKey(key), pov);

  test('33 points of view, one owner each for every Natural Earth area, all states the atlas knows', () => {
    const F = db.raw.disputedPov;
    expect(F.povs).toHaveLength(33);
    expect(F.areas).toHaveLength(db.raw.disputed.features.length);
    for (const row of F.areas) {
      expect(row).toHaveLength(33);
      for (const o of row) if (o) expect(db.countries.has(o), o).toBe(true);
    }
    expect(F.sovereign.FLK).toBe('GBR');
  });

  test("each area by how the chosen map shows it: the viewer's own, the holder's, another state's, or no one's", () => {
    expect(cls('aksai-chin', 'IN')).toBe('own');
    expect(cls('aksai-chin', 'US')).toBe('holder');
    expect(cls('jammu-kashmir', 'PK')).toBe('own');
    expect(cls('crimea', 'RU')).toBe('own');
    expect(cls('crimea', 'US')).toBe('other');
    expect(cls('taiwan', 'CN')).toBe('own');
    expect(cls('taiwan', 'US')).toBe('holder');
    expect(cls('falklands', 'AR')).toBe('own');
    expect(cls('falklands', 'GB')).toBe('own');
    expect(cls('abu-musa', 'SA')).toBe('holder');
    expect(cls('abu-musa', 'US')).toBe('other');
    expect(cls('crimea', 'UN')).toBe('separate');
    expect(povClass(db, db.disputedById.get('zaporizhzhia-oblast')!, 'US')).toBeNull();
    const sc = buildScene(db, { ...at(), filters: { ...initialState().filters, disputePov: 'IN' } }, P);
    expect(sc.polys.find((p) => p.id === byKey('aksai-chin').id)!.hatchColor).toBe(P.accent);
    expect(tipFor({ kind: 'disputed', id: byKey('aksai-chin').id }, db, { ...at(), filters: { ...initialState().filters, disputePov: 'IN' } })).toContain('On India&#39;s map: part of India');
  });

  test('the card picks a point of view and counts the areas by how it shows them; the file lists every map', () => {
    atlas.set({ lens: 'disputed', lang: 'en' });
    render(<DbContext.Provider value={db}><Legend /></DbContext.Provider>);
    const legend = document.getElementById('legend')!;
    const select = legend.querySelector<HTMLSelectElement>('select[data-act="pov"]')!;
    expect(select.options).toHaveLength(34);
    fireEvent.change(select, { target: { value: 'RU' } });
    expect(atlas.get().filters.disputePov).toBe('RU');
    expect(legend.textContent).toContain('Part of Russia itself');
    expect(legend.querySelector('[data-key="disputeStatus"]')).toBeNull();
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('disputed', byKey('crimea').id, { fly: false }); });
    const rows = [...document.querySelectorAll('#dz-panel .dz-povs li')];
    expect(rows[0]!.querySelector('[data-sel-id="UKR"]')).not.toBeNull();
    expect(rows[0]!.textContent).toContain('30 maps');
    expect(rows.at(-1)!.textContent).toContain('United Nations');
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
    d.areas[3].missions = ['unknown-mission'];
    fs.writeFileSync(f, formatJson(d));
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('reports an unknown area, state, shape, and two records for one area', () => {
    const msgs = checkData(dir).map((p) => `${p.path} › ${p.message}`);
    expect(msgs).toEqual(expect.arrayContaining([
      'areas[0].ne › matches no Natural Earth disputed area',
      'areas[1].control[0] › unknown country code',
      'areas[3].missions[0] › no such mission in missions',
      expect.stringMatching(/^areas\[\d+\]\.shape › no such shape/),
      expect.stringMatching(/^areas\[\d+\]\.ne › the same Natural Earth area as areas\[2\]$/),
    ]));
  });
});
