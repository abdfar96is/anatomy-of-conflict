// Shapes of the curated data files, for check-data. Lives in scripts/ so zod never ships to the browser.
// Only the fields the app relies on are checked; any other field is allowed.

import { z } from 'zod';
import { COURTS, DIMENSIONS, DISPUTE_STATUS, NUCLEAR_CIVIL, NUCLEAR_NPT, NUCLEAR_SITE_STATUS, NUCLEAR_SITE_TYPE, NUCLEAR_STATUS, NUCLEAR_UNIT, RELIGION_CONFLICT_KINDS, RULING_KIND, SEVERITY, TREATY_STATUS } from '../src/config';

const bi = z.object({ ar: z.string(), en: z.string() });
const id = z.string().min(1);
const iso = z.string().regex(/^[A-Z]{3}$/, 'expected a three-letter ISO code');
const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const date = z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'expected YYYY, YYYY-MM or YYYY-MM-DD');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');
const url = z.string().regex(/^https:\/\/[^\s]+$/, 'expected an https:// link');
/** A share in percent, or the range [low, high] where the sources disagree. */
const pct = z.number().min(0).max(100);
const count = z.number().int().min(0);
const share = z.union([pct, z.tuple([pct, pct]).refine(([lo, hi]) => lo < hi, 'a range runs from low to high')]);
/** Optional provenance on relations, blocs, resource records and sites. */
const provenance = { since: date.optional(), verified: day.optional(), sources: z.array(url).min(1).optional() };

export const conflictFile = z.looseObject({
  region: id,
  regionName: bi,
  conflicts: z.array(z.looseObject({
    id, name: bi, countries: z.array(iso), severity: z.enum(SEVERITY.map((s) => s.id) as [string, ...string[]]),
    externalPowers: z.array(z.looseObject({ iso3: iso })).optional(),
    dimensions: z.array(z.enum(Object.keys(DIMENSIONS) as [string, ...string[]])).optional(),
    // how religion enters the conflict, where it has the religious dimension: the communities on each side, what the
    // sources say, and whether it belongs to the present phase or to the conflict's history
    religion: z.object({
      kinds: z.array(z.enum(Object.keys(RELIGION_CONFLICT_KINDS) as [string, ...string[]])).min(1),
      traditions: z.array(id).min(1), current: z.boolean(), note: bi,
      sources: z.array(url).min(1), verified: day,
    }).optional(),
    sourceRefs: z.array(id).optional(),
    unverified: z.boolean().optional(),
  })),
});

const LIVE_KEYS = ['pop', 'gdp', 'gdpPc', 'refOrigin', 'refAsylum', 'idps', 'battleDeaths'] as const;
const liveKey = z.enum(LIVE_KEYS);
/** public/data/live/indicators.json, written by scripts/fetch-indicators.ts. Every series is described; values may be empty. */
export const liveFile = z.object({
  source: z.string(),
  api: url,
  retrieved: day.nullable(),
  indicators: z.object(Object.fromEntries(LIVE_KEYS.map((k) => [k, z.object({
    code: z.string().regex(/^[A-Z0-9.]+( \+ [A-Z0-9.]+)*$/, 'expected series codes joined by " + "'), name: z.string().optional(), origin: bi, url, sourceOrganization: z.string().optional(),
    lastUpdated: day.optional(), latestYear: z.number().int().optional(), countries: z.number().int().min(0).optional(),
  })])) as unknown as Record<(typeof LIVE_KEYS)[number], z.ZodType>),
  values: z.record(iso, z.partialRecord(liveKey, z.tuple([z.number().min(0), z.number().int().min(1960)]))),
});

export const SCHEMAS: Record<string, z.ZodType> = {
  'chokepoints.json': z.looseObject({
    points: z.array(z.looseObject({
      id, ar: z.string(), en: z.string(), borderStates: z.array(iso).optional(), conflictIds: z.array(id).optional(),
      unverified: z.boolean().optional(),
    })),
  }),
  'country_intel.json': z.looseObject({
    countries: z.record(iso, z.looseObject({ blocs: z.array(id).optional(), unverified: z.boolean().optional() })),
  }),
  'ethnic_groups.json': z.looseObject({
    type: z.literal('FeatureCollection'),
    features: z.array(z.looseObject({
      properties: z.looseObject({ groupId: id, nameAr: z.string(), nameEn: z.string(), family: id, countries: z.array(iso).optional() }),
    })),
  }),
  'relations.json': z.looseObject({
    edgeTypes: z.array(z.looseObject({ id })),
    blocs: z.array(z.looseObject({ id, ar: z.string(), en: z.string(), members: z.array(iso), ...provenance })),
    edges: z.array(z.looseObject({ a: iso, b: iso, type: id, kind: z.enum(['treaty', 'assessed']), defence: z.literal(true).optional(), flow: z.literal(true).optional(), ...provenance })),
    bilateral: z.record(z.string(), z.unknown()),
  }),
  'religions.json': z.looseObject({
    asOf: day, coverageNote: bi, methodNote: bi,
    baseline: z.looseObject({ publisher: z.string().min(1), title: z.string().min(1), published: day, year: z.number().int(), sources: z.array(url).min(1), terms: url.optional() }),
    traditions: z.array(z.looseObject({ id, ar: z.string(), en: z.string() })),
    communities: z.array(z.object({ id, ar: z.string().min(1), en: z.string().min(1), source: url })),
    // Pew's estimates for two years from the same dataset: each state's [from, to] share of each family
    change: z.object({
      from: z.number().int(), to: z.number().int(), note: bi, sources: z.array(url).min(1),
      countries: z.record(iso, z.record(id, z.tuple([pct, pct]))),
      // followers as Pew counts them, to the nearest 10,000; null where Pew writes "< 10,000"
      counts: z.record(iso, z.record(id, z.tuple([count.nullable(), count.nullable()]))).optional(),
      world: z.record(id, z.tuple([count, count])).optional(), countsNote: bi.optional(),
    }).refine((x) => x.from < x.to, 'from comes before to').optional(),
    countries: z.record(iso, z.looseObject({
      year: z.number().int(), groups: z.record(id, share), contested: z.boolean().optional(), note: bi.optional(),
      sect: z.object({
        basis: z.enum(['muslims', 'population', 'citizens']), ar: z.string().min(1), en: z.string().min(1),
        // a split of citizens only: their share of residents, and the census it comes from
        citizens: pct.optional(), citizensYear: z.number().int().optional(),
      }).refine((x) => (x.basis === 'citizens') === (x.citizens !== undefined), 'a split of citizens gives their share of residents').optional(),
      denScale: z.number().gt(0).lt(1).optional(),
      estimates: z.array(z.object({ by: bi, year: z.number().int(), groups: z.record(id, share), source: url })).min(1).optional(),
      // communities with their own figures: each estimate's share of the population (worked out from a count with the
      // UN population of its year, named in popSource), who gave it, and its page
      communities: z.record(id, z.array(z.object({
        share, count: z.union([z.number().int().positive(), z.tuple([z.number().int().positive(), z.number().int().positive()])]).optional(),
        of: z.object({ share, base: z.literal('muslims') }).optional(),
        year: z.number().int().optional(), max: z.literal(true).optional(), note: bi.optional(),
        by: bi, source: url, popSource: url.optional(),
      })).min(1)).optional(),
      sources: z.array(url).min(1), verified: day,
    })),
  }),
  'resources.json': z.looseObject({
    types: z.array(z.looseObject({ id, ar: z.string(), en: z.string() })),
    entries: z.array(z.looseObject({ iso3: iso, type: id, conflictIds: z.array(id).optional(), ...provenance })),
    sites: z.array(z.looseObject({ id, iso3: iso, type: id, ar: z.string(), en: z.string(), ...provenance })),
  }),
  'sources.json': z.looseObject({
    datasets: z.array(z.looseObject({ id })),
    references: z.array(z.looseObject({ id })),
  }),
  'timeline.json': z.looseObject({
    categories: z.array(z.looseObject({ id })),
    events: z.array(z.looseObject({
      id, date, ar: z.string(), en: z.string(), countries: z.array(iso).optional(), coords: lonLat, conflictIds: z.array(id).optional(),
      unverified: z.boolean().optional(),
    })),
  }),
  'corrections.json': z.array(z.object({ id, where: bi, what: bi })),
  'military.json': z.looseObject({
    source: bi, citation: z.string(), url: z.url(), urlGdp: z.url(), unit: z.string(), lastUpdated: date, retrieved: date, note: bi.optional(),
    world: z.object({ y: z.number().int(), usd: z.number().positive() }),
    values: z.record(iso, z.object({ y: z.number().int().min(2021), usd: z.number().nonnegative(), gdp: z.number().min(0).max(100).optional() })),
  }),
  'nuclear.json': z.looseObject({
    note: bi.optional(), zonesNote: bi.optional(),
    warheads: z.looseObject({
      year: z.number().int(), metric: bi, publisher: z.string(), sources: z.array(url).min(1), verified: day.optional(), values: z.record(iso, z.number().int().min(0)),
      history: z.looseObject({
        title: z.string().min(1), publisher: z.string().min(1), authors: z.string().min(1), via: z.string().optional(), metric: bi, worldMetric: bi, note: bi,
        sources: z.array(url).min(1), from: z.number().int(), values: z.record(iso, z.array(z.number().int().min(0))), world: z.array(z.number().int().min(0)).min(1),
      }).optional(),
    }),
    fleet: z.looseObject({
      year: z.number().int(), publisher: z.string(), sources: z.array(url).min(1), verified: day.optional(), note: bi.optional(),
      columns: z.tuple([z.literal('reactors'), z.literal('mwe'), z.literal('underConstruction')]),
      values: z.record(iso, z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(0)])),
    }),
    countries: z.record(iso, z.looseObject({
      weapons: z.enum(Object.keys(NUCLEAR_STATUS) as [string, ...string[]]).optional(),
      host: iso.optional(),
      civil: z.enum(Object.keys(NUCLEAR_CIVIL) as [string, ...string[]]).optional(),
      npt: z.enum(Object.keys(NUCLEAR_NPT) as [string, ...string[]]).optional(),
      note: bi.optional(), ...provenance,
    })),
    zones: z.array(z.looseObject({ id, ar: z.string(), en: z.string(), treaty: bi, year: z.number().int(), members: z.array(iso).min(1), sources: z.array(url).min(1) })),
    treaties: z.looseObject({
      asOf: day, publisher: z.string(), sources: z.array(url).min(3), note: bi.optional(),
      npt: z.record(iso, z.tuple([z.enum(Object.keys(TREATY_STATUS.npt) as [string, ...string[]]), z.number().int().nullable()])),
      ctbt: z.record(iso, z.tuple([z.enum(Object.keys(TREATY_STATUS.ctbt) as [string, ...string[]]), z.number().int().nullable(), z.union([z.literal(0), z.literal(1)])])),
      tpnw: z.record(iso, z.tuple([z.enum(Object.keys(TREATY_STATUS.tpnw) as [string, ...string[]]), z.number().int().nullable()])),
    }).optional(),
    sites: z.array(z.looseObject({
      id, ar: z.string().min(1), en: z.string().min(1), iso3: iso, coords: lonLat,
      type: z.enum(Object.keys(NUCLEAR_SITE_TYPE) as [string, ...string[]]),
      status: z.enum(Object.keys(NUCLEAR_SITE_STATUS) as [string, ...string[]]),
      from: z.number().int().optional(), to: z.number().int().optional(),
      note: bi, conflictIds: z.array(id).optional(), ...provenance, sources: z.array(url).min(1),
    })).optional(),
  }),
  'nuclear_plants.json': z.looseObject({
    source: z.looseObject({ base: z.looseObject({ name: z.string(), version: z.string(), date: day, url, license: z.string() }), changes: bi, limits: bi }),
    plants: z.array(z.looseObject({
      id, iso3: iso, ar: z.string().min(1), en: z.string().min(1), coords: lonLat, note: bi.optional(), conflictIds: z.array(id).optional(), ...provenance,
      units: z.array(z.looseObject({
        name: z.string().min(1), status: z.enum(Object.keys(NUCLEAR_UNIT) as [string, ...string[]]), type: z.string().optional(), model: z.string().optional(),
        mw: z.number().min(0).optional(), from: z.number().int().optional(), to: z.number().int().optional(), iaea: z.number().int().optional(),
        changed: z.object({ year: z.number().int().optional(), sources: z.array(url).min(1) }).optional(),
      })).min(1),
    })),
  }),
  'disputed.json': z.looseObject({
    asOf: day, note: bi.optional(),
    missions: z.record(id, z.looseObject({ ar: z.string().min(1), en: z.string().min(1), from: z.number().int().optional(), to: z.number().int().optional(), sources: z.array(url).min(1) })).optional(),
    areas: z.array(z.looseObject({
      id, ar: z.string().min(1), en: z.string().min(1), status: z.enum(Object.keys(DISPUTE_STATUS) as [string, ...string[]]),
      ne: z.string().min(1).optional(), neAdmin: z.string().min(1).optional(), shape: id.optional(), coords: lonLat.optional(),
      control: z.array(iso).min(1).optional(), selfAdmin: z.literal(true).optional(), parties: z.array(iso).optional(), conflictIds: z.array(id).optional(),
      rulings: z.array(z.looseObject({
        year: z.number().int(), court: z.enum(Object.keys(COURTS) as [string, ...string[]]), kind: z.enum(Object.keys(RULING_KIND) as [string, ...string[]]),
        ar: z.string().min(1), en: z.string().min(1), source: url,
      })).optional(),
      missions: z.array(id).optional(),
      note: bi, ...provenance, sources: z.array(url).min(1),
    }).refine((a) => a.ne || a.shape || a.coords, { message: 'needs ne, shape or coords to be drawn' })),
  }),
  'figure_notes.json': z.looseObject({
    note: bi.optional(),
    countries: z.record(iso, z.partialRecord(liveKey, z.object({ ar: z.string().min(1), en: z.string().min(1), sources: z.array(url).min(1), verified: day }))),
  }),
};
