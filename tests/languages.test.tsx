// Batch D4: languages as a display mode of the Ethnic lens. The atlas's own extents, each named by the language its
// group's record gives: the language of the recorded group, not a language map.

import fs from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { hashToken, parseHash } from '../src/app/hash';
import { atlas, initialState, type AtlasState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { LENSES } from '../src/config';
import { build } from '../src/data/build';
import { buildGeoEpr, setGeoEpr, type EprMeta, type GeoEpr } from '../src/data/geoepr';
import type { Topology } from '../src/data/topo';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import '../src/features/ethnic/strings';
import { buildScene, ethnicByLanguage, ethnicLanguages, tipFor } from '../src/features/map/engine/scene';
import { Legend } from '../src/features/map/Legend';
import { sourcesFor } from '../src/features/map/saveImage';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
let db: DB, G: GeoEpr;
beforeAll(() => {
  db = build(readRaw());
  G = buildGeoEpr(read('ethnic/geoepr.topo.json') as Topology, read('ethnic/geoepr.meta.json') as EprMeta);
});
afterEach(() => { atlas.reset(); localStorage.clear(); setGeoEpr(null); vi.unstubAllGlobals(); history.replaceState(null, '', '#'); });

const en = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
const ar = (key: string, vars?: Record<string, string | number>) => translate('ar', key, vars);
const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const S = (patch: Partial<AtlasState> = {}, filters: Partial<AtlasState['filters']> = {}): AtlasState => ({ ...initialState(), ...patch, filters: { ...initialState().filters, ...filters } });
const q = (sel: string) => document.querySelector<HTMLElement>(sel);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const groups = () => [...db.ethnic.groups.values()];
const labels = (s: AtlasState) => buildScene(db, s, pal()).labels.filter((l) => l.kind === 'group');

describe('what the data holds', () => {
  test('every one of the 41 groups names one language in both languages; 39 entries, two of them shared by two groups', () => {
    expect(groups()).toHaveLength(41);
    for (const g of groups()) { expect(g.langEn, g.id).toBeTruthy(); expect(g.langAr, g.id).toMatch(/[؀-ۿ]/); }
    const rows = ethnicLanguages(db, null, 'en');
    expect(rows).toHaveLength(39);
    expect(rows.reduce((n, r) => n + r.groups.length, 0)).toBe(41);
    expect(rows.filter((r) => r.groups.length > 1).map((r) => [r.en, r.groups.map((g) => g.id).sort()])).toEqual([
      ['Arabic', ['arabs', 'druze']], ['Punjabi', ['punjabis', 'sikhs']],
    ]);
    // nothing is merged that the records do not write the same way
    expect(rows.find((r) => r.en === 'Kurdish')!.groups.map((g) => g.id)).toEqual(['kurds']);
    expect(rows.find((r) => r.en === 'Kurmanji')!.groups.map((g) => g.id)).toEqual(['yazidis']);
    // an Arabic name is the record's own, and a family filter narrows the list as it narrows the map
    expect(ethnicLanguages(db, null, 'ar').find((r) => r.en === 'Arabic')!.name).toBe('العربية');
    expect(ethnicLanguages(db, 'turkic', 'en').map((r) => r.en).sort()).toEqual(['Azerbaijani', 'Mongolian', 'Tatar', 'Turkish', 'Uyghur']);
  });

  test('it is a mode of the Ethnic lens, not a lens, and adds no data file', () => {
    expect(LENSES).toHaveLength(14);
    expect(LENSES.some((l) => /lang/i.test(l.id))).toBe(false);
    expect(initialState().filters.ethnicLabel).toBe('group');
    expect(fs.readdirSync(path.join(DATA_DIR, 'ethnic')).sort()).toEqual(['geoepr.meta.json', 'geoepr.topo.json']);
  });
});

describe('the map', () => {
  test('the same extents and colours; only the name on each extent changes to its group’s language', () => {
    const off = buildScene(db, S({ lens: 'ethnic' }), pal()), on = buildScene(db, S({ lens: 'ethnic' }, { ethnicLabel: 'language' }), pal());
    expect(on.polys).toEqual(off.polys);
    const a = off.labels.filter((l) => l.kind === 'group'), b = on.labels.filter((l) => l.kind === 'group');
    expect(b).toHaveLength(41);
    expect(b.map((l) => ({ ...l, text: '' }))).toEqual(a.map((l) => ({ ...l, text: '' })));
    for (const l of a) expect(l.text).toBe(db.ethnic.groups.get(l.id!)!.nameEn === l.text ? l.text : db.ethnic.groups.get(l.id!)!.nameAr);
    for (const l of b) expect(l.text).toBe(db.ethnic.groups.get(l.id!)!.langAr);
    expect(labels(S({ lens: 'ethnic', lang: 'en' }, { ethnicLabel: 'language' })).find((l) => l.id === 'druze')!.text).toBe('Arabic');
    // the family filter still narrows the extents
    expect(labels(S({ lens: 'ethnic', lang: 'en' }, { ethnicLabel: 'language', ethnicFamily: 'turkic' })).map((l) => l.text).sort()).toEqual(['Azerbaijani', 'Mongolian', 'Tatar', 'Turkish', 'Uyghur']);
  });

  test('the pointer names the language and says which group’s record it is', () => {
    const hit = { kind: 'group' as const, id: 'druze' };
    const on = tipFor(hit, db, S({ lens: 'ethnic', lang: 'en' }, { ethnicLabel: 'language' }));
    expect(on).toContain('<b>Arabic</b>');
    expect(on).toContain(en('map.tip.langOf', { group: 'Druze' }));
    expect(tipFor(hit, db, S({ lens: 'ethnic', lang: 'ar' }, { ethnicLabel: 'language' }))).toContain(ar('map.tip.langOf', { group: 'الدروز' }));
    expect(tipFor(hit, db, S({ lens: 'ethnic', lang: 'en' }))).toContain('<b>Druze</b>');
  });

  test('with GeoEPR the mode has no effect, and the ethnic layer over another lens is unchanged by it', () => {
    setGeoEpr(G);
    const f = { ethnicSource: 'geoepr', ethnicLabel: 'language' } as const;
    expect(ethnicByLanguage(S({}, f).filters)).toBe(false);
    expect(buildScene(db, S({ lens: 'ethnic' }, f), pal())).toEqual(buildScene(db, S({ lens: 'ethnic' }, { ethnicSource: 'geoepr' }), pal()));
    const over = (filters: Partial<AtlasState['filters']>) => { const s = S({ lens: 'conflicts' }, filters); return buildScene(db, { ...s, layers: { ...s.layers, ethnic: true } }, pal()); };
    expect(over({ ethnicLabel: 'language' })).toEqual(over({}));
    expect(over({ ethnicLabel: 'language' }).labels.some((l) => l.kind === 'group')).toBe(false);
  });

  test('a saved image credits the same dataset in either mode', () => {
    expect(sourcesFor(db, S({ lens: 'ethnic' }, { ethnicLabel: 'language' }))).toEqual(sourcesFor(db, S({ lens: 'ethnic' })));
  });
});

describe('the lens card', () => {
  test.each(['ar', 'en'] as const)('(%s) the choice, the languages with their groups, and the line that this is not a language map', (lang) => {
    const tr = lang === 'en' ? en : ar;
    atlas.set({ lang, lens: 'ethnic' });
    withDb(<Legend />);
    const chip = (id: string) => q(`#legend [data-key="ethnicLabel"][data-val="${id}"]`)!;
    expect(chip('group')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('language')).toHaveTextContent(tr('map.et.by.language'));
    expect(q('#legend [data-k="et-langs"]')).toBeNull();
    expect(q('#legend')).not.toHaveTextContent(tr('map.et.langNote'));
    fireEvent.click(chip('language'));
    expect(atlas.get().filters.ethnicLabel).toBe('language');
    expect(chip('language')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('language')).not.toHaveAttribute('aria-disabled');
    const box = q('#legend [data-k="et-langs"]')!;
    expect(box).toHaveAttribute('data-n', '39');
    expect(q('#legend [data-k="et-lang-note"]')).toHaveTextContent(tr('map.et.langNote'));
    expect(tr('map.et.langNote')).toMatch(lang === 'en' ? /not a language map, and the atlas holds none/ : /ليست خريطة لغات، والأطلس لا يضم خريطة لغات/);
    expect(box.querySelector('.lc-note:last-child')!.textContent!.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))).toBe(tr('map.et.langCount', { g: '41', l: '39' }));
    const rows = qa('#legend .lc-langs li');
    expect(rows).toHaveLength(39);
    const arabic = rows.find((r) => r.dataset.lang === 'Arabic')!;
    expect(arabic.querySelector('b')).toHaveTextContent(lang === 'en' ? 'Arabic' : 'العربية');
    expect([...arabic.querySelectorAll<HTMLElement>('[data-group]')].map((b) => b.dataset.group).sort()).toEqual(['arabs', 'druze']);
    // every recorded group is in the list once, under its own record's language
    const listed = qa('#legend .lc-langs [data-group]').map((b) => b.dataset.group);
    expect(listed.sort()).toEqual(groups().map((g) => g.id).sort());
    for (const r of rows) for (const b of r.querySelectorAll<HTMLElement>('[data-group]')) expect(db.ethnic.groups.get(b.dataset.group!)!.langEn).toBe(r.dataset.lang);
    // a group in the list opens its file
    fireEvent.click(arabic.querySelector<HTMLElement>('[data-group="druze"]')!);
    expect(atlas.get().selection).toEqual({ kind: 'group', id: 'druze' });
    // the family chips narrow the list; the atlas's caveat on the extents stays
    fireEvent.click(q('#legend [data-key="ethnicFamily"][data-val="turkic"]')!);
    expect(qa('#legend .lc-langs li')).toHaveLength(5);
    expect(q('#legend .lc-caveat')).toHaveTextContent(lang === 'en' ? 'Indicative approximation' : 'تمثيل تقريبي إرشادي');
    // the rows are kept out of a saved image's key, which reads the pressed choice instead
    expect(q('#legend .lc-langs')!.closest('.lc-keys')).toBeNull();
    fireEvent.click(chip('group'));
    expect(q('#legend [data-k="et-langs"]')).toBeNull();
  });

  test.each(['ar', 'en'] as const)('(%s) with GeoEPR the choice is switched off and says why', (lang) => {
    const tr = lang === 'en' ? en : ar;
    setGeoEpr(G);
    atlas.set({ lang, lens: 'ethnic' });
    atlas.setFilter('ethnicLabel', 'language');
    atlas.setFilter('ethnicSource', 'geoepr');
    withDb(<Legend />);
    const chip = (id: string) => q(`#legend [data-key="ethnicLabel"][data-val="${id}"]`)!;
    expect(chip('language')).toHaveAttribute('aria-disabled', 'true');
    expect(chip('language')).toHaveAttribute('aria-pressed', 'false');
    expect(chip('group')).toHaveAttribute('aria-pressed', 'true');
    expect(q('#legend [data-k="et-lang-off"]')).toHaveTextContent(tr('map.et.langOff'));
    expect(tr('map.et.langOff')).toMatch(lang === 'en' ? /GeoEPR carries no languages/ : /GeoEPR لا يحمل لغات/);
    expect(q('#legend [data-k="et-langs"]')).toBeNull();
    const before = atlas.get();
    fireEvent.click(chip('language'));
    expect(atlas.get()).toBe(before);
    // back on the atlas's own extents the choice works again
    act(() => { atlas.setFilter('ethnicSource', 'atlas'); });
    expect(chip('language')).not.toHaveAttribute('aria-disabled');
    expect(q('#legend [data-k="et-lang-off"]')).toBeNull();
    expect(q('#legend [data-k="et-langs"]')).not.toBeNull();
  });

  test('a phone’s closed sheet says what the names are', () => {
    vi.stubGlobal('matchMedia', (m: string) => ({ matches: m.includes('max-width'), media: m, addEventListener() {}, removeEventListener() {} }));
    atlas.set({ lens: 'ethnic' });
    withDb(<Legend />);
    const sub = () => q('#legend .lc-head .lc-sub')?.textContent;
    const plain = sub();
    act(() => { atlas.setFilter('ethnicLabel', 'language'); });
    expect(sub()).toBe(ar('map.et.langSub'));
    act(() => { atlas.setFilter('ethnicSource', 'geoepr'); });
    expect(sub()).toBe(plain);
  });

  test('every string of the mode exists in both languages', () => {
    for (const k of ['map.et.label', 'map.et.by.group', 'map.et.by.language', 'map.et.langs', 'map.et.langSub', 'map.et.langNote', 'map.et.langCount', 'map.et.langOff', 'map.tip.langOf']) {
      expect(en(k), k).not.toBe(k);
      expect(ar(k), k).toMatch(/[؀-ۿ]/);
      expect(en(k), k).not.toMatch(/[؀-ۿ]/);
    }
  });
});

describe('the dossier of a group', () => {
  test('is the same in either mode: the group’s name heads it and its language is one of its facts', () => {
    atlas.set({ lang: 'en', lens: 'ethnic', selection: { kind: 'group', id: 'druze' } });
    withDb(<Dossier />);
    const plain = document.body.innerHTML;
    expect(document.body).toHaveTextContent('Druze');
    expect(document.body).toHaveTextContent('Arabic');
    act(() => { atlas.setFilter('ethnicLabel', 'language'); });
    expect(document.body.innerHTML).toBe(plain);
  });
});

describe('the share link', () => {
  test('the mode is the lens’s own view in a link, and a link restores it', () => {
    expect(hashToken(S({ lens: 'ethnic' }, { ethnicLabel: 'language' }), db)).toBe('lens-ethnic/lang');
    expect(hashToken(S({ lens: 'ethnic' }), db)).toBe('lens-ethnic');
    expect(parseHash('lens-ethnic/lang', db)!.patch).toMatchObject({ lens: 'ethnic', filters: { ethnicLabel: 'language' } });
    expect(parseHash('lens-ethnic', db)!.patch).toMatchObject({ lens: 'ethnic', filters: { ethnicLabel: 'group' } });
    expect(parseHash('lens-ethnic/nope', db)!.patch).toMatchObject({ lens: 'ethnic', filters: { ethnicLabel: 'group' } });
    // with other state, and as a plain parameter
    const full = hashToken(S({ lens: 'ethnic', year: 1990, yearFilter: true }, { ethnicLabel: 'language', ethnicFamily: 'turkic', bordersYear: 1990 }), db);
    expect(full).toBe('lens-ethnic/lang?y=1990&t=1&ethnicFamily=turkic');
    expect(parseHash(full, db)!.patch).toMatchObject({ lens: 'ethnic', year: 1990, yearFilter: true, filters: { ethnicLabel: 'language', ethnicFamily: 'turkic' } });
    expect(parseHash('lens-ethnic?ethnicLabel=language', db)!.patch!.filters!.ethnicLabel).toBe('language');
    expect(parseHash('lens-ethnic?ethnicLabel=other', db)!.patch!.filters!.ethnicLabel).toBe('group');
    // a link with parameters resets what it does not mention
    expect(parseHash('lens-ethnic?y=1990&t=1', db)!.patch!.filters!.ethnicLabel).toBe('group');
    // beside the GeoEPR source the link keeps both, so the reader's choice returns with the atlas's extents
    expect(hashToken(S({ lens: 'ethnic' }, { ethnicLabel: 'language', ethnicSource: 'geoepr' }), db)).toBe('lens-ethnic/lang?ethnicSource=geoepr');
    // in another lens the choice is an ordinary parameter
    expect(hashToken(S({ lens: 'religion' }, { ethnicLabel: 'language' }), db)).toBe('lens-religion?ethnicLabel=language');
  });
});
