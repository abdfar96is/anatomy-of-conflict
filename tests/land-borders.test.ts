import { beforeAll, describe, expect, test } from 'vitest';
import { build } from '../src/data/build';
import { buildLandBorders, landBordersOf } from '../src/data/landBorders';
import type { DB } from '../src/data/types';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
const of = (iso: string) => [...landBordersOf(db, iso)].sort();

describe('land borders read from the shapes', () => {
  test('Sudan, Jordan and Saudi Arabia border the states they do on the map', () => {
    expect(of('SDN')).toEqual(['CAF', 'EGY', 'ERI', 'ETH', 'LBY', 'SSD', 'TCD']);
    expect(of('JOR')).toEqual(['IRQ', 'ISR', 'PSE', 'SAU', 'SYR']);
    expect(of('SAU')).toEqual(['ARE', 'IRQ', 'JOR', 'KWT', 'OMN', 'QAT', 'YEM']);
  });
  test('an island state has none; an overseas part counts; every border runs both ways', () => {
    expect(of('JPN')).toEqual([]);
    expect(of('FRA')).toContain('BRA');
    const m = buildLandBorders(db.countries.values());
    for (const [a, list] of m) for (const b of list) expect(m.get(b), `${b} back to ${a}`).toContain(a);
  });
  test('a single shared corner is not a border', () => {
    const sq = (x: number, y: number) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x, y]]] } }) as never;
    const m = buildLandBorders([{ iso3: 'A', feature: sq(0, 0) }, { iso3: 'B', feature: sq(1, 0) }, { iso3: 'C', feature: sq(1, 1) }]);
    expect(m.get('A')).toEqual(['B']);
    expect(m.get('C')).toEqual(['B']);
  });
});
