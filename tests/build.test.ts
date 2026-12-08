import { beforeAll, describe, expect, test } from 'vitest';
import { build } from '../src/data/build';
import type { DB, RawData } from '../src/data/types';
import { readRaw } from './helpers/readRaw';

let raw: RawData;
let db: DB;
beforeAll(() => { raw = readRaw(); db = build(raw); });

describe('build() matches the legacy model', () => {
  test('stats', () => expect(db.stats).toEqual({
    countries: 242, conflicts: 40, groups: 41, religionCountries: 195, edges: 204,
    blocs: 20, events: 103, chokepoints: 11, sites: 155, disputed: 102,
  }));

  test('Saudi Arabia links', () => {
    const sau = db.countries.get('SAU')!;
    expect(sau.conflicts).toEqual(['yemen', 'gulf-security']);
    expect(sau.blocs).toEqual(['gcc', 'brics', 'arab-league', 'mecca', 'mnna', 'opec-plus', 'oic']);
    expect(sau.edges).toHaveLength(7);
    // the CIA's split of citizens, applied to the citizens' share of residents, makes Sunni Islam the largest group
    expect(sau.religion?.majority).toBe('sunni');
    expect(sau.religion?.majorityFamily).toBe('islam');
    expect(sau.neighbors).toEqual(['BHR', 'QAT', 'KWT', 'YEM', 'ARE', 'IRQ']);
    expect(Math.round(sau.areaKm2)).toBe(1925857);
  });

  test('Arabic search finds Saudi Arabia first', () => {
    expect(db.search('السعوديه', 5)[0]).toMatchObject({ kind: 'country', id: 'SAU' });
  });

  test('Kosovo is KOS, and the curated files spell it so', () => {
    expect(db.get('country', 'KOS')).toBeTruthy();
    expect(db.countries.get('KOS')?.intel).toBeTruthy();
    expect(JSON.stringify([db.raw.timeline, db.raw.relations, db.raw.intel])).not.toContain('XKX');
  });

  test("the Spratlys get the atlas's Arabic name, not Natural Earth's (which is Wake Island's)", () => {
    const d = db.disputed.find((x) => x.feature.properties.brk_name === 'Spratly Is.')!;
    expect(db.nameOf('disputed', d.id, 'ar')).toBe('جزر سبراتلي');
    expect(db.nameOf('disputed', d.id, 'en')).toBe('Spratly Islands');
  });

  test('a conflict has a map anchor', () => expect(db.anchorOf('conflict', 'sudan')).toHaveLength(2));

  test('unknown ids are handled', () => {
    expect(db.exists('country', 'XXX')).toBe(false);
    expect(db.nameOf('country', 'XXX', 'en')).toBe('XXX');
    expect(db.countriesOf('bloc', 'nope')).toEqual([]);
  });

  test('build does not mutate its input', () => {
    const fresh = readRaw();
    build(fresh);
    expect(JSON.stringify(fresh.relations)).toBe(JSON.stringify(readRaw().relations));
  });
});
