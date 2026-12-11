import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { RELIGION_CONFLICT_KINDS, RELIGION_FAMILIES } from '../src/config';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { RELIGION_REGIONS, SHARE_OPTIONS, largestBranch, regionMix, religionChange, religionShare, religionSpread, resolveReligion, shareId, worldMix } from '../src/data/religion';
import { on } from '../src/app/events';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { CHANGE_BREAKS, COMMUNITY_IDS, FOLLOWERS_LABELLED, SPREAD_BREAKS, communityColor, communityFigures, spreadClass, spreadFill, PICK_EMPH_T, SECOND_BREAKS, buildScene, changeClass, changeFill, pickedKey, religionKeys, secondClass, secondFill, secondReligion, diversityClass, followers, shareClass, shareColor, shareOf, tipFor } from '../src/features/map/engine/scene';
import { pal } from '../src/ui/palette';
import '../src/i18n/core';
import { fmtDate } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const en = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
const rel = (iso: string) => db.countries.get(iso)!.religion!;
// a range as the formatter writes it: isolated left to right
const range = (s: string) => `⁦${s}⁩`;

describe('religion records', () => {
  test('every state Pew estimates has a record with its sources and check date', () => {
    expect(Object.keys(db.religion.countries)).toHaveLength(195);
    expect(db.religion.baseline?.publisher).toBe('Pew Research Center');
    for (const r of Object.values(db.religion.countries)) {
      expect(r.year).toBe(2020);
      expect(r.sources?.[0]).toMatch(/^https:\/\/www\.pewresearch\.org\//);
      expect(r.lastChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // the shares, a range at its midpoint, add up to about 100%
      const total = Object.values(r.groups).reduce((s, v) => s + v, 0);
      expect(total).toBeGreaterThan(98);
      expect(total).toBeLessThan(100.7);
    }
  });

  test('Muslims are Sunni or Shia only where a source says so', () => {
    // Kuwait: Pew does not split its Muslims, and the estimate on Wikipedia is of citizens only, with no citizens' share
    expect(rel('KWT').groups.muslim).toBe(80.2);
    expect(rel('KWT').groups.sunni).toBeUndefined();
    // Nigeria was "Sunni" in the old file; no source splits it
    expect(rel('NGA').groups.sunni).toBeUndefined();
    // Indonesia: Pew's 2011 estimate as Wikipedia cites it; Tajikistan: two estimates, as a range; Eritrea: "under 1%" Shia
    expect(rel('IDN').groups).toMatchObject({ sunni: 86.1, shia: 0.9 });
    expect(rel('IDN').groups.muslim).toBeUndefined();
    expect(rel('IDN').sect).toMatchObject({ basis: 'muslims', en: expect.stringContaining('Pew Research Center (2011)') });
    expect(rel('TJK').ranges).toMatchObject({ sunni: [91.9, 95.9], shia: [3, 7] });
    expect(rel('ERI').ranges).toMatchObject({ sunni: [51.2, 51.7], shia: [0, 0.5] });
    for (const iso of ['IDN', 'TJK', 'ERI']) expect(rel(iso).lastChecked).toBe('2026-12-08');
    // Iraq: the CIA's range of the whole population, with the source named
    expect(rel('IRQ').ranges).toMatchObject({ shia: [64, 69], sunni: [29, 34] });
    expect(rel('IRQ').majority).toBe('shia');
    expect(rel('IRQ').sect).toMatchObject({ basis: 'population', en: 'CIA World Factbook, 2015' });
    expect(rel('IRQ').sources).toContain('https://en.wikipedia.org/wiki/Islam_in_Iraq');
  });

  test('Saudi Arabia: the CIA\'s split of citizens, applied to citizens, the rest left unspecified', () => {
    // no official count: the census does not ask about religion; citizens were 58.4% of residents in the 2022 census
    const sau = rel('SAU');
    expect(sau.sect).toMatchObject({ basis: 'citizens', citizens: 58.4, citizensYear: 2022 });
    // 85–90% and 10–12% of citizens
    expect(sau.ranges).toMatchObject({ sunni: [49.6, 52.6], shia: [5.8, 7] });
    // non-citizen Muslims, a third of residents, keep no branch; the total stays Pew's 92.7%
    expect(sau.groups.muslim).toBe(35.2);
    expect(sau.families.find(([f]) => f === 'islam')?.[1]).toBe(92.7);
    expect(sau.majority).toBe('sunni');
    expect(sau.note?.en).toMatch(/census does not ask about religion/);
  });

  test('shares of Muslims are applied to Pew\'s Muslim share', () => {
    // Iran: 90–95% of Muslims Shia, applied to Pew's 99.8% Muslims
    const irn = db.religion.countries.IRN!;
    expect(irn.ranges.shia).toEqual([89.8, 94.8]);
    expect(irn.sect?.basis).toBe('muslims');
  });

  test('when two branches\' ranges overlap, neither is named the largest', () => {
    // Lebanon: Sunni 30.5–33.9% and Shia 30.5–33.2%
    const lbn = rel('LBN');
    expect(lbn.majority).toBe('muslim');
    expect(lbn.tied).toEqual(['sunni', 'shia']);
    expect(lbn.majorityShare).toBeCloseTo(67.8, 1);
    // Bahrain too; Azerbaijan's ranges do not overlap, so its Shia majority stands
    expect(rel('BHR').tied).toEqual(['shia', 'sunni']);
    expect(rel('AZE').majority).toBe('shia');
  });

  test('other estimates of a contested total widen its range, each with its source', () => {
    const nga = rel('NGA');
    expect(nga.estimates?.map((e) => e.by.en)).toEqual(['Demographic and Health Survey (DHS)', 'Afrobarometer']);
    expect(nga.ranges.islam).toEqual([47.7, 57.7]);
    expect(nga.ranges.christianity).toEqual([41.7, 51.4]);
    // Egypt: Pew's 4.8% Christians to the Coptic Orthodox Church's 14%
    expect(rel('EGY').ranges.christianity).toEqual([4.8, 14]);
    expect(rel('EGY').contested).toBe(true);
  });

  test('Christian denominations fit inside Pew\'s Christian share, or are left out', () => {
    // the United States: the tables add up to a little more than Pew's share, so they are scaled down to fit
    const usa = rel('USA');
    expect(usa.denScale).toBe(0.95);
    const christians = usa.families.find(([f]) => f === 'christianity')![1];
    expect((usa.groups.catholic ?? 0) + (usa.groups.protestant ?? 0) + (usa.groups.orthodox ?? 0)).toBeLessThanOrEqual(christians + 0.2);
    // Egypt: the tables' Coptic share is three times Pew's Christian share, so the Christians stay unsplit
    expect(rel('EGY').groups).toEqual({ muslim: 95.2, christian: 4.8 });
  });

  test('diversity is measured over Pew\'s seven groups', () => {
    const r = resolveReligion({ groups: { sunni: 50, shia: 50 } });
    expect(r.diversity).toBe(0);
    expect(r.families).toEqual([['islam', 100]]);
    expect(resolveReligion({ groups: { muslim: 50, christian: 50 } }).diversity).toBe(0.5);
  });
});

describe('the share map', () => {
  test('a family is its total; a branch with no source is unknown, not 0', () => {
    expect(religionShare(rel('SAU'), 'islam')).toBe(92.7);
    expect(religionShare(rel('KWT'), 'sunni')).toBeNull();
    expect(religionShare(rel('IRQ'), 'shia')).toBe(66.5);
    // Iran's split covers all its Muslims, so there are no "other Islamic traditions" to show
    expect(religionShare(rel('IRN'), 'islam_other')).toBe(0);
    expect(shareId('jain')).toBe('islam');
    expect(shareId('druze')).toBe('druze');
    expect(SHARE_OPTIONS.filter((o) => o.branch).map((o) => o.id)).toEqual(['sunni', 'shia', 'islam_other', 'catholic', 'protestant', 'orthodox']);
  });

  test('the tooltip gives a range, or says there is no split', () => {
    const s = initialState();
    const share = (tradition: string) => ({ ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'share' as const, religionTradition: tradition } });
    expect(tipFor({ kind: 'country', id: 'IRQ' }, db, share('shia'))).toContain(`Shia Islam: ${range('64–69%')}`);
    expect(tipFor({ kind: 'country', id: 'KWT' }, db, share('sunni'))).toContain(en('map.tip.noSplit', { name: 'Sunni Islam' }));
    expect(tipFor({ kind: 'country', id: 'SAU' }, db, share('islam'))).toContain('Islam: 93%');
    // the majority map names the largest religion; its branches view names the largest branch, or the two that overlap
    const majority = { ...s, lang: 'en' as const, lens: 'religion' as const };
    expect(tipFor({ kind: 'country', id: 'IRQ' }, db, majority)).toContain(en('map.tip.largest', { name: 'Islam', pct: '99.5%' }));
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, majority)).toContain('Largest religion: Christianity');
    const branches = { ...majority, filters: { ...s.filters, religionBranches: 'islam' as const } };
    expect(tipFor({ kind: 'country', id: 'LBN' }, db, branches)).toContain('Majority: Islam 68%; the Sunni Islam and Shia Islam ranges overlap');
    expect(tipFor({ kind: 'country', id: 'IRQ' }, db, branches)).toContain(`Majority: Shia Islam ${range('64–69%')}`);
    expect(tipFor({ kind: 'country', id: 'DZA' }, db, branches)).toContain(en('map.tip.branchNone', { name: 'Islam' }));
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, branches)).toContain(en('map.tip.branchOff', { name: 'Christianity' }));
  });

  test('the tooltip shows the make-up: a bar, the three largest religions named, and where the rest is', () => {
    const s = initialState();
    const html = tipFor({ kind: 'country', id: 'LBN' }, db, { ...s, lang: 'en' as const, lens: 'religion' as const });
    const box = document.createElement('div');
    box.innerHTML = html;
    const r = rel('LBN'), shown = r.families.filter(([, p]) => p >= 0.5);
    const segs = [...box.querySelectorAll<HTMLElement>('.tip-comp i')];
    expect(segs.map((i) => i.style.background)).toEqual(shown.map(([id]) => `var(--rel-${id})`));
    expect(segs.map((i) => Number(i.style.flexGrow))).toEqual(shown.map(([, p]) => p));
    const key = [...box.querySelectorAll('.tip-key > span')].map((x) => x.textContent);
    expect(key).toHaveLength(3);
    expect(key[0]).toMatch(/^Islam /);
    expect(key[1]).toMatch(/^Christianity /);
    expect(box.querySelector('.tip-hint')!.textContent).toBe(en('map.tip.relOpen'));
    // a state with no record has none of it
    const none = [...db.countries.values()].find((c) => !c.religion);
    if (none) expect(tipFor({ kind: 'country', id: none.iso3 }, db, { ...s, lang: 'en' as const, lens: 'religion' as const })).not.toContain('tip-comp');
  });

  test('the world bar: the states\' shares times their people, each religion a way into its share map', () => {
    const mix = worldMix(db.countries.values());
    const withBoth = [...db.countries.values()].filter((c) => c.religion && c.pop);
    expect(mix.n).toBe(withBoth.length);
    expect(mix.pop).toBe(withBoth.reduce((s, c) => s + c.pop!, 0));
    expect(mix.rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(100, 0);
    expect(mix.rows.map((r) => r.share)).toEqual([...mix.rows.map((r) => r.share)].sort((a, b) => b - a));
    // India alone is more than a sixth of the people counted, and almost all of the world's Hindus
    const ind = db.countries.get('IND')!, hindu = mix.rows.find((r) => r.id === 'hindu')!.share;
    expect(hindu).toBeGreaterThan(((ind.pop! / mix.pop) * (ind.religion!.families.find(([f]) => f === 'hindu')![1])));
    atlas.set({ lens: 'religion', lang: 'en' });
    withDb(<Legend />);
    const segs = [...document.querySelectorAll<HTMLElement>('#legend .lc-mix-seg')];
    expect(segs.map((x) => x.dataset.religion)).toEqual(mix.rows.filter((r) => r.share >= 0.3).map((r) => r.id));
    expect(screen.getByText(en('map.rl.worldNote', { n: mix.n, years: `\u2066${mix.years}\u2069` }))).toBeInTheDocument();
    fireEvent.click(document.querySelector<HTMLButtonElement>('#legend .lc-mix-key button[data-religion="hindu"]')!);
    expect(atlas.get().filters.religionMode).toBe('share');
    expect(atlas.get().filters.religionTradition).toBe('hindu');
    expect(document.querySelector('#legend .lc-mix-seg[data-pressed="true"]')?.getAttribute('data-religion')).toBe('hindu');
    expect(document.querySelector('#legend .lc-mix')).toHaveAttribute('data-on');
  });

  test('by region: the seven World Bank regions, each worked out as the world is, the most populous first', () => {
    const mix = worldMix(db.countries.values()), regions = regionMix(db.countries.values());
    expect(regions.map((g) => g.region.id).sort()).toEqual(RELIGION_REGIONS.map((g) => g.id).sort());
    // together they are the world
    expect(regions.reduce((s, g) => s + g.n, 0)).toBe(mix.n);
    expect(regions.reduce((s, g) => s + g.pop, 0)).toBe(mix.pop);
    expect(regions.map((g) => g.pop)).toEqual([...regions.map((g) => g.pop)].sort((a, b) => b - a));
    for (const g of regions) expect(g.rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(100, 0);
    const mena = regions.find((g) => g.region.id === 'Middle East & North Africa')!;
    expect(mena.rows[0]!.id).toBe('islam');
    expect(mena.isos).toContain('IRQ');
    expect(regions.find((g) => g.region.id === 'South Asia')!.rows[0]!.id).toBe('hindu');
    atlas.set({ lens: 'religion', lang: 'en' });
    withDb(<Legend />);
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-act="mix-regions"]')!.click(); });
    const rows = [...document.querySelectorAll<HTMLButtonElement>('#legend .lc-region')];
    expect(rows.map((b) => b.dataset.region)).toEqual(regions.map((g) => g.region.id));
    // the segments keep the world bar's order in every row
    const order = mix.rows.map((r) => r.id);
    for (const b of rows) {
      const ids = [...b.querySelectorAll<HTMLElement>('.lc-mix-seg')].map((x) => x.dataset.religion!);
      expect(ids).toEqual([...ids].sort((a, c) => order.indexOf(a) - order.indexOf(c)));
    }
    expect(screen.getByText(en('map.rl.regionNote'))).toBeInTheDocument();
    const flights: unknown[] = [];
    const off = on('flyto', (p) => flights.push(p));
    fireEvent.click(rows.find((b) => b.dataset.region === 'Middle East & North Africa')!);
    off();
    expect(flights).toEqual([{ iso3: mena.isos }]);
  });

  test('on a phone, the closed sheet keeps a small key in its header', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width: 760px'), media: q, addEventListener() {}, removeEventListener() {} }));
    try {
      atlas.set({ lens: 'religion', lang: 'en' });
      const { unmount } = withDb(<Legend />);
      const card = document.getElementById('legend')!;
      expect(card).toHaveClass('collapsed');
      // the religions: the world's make-up as a strip, the three largest named
      const mix = worldMix(db.countries.values());
      expect(card.querySelectorAll('.lc-mini-strip i')).toHaveLength(mix.rows.length);
      expect([...card.querySelectorAll('.lc-mini-items > span')].map((x) => x.textContent))
        .toEqual(mix.rows.slice(0, 3).map((r) => RELIGION_FAMILIES.find((x) => x.id === r.id)!.en));
      expect(card.querySelector('.lc-sub')).toBeNull();
      // the Sunni/Shia view: the ends of its scale
      act(() => { atlas.setFilter('religionMode', 'sect'); });
      expect([...card.querySelectorAll('.lc-mini-ends > span')].map((x) => x.textContent)).toEqual([en('map.rl.allSunni'), en('map.rl.even'), en('map.rl.allShia')]);
      // open, the card is the key and the header has its subtitle again
      fireEvent.click(card.querySelector('.lc-head')!);
      expect(card.querySelector('.lc-mini')).toBeNull();
      expect(card.querySelector('.lc-sub')).not.toBeNull();
      unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('followers: a circle per state by share × population, the largest labelled in millions', () => {
    const s = initialState();
    const S = { ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'share' as const, religionTradition: 'islam', religionMeasure: 'count' as const, religionConflicts: false } };
    const rows = followers(db, 'islam'), P = pal();
    const idn = db.countries.get('IDN')!;
    expect(rows.find((x) => x.iso === 'IDN')!.n).toBeCloseTo((idn.pop! * shareOf(idn.religion!, 'islam')!) / 100, 0);
    expect(rows.map((x) => x.n)).toEqual([...rows.map((x) => x.n)].sort((a, b) => b - a));
    const sc = buildScene(db, S, P);
    expect(sc.bubbles.map((b) => b.iso3)).toEqual(rows.map((x) => x.iso).filter((iso) => { const c = db.countries.get(iso)!; return c.lon != null && c.lat != null; }));
    expect(sc.bubbles.every((b) => b.color === shareColor(P, 'islam'))).toBe(true);
    expect(sc.bubbles.filter((b) => b.text).length).toBe(FOLLOWERS_LABELLED);
    expect(sc.bubbles[0]!.text).toBe(String(Math.round(rows[0]!.n / 1e6)));
    // the states stay plain under the circles
    expect(sc.fill.get('IDN')).toBe(P.land);
    // the tooltip gives the number too
    expect(tipFor({ kind: 'country', id: 'IDN' }, db, S)).toContain('followers');
    // the card: the measure, the circles' key, the states with the most followers
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'share', religionTradition: 'islam' } });
    withDb(<Legend />);
    expect(document.querySelector('#legend .lc-fol')).toBeNull();
    fireEvent.click(document.querySelector('#legend [data-key="religionMeasure"][data-val="count"]')!);
    expect(atlas.get().filters.religionMeasure).toBe('count');
    expect(document.querySelectorAll('#legend .lc-fol circle').length).toBeGreaterThanOrEqual(2);
    expect([...document.querySelectorAll<HTMLButtonElement>('#legend .lc-top button')].map((b) => b.dataset.country)).toEqual(rows.slice(0, 10).map((x) => x.iso));
  });

  test('the second religion: which, by colour, and how large, by strength', () => {
    const s = initialState(), P = pal();
    const S = { ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'second' as const, religionConflicts: false } };
    const sc = buildScene(db, S, P);
    for (const iso of ['LBN', 'NGA', 'IND', 'FRA']) {
      const s2 = secondReligion(rel(iso))!;
      expect(s2.id).toBe(rel(iso).families[1]![0]);
      expect(sc.fill.get(iso)).toBe(secondFill(P, P.family[s2.id]!, secondClass(s2.share)));
    }
    expect([secondClass(1), secondClass(5), secondClass(19.9), secondClass(20)]).toEqual([0, 1, 1, 2]);
    expect(tipFor({ kind: 'country', id: 'LBN' }, db, S)).toContain('Second religion: Christianity');
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'second' } });
    withDb(<Legend />);
    expect([...document.querySelectorAll('#legend .lc-class-b')].map((b) => b.textContent)).toEqual([`<${SECOND_BREAKS[0]}`, `${SECOND_BREAKS[0]}–${SECOND_BREAKS[1]}`, `${SECOND_BREAKS[1]}+`]);
    expect(screen.getByText(en('map.rl.secondNote'))).toBeInTheDocument();
  });

  test('the card offers each family\'s total and its branches', () => {
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'share' } });
    withDb(<Legend />);
    const select = document.querySelector<HTMLSelectElement>('#legend select[data-act="trad"]')!;
    expect(select.value).toBe('islam');
    expect([...select.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Islam', 'Christianity', en('map.rl.communities')]);
    expect([...select.options].map((o) => o.value)).toEqual(['islam', 'sunni', 'shia', 'islam_other', 'christianity', 'catholic', 'protestant', 'orthodox', 'hindu', 'buddhist', 'jewish', 'other', 'none',
      'alawite', 'zaydi', 'ibadi', 'alevi', 'ahmadi', 'maronite', 'druze', 'yazidi']);
    expect(screen.getByText(en('map.rl.noData'))).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'sunni' } });
    expect(atlas.get().filters.religionTradition).toBe('sunni');
    expect(screen.getByText(en('map.rl.noSplit'))).toBeInTheDocument();
  });

  test('the shares fall into seven classes counted on the card, with the ten highest states', () => {
    expect([0.5, 1, 9.9, 10, 49, 75, 89.9, 90, 100].map(shareClass)).toEqual([0, 1, 1, 2, 3, 5, 5, 6, 6]);
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'share' } });
    withDb(<Legend />);
    const cells = [...document.querySelectorAll('#legend .lc-class')];
    expect(cells.map((c) => c.querySelector('.lc-class-b')!.textContent)).toEqual(['<1', '1–10', '10–25', '25–50', '50–75', '75–90', '90+']);
    const counted = cells.reduce((s, c) => s + Number(c.querySelector('.lc-class-n')!.textContent), 0);
    expect(counted).toBe(Object.values(db.religion.countries).filter((r) => shareOf(r, 'islam') !== null).length);
    const top = [...document.querySelectorAll<HTMLButtonElement>('#legend .lc-top button')];
    expect(top).toHaveLength(10);
    // just under 100 keeps its decimal
    expect(top[0]!.textContent).toMatch(/99\.\d%$/);
    act(() => { top[0]!.click(); });
    expect(atlas.get().selection).toEqual({ kind: 'country', id: top[0]!.dataset.country });
  });
});

describe('the change map', () => {
  test("Pew's two years sit on each state's record, adding up to about 100% in each year", () => {
    expect(db.religion.change).toMatchObject({ from: 2010, to: 2020 });
    const states = Object.entries(db.religion.countries);
    expect(states.every(([, r]) => r.change)).toBe(true);
    for (const [, r] of states) for (const k of [0, 1]) expect(Math.abs(Object.values(r.change!).reduce((s, v) => s + v[k]!, 0) - 100)).toBeLessThan(0.5);
    // the later year is the baseline the records build on (to Pew's own decimals; the branches' ranges aside)
    for (const iso of ['SAU', 'IRQ', 'NGA', 'IND', 'FRA']) for (const [fam, v] of rel(iso).families) expect(Math.abs(v - (rel(iso).change![fam]?.[1] ?? 0))).toBeLessThan(0.1);
    expect(religionChange(rel('KAZ'), 'islam')).toMatchObject({ d: 8.2 });
    expect(religionChange(rel('AFG'), 'hindu')).toEqual({ from: 0, to: 0, d: 0 });
  });

  test('the change in points, in seven classes each way from a grey middle', () => {
    expect([-20, -5, -4.9, -2, -0.5, -0.4, 0, 0.4, 0.5, 1.9, 2, 5, 17].map(changeClass)).toEqual([-3, -3, -2, -2, -1, 0, 0, 0, 1, 1, 2, 3, 3]);
    const s = initialState(), P = pal();
    const S = { ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'change' as const, religionTradition: 'christianity', religionConflicts: false } };
    const sc = buildScene(db, S, P);
    expect(sc.fill.get('AUS')).toBe(changeFill(P, -3));
    expect(changeFill(P, 0)).toBe(P.div(0.5));
    // a branch picked on the share map shows its religion's change
    const sunni = buildScene(db, { ...S, filters: { ...S.filters, religionTradition: 'sunni' } }, P);
    expect(sunni.fill.get('KAZ')).toBe(changeFill(P, 3));
    const tip = tipFor({ kind: 'country', id: 'KAZ' }, db, { ...S, filters: { ...S.filters, religionTradition: 'islam' } });
    expect(tip).toContain('Islam: 70% in 2010, 78% in 2020');
    expect(tip).toContain(en('map.tip.changeBy', { d: '⁦+8.2⁩' }));
  });

  test('the card: the religion, the classes counted with their bounds, and the largest changes either way', () => {
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'change', religionTradition: 'christianity' } });
    withDb(<Legend />);
    const select = document.querySelector<HTMLSelectElement>('#legend select[data-act="changeFam"]')!;
    expect([...select.options].map((o) => o.value)).toEqual(RELIGION_FAMILIES.map((f) => f.id));
    expect(select.value).toBe('christianity');
    expect([...document.querySelectorAll('#legend .lc-divkey-tick')].map((x) => x.textContent)).toEqual(['⁦−5⁩', '⁦−2⁩', '⁦−0.5⁩', '⁦+0.5⁩', '⁦+2⁩', '⁦+5⁩']);
    const counts = [...document.querySelectorAll('#legend .lc-divkey .lc-class-n')].map((x) => Number(x.textContent));
    expect(counts).toHaveLength(CHANGE_BREAKS.length * 2 + 1);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(Object.keys(db.religion.countries).length);
    const top = [...document.querySelectorAll<HTMLButtonElement>('#legend .lc-top button')];
    expect(top[0]!.dataset.country).toBe('AUS');
    expect(top[0]!.textContent).toContain('−20.4');
    fireEvent.change(select, { target: { value: 'none' } });
    expect(atlas.get().filters.religionTradition).toBe('none');
  });

  test("followers: Pew's counts on each record, in the tooltip, the card's world line and the largest changes in number", () => {
    // rounded to 10,000, null for Pew's "< 10,000"; each count near its share of the state's total
    expect(rel('KAZ').changeN).toMatchObject({ islam: [11730000, 15180000], other: [null, 30000] });
    for (const [, r] of Object.entries(db.religion.countries)) {
      for (const k of [0, 1]) {
        const total = Object.values(r.changeN ?? {}).reduce((s, v) => s + (v[k] ?? 0), 0);
        if (total > 1e6) for (const [fam, v] of Object.entries(r.changeN!)) if (v[k] !== null) expect(Math.abs((v[k]! / total) * 100 - (r.change![fam]?.[k] ?? 0))).toBeLessThan(1.5);
      }
    }
    expect(db.religion.change?.world?.islam).toEqual([1675800000, 2022590000]);
    const s = initialState();
    const S = { ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'change' as const, religionTradition: 'islam', religionConflicts: false } };
    expect(tipFor({ kind: 'country', id: 'KAZ' }, db, S)).toContain(en('map.tip.changeN', { a: '11.7 M', b: '15.2 M', d: '⁦+3.5⁩ M' }));
    expect(tipFor({ kind: 'country', id: 'KAZ' }, db, { ...S, filters: { ...S.filters, religionTradition: 'other' } }))
      .toContain(en('map.tip.changeN', { a: en('map.tip.few'), b: '30 K', d: '—' }));
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'change', religionTradition: 'islam' } });
    withDb(<Legend />);
    expect(document.querySelector('#legend .lc-world-chg')?.textContent).toBe(en('map.rl.changeWorld', { a: '1.68 bn', b: '2.02 bn', y0: 2010, y1: 2020, d: '⁦+21%⁩' }));
    const byCount = document.querySelector<HTMLButtonElement>('#legend [data-act="changeTop-count"]')!;
    act(() => { byCount.click(); });
    expect(byCount.getAttribute('aria-pressed')).toBe('true');
    const top = [...document.querySelectorAll<HTMLButtonElement>('#legend .lc-top button')];
    const n = (iso: string) => rel(iso).changeN!.islam!;
    expect(top.map((b) => b.dataset.country)).toEqual(Object.keys(db.religion.countries).filter((iso) => n(iso)?.[0] != null && n(iso)?.[1] != null)
      .sort((a, b) => Math.abs(n(b)[1]! - n(b)[0]!) - Math.abs(n(a)[1]! - n(a)[0]!)).slice(0, 10));
    expect(top[0]!.textContent).toMatch(/⁦\+[\d.]+⁩ M$/);
    expect(screen.getByText(en('map.rl.changeTopNoteN'))).toBeInTheDocument();
  });
});

describe('picking a key entry', () => {
  const sceneNow = () => buildScene(db, atlas.get(), pal());
  test('a religion on the majority card: its states stay in colour, the rest dim; a second click clears', () => {
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'majority' } });
    withDb(<Legend />);
    const islam = document.querySelector<HTMLButtonElement>('#legend [data-pick="fam:islam"]')!;
    const n = Number(islam.querySelector('.n')!.textContent);
    act(() => { islam.click(); });
    expect(islam.getAttribute('aria-pressed')).toBe('true');
    const sc = sceneNow();
    expect(sc.emph?.size).toBe(n);
    expect(sc.emph?.has('SAU') && !sc.emph.has('FRA')).toBe(true);
    expect(sc.emphT).toBe(PICK_EMPH_T);
    expect(screen.getByText(en('map.lc.picked', { n }))).toBeInTheDocument();
    act(() => { islam.click(); });
    expect(atlas.get().filters.religionPick).toBe('');
    expect(sceneNow().emph).toBeNull();
  });

  test('a class: the states the card counts in it; another view drops the pick', () => {
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'change', religionTradition: 'christianity' } });
    withDb(<Legend />);
    const cell = document.querySelector<HTMLButtonElement>('#legend .lc-divkey [data-pick="c:-3"]')!;
    const n = Number(cell.querySelector('.lc-class-n')!.textContent);
    act(() => { cell.click(); });
    const sc = sceneNow();
    expect(sc.emph?.size).toBe(n);
    expect(sc.emph?.has('AUS')).toBe(true);
    // every state picked out falls in that class
    for (const iso of sc.emph!) expect(religionKeys(rel(iso), atlas.get().filters)).toContain('c:-3');
    // the clear link, then another religion: the pick goes
    act(() => { cell.click(); });
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-pick="c:3"]')!.click(); });
    act(() => { fireEvent.change(document.querySelector('#legend select[data-act="changeFam"]')!, { target: { value: 'none' } }); });
    expect(atlas.get().filters.religionPick).toBe('');
    expect(sceneNow().emph).toBeNull();
  });

  test('a pick holds only in the view it was made in, and a selection takes over the emphasis', () => {
    const f = { ...initialState().filters, religionMode: 'diversity' as const, religionPick: 'diversity|c:4' };
    expect(pickedKey(f)).toBe('c:4');
    expect(pickedKey({ ...f, religionMode: 'second' })).toBeNull();
    atlas.set({ lens: 'religion', filters: f, selection: { kind: 'country', id: 'LBN' } });
    const sc = sceneNow();
    expect([...sc.emph!]).toEqual(['LBN']);
    expect(sc.emphT).toBe(0.5);
  });

  test('empty classes and the views without classes offer no pick', () => {
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'sect' } });
    const { unmount } = withDb(<Legend />);
    expect(document.querySelector('#legend [data-pick]')).toBeNull();
    unmount();
    act(() => { atlas.set({ filters: { ...atlas.get().filters, religionMode: 'share', religionTradition: 'jewish' } }); });
    withDb(<Legend />);
    const cells = [...document.querySelectorAll('#legend .lc-classes .lc-class')];
    for (const c of cells) expect(c.tagName === 'BUTTON').toBe(Number(c.querySelector('.lc-class-n')!.textContent) > 0);
  });
});

describe('the diversity map', () => {
  test('the index is read as a chance, in five classes, with the most diverse states', () => {
    expect([0, 0.099, 0.1, 0.39, 0.55, 0.79].map(diversityClass)).toEqual([0, 0, 1, 2, 4, 4]);
    const s = initialState();
    const div = { ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'diversity' as const } };
    expect(tipFor({ kind: 'country', id: 'SGP' }, db, div)).toContain(en('map.tip.diversity', { v: '79%' }));
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'diversity' } });
    withDb(<Legend />);
    expect([...document.querySelectorAll('#legend .lc-class-b')].map((b) => b.textContent)).toEqual(['<10', '10–25', '25–40', '40–55', '55+']);
    const top = [...document.querySelectorAll<HTMLButtonElement>('#legend .lc-top button')];
    expect(top).toHaveLength(10);
    expect(top[0]!.dataset.country).toBe('SGP');
  });
});

describe('the country file\'s religion tab', () => {
  const open = (iso: string) => {
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('country', iso, { fly: false }); });
    fireEvent.click(screen.getByRole('tab', { name: /^Religion/ }));
    return document.getElementById('dz-panel')!;
  };

  test('Iraq: ranges, who gives the split, and the sources by name', () => {
    const panel = open('IRQ');
    expect(panel.textContent).toContain(range('64–69%'));
    expect(panel.textContent).toContain(en('dz.rel.split'));
    expect(panel.textContent).toContain('CIA World Factbook, 2015');
    expect(panel.textContent).toContain(en('dz.rel.splitPop'));
    const links = [...panel.querySelectorAll<HTMLAnchorElement>('.dz-pv-s a')].map((a) => a.textContent);
    expect(links).toEqual(['Pew Research Center', 'Our World in Data', 'Islam in Iraq (Wikipedia)', 'Yezidis (Wikipedia)', 'Religion in Iraq (Wikipedia)']);
    expect(panel.textContent).toContain(en('dz.pv.verified', { d: fmtDate('2026-12-06', 'en') }));
  });

  test('Kazakhstan: Pew\'s 2010 and 2020 shares side by side, with the change in points', () => {
    const panel = open('KAZ');
    expect(panel.textContent).toContain(en('dz.rel.change', { y0: 2010, y1: 2020 }));
    const table = panel.querySelector('table.dz-rel-chg') as HTMLElement;
    const rows = within(table).getAllByRole('row').map((r) => [...r.children].map((c) => c.textContent));
    expect(rows[0]).toEqual(['Religion', '2010', '2020', 'Change (points)']);
    // the largest first, by its 2020 share
    expect(rows[1]).toEqual(['Islam', '69.7%', '77.9%', '\u2066+8.2\u2069']);
    // every decimal written, so that the column lines up
    expect(rows[2]).toEqual(['Christianity', '27.3%', '19.3%', '\u2066\u22128.0\u2069']);
    // a religion under a twentieth of a point in both years is left out
    expect(table.querySelector('[data-fam="hindu"]')).toBeNull();
    expect(panel.textContent).toContain(String(db.religion.change!.note!.en));
    // by followers: Pew's counts, the change in number and in percent, "under 10,000" where Pew writes so
    fireEvent.click(within(panel).getByRole('button', { name: en('dz.rel.byCount') }));
    const byN = (panel.querySelector('table.dz-rel-chg') as HTMLElement);
    expect(byN.dataset.by).toBe('count');
    const nrows = within(byN).getAllByRole('row').map((r) => [...r.children].map((c) => c.textContent));
    expect(nrows[0]![3]).toBe(en('dz.rel.changeN'));
    expect(nrows[1]).toEqual(['Islam', '11.7 M', '15.2 M', '⁦+3.5⁩ M⁦+29%⁩']);
    expect(nrows[2]).toEqual(['Christianity', '4.6 M', '3.8 M', '⁦−840⁩ K⁦−18%⁩']);
    expect(byN.querySelector('[data-fam="other"]')?.textContent).toBe(`Other religions${en('dz.rel.under10k')}30 K—`);
    expect(panel.textContent).toContain(String(db.religion.change!.countsNote!.en));
  });

  test('Lebanon: the overlap is named beside the majority', () => {
    const panel = open('LBN');
    // named by its religion, not as Muslims of no stated branch
    expect(panel.querySelector('.dz-donut-side dd')?.textContent).toMatch(/^Islam/);
    expect(panel.textContent).toContain(en('dz.rel.tied', { a: 'Sunni Islam', b: 'Shia Islam' }));
  });

  test('Nigeria: other estimates beside Pew\'s, with the range they span', () => {
    const panel = open('NGA');
    const table = panel.querySelector('table.dz-rel-est') as HTMLElement;
    const rows = within(table).getAllByRole('row').map((r) => [...r.children].map((c) => c.textContent));
    expect(rows[0]).toEqual([en('dz.rel.estBy'), 'Islam', 'Christianity']);
    expect(rows[1]![0]).toContain('Pew Research Center');
    expect(rows[2]!.slice(1)).toEqual(['57.7%', '41.7%']);
    expect(rows.at(-1)).toEqual([en('dz.rel.range'), range('47.7–57.7%'), range('41.7–51.4%')]);
    expect(table.querySelector('a')).toHaveAttribute('href', 'https://en.wikipedia.org/wiki/Religion_in_Nigeria');
  });
});

describe('communities', () => {
  test('each community is drawn under a tradition and named like one', () => {
    expect(db.religion.communities.map((c) => c.id)).toEqual(['alawite', 'zaydi', 'ibadi', 'alevi', 'ahmadi', 'maronite', 'druze', 'yazidi']);
    expect(db.religion.traditionById.get('yazidi')?.en).toBe('Yazidis');
    expect(db.religion.familyOf.alawite).toBe('islam');
    expect(db.religion.familyOf.maronite).toBe('christianity');
    expect(db.religion.familyOf.druze).toBe('other');
  });

  test('a community spans its estimates, each kept as given', () => {
    // Syria's Alawites: 10% (CIA), 11% and 11.5%
    expect(rel('SYR').community.alawite).toMatchObject({ lo: 10, hi: 11.5, upTo: false });
    // Pakistan's Ahmadis: the 2023 census count to the highest estimate, with who gave each
    const ahm = rel('PAK').communities!.ahmadi!;
    expect(ahm[0]).toMatchObject({ count: 162684, share: 0.07, year: 2023 });
    expect(rel('PAK').community.ahmadi).toMatchObject({ lo: 0.07, hi: 2.2 });
    // a count is turned into a share with the UN population of its year
    const yaz = rel('IRQ').communities!.yazidi!;
    expect(yaz[0]).toMatchObject({ count: [500000, 700000], year: 2014, popSource: 'https://ourworldindata.org/grapher/population' });
    // Yemen's Zaydis: no separate figure, an upper bound
    expect(rel('YEM').community.zaydi).toMatchObject({ upTo: true, hi: 40, mid: 40 });
    expect(religionShare(rel('YEM'), 'zaydi')).toBe(40);
    // no figure is unknown, not 0
    expect(religionShare(rel('SAU'), 'druze')).toBeNull();
  });

  test('estimates above Pew\'s total for the community\'s religion are flagged', () => {
    // Pew puts 0.1% of Iraqis under other religions; every Yazidi estimate is above that
    expect(rel('IRQ').community.yazidi?.above).toBe(0.1);
    // Israel's Druze fit inside Pew's other religions
    expect(rel('ISR').community.druze?.above).toBeUndefined();
  });

  test('the country tab lists each estimate with its source', () => {
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('country', 'TUR', { fly: false }); });
    fireEvent.click(screen.getByRole('tab', { name: /^Religion/ }));
    const table = document.querySelector('table.dz-rel-com') as HTMLElement;
    expect(table).not.toBeNull();
    expect(table.textContent).toContain('Alevis');
    expect(table.textContent).toContain(en('dz.rel.people', { n: '350,000' }));
    expect(table.textContent).toContain(en('dz.rel.ofMuslims', { v: '10%' }));
    expect([...table.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain('https://en.wikipedia.org/wiki/Alevism');
  });

  test('a community\'s panel: where a source gives it a figure, and the tradition it is drawn under', () => {
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('religion', 'yazidi', { fly: false }); });
    const panel = document.getElementById('dz-panel')!;
    expect(panel.textContent).toContain(en('dz.rl.drawn'));
    expect(panel.textContent).toContain('Iraq');
    expect(panel.textContent).toContain('Armenia');
    expect(panel.textContent).toContain('Georgia');
  });
});

describe('the eight communities together', () => {
  const S0 = () => ({ ...initialState(), lens: 'religion' as const, lang: 'en' as const, filters: { ...initialState().filters, religionMode: 'communities' as const } });

  test('a circle for each figure in its community\'s colour, side by side where a state has several', () => {
    const P = pal(), figs = communityFigures(db), sc = buildScene(db, S0(), P);
    expect(sc.bubbles.length).toBe(figs.length);
    // eight colours, none of them slot 0 (the share map's single-colour slot)
    const slots = { ...P, cat: Array.from({ length: 9 }, (_, i) => `c${i}`) };
    expect(COMMUNITY_IDS.map((id) => communityColor(slots, id))).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']);
    const lbn = sc.bubbles.filter((b) => b.iso3 === 'LBN');
    expect(lbn.map((b) => b.color)).toEqual(expect.arrayContaining([communityColor(P, 'maronite'), communityColor(P, 'druze')]));
    // centred on the state and apart: no two circles share a place
    const dx = lbn.map((b) => b.dx!);
    expect(new Set(dx).size).toBe(lbn.length);
    expect(Math.abs(dx.reduce((a, b) => a + b, 0) / dx.length)).toBeLessThan(40);
    // the largest share has the largest circle; an upper bound is written as one, isolated left to right
    expect(Math.max(...sc.bubbles.map((b) => b.r))).toBe(sc.bubbles.find((b) => b.iso3 === figs[0]!.iso && b.color === communityColor(P, figs[0]!.id))!.r);
    expect(sc.bubbles.find((b) => b.iso3 === 'YEM')!.text).toBe('\u2066≤40\u2069');
    // a state with no figure is muted, one with a figure in land colour
    expect(sc.fill.get('FRA')).toBe(P.landMuted);
    expect(sc.fill.get('LBN')).toBe(P.land);
  });

  test('the key: each community with its states; picking one keeps its states and its circles alone', () => {
    atlas.set(S0());
    withDb(<Legend />);
    const druze = document.querySelector<HTMLButtonElement>('#legend [data-pick="cm:druze"]')!;
    expect(Number(druze.querySelector('.n')!.textContent)).toBe(communityFigures(db).filter((x) => x.id === 'druze').length);
    expect(document.querySelectorAll('#legend .lc-cm li').length).toBe(communityFigures(db).length);
    expect(document.querySelector('#legend .lc-cm [data-country="YEM"]')!.textContent).toContain('≤40%');
    act(() => { druze.click(); });
    const sc = buildScene(db, atlas.get(), pal());
    expect([...sc.emph!].sort()).toEqual(communityFigures(db).filter((x) => x.id === 'druze').map((x) => x.iso).sort());
    expect(sc.bubbles.every((b) => b.color === communityColor(pal(), 'druze'))).toBe(true);
    expect(religionKeys(rel('LBN'), atlas.get().filters)).toEqual(expect.arrayContaining(['cm:maronite', 'cm:druze']));
  });

  test('the tooltip names every community with a figure in the state', () => {
    const lbn = tipFor({ kind: 'country', id: 'LBN' }, db, S0());
    expect(lbn).toContain('Maronites');
    expect(lbn).toContain('Druze');
    expect(tipFor({ kind: 'country', id: 'FRA' }, db, S0())).toContain(en('map.tip.communitiesNone'));
  });
});

describe('where the sources disagree', () => {
  const S0 = () => ({ ...initialState(), lens: 'religion' as const, lang: 'en' as const, filters: { ...initialState().filters, religionMode: 'disagree' as const } });

  test('each range a state holds, the widest first, with its width in points', () => {
    expect(religionSpread(rel('URY'))).toEqual([{ id: 'catholic', lo: 11.3, hi: 33, w: 21.7 }]);
    // Nigeria: Pew and two other estimates of the two totals, and two branches
    expect(religionSpread(rel('NGA')).map((x) => x.id)).toEqual(['islam', 'christianity', 'catholic', 'protestant']);
    expect(religionSpread(rel('SWE'))).toEqual([]);
    expect([0.5, 1, 2.9, 3, 9.9, 10, 21.7].map(spreadClass)).toEqual([0, 1, 1, 2, 3, 4, 4]);
    const ranged = Object.values(db.religion.countries).filter((r) => religionSpread(r).length).length;
    expect(ranged).toBe(84);
  });

  test('the map: a class of the widest range, one figure for each muted and not hatched', () => {
    const P = pal(), sc = buildScene(db, S0(), P);
    expect(sc.fill.get('URY')).toBe(spreadFill(P, 4));
    expect(sc.fill.get('USA')).toBe(spreadFill(P, 1));
    expect(sc.fill.get('SWE')).toBe(P.landMuted);
    expect(sc.hatch.has('SWE')).toBe(false);
    expect(religionKeys(rel('URY'), S0().filters)).toEqual(['c:4']);
    expect(religionKeys(rel('SWE'), S0().filters)).toEqual(['none']);
    // the widest range and its width, then the others
    expect(tipFor({ kind: 'country', id: 'BHR' }, db, S0())).toContain(`${en('map.tip.spread', { name: 'Shia Islam', range: range('33–52%'), w: '18.5' })}`);
    expect(tipFor({ kind: 'country', id: 'BHR' }, db, S0())).toContain(en('map.tip.sectOther', { name: 'Sunni Islam', pct: range('22–41%') }));
    expect(tipFor({ kind: 'country', id: 'SWE' }, db, S0())).toContain(en('map.tip.spreadNone'));
  });

  test('the card: the classes and the states with one figure, each a pick; the widest ten, each with its religion', () => {
    atlas.set(S0());
    withDb(<Legend />);
    const n = (k: string) => Number(document.querySelector(`#legend [data-pick="${k}"] ${k === 'none' ? '.n' : '.lc-class-n'}`)!.textContent);
    const counts = Array.from({ length: SPREAD_BREAKS.length + 1 }, (_, i) => n(`c:${i}`));
    expect(counts.reduce((a, b) => a + b, 0)).toBe(84);
    expect(counts.reduce((a, b) => a + b, 0) + n('none')).toBe(Object.keys(db.religion.countries).length);
    const top = [...document.querySelectorAll<HTMLElement>('#legend .lc-top [data-country]')];
    expect(top.map((b) => b.dataset.country).slice(0, 3)).toEqual(['URY', 'BHR', 'COD']);
    expect(top[0]!.querySelector('.lc-top-sub')!.textContent).toBe('Catholic Christianity');
    expect(top[0]!.querySelector('.lc-top-v')!.textContent).toBe(range('11–33%'));
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-pick="c:4"]')!.click(); });
    expect(buildScene(db, atlas.get(), pal()).emph?.size).toBe(counts[4]);
  });
});

describe('the majority map', () => {
  test('the largest branch of a religion, the religion itself where no source splits it, or two that overlap', () => {
    expect(largestBranch(rel('IRQ'), 'islam')).toEqual({ id: 'shia' });
    expect(largestBranch(rel('DZA'), 'islam')).toEqual({ id: 'muslim' });
    expect(largestBranch(rel('LBN'), 'islam')).toEqual({ id: 'muslim', tied: ['sunni', 'shia'] });
    expect(largestBranch(rel('RUS'), 'christianity')).toEqual({ id: 'orthodox' });
    expect(largestBranch(rel('JPN'), 'jewish')).toBeNull();
    // Qatar: Pew's 10% of Muslims Shia, and the rest Sunni (upwards of 90%, as Wikipedia cites)
    expect(largestBranch(rel('QAT'), 'islam')).toEqual({ id: 'sunni' });
    expect(rel('QAT').groups).toMatchObject({ sunni: 68.3, shia: 7.6 });
    expect(rel('QAT').groups.muslim).toBeUndefined();
  });
  test('the card counts the states by religion, then by branch for the religion chosen', () => {
    atlas.set({ lens: 'religion', lang: 'en' });
    withDb(<Legend />);
    const chips = [...document.querySelectorAll<HTMLButtonElement>('#legend [data-key="religionBranches"]')];
    expect(chips.map((b) => b.textContent)).toEqual([en('map.rl.religions'), en('map.rl.branchesOf', { name: 'Islam' }), en('map.rl.branchesOf', { name: 'Christianity' })]);
    const keys = () => [...document.querySelectorAll('#legend .lc-keys li')].map((li) => li.textContent);
    expect(keys()[0]).toBe('Christianity118');
    act(() => { chips[1]!.click(); });
    expect(atlas.get().filters.religionBranches).toBe('islam');
    expect(keys()).toContain(en('map.rl.branchNone', { name: 'Islam' }) + '37');
    expect(keys()).toContain(en('map.rl.branchTied') + '3');
  });
});

describe('the Sunni/Shia view frames its states', () => {
  test('entering the view flies to the states it colours; a selection or another filter change does not', async () => {
    const { on } = await import('../src/app/events');
    const { startSectFrame, sectStates } = await import('../src/features/map/frame');
    const flights: unknown[] = [];
    const off = on('flyto', (p) => flights.push(p));
    const stop = startSectFrame(db);
    const split = sectStates(db);
    expect(split).toEqual(expect.arrayContaining(['IRN', 'IRQ', 'SAU', 'LBN', 'PAK']));
    expect(split.every((iso) => rel(iso).groups.shia !== undefined)).toBe(true);
    atlas.set({ lens: 'religion' });
    atlas.setFilter('religionMode', 'sect');
    expect(flights).toEqual([{ iso3: split }]);
    atlas.setFilter('religionConflicts', false);
    expect(flights).toHaveLength(1);
    atlas.setFilter('religionMode', 'majority');
    atlas.set({ selection: { kind: 'country', id: 'IRN' } });
    atlas.setFilter('religionMode', 'sect');
    expect(flights).toHaveLength(1);
    stop();
    atlas.set({ selection: null });
    atlas.setFilter('religionMode', 'majority');
    atlas.setFilter('religionMode', 'sect');
    expect(flights).toHaveLength(1);
    off();
  });

  test('a map that opens on the view frames it once laid out', async () => {
    const { on } = await import('../src/app/events');
    const { startSectFrame } = await import('../src/features/map/frame');
    vi.useFakeTimers();
    const flights: unknown[] = [];
    const off = on('flyto', (p) => flights.push(p));
    atlas.set({ lens: 'religion', filters: { ...atlas.get().filters, religionMode: 'sect' } });
    const stop = startSectFrame(db);
    expect(flights).toHaveLength(0);
    vi.advanceTimersByTime(100);
    expect(flights).toHaveLength(1);
    stop(); off(); vi.useRealTimers();
  });

  test('the card: back to the whole world, and to the frame again', async () => {
    const { on } = await import('../src/app/events');
    const flights: unknown[] = [];
    const off = on('flyto', (p) => flights.push(p));
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'sect' } });
    withDb(<Legend />);
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-act="frameWorld"]')!.click(); });
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-act="frameSect"]')!.click(); });
    expect(flights[0]).toEqual({ home: true });
    expect((flights[1] as { iso3: string[] }).iso3.length).toBeGreaterThan(5);
    off();
  });
});

describe('the Sunni/Shia balance', () => {
  const sect = () => { const s = initialState(); return { ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'sect' as const } }; };
  test('the tooltip gives both shares, and the branches outside the balance', () => {
    expect(tipFor({ kind: 'country', id: 'IRQ' }, db, sect())).toContain(`Sunni ${range('29–34%')} · Shia ${range('64–69%')}`);
    // Oman's Ibadis are outside the balance
    const omn = tipFor({ kind: 'country', id: 'OMN' }, db, sect());
    expect(omn).toContain('Other Islamic traditions 39%');
    expect(omn).toContain('Ibadis 45%');
    expect(tipFor({ kind: 'country', id: 'KWT' }, db, sect())).toContain('No source splits this state');
  });
  test('the card shows the diverging scale and what hatching means', () => {
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'sect' } });
    withDb(<Legend />);
    expect(screen.getByText(en('map.rl.allSunni'))).toBeInTheDocument();
    expect(screen.getByText(en('map.rl.allShia'))).toBeInTheDocument();
    expect(screen.getByText(en('map.rl.sectNone'))).toBeInTheDocument();
    // the note is one line, the rest behind "More"
    const note = screen.getByText(en('map.rl.sectNote'), { exact: false });
    expect(note.textContent).not.toContain(en('map.rl.sectMore'));
    fireEvent.click(within(note).getByRole('button', { name: en('map.lc.more') }));
    expect(note.textContent).toContain(en('map.rl.sectMore'));
  });
});

describe('conflicts with a religious dimension', () => {
  const withReligion = () => db.conflicts.filter((c) => c.religion);
  test('the religious dimension and its record go together, with sources and a check date', () => {
    expect(withReligion().map((c) => c.id).sort()).toEqual(['afghanistan-pakistan', 'bosnia', 'iraq-kurdistan', 'israel-palestine', 'kashmir', 'kosovo-serbia',
      'lebanon-israel', 'myanmar', 'nigeria', 'northern-ireland', 'russia-ukraine', 'sahel', 'somalia', 'syria-transition', 'tibet', 'xinjiang', 'yemen']);
    for (const c of db.conflicts) expect(((c.dimensions as string[]) ?? []).includes('religious')).toBe(!!c.religion);
    for (const c of withReligion()) {
      expect(c.religion!.sources?.every((u) => u.startsWith('https://en.wikipedia.org/wiki/'))).toBe(true);
      expect(c.religion!.lastChecked).toBe('2026-12-06');
    }
    // where the religious dimension belongs to the conflict's history
    expect(withReligion().filter((c) => !c.religion!.current).map((c) => c.id).sort()).toEqual(['bosnia', 'iraq-kurdistan', 'northern-ireland']);
  });

  test('the card lists them, the most severe first, and each opens its file', () => {
    atlas.set({ lens: 'religion', lang: 'en' });
    withDb(<Legend />);
    const rows = () => [...document.querySelectorAll<HTMLButtonElement>('#legend [data-conflict]')];
    // the five most severe, each with its kinds as tags; the rest behind "Show all"
    expect(rows()).toHaveLength(5);
    const ranks = rows().map((b) => db.conflictById.get(b.dataset.conflict!)!.rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => b - a));
    const first = db.conflictById.get(rows()[0]!.dataset.conflict!)!;
    expect([...rows()[0]!.querySelectorAll('.lc-tag')].map((x) => x.getAttribute('title'))).toEqual(first.religion!.kinds.map((k) => RELIGION_CONFLICT_KINDS[k as keyof typeof RELIGION_CONFLICT_KINDS].en));
    fireEvent.click(screen.getByRole('button', { name: en('map.rl.cfAll', { n: 17 }) }));
    expect(rows()).toHaveLength(17);
    fireEvent.click(rows().find((b) => b.dataset.conflict === 'yemen')!);
    expect(atlas.get().selection).toEqual({ kind: 'conflict', id: 'yemen' });
  });

  test('the country tab, the tradition panel and the conflict file name them', () => {
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('country', 'SYR', { fly: false }); });
    fireEvent.click(screen.getByRole('tab', { name: /^Religion/ }));
    expect(document.getElementById('dz-panel')!.textContent).toContain(en('dz.rel.conflicts'));
    // the Zaydis' panel: Yemen's war
    act(() => { atlas.select('religion', 'zaydi', { fly: false }); });
    fireEvent.click(screen.getByRole('tab', { name: /^Conflicts/ }));
    expect(document.getElementById('dz-panel')!.textContent).toContain(db.conflictById.get('yemen')!.name.en);
    // the conflict file: how religion enters it, and the traditions it names
    act(() => { atlas.select('conflict', 'northern-ireland', { fly: false }); });
    fireEvent.click(screen.getByRole('tab', { name: /^Roots/ }));
    const panel = document.getElementById('dz-panel')!;
    expect(panel.textContent).toContain(en('dz.cf.religion'));
    expect(panel.textContent).toContain(en('dz.cf.relPast'));
    expect(panel.textContent).toContain('Catholic Christianity');
  });

  test('the conflict file: the religious make-up of each state involved, with the traditions the conflict names', () => {
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    const open = (id: string) => {
      act(() => { atlas.select('conflict', id, { fly: false }); });
      fireEvent.click(screen.getByRole('tab', { name: /^Roots/ }));
      return document.querySelector('#dz-a-relmix table.dz-cf-relmix') as HTMLTableElement;
    };
    const row = (t: HTMLTableElement, iso: string) => [...t.querySelector(`tr[data-hl="${iso}"]`)!.querySelectorAll('td.data')].map((c) => c.textContent);
    let t = open('syria-transition');
    // a column for each tradition named, a row for each state involved with a record
    expect([...t.querySelectorAll('thead th')].slice(2).map((h) => h.textContent)).toEqual(['Alawites', 'Druze', 'Sunni Islam']);
    expect([...t.querySelectorAll('tbody tr')].map((r) => r.getAttribute('data-hl'))).toEqual(['SYR', 'TUR', 'ISR', 'JOR', 'IRQ']);
    expect(row(t, 'SYR')).toEqual([range('10–12%'), '3%', '80%']);
    // a branch no source splits out is a dash, not 0; a community with no figure too
    expect(row(t, 'JOR')).toEqual(['—', '—', '—']);
    expect(t.querySelector('tr[data-hl="JOR"] .dz-none')!.getAttribute('data-tip')).toBe(en('dz.cf.relNoFigure', { name: 'Alawites', c: 'Jordan' }));
    expect(row(t, 'IRQ')[2]).toBe(range('29–34%'));
    // the bar: Pew's religions, a range hatched
    expect(t.querySelectorAll('tr[data-hl="IRQ"] .stackbar span.is-range').length).toBe(2);
    // an upper bound is written as one
    t = open('yemen');
    expect(row(t, 'YEM')[0]).toBe('\u2066≤40%\u2069');
    // a family: Pew's total; a state with no record is named under the table
    t = open('somalia');
    expect([...t.querySelectorAll('tbody tr')].map((r) => r.getAttribute('data-hl'))).not.toContain('SOL');
    expect(document.getElementById('dz-a-relmix')!.textContent).toContain(en('dz.cf.relMixNone', { list: db.countries.get('SOL')!.nameEn! }));
    // only on conflicts with a religious dimension
    open(db.conflicts.find((c) => !c.religion)!.id);
    expect(document.getElementById('dz-a-relmix')).toBeNull();
  });

  test('the conflict tooltip in the religion lens says how religion enters it', () => {
    const s = initialState();
    expect(tipFor({ kind: 'conflict', id: 'yemen' }, db, { ...s, lang: 'en', lens: 'religion' })).toContain('Religious dimension: Between branches of one religion, Armed groups with a religious programme');
  });
});
