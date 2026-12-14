// The Blocs lens: membership of international blocs as dated spells (blocs/memberships.json), loaded on demand. A date
// the source does not give is never guessed: a spell with no start shows today only and is counted, not placed, in a
// year. With the timeline on, each bloc shows its members as they stood that year; dissolved blocs return in theirs.
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { LENSES, lensKey } from '../src/config';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import {
  blocLives, blocsIn, blocsOfState, buildMemberships, countByState, countClass, getMemberships, membersIn, setMemberships, spellIn,
  type Memberships, type RawMemberships,
} from '../src/data/memberships';
import type { DB } from '../src/data/types';
import { Legend } from '../src/features/map/Legend';
import { blocCountFill, buildScene, tipFor } from '../src/features/map/engine/scene';
import { BASE_ONLY } from '../src/features/map/overlays';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { esc } from '../src/ui/dom';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

let db: DB, raw: RawMemberships, M: Memberships;
beforeAll(() => {
  db = build(readRaw());
  raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'blocs/memberships.json'), 'utf8')) as RawMemberships;
  M = buildMemberships(raw);
});
afterEach(() => { atlas.reset(); setMemberships(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}) => ({ ...initialState(), lens: 'blocs' as const, lang: 'en' as const, ...over });
const inYear = (year: number, over: Partial<ReturnType<typeof initialState>> = {}) => lens({ year, yearFilter: true, ...over });
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="bl-state"]')!;
const members = (id: string, y: number | null) => [...membersIn(M.byId.get(id)!, y).members.keys()].sort();

describe('the file', () => {
  test('every bloc has both names, a category, evidence, and spells that point into it; nothing is in the first load', () => {
    expect(M.blocs.filter((b) => b.category === 'military').length).toBe(20);
    expect(M.blocs.filter((b) => b.category === 'economic').length).toBe(46);
    for (const b of M.blocs) {
      expect(b.ar, b.id).toMatch(/[؀-ۿ]/);
      expect(b.en, b.id).toMatch(/[A-Za-z]/);
      expect(['military', 'economic'], b.id).toContain(b.category);
      expect(b.evidence.length, b.id).toBeGreaterThan(0);
      for (const s of b.spells) {
        expect(db.countries.has(s.iso), `${b.id} ${s.iso}`).toBe(true);
        expect(s.src.every((i) => b.evidence[i]), `${b.id} ${s.iso}`).toBe(true);
      }
    }
    expect(Object.values(FILES)).not.toContain('blocs/memberships.json');
  });

  test('a bloc the relations file lists keeps one list: today\'s members, or all of a dissolved one\'s, are its members there', () => {
    for (const r of db.relations.allBlocs) {
      const b = M.byId.get(r.id);
      if (!b) continue;
      const mine = r.validTo ? new Set(b.spells.map((s) => s.iso)) : new Set(b.spells.filter((s) => !s.to).map((s) => s.iso));
      expect([...mine].sort(), r.id).toEqual([...r.members].sort());
    }
  });
});

describe('membership in time', () => {
  test('NATO grows by its accessions: twelve founders, Germany in 1955, Sweden last', () => {
    expect(members('nato', 1949)).toHaveLength(12);
    expect(members('nato', 1954)).not.toContain('DEU');
    expect(members('nato', 1955)).toContain('DEU');
    expect(members('nato', 2023)).toContain('FIN');
    expect(members('nato', 2023)).not.toContain('SWE');
    expect(members('nato', null)).toHaveLength(32);
  });

  test('a state that left and came back has two spells; one that froze its part keeps a spell with that status', () => {
    expect(members('csto', 1995)).toContain('UZB');
    expect(members('csto', 2003)).not.toContain('UZB');
    expect(members('csto', 2008)).toContain('UZB');
    expect(members('csto', 2014)).not.toContain('UZB');
    const arm = membersIn(M.byId.get('csto')!, null).members.get('ARM')!;
    expect(arm.status).toBe('frozen');
    expect(membersIn(M.byId.get('csto')!, 2020).members.get('ARM')!.status).toBe('member');
    // the Rio Treaty: Mexico until its denunciation took effect in 2004
    expect(members('rio', 2004)).toContain('MEX');
    expect(members('rio', 2005)).not.toContain('MEX');
  });

  test('a dissolved bloc has no members today and returns in its years; a gap is a gap', () => {
    const wp = M.byId.get('warsaw-pact')!;
    expect(blocLives(wp, null)).toBe(false);
    expect(members('warsaw-pact', null)).toEqual([]);
    expect(members('warsaw-pact', 1970)).toEqual(['BGR', 'HUN', 'POL', 'ROU', 'RUS']);
    expect(blocsIn(M, 'military', 1900).map((b) => b.id)).toEqual(['triple-alliance']);
    expect(members('quad', 2012)).toEqual([]);
    expect(members('quad', 2018)).toEqual(['AUS', 'IND', 'JPN', 'USA']);
  });

  test('a spell with no start shows today only, and with the year on is counted, never placed', () => {
    const mn = M.byId.get('mnna')!;
    expect(membersIn(mn, null).members.has('JPN')).toBe(true);
    const y2010 = membersIn(mn, 2010);
    expect(y2010.members.has('JPN')).toBe(false);
    expect(y2010.undated).toBe(mn.spells.filter((s) => !s.from).length);
    expect(y2010.members.has('PAK')).toBe(true);
    expect(spellIn({ iso: 'X', status: 'member', src: [0] }, 2010)).toBe(false);
  });

  test('counts and a state\'s list agree', () => {
    for (const y of [null, 1960, 2000]) {
      const n = countByState(M, 'military', y);
      for (const iso of ['USA', 'GBR', 'RUS', 'TUR']) expect(n.get(iso) ?? 0, `${iso} ${y}`).toBe(blocsOfState(M, 'military', iso, y).length);
    }
  });
});

describe('economic blocs', () => {
  test('the EU grows by its enlargements and the United Kingdom leaves in 2020; the euro and Schengen are their own lists', () => {
    expect(members('eu', 1960)).toEqual(['BEL', 'DEU', 'FRA', 'ITA', 'LUX', 'NLD']);
    expect(members('eu', 2019)).toContain('GBR');
    expect(members('eu', null)).not.toContain('GBR');
    expect(members('eu', null)).toHaveLength(27);
    expect(members('eurozone', null)).toContain('BGR');
    expect(members('eurozone', 2025)).not.toContain('BGR');
    expect(members('schengen', null)).toEqual(expect.arrayContaining(['CHE', 'ISL', 'LIE', 'NOR']));
    expect(members('schengen', null)).not.toContain('IRL');
  });

  test('OPEC: Qatar, Angola and the UAE leave; Ecuador and Gabon left and came back', () => {
    expect(members('opec', 2018)).toEqual(expect.arrayContaining(['QAT', 'AGO', 'ARE']));
    expect(members('opec', null)).not.toEqual(expect.arrayContaining(['QAT']));
    for (const iso of ['QAT', 'AGO', 'ARE', 'ECU', 'IDN']) expect(members('opec', null), iso).not.toContain(iso);
    expect(members('opec', 2000)).not.toContain('ECU');
    expect(members('opec', 2010)).toContain('ECU');
    expect(M.byId.get('opec')!.spells.filter((s) => s.iso === 'GAB')).toHaveLength(2);
  });

  test('an invited state is listed with its status but not counted on the map', () => {
    const sau = membersIn(M.byId.get('brics')!, null).members.get('SAU')!;
    expect(sau.status).toBe('invited');
    expect(blocsOfState(M, 'economic', 'SAU', null).some((x) => x.bloc.id === 'brics')).toBe(true);
    const counted = blocsOfState(M, 'economic', 'SAU', null).filter((x) => x.spell.status !== 'invited').length;
    expect(countByState(M, 'economic', null).get('SAU') ?? 0).toBe(counted);
  });

  test('suspended members today: Venezuela in Mercosur, Guinea-Bissau in ECOWAS, Bolivia in ALBA', () => {
    expect(membersIn(M.byId.get('mercosur')!, null).members.get('VEN')!.status).toBe('suspended');
    expect(membersIn(M.byId.get('mercosur')!, 2014).members.get('VEN')!.status).toBe('member');
    expect(membersIn(M.byId.get('ecowas')!, null).members.get('GNB')!.status).toBe('suspended');
    expect(membersIn(M.byId.get('alba')!, null).members.get('BOL')!.status).toBe('suspended');
    for (const iso of ['BFA', 'MLI', 'NER']) expect(members('ecowas', null), iso).not.toContain(iso);
  });

  test('the economic count classes are wider than the military ones: 1–2, 3–4, 5–7, 8 or more', () => {
    expect([1, 2, 3, 4, 5].map((n) => countClass(n))).toEqual([0, 1, 2, 3, 3]);
    expect([1, 2, 3, 4, 5, 7, 8, 20].map((n) => countClass(n, 'economic'))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  test('Comecon is gone today and returns in 1980 without the states that have no single successor', () => {
    expect(members('comecon', null)).toEqual([]);
    expect(members('comecon', 1980)).toEqual(['BGR', 'CUB', 'HUN', 'MNG', 'POL', 'ROU', 'RUS', 'VNM']);
  });
});

describe('the lens in the atlas', () => {
  test('the last lens, in Power and defense after Powers, base only, no number key, a question and a credit', () => {
    expect(LENSES.map((l) => l.id as string).at(-1)).toBe('blocs');
    expect(lensKey('blocs')).toBeUndefined();
    expect(BASE_ONLY).toContain('blocs');
    const power = RAIL_GROUPS.find((g) => g.id === 'power')!.items.map((it) => it.id);
    expect(power.indexOf('blocs')).toBe(power.indexOf('powers') + 1);
    expect(LENS_ASK.blocs.ar).toMatch(/[؀-ۿ]/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/atlas|أطلس/i);
  });

  test('nothing is drawn before the data arrives; then the states by count, or a picked bloc\'s members with a frozen one hatched', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    expect(tipFor({ kind: 'country', id: 'USA' }, db, lens())).toContain(esc(tr('en', 'map.bl.loading')));
    setMemberships(M);
    const P = pal(), sc = buildScene(db, lens(), P);
    const n = countByState(M, 'military', null);
    expect(sc.fill.size).toBe([...n.keys()].filter((iso) => db.countries.has(iso)).length);
    expect(sc.fill.get('ISL')).toBe(blocCountFill(P, 0));
    const picked = buildScene(db, lens({ filters: { ...initialState().filters, blocPick: 'csto' } }), P);
    expect([...picked.fill.keys()].sort()).toEqual(members('csto', null));
    expect(picked.hatch.has('ARM')).toBe(true);
    expect(picked.hatch.has('RUS')).toBe(false);
    const y = buildScene(db, inYear(1960, { filters: { ...initialState().filters, blocPick: 'cento' } }), P);
    expect([...y.fill.keys()].sort()).toEqual(['GBR', 'IRN', 'PAK', 'TUR']);
  });

  test('the link keeps the picked bloc and the category', () => {
    setMemberships(M);
    const s = lens({ filters: { ...initialState().filters, blocPick: 'nato' } });
    const token = hashToken(s, db);
    expect(token).toContain('blocPick=nato');
    const back = parseHash(token, db);
    expect(back?.patch?.lens).toBe('blocs');
    expect(back?.patch?.filters?.blocPick).toBe('nato');
  });
});

describe('the card', () => {
  test('it fetches its one file once, and says it is loading until then', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set(lens());
    withDb(<Legend />);
    expect(card().dataset.state).toBe('loading');
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String((c as unknown[])[0]).replace(/^.*data\//, ''))).toEqual(['blocs/memberships.json']);
    expect(getMemberships()!.blocs.length).toBe(M.blocs.length);
  });

  test.each(['en', 'ar'] as const)('(%s) the scope first; a list of today\'s blocs that picks one; its members, dates and sources; the year changes the list', (lang) => {
    setMemberships(M);
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    expect(card().firstElementChild!.textContent).toBe(tr(lang, 'map.bl.scope'));
    const today = blocsIn(M, 'military', null);
    expect(q('[data-k="bl-year"]')[0]!.textContent).toBe(tr(lang, 'map.bl.today', { n: fmtNum(today.length, lang) }));
    const rows = q('[data-k="bl-list"] [data-bloc]');
    expect(rows.map((r) => r.dataset.bloc).sort()).toEqual(today.map((b) => b.id).sort());
    expect(rows[0]!.dataset.bloc).toBe('nato');
    act(() => { rows.find((r) => r.dataset.bloc === 'nato')!.click(); });
    expect(atlas.get().filters.blocPick).toBe('nato');
    expect(q('[data-k="bl-sources"] a')[0]!.getAttribute('href')).toBe(M.byId.get('nato')!.evidence[0]!.url);
    act(() => { q('[data-act="bl-clear"]')[0]!.click(); });
    expect(atlas.get().filters.blocPick).toBeNull();
    act(() => { atlas.set({ year: 1960, yearFilter: true }); });
    const then = blocsIn(M, 'military', 1960);
    expect(q('[data-k="bl-list"] [data-bloc]').map((r) => r.dataset.bloc).sort()).toEqual(then.map((b) => b.id).sort());
    expect(then.some((b) => b.id === 'warsaw-pact')).toBe(true);
  });

  test('a selected state lists its blocs', () => {
    setMemberships(M);
    atlas.set(lens({ selection: { kind: 'country', id: 'TUR' } }));
    withDb(<Legend />);
    const n = blocsOfState(M, 'military', 'TUR', null).length;
    expect(q('[data-k="bl-in"]')[0]!.textContent).toContain(fmtNum(n, 'en'));
  });
});
