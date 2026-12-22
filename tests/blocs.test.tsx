// The Blocs lens: membership of international blocs as dated spells (blocs/memberships.json), loaded on demand. A date
// the source does not give is never guessed: a spell with no start shows today only and is counted, not placed, in a
// year. With the timeline on, each bloc shows its members as they stood that year; dissolved blocs return in theirs.
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { LENSES, lensKey } from '../src/config';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import {
  blocLives, blocsIn, blocsOfState, buildMemberships, countByState, countClass, getMemberships, leftIn, membersIn, pinToday, reached, setMemberships, spellIn,
  recordOf, SPELL_LABEL, standingIn, STANDINGS, STANDING_LABEL, todayIso, type Memberships, type RawMemberships,
} from '../src/data/memberships';
import type { DB } from '../src/data/types';
import { Legend } from '../src/features/map/Legend';
import { Dossier } from '../src/features/dossier';
import { BLOC_STANDING, blocCountFill, buildScene, outsideStandings, standingFill, tipFor } from '../src/features/map/engine/scene';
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
// "today" is the day these tests were written, so that a notice of withdrawal running out does not move them
beforeAll(() => {
  pinToday('2026-12-14');
  db = build(readRaw());
  raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'blocs/memberships.json'), 'utf8')) as RawMemberships;
  M = buildMemberships(raw);
});
afterAll(() => pinToday(null));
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
    expect(M.blocs.filter((b) => b.category === 'political').length).toBe(25);
    // the one global body, and the one bloc shown from outside
    expect(M.blocs.filter((b) => b.view).map((b) => [b.id, b.view])).toEqual([['icc', 'outside']]);
    for (const b of M.blocs) {
      expect(b.ar, b.id).toMatch(/[؀-ۿ]/);
      expect(b.en, b.id).toMatch(/[A-Za-z]/);
      expect(['military', 'economic', 'political'], b.id).toContain(b.category);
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

describe('political organisations', () => {
  test('the sovereign states: the 193 UN members and the Holy See, whatever Natural Earth calls them', () => {
    const states = [...db.countries.values()].filter((c) => c.isState).map((c) => c.iso3);
    expect(states).toHaveLength(194);
    expect(states).toEqual(expect.arrayContaining(['ISR', 'CUB', 'KAZ', 'VAT', 'USA']));
    for (const iso of ['TWN', 'KOS', 'PSE', 'ESH', 'GRL', 'HKG', 'PRI']) expect(states, iso).not.toContain(iso);
  });

  test('the ICC: 125 parties, two that left, seven whose notice runs into 2027, and none before 2002', () => {
    const icc = M.byId.get('icc')!;
    expect(members('icc', null)).toHaveLength(125);
    const going = [...membersIn(icc, null).members].filter(([, s]) => s.status === 'withdrawing').map(([iso]) => iso).sort();
    expect(going).toEqual(['BFA', 'MLI', 'NER', 'NRU', 'TCD', 'TJK', 'VEN']);
    // still parties until it takes effect, so counted on the map
    expect(countByState(M, 'political', null).get('VEN')).toBe(blocsOfState(M, 'political', 'VEN', null).length);
    expect(blocsOfState(M, 'political', 'VEN', null).map((x) => x.bloc.id)).toContain('icc');
    expect(members('icc', 2017)).toContain('BDI');
    expect(members('icc', 2018)).not.toContain('BDI');
    expect(members('icc', 2019)).toContain('PHL');
    expect(members('icc', 2020)).not.toContain('PHL');
    expect(members('icc', 2002)).toContain('FRA');
    // Ukraine: in force on 1 January 2025 (article 126)
    expect(members('icc', 2024)).not.toContain('UKR');
    expect(members('icc', 2025)).toContain('UKR');
    // a notice withdrawn before it took effect: Hungary (2025–2026), South Africa and The Gambia (2016–2017)
    const status = (iso: string, y: number | null) => membersIn(icc, y).members.get(iso)?.status;
    expect([status('HUN', 2024), status('HUN', 2025), status('HUN', null)]).toEqual(['member', 'withdrawing', 'member']);
    expect([status('ZAF', 2016), status('ZAF', 2017), status('GMB', 2016)]).toEqual(['withdrawing', 'member', 'withdrawing']);
    // a notice that took effect: Burundi gave it in 2016 and left in 2017
    expect([status('BDI', 2015), status('BDI', 2016), status('BDI', 2018)]).toEqual(['member', 'withdrawing', undefined]);
    expect(blocLives(icc, 2001)).toBe(false);
  });

  test('a notice of withdrawal runs out by itself on the day it takes effect', () => {
    const icc = M.byId.get('icc')!;
    // every running notice carries the day it takes effect (the UN page's "date of effect")
    const running = icc.spells.filter((s) => s.status === 'withdrawing' && spellIn(s, null));
    expect(running.map((s) => [s.iso, s.to])).toEqual(expect.arrayContaining([['NER', '2027-06-18'], ['TJK', '2027-11-20']]));
    expect(running.every((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.to ?? ''))).toBe(true);
    expect(todayIso()).toBe('2026-12-14');
    expect([reached('2026-12-14'), reached('2026-12-15'), reached('2027'), reached(undefined)]).toEqual([true, false, false, true]);
    const standing = (day: string) => { pinToday(day); try { return outsideStandings(db, icc, null).get('NER'); } finally { pinToday('2026-12-14'); } };
    expect([standing('2027-06-17'), standing('2027-06-18')]).toEqual(['withdrawing', 'withdrew']);
    pinToday('2027-06-18');
    try {
      expect(members('icc', null)).toHaveLength(124);
      expect(leftIn(icc, 'NER', null)).toBe(2027);
      expect(recordOf(M, 'NER', null).find((r) => r.cat === 'political')!.left.map((x) => x.bloc.id)).toContain('icc');
      // the others still run
      expect(membersIn(icc, null).members.get('TJK')?.status).toBe('withdrawing');
    } finally { pinToday('2026-12-14'); }
    // before the day, the end ahead does not count as left
    expect(leftIn(icc, 'NER', null)).toBeLessThan(2027);
    expect(recordOf(M, 'NER', null).find((r) => r.cat === 'political')!.left.map((x) => x.bloc.id)).not.toContain('icc');
    // with the year on, 2027 still shows the notice, and 2028 the state gone
    expect(membersIn(icc, 2027).members.get('NER')?.status).toBe('withdrawing');
    expect(membersIn(icc, 2028).members.has('NER')).toBe(false);
  });

  test('from outside: every sovereign state has a standing, and who is not a party is the news', () => {
    const icc = M.byId.get('icc')!;
    const st = outsideStandings(db, icc, null);
    expect(st.get('USA')).toBe('never');
    expect(st.get('ISR')).toBe('never');
    expect(st.get('BDI')).toBe('withdrew');
    expect(st.get('PHL')).toBe('withdrew');
    expect(st.get('VEN')).toBe('withdrawing');
    expect(st.get('FRA')).toBe('party');
    // a party that is not a UN member is still shown; a territory is not
    expect(st.get('PSE')).toBe('party');
    expect(st.has('GRL')).toBe(false);
    const by = (k: string) => [...st.values()].filter((v) => v === k).length;
    expect(by('party') + by('withdrawing')).toBe(125);
    expect(by('withdrew')).toBe(2);
    // the sovereign states, and the two parties that are not UN members: Palestine and the Cook Islands
    expect(st.size).toBe(194 + 2);
    expect(st.get('COK')).toBe('party');
    // in a year: a state that had not yet joined was never a party then; one that left is shown as having left
    const y2010 = standingIn(icc, 2010, ['UKR', 'BDI', 'FRA']);
    expect(['UKR', 'BDI', 'FRA'].map((iso) => y2010.get(iso))).toEqual(['never', 'party', 'party']);
    // a state with a spell is read even when not among the states given
    expect(standingIn(icc, null, []).get('BDI')).toBe('withdrew');
    expect(standingIn(icc, 2018, ['BDI']).get('BDI')).toBe('withdrew');
    expect(standingIn(icc, 2000, ['FRA']).size).toBe(0);
    expect(STANDINGS.every((k) => STANDING_LABEL[k].ar && STANDING_LABEL[k].en)).toBe(true);
  });

  test('left and came back, suspended, frozen, or on the way out', () => {
    // the Commonwealth: South Africa out 1961–1994, The Gambia out 2013–2018, Fiji suspended three times
    expect(members('commonwealth', 1970)).not.toContain('ZAF');
    expect(members('commonwealth', 2000)).toContain('ZAF');
    expect(members('commonwealth', 2015)).not.toContain('GMB');
    expect(members('commonwealth', null)).toContain('GMB');
    expect(membersIn(M.byId.get('commonwealth')!, 2010).members.get('FJI')!.status).toBe('suspended');
    expect(members('commonwealth', null)).toHaveLength(56);
    // the Arab League: Egypt suspended 1979–1989, Syria 2011–2023
    expect(membersIn(M.byId.get('arab-league')!, 1985).members.get('EGY')!.status).toBe('suspended');
    expect(membersIn(M.byId.get('arab-league')!, 2015).members.get('SYR')!.status).toBe('suspended');
    expect(membersIn(M.byId.get('arab-league')!, null).members.get('SYR')!.status).toBe('member');
    // the Council of Europe: Russia excluded in 2022
    expect(members('coe', 2000)).toContain('RUS');
    expect(members('coe', null)).not.toContain('RUS');
    expect(members('coe', null)).toHaveLength(46);
    // the OAS: Venezuela and Nicaragua left; Cuba suspended from 1962
    for (const iso of ['VEN', 'NIC']) expect(members('oas', null), iso).not.toContain(iso);
    expect(membersIn(M.byId.get('oas')!, 1970).members.get('CUB')!.status).toBe('suspended');
    // the CIS: Ukraine's part frozen, Moldova on the way out
    expect(membersIn(M.byId.get('cis')!, null).members.get('UKR')!.status).toBe('frozen');
    expect(membersIn(M.byId.get('cis')!, null).members.get('MDA')!.status).toBe('withdrawing');
    // the AU: Morocco back in 2017; six states suspended today
    expect(members('au', 2010)).not.toContain('MAR');
    expect(members('au', null)).toContain('MAR');
    const susp = [...membersIn(M.byId.get('au')!, null).members].filter(([, s]) => s.status === 'suspended').map(([iso]) => iso).sort();
    expect(susp).toEqual(['BFA', 'GNB', 'MDG', 'MLI', 'NER', 'SDN']);
    // the Organization of Turkic States: five members; Hungary and Turkmenistan are observers, not counted
    expect(members('turkic', null)).toEqual(['AZE', 'KAZ', 'KGZ', 'TUR', 'UZB']);
    expect(members('turkic', 2015)).not.toContain('UZB');
  });

  test('the political count classes: 1–2, 3, 4, 5 or more (most states sit in three to six)', () => {
    expect([1, 2, 3, 4, 5, 8].map((n) => countClass(n, 'political'))).toEqual([0, 0, 1, 2, 3, 3]);
  });
});

describe('the lens in the atlas', () => {
  test('before the displacement, minerals, sanctions, violence and food lenses, in Power and defense after Powers, base only, no number key, a question and a credit', () => {
    expect(LENSES.map((l) => l.id as string).slice(-10)).toEqual(['blocs', 'displacement', 'minerals', 'sanctions', 'violence', 'food', 'aid', 'peace', 'disasters', 'petro']);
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

  test('the ICC picked: who stays out in strong colours, notice given hatched, the parties light; the tip says which', () => {
    setMemberships(M);
    const P = pal(), f = { ...initialState().filters, blocCat: 'political' as const, blocPick: 'icc' };
    const sc = buildScene(db, lens({ filters: f }), P);
    expect(sc.fill.get('USA')).toBe(standingFill(P, 'never'));
    expect(sc.fill.get('BDI')).toBe(standingFill(P, 'withdrew'));
    expect(sc.fill.get('VEN')).toBe(standingFill(P, 'withdrawing'));
    expect(sc.fill.get('FRA')).toBe(standingFill(P, 'party'));
    // four keys apart: tone and strength (the tokens themselves are not loaded here)
    expect(new Set(STANDINGS.map((k) => `${BLOC_STANDING[k].tone}${BLOC_STANDING[k].strength}`)).size).toBe(4);
    expect(sc.hatch.has('VEN')).toBe(true);
    expect(sc.hatch.has('USA')).toBe(false);
    expect(sc.fill.has('GRL')).toBe(false);
    const tip = (iso: string) => tipFor({ kind: 'country', id: iso }, db, lens({ filters: f }));
    expect(tip('BDI')).toContain(esc(tr('en', 'map.bl.st.withdrew', { name: 'International Criminal Court (Rome Statute)', y: 2017 })));
    expect(tip('USA')).toContain(esc(tr('en', 'map.bl.st.never', { name: 'International Criminal Court (Rome Statute)' })));
    expect(tip('VEN')).toContain('2027');
    expect(tip('GRL')).toContain(esc(tr('en', 'map.bl.tip.notState')));
    // before the Statute was in force, nothing
    expect(buildScene(db, inYear(2000, { filters: f }), P).fill.size).toBe(0);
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

  test.each(['en', 'ar'] as const)('(%s) the ICC picked: the four standings with their counts, those outside first', (lang) => {
    setMemberships(M);
    atlas.set({ ...lens({ filters: { ...initialState().filters, blocCat: 'political', blocPick: 'icc' } }), lang });
    withDb(<Legend />);
    const keys = card().textContent!;
    expect(keys).toContain(tr(lang, 'map.bl.outside', { name: M.byId.get('icc')![lang] }));
    const labels = STANDINGS.map((k) => STANDING_LABEL[k][lang]);
    let at = -1;
    for (const l of labels) { const i = keys.indexOf(l, at + 1); expect(i, l).toBeGreaterThan(at); at = i; }
    expect(keys).toContain(tr(lang, 'map.bl.outsideNote'));
  });

  test('a selected state lists its blocs', () => {
    setMemberships(M);
    atlas.set(lens({ selection: { kind: 'country', id: 'TUR' } }));
    withDb(<Legend />);
    const n = blocsOfState(M, 'military', 'TUR', null).length;
    expect(q('[data-k="bl-in"]')[0]!.textContent).toContain(fmtNum(n, 'en'));
  });
});

describe('the files', () => {
  test('a state\'s record by category: the blocs it is in, and those it left, today or in a year', () => {
    const rus = recordOf(M, 'RUS', null), cat = (r: typeof rus, c: string) => r.find((x) => x.cat === c)!;
    expect(cat(rus, 'political').now.map((x) => x.bloc.id)).toEqual(expect.arrayContaining(['sco', 'cis', 'osce']));
    expect(cat(rus, 'political').left.map((x) => x.bloc.id)).toContain('coe');
    expect(cat(rus, 'military').left.map((x) => x.bloc.id)).toContain('warsaw-pact');
    const then = recordOf(M, 'RUS', 2000);
    expect(cat(then, 'political').now.map((x) => x.bloc.id)).toContain('coe');
    expect(cat(then, 'political').left.map((x) => x.bloc.id)).not.toContain('coe');
    // a bloc not yet founded is in neither list
    expect(cat(then, 'political').now.map((x) => x.bloc.id)).not.toContain('sco');
    // the United Kingdom left the EU
    expect(recordOf(M, 'GBR', null).find((x) => x.cat === 'economic')!.left.map((x) => x.bloc.id)).toContain('eu');
  });

  test('a state\'s file asks before it loads the dated list, then lists it by category; a row opens the lens on the bloc', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('country', 'TUR', { fly: false }); });
    const sec = () => document.getElementById('dz-a-bloc-dates')!;
    expect(sec().textContent).toContain(tr('en', 'dz.bm.ask'));
    // the file's own trend lines (data/trends.ts) come by themselves; nothing else is fetched
    expect((fetchMock.mock.calls as unknown[][]).filter((c) => !String(c[0]).includes('trends/trends.json'))).toEqual([]);
    act(() => { sec().querySelector<HTMLButtonElement>('[data-act="bm-load"]')!.click(); });
    await waitFor(() => expect(sec().querySelector('[data-cat="political"]')).not.toBeNull());
    expect([...sec().querySelectorAll<HTMLElement>('[data-cat]')].map((x) => x.dataset.cat)).toEqual(['military', 'economic', 'political']);
    const n = recordOf(getMemberships()!, 'TUR', null).reduce((a, r) => a + r.now.length, 0);
    expect(sec().querySelector('.dz-h .n')!.textContent).toBe(fmtNum(n, 'en'));
    act(() => { sec().querySelector<HTMLButtonElement>('[data-bloc="turkic"]')!.click(); });
    expect(atlas.get().lens).toBe('blocs');
    expect(atlas.get().filters.blocCat).toBe('political');
    expect(atlas.get().filters.blocPick).toBe('turkic');
  });

  test('a state\'s file: a notice running shows as such, one that took effect as a withdrawal', () => {
    setMemberships(M);
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    const iccRow = () => document.getElementById('dz-a-bloc-dates')!.querySelector<HTMLElement>('[data-cat="political"] [data-bloc="icc"]')!;
    act(() => { atlas.select('country', 'NER', { fly: false }); });
    expect(iccRow().textContent).toContain(SPELL_LABEL.withdrawing.en);
    expect(iccRow().closest('.dz-bm')!.querySelectorAll('[data-bloc="icc"]')).toHaveLength(1);
    act(() => { atlas.select('country', 'BDI', { fly: false }); });
    expect(iccRow().textContent).toContain(STANDING_LABEL.withdrew.en);
    expect(iccRow().textContent).not.toContain(SPELL_LABEL.withdrawing.en);
  });

  test('a bloc\'s file lists every member\'s dates with their sources, those that left included', () => {
    setMemberships(M);
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('bloc', 'arab-league', { fly: false }); });
    const sec = document.getElementById('dz-a-dates')!;
    const rows = [...sec.querySelectorAll<HTMLElement>('.dz-row')];
    expect(rows).toHaveLength(M.byId.get('arab-league')!.spells.length);
    // Syria: a member, suspended in 2011, back in 2023
    expect(rows.filter((r) => r.dataset.selId === 'SYR')).toHaveLength(3);
    expect(sec.textContent).toContain(tr('en', 'dz.bh.note'));
    expect([...sec.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(M.byId.get('arab-league')!.evidence.map((e) => e.url));
  });
});
