import { act, render } from '@testing-library/react';
import fs from 'node:fs';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { rankOf, setTrends, trendChange, trendOf, type Trends } from '../src/data/trends';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import '../src/i18n/core';
import { Spark } from '../src/ui/charts';
import { readRaw } from './helpers/readRaw';

const FILE = JSON.parse(fs.readFileSync('public/data/trends/trends.json', 'utf8')) as Trends;
const small: Trends = { ...FILE, years: [2000, 2001, 2002, 2003], series: { pop: { AAA: [1000, null, 1500, 2000], BBB: [null, null, null, 7] }, gdp: {}, gdpPc: {} } };

describe('trend series', () => {
  test('values come back in real units, years without a value left out', () => {
    expect(trendOf(small, 'pop', 'AAA')).toEqual([{ y: 2000, v: 1e6 }, { y: 2002, v: 1.5e6 }, { y: 2003, v: 2e6 }]);
    expect(trendChange(trendOf(small, 'pop', 'AAA')!)).toBe(1);
  });
  test('no line for one point, an unknown state or a file not yet here', () => {
    expect(trendOf(small, 'pop', 'BBB')).toBeNull();
    expect(trendOf(small, 'pop', 'ZZZ')).toBeNull();
    expect(trendOf(null, 'pop', 'AAA')).toBeNull();
  });
  test('rank counts only states with the figure, ties share a place', () => {
    const list = [{ iso3: 'A', stats: { pop: { v: 5 } } }, { iso3: 'B', stats: { pop: { v: 9 } } }, { iso3: 'C', stats: { pop: { v: 5 } } }, { iso3: 'D', stats: {} }];
    expect(rankOf(list, 'pop', 'B')).toEqual({ n: 1, of: 3 });
    expect(rankOf(list, 'pop', 'A')).toEqual({ n: 2, of: 3 });
    expect(rankOf(list, 'pop', 'C')).toEqual({ n: 2, of: 3 });
    expect(rankOf(list, 'pop', 'D')).toBeNull();
  });
  test('the built file agrees with the latest figures the atlas shows', () => {
    const live = JSON.parse(fs.readFileSync('public/data/live/indicators.json', 'utf8')) as { values: Record<string, { pop?: [number, number] }> };
    for (const iso of ['SDN', 'JOR', 'IND', 'USA']) {
      const [v, y] = live.values[iso]!.pop!;
      const pt = trendOf(FILE, 'pop', iso)!.find((p) => p.y === y)!;
      expect(Math.abs(pt.v - v)).toBeLessThanOrEqual(500);
    }
  });
});

describe('Spark', () => {
  test('a missing year breaks the line; the label is the accessible name', () => {
    const { container } = render(<Spark pts={[[2000, 1], [2001, 2], [2003, 3], [2004, 2]]} label="trend" />);
    const svg = container.querySelector('svg.spark')!;
    expect(svg).toHaveAttribute('aria-label', 'trend');
    expect(svg.querySelector('path')!.getAttribute('d')!.match(/M/g)).toHaveLength(2);
    expect(svg.querySelectorAll('circle')).toHaveLength(1);
  });
  test('nothing for a single point', () => {
    expect(render(<Spark pts={[[2000, 1]]} label="x" />).container.querySelector('svg')).toBeNull();
  });
});

describe('a state file\'s summary', () => {
  let db: DB;
  beforeAll(() => { db = build(readRaw()); });
  afterEach(() => { atlas.reset(); setTrends(null); });
  test('shows the rank beside the three figures, and the lines once the series are here', () => {
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('country', 'SAU', { fly: false }); });
    const q = (k: string) => document.querySelector(`#dossier [data-k="${k}"]`);
    for (const key of ['pop', 'gdp', 'gdpPc']) expect(q('rank-' + key)?.textContent).toMatch(/\d/);
    act(() => { setTrends(FILE); });
    for (const key of ['pop', 'gdp', 'gdpPc']) {
      const svg = q('trend-' + key)!.querySelector('svg')!;
      expect(svg.getAttribute('aria-label')).toContain('2000');
    }
    // the population line says nothing of dollars; the GDP lines carry the current-dollar caution
    expect(q('trend-gdp')!.querySelector('svg')!.getAttribute('aria-label')!.length).toBeGreaterThan(q('trend-pop')!.querySelector('svg')!.getAttribute('aria-label')!.length);
  });
});

describe('where a figure sits among the states', () => {
  const rows = [1, 10, 100, 1000, 10000].map((v, i) => ({ v, region: i < 2 ? 'X' : 'Y' }));
  test('lowest, highest and the world median; a region\'s median only with enough states', async () => {
    const { placeOf, placeAt, median, REGION_MIN } = await import('../src/features/dossier/place');
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    const p = placeOf(rows, 100, 'X')!;
    expect([p.lo, p.hi, p.world, p.region]).toEqual([1, 10000, 100, null]);
    expect(placeAt(p, 100)).toBe(0.5);
    expect(placeAt(p, 1)).toBe(0.1);
    expect(placeAt(p, 1e9)).toBe(1);
    const many = Array.from({ length: REGION_MIN }, (_, i) => ({ v: i + 1, region: 'Z' }));
    expect(placeOf([...rows, ...many], 3, 'Z')!.region).toBe(3);
  });
  test('no strip without a figure, and zero or missing values are left out', async () => {
    const { placeOf } = await import('../src/features/dossier/place');
    expect(placeOf(rows, null, 'X')).toBeNull();
    expect(placeOf(rows, 0, 'X')).toBeNull();
    expect(placeOf([...rows, { v: 0 }, { v: null }], 10, 'X')!.n).toBe(5);
  });
  test('a state file draws the strip under population, GDP per person, area and density, with one key', () => {
    const db = build(readRaw());
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('country', 'SAU', { fly: false }); });
    for (const id of ['pop', 'gdpPc', 'area', 'density']) {
      const el = document.querySelector<HTMLElement>(`#dossier [data-k="place-${id}"]`)!;
      expect(el.getAttribute('aria-label')).toMatch(/\d/);
      expect(el.querySelector<HTMLElement>('.dz-place-me')!.style.left).toMatch(/%$/);
    }
    expect(document.querySelector('#dossier [data-k="place-gdp"]')).toBeNull();
    expect(document.querySelectorAll('#dossier [data-k="place-key"]')).toHaveLength(1);
    atlas.reset();
  });
});

describe('the enlarged trend chart', () => {
  test('a round axis top and a line that breaks at a missing year', async () => {
    const { niceTop, linePath } = await import('../src/features/dossier/TrendChart');
    expect([niceTop(0.7), niceTop(1), niceTop(18), niceTop(21), niceTop(260), niceTop(51.7e6)]).toEqual([1, 1, 20, 25, 500, 1e8]);
    const d = linePath([{ y: 2000, v: 1 }, { y: 2001, v: 2 }, { y: 2003, v: 3 }], (y) => y - 2000, (v) => v);
    expect(d.match(/M/g)).toHaveLength(2);
  });
  test('the small line opens it; arrows read a year; a second state joins the reading and the table; close shuts it', async () => {
    const { setTrendOpen } = await import('../src/features/dossier/TrendChart');
    const { fireEvent } = await import('@testing-library/react');
    const db = build(readRaw());
    atlas.set({ lang: 'en' });
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('country', 'SAU', { fly: false }); });
    act(() => { setTrends(FILE); });
    const q = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>('#dossier ' + s);
    expect(q('[data-k="trend-chart"]')).toBeNull();
    const btn = q('[data-k="trend-pop"]')!;
    expect(btn.tagName).toBe('BUTTON');
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(btn);
    expect(q('[data-k="trend-pop"]')).toHaveAttribute('aria-expanded', 'true');
    const last = FILE.years[FILE.years.length - 1]!;
    expect(q('[data-k="trend-read"]')!.textContent).toContain(String(last));
    fireEvent.keyDown(q('.dz-trend-svg')!, { key: 'ArrowLeft' });
    expect(q('[data-k="trend-read"]')!.textContent).toContain(String(last - 1));
    fireEvent.keyDown(q('.dz-trend-svg')!, { key: 'Home' });
    expect(q('[data-k="trend-read"]')!.textContent).toContain(String(FILE.years[0]));
    // the state itself is not offered for comparison
    expect(q('[data-act="trend-vs"] option[value="SAU"]')).toBeNull();
    fireEvent.change(q('[data-act="trend-vs"]')!, { target: { value: 'EGY' } });
    expect(q('[data-k="trend-read"]')!.textContent).toContain('Egypt');
    expect(document.querySelectorAll('#dossier .dz-trend-table thead th')).toHaveLength(3);
    expect(document.querySelectorAll('#dossier .dz-trend-table tbody tr')).toHaveLength(FILE.years.length);
    // another figure's line swaps the chart; the GDP ones carry the current-dollar caution
    fireEvent.click(q('[data-k="trend-gdp"]')!);
    expect(q('[data-k="trend-chart"]')).toHaveAttribute('data-key', 'gdp');
    expect(q('.dz-trend-note')).not.toBeNull();
    fireEvent.click(q('[data-act="trend-close"]')!);
    expect(q('[data-k="trend-chart"]')).toBeNull();
    act(() => { setTrendOpen(null); });
    atlas.reset(); setTrends(null);
  });
});

describe('GDP per person against the bordering states', () => {
  test('one bar each, largest first, this state marked; a near state opens its file', async () => {
    const { fireEvent } = await import('@testing-library/react');
    const db = build(readRaw());
    render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
    act(() => { atlas.select('country', 'SAU', { fly: false }); });
    const box = document.querySelector<HTMLElement>('#dossier [data-k="near-gdppc"]')!;
    const rows = [...box.querySelectorAll<HTMLElement>('.barlist-row')];
    const c = db.countries.get('SAU')!;
    // a state with land borders is set against the states it borders (data/landBorders.ts), an island against those near it
    expect(box).toHaveAttribute('data-by', 'border');
    const { landBordersOf } = await import('../src/data/landBorders');
    const withFigure = landBordersOf(db, c.iso3).filter((id) => db.countries.get(id)?.stats.gdpPc).length;
    expect(rows).toHaveLength(withFigure + 1);
    expect(box.querySelectorAll('.barlist-row[aria-current="true"]')).toHaveLength(1);
    const ids = rows.map((r) => r.getAttribute('data-sel-id') ?? 'SAU');
    const vals = ids.map((id) => db.countries.get(id)!.stats.gdpPc!.v);
    expect(vals).toEqual([...vals].sort((a, b) => b - a));
    const other = rows.find((r) => r.hasAttribute('data-sel-id'))!;
    fireEvent.click(other);
    expect(atlas.get().selection).toEqual(expect.objectContaining({ kind: 'country', id: other.getAttribute('data-sel-id') }));
    act(() => { atlas.select('country', 'JPN', { fly: false }); });
    expect(document.querySelector('#dossier [data-k="near-gdppc"]')).toHaveAttribute('data-by', 'near');
    atlas.reset();
  });
});
