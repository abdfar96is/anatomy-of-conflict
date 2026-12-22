// The Organized violence lens's per-100,000 measure: the population of the year (or the nearest year that has one),
// the rate, its classes, the ranking, and the link that carries the choice.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { RATE_BREAKS, buildViolence, rateClass, violPop, violRankedRate, violRate, type RawViolPop, type RawViolence, type ViolMeta } from '../src/data/violence';
import { SOFT_FAR, SOFT_FULL_K, rateText, softAt } from '../src/features/map/engine/scene';
import { hashToken, parseHash } from '../src/app/hash';
import { initialState } from '../src/app/store';
import type { DB } from '../src/data/types';

const Pp: RawViolPop = {
  source: { name: '', publisher: '', url: '', license: '', licenseUrl: '' }, retrieved: '2026-12-22', unit: 'thousands',
  years: [2023, 2024, 2025], iso: ['AAA', 'BBB', 'CCC', 'DDD'],
  pop: [[1000, 1100, null], [null, 50_000, 50_500], [null, null, null], [200, 200, 200]],
};
const zeros = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
const raw: RawViolence = { years: [2023, 2024, 2025], iso: ['AAA', 'BBB', 'CCC', 'DDD'], events: [[1, 1, 1], [1, 1, 1], [1, 1, 1], [0, 0, 0]], best: [[10, 11, 22], [0, 5000, 101], [7, 7, 7], [0, 0, 0]], low: zeros, high: zeros, sb: zeros, ns: zeros, os: zeros, civ: zeros };
const M = buildViolence(raw, { finalLast: 2025 } as ViolMeta);

describe('deaths per 100,000 people', () => {
  it('reads the population of the year in people, else of the nearest year that has one', () => {
    expect(violPop(Pp, 'AAA', 2024)).toEqual({ pop: 1_100_000, year: 2024 });
    expect(violPop(Pp, 'AAA', 2025)).toEqual({ pop: 1_100_000, year: 2024 });
    expect(violPop(Pp, 'BBB', 2023)).toEqual({ pop: 50_000_000, year: 2024 });
    expect(violPop(Pp, 'CCC', 2024)).toBeNull();
    expect(violPop(Pp, 'ZZZ', 2024)).toBeNull();
    expect(violPop(Pp, 'AAA', 1990)).toBeNull();
  });
  it('divides the deaths by it, and gives no rate without a population', () => {
    expect(violRate(Pp, 'AAA', 2024, 11)).toBeCloseTo(1, 6);
    expect(violRate(Pp, 'BBB', 2024, 5000)).toBeCloseTo(10, 6);
    expect(violRate(Pp, 'CCC', 2024, 7)).toBeNull();
  });
  it('classes a rate by its lower bounds', () => {
    expect([0, 0.09, 0.1, 0.99, 1, 10, 99, 100, 5000].map(rateClass)).toEqual([0, 0, 1, 1, 2, 3, 3, 4, 4]);
    expect(RATE_BREAKS.length).toBe(4);
  });
  it('ranks the states by rate, leaving out those without a population or without deaths', () => {
    expect(violRankedRate(M, Pp, 'all', 2024).map((x) => x.iso3)).toEqual(['BBB', 'AAA']);
    // the larger state has more deaths in 2025, the smaller one the higher rate
    expect(violRankedRate(M, Pp, 'all', 2025).map((x) => x.iso3)).toEqual(['AAA', 'BBB']);
  });
  it('writes a rate with the digits its size needs', () => {
    const num = (n: number, d = 0) => n.toFixed(d);
    expect([123.4, 12.34, 1.234, 0.1234, 0.001].map((v) => rateText(v, num))).toEqual(['123', '12', '1.2', '0.12', '< 0.01']);
  });
  it('a link carries the measure and restores it', () => {
    const s = { ...initialState(), lens: 'violence' as const };
    const rate = { ...s, filters: { ...s.filters, violMeasure: 'rate' as const } };
    expect(hashToken(s)).not.toContain('violMeasure');
    expect(hashToken(rate)).toContain('violMeasure=rate');
    const db = { timeline: { categories: [] } } as unknown as DB;
    expect(parseHash(hashToken(rate), db)?.patch?.filters?.violMeasure).toBe('rate');
  });
});

describe('violence/population.json', () => {
  const file = JSON.parse(fs.readFileSync('public/data/violence/population.json', 'utf8')) as RawViolPop;
  const viol = JSON.parse(fs.readFileSync('public/data/violence/violence.json', 'utf8')) as RawViolence;
  it('has a row per state of violence.json and a number per year, in thousands', () => {
    expect(file.iso).toEqual(viol.iso);
    expect(file.years).toEqual(viol.years);
    expect(file.pop.length).toBe(file.iso.length);
    for (const row of file.pop) { expect(row.length).toBe(file.years.length); for (const v of row) expect(v === null || (Number.isInteger(v) && v > 0)).toBe(true); }
    expect(file.pop.filter((r) => r.some((v) => v !== null)).length).toBeGreaterThan(130);
    // a figure a reader can check: India, the UN's estimate for 2023, about 1.43 billion
    const ind = violPop(file, 'IND', 2023)!;
    expect(ind.pop).toBeGreaterThan(1.40e9);
    expect(ind.pop).toBeLessThan(1.46e9);
  });
});

describe('the circles from afar', () => {
  it('are smaller and paler on the whole world, and full from the zoom that shows a region', () => {
    expect(softAt(1)).toBe(SOFT_FAR);
    expect(softAt(0.5)).toBe(SOFT_FAR);
    expect(softAt(SOFT_FULL_K)).toBe(1);
    expect(softAt(40)).toBe(1);
    expect(softAt(2)).toBeGreaterThan(SOFT_FAR);
    expect(softAt(2)).toBeLessThan(1);
  });
});
