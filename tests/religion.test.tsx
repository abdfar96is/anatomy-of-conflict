import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { SHARE_OPTIONS, religionShare, resolveReligion, shareId } from '../src/data/religion';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { tipFor } from '../src/features/map/engine/scene';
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
      expect(r.verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // the shares, a range at its midpoint, add up to about 100%
      const total = Object.values(r.groups).reduce((s, v) => s + v, 0);
      expect(total).toBeGreaterThan(98);
      expect(total).toBeLessThan(100.7);
    }
  });

  test('Muslims are Sunni or Shia only where a source says so', () => {
    // Saudi Arabia: Pew does not split its Muslims, and the Shia estimate on Wikipedia is of citizens only
    expect(rel('SAU').groups.muslim).toBe(92.7);
    expect(rel('SAU').groups.sunni).toBeUndefined();
    // Nigeria and Indonesia were "Sunni" in the old file; no source splits them
    expect(rel('NGA').groups.sunni).toBeUndefined();
    expect(rel('IDN').groups.muslim).toBeGreaterThan(80);
    // Iraq: the CIA's range of the whole population, with the source named
    expect(rel('IRQ').ranges).toMatchObject({ shia: [64, 69], sunni: [29, 34] });
    expect(rel('IRQ').majority).toBe('shia');
    expect(rel('IRQ').sect).toMatchObject({ basis: 'population', en: 'CIA World Factbook, 2015' });
    expect(rel('IRQ').sources).toContain('https://en.wikipedia.org/wiki/Islam_in_Iraq');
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
    expect(religionShare(rel('SAU'), 'sunni')).toBeNull();
    expect(religionShare(rel('IRQ'), 'shia')).toBe(66.5);
    // Iran's split covers all its Muslims, so there are no "other Islamic traditions" to show
    expect(religionShare(rel('IRN'), 'islam_other')).toBe(0);
    expect(shareId('druze')).toBe('islam');
    expect(SHARE_OPTIONS.filter((o) => o.branch).map((o) => o.id)).toEqual(['sunni', 'shia', 'islam_other', 'catholic', 'protestant', 'orthodox']);
  });

  test('the tooltip gives a range, or says there is no split', () => {
    const s = initialState();
    const share = (tradition: string) => ({ ...s, lang: 'en' as const, lens: 'religion' as const, filters: { ...s.filters, religionMode: 'share' as const, religionTradition: tradition } });
    expect(tipFor({ kind: 'country', id: 'IRQ' }, db, share('shia'))).toContain(`Shia Islam: ${range('64–69%')}`);
    expect(tipFor({ kind: 'country', id: 'SAU' }, db, share('sunni'))).toContain(en('map.tip.noSplit', { name: 'Sunni Islam' }));
    expect(tipFor({ kind: 'country', id: 'SAU' }, db, share('islam'))).toContain('Islam: 93%');
    const majority = { ...s, lang: 'en' as const, lens: 'religion' as const };
    expect(tipFor({ kind: 'country', id: 'LBN' }, db, majority)).toContain('Majority: Islam 68%; the Sunni Islam and Shia Islam ranges overlap');
    expect(tipFor({ kind: 'country', id: 'IRQ' }, db, majority)).toContain(`Majority: Shia Islam ${range('64–69%')}`);
  });

  test('the card offers each family\'s total and its branches', () => {
    atlas.set({ lens: 'religion', lang: 'en', filters: { ...atlas.get().filters, religionMode: 'share' } });
    withDb(<Legend />);
    const select = document.querySelector<HTMLSelectElement>('#legend select[data-act="trad"]')!;
    expect(select.value).toBe('islam');
    expect([...select.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Islam', 'Christianity']);
    expect([...select.options].map((o) => o.value)).toEqual(['islam', 'sunni', 'shia', 'islam_other', 'christianity', 'catholic', 'protestant', 'orthodox', 'hindu', 'buddhist', 'jewish', 'other', 'none']);
    expect(screen.getByText(en('map.rl.noData'))).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'sunni' } });
    expect(atlas.get().filters.religionTradition).toBe('sunni');
    expect(screen.getByText(en('map.rl.noSplit'))).toBeInTheDocument();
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
    expect(links).toEqual(['Pew Research Center', 'Our World in Data', 'Islam in Iraq (Wikipedia)']);
    expect(panel.textContent).toContain(en('dz.pv.verified', { d: fmtDate('2026-12-06', 'en') }));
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
