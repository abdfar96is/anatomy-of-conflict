import { beforeAll, describe, expect, test } from 'vitest';
import { build } from '../src/data/build';
import type { Conflict, DB, Site } from '../src/data/types';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });

describe('curated data carries the corrections (D4)', () => {
  test('95 corrections with unique ids', () => {
    expect(db.corrections).toHaveLength(95);
    expect(new Set(db.corrections.map((c) => c.id)).size).toBe(95);
  });
  test('Shebaa Farms wording', () => {
    const c = db.get('conflict', 'lebanon-israel') as Conflict & { territorialClaims: { en: string } };
    expect(c.territorialClaims.en).toContain('the Shebaa Farms, which Israel has held since 1967');
  });
  test('Indonesia is in BRICS', () => expect(db.relations.blocById.get('brics')?.members).toContain('IDN'));
  test('Hpakant is a jade site', () => {
    const s = db.resources.sites.find((x: Site) => /Hpakant/.test(x.en));
    expect(s?.type).toBe('jade');
  });
});

describe('unverified flags live on the records', () => {
  test('a country is unverified when its profile carries verified: false', () => {
    const intel = db.countries.get('SYR')!.intel!;
    intel.verified = false;
    try {
      expect(db.isUnverified('country', 'SYR')).toBe(true);
    } finally {
      intel.verified = true;
    }
  });
  test('a record checked against its sources is not flagged', () => expect(db.isUnverified('disputed', 'jammu-kashmir')).toBe(false));
  test('a checked conflict lists the pages it was checked against', () => {
    const c = db.get('conflict', 'yemen') as Conflict & { sources?: string[] };
    expect(db.isUnverified('conflict', 'yemen')).toBe(false);
    expect(c.sources?.length).toBeGreaterThan(0);
  });
  test('the conflicts were checked on 2026-12-21', () => expect(db.conflicts.filter((c) => db.isUnverified('conflict', c.id))).toEqual([]));
  test('the timeline events were checked on 2026-12-21', () => expect(db.timeline.events.filter((e: { id: string }) => db.isUnverified('event', e.id))).toEqual([]));
  test('the country profiles were checked on 2026-12-21', () => expect([...db.countries.keys()].filter((iso) => db.isUnverified('country', iso))).toEqual([]));
  test('the chokepoints were checked on 2026-12-21', () => expect(db.chokepoints.filter((p) => db.isUnverified('choke', p.id))).toEqual([]));
});
