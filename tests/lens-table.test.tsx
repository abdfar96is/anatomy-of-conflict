// A lens as a table (features/views/lensTable.tsx): which lenses have one, the rows and columns of two of them, how a
// number is written, the CSV, and the view's sort, filter and "no table" line.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { TABLE_LENSES } from '../src/config';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { buildViolence, setViolence, type RawViolPop, type RawViolence, type ViolMeta } from '../src/data/violence';
import { LensTableView, TABLES, cellText, lensCsv } from '../src/features/views/lensTable';
import '../src/i18n/core';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { cleanup(); atlas.reset(); setViolence(null); });

const S = () => { const s = atlas.get(); return { year: s.year, yearFilter: s.yearFilter, filters: s.filters }; };
const zeros = [[0, 0], [0, 0], [0, 0]];
const raw: RawViolence = { years: [2024, 2025], iso: ['SDN', 'UKR', 'JOR'], events: [[5, 9], [7, 3], [0, 0]], best: [[100, 500], [900, 40], [0, 0]], low: [[80, 400], [800, 30], [0, 0]], high: [[150, 700], [990, 60], [0, 0]], sb: zeros, ns: zeros, os: zeros, civ: zeros };
const meta = { finalLast: 2025, provisional: null, source: { name: 'UCDP GED', gedVersion: '26.1', license: 'CC BY 4.0' } } as unknown as ViolMeta;
const pop: RawViolPop = { source: { name: '', publisher: 'UN via World Bank', url: '', license: '', licenseUrl: '' }, retrieved: '2026-12-22', unit: 'thousands', years: [2024, 2025], iso: ['SDN', 'UKR', 'JOR'], pop: [[50_000, 50_000], [40_000, 40_000], [11_000, 11_000]] };

describe('the model', () => {
  test('the lenses the card offers a table for are the ones that have one', () => {
    expect(Object.keys(TABLES).sort()).toEqual([...TABLE_LENSES].sort());
  });
  test('the overview: a row a state, with the figures its file shows', () => {
    const T = TABLES.overview!(db, S())!;
    expect(T.rows.length).toBe(db.countries.size);
    const jor = T.rows.find((r) => r.iso3 === 'JOR')!, c = db.countries.get('JOR')!;
    expect(T.cols.map((x) => x.id)).toEqual(['continent', 'pop', 'gdp', 'gdpPc', 'area', 'density']);
    expect(jor.v[0]).toBe('Asia');
    expect(jor.v[1]).toBe(c.stats.pop?.v ?? c.pop);
    expect(jor.v[4]).toBe(Math.round(c.areaKm2));
  });
  test('organized violence: nothing until the data is in; then the year shown, only states with an event, the rate once the populations are in', () => {
    expect(TABLES.violence!(db, S())).toBeNull();
    setViolence(buildViolence(raw, meta));
    let T = TABLES.violence!(db, S())!;
    expect(T.year).toBe(2025);
    expect(T.cols.map((x) => x.id)).toEqual(['deaths', 'low', 'high', 'events', 'sb', 'ns', 'os', 'civ']);
    expect(T.rows.map((r) => r.iso3)).toEqual(['SDN', 'UKR']);
    expect(T.rows[0]!.v.slice(0, 4)).toEqual([500, 400, 700, 9]);
    setViolence(buildViolence(raw, meta), null, pop);
    T = TABLES.violence!(db, S())!;
    expect(T.cols[1]!.id).toBe('rate');
    expect(T.rows[0]!.v[1]).toBeCloseTo(1, 6);
    // the timeline's year, while the map follows it
    expect(TABLES.violence!(db, { ...S(), year: 2024, yearFilter: true })!.rows[1]!.v[0]).toBe(900);
  });
  test('a number is written as its column says', () => {
    const fmt = { num: (n: number, d = 0) => n.toFixed(d), pct: (n: number, d = 0) => `${n.toFixed(d)}%` };
    expect(cellText({ id: 'a', kind: 'int' }, 12.6, fmt)).toBe('13');
    expect(cellText({ id: 'a', kind: 'num', digits: 2 }, 1.234, fmt)).toBe('1.23');
    expect(cellText({ id: 'a', kind: 'pct', digits: 1 }, 16.84, fmt)).toBe('16.8%');
    expect(cellText({ id: 'a', kind: 'signed', digits: 1 }, -5.12, fmt)).toBe('−5.1%');
    expect(cellText({ id: 'a', kind: 'signed', digits: 1 }, 1.6, fmt)).toBe('+1.6%');
  });
  test('the CSV: a byte-order mark, a header of codes, states by code, plain numbers, an empty cell for no figure', () => {
    const csv = lensCsv(db, { cols: [{ id: 'deaths', kind: 'int' }, { id: 'rate', kind: 'num' }], rows: [{ iso3: 'UKR', v: [40, 0.123456] }, { iso3: 'SDN', v: [1500, null] }], sort: 'deaths', year: 2025, source: '' });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe('iso3,name_ar,name_en,year,deaths,rate');
    expect(lines[1]).toBe(`SDN,${db.countries.get('SDN')!.nameAr},Sudan,2025,1500,`);
    expect(lines[2]).toBe(`UKR,${db.countries.get('UKR')!.nameAr},Ukraine,2025,40,0.123`);
  });
});

describe('the view', () => {
  const show = () => render(<DbContext.Provider value={db}><LensTableView /></DbContext.Provider>);
  const names = () => [...document.querySelectorAll('[data-k="lt"] tbody tr')].map((r) => (r as HTMLElement).dataset.iso);
  test('opens on the largest first, sorts by a column or the name, filters by name, and a state\'s name opens its file', () => {
    setViolence(buildViolence(raw, meta), null, pop);
    act(() => { atlas.set({ lens: 'violence', view: 'table' }); });
    show();
    expect(document.querySelector('[data-k="lt-title"]')!.textContent).toContain('حدّة العنف المنظّم');
    expect(names()).toEqual(['SDN', 'UKR']);
    fireEvent.click(document.querySelector('[data-col="deaths"]')!);
    expect(names()).toEqual(['UKR', 'SDN']);
    fireEvent.change(document.querySelector('.rt-filter input')!, { target: { value: 'Sud' } });
    expect(names()).toEqual(['SDN']);
    fireEvent.click(document.querySelector('tr[data-iso="SDN"] .rt-state')!);
    expect(atlas.get().view).toBeNull();
    expect(atlas.get().selection).toEqual({ kind: 'country', id: 'SDN' });
  });
  test('a lens without a table names the lenses that have one; a lens whose data is on its way says so', () => {
    act(() => { atlas.set({ lens: 'borders', view: 'table' }); });
    show();
    expect(document.querySelector('[data-k="lt-none"]')!.textContent).toContain('النظرة العامة');
    cleanup();
    act(() => { atlas.set({ lens: 'violence', view: 'table' }); });
    show();
    expect(document.querySelector('[data-k="lt-loading"]')).not.toBeNull();
  });
});
