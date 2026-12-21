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
/** Optional provenance on a record: when it began, the day it was last checked against its sources, and the sources. */
const provenance = { since: date.optional(), validTo: date.optional(), lastChecked: day.nullable().optional(), sources: z.array(url).min(1).optional() };
/** Every claim record says whether this edition verified it and when it was last checked (null: never). A verified
 *  record has a check date; whether it also has a source is check-data's job (it knows each record's source fields). */
const checked = { verified: z.boolean(), lastChecked: day.nullable() };
const checkedOk: [(r: { verified: boolean; lastChecked: string | null }) => boolean, { message: string; path: PropertyKey[] }] =
  [(r) => !r.verified || r.lastChecked !== null, { message: 'a verified record needs a lastChecked date', path: ['lastChecked'] }];

/** A reference to any entity of the atlas: `<kind>:<id>` (src/data/entities.ts). check-data resolves each one. */
const ref = z.string().regex(/^(state|actor|bloc|treaty|resource|choke|disputed|event|conflict|group|religion):[A-Za-z0-9-]+$/, 'expected <kind>:<id>');
const sourceClass = z.enum(['primary', 'official', 'academic', 'news', 'tertiary']);
/** Claim-level evidence: the page, who published it and when, its class, and the passage the claim rests on. */
// an ended tie or pact cannot end before it began, and an end date needs a start date
const endsAfterStart = [(x: { since?: string; validTo?: string }) => !x.validTo || (!!x.since && x.since.slice(0, 4) <= x.validTo.slice(0, 4)), { message: 'validTo needs a since that is not later', path: ['validTo'] as PropertyKey[] }] as const;
const evidence = z.array(z.object({ url, publisher: z.string().min(1), published: date.nullable(), class: sourceClass, quote: z.string().min(1).optional() })).min(1);
const basis = z.enum(['documented', 'assessed']);

export const conflictFile = z.looseObject({
  region: id,
  regionName: bi,
  conflicts: z.array(z.looseObject({
    id, name: bi, countries: z.array(iso), severity: z.enum(SEVERITY.map((s) => s.id) as [string, ...string[]]),
    externalPowers: z.array(z.looseObject({ iso3: iso })).optional(),
    // the parties as entities (states and actors); `parties` keeps the prose list
    actors: z.array(ref).optional(),
    dimensions: z.array(z.enum(Object.keys(DIMENSIONS) as [string, ...string[]])).optional(),
    // how religion enters the conflict, where it has the religious dimension: the communities on each side, what the
    // sources say, and whether it belongs to the present phase or to the conflict's history
    religion: z.object({
      kinds: z.array(z.enum(Object.keys(RELIGION_CONFLICT_KINDS) as [string, ...string[]])).min(1),
      traditions: z.array(id).min(1), current: z.boolean(), note: bi,
      sources: z.array(url).min(1), lastChecked: day,
    }).optional(),
    sourceRefs: z.array(id).optional(),
    // the pages the file's text was checked against, once this edition has checked it
    sources: z.array(url).min(1).optional(),
    ...checked,
  }).refine(...checkedOk)),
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
      sources: z.array(url).min(1).optional(), ...checked,
    }).refine(...checkedOk)),
  }),
  'country_intel.json': z.looseObject({
    countries: z.record(iso, z.looseObject({ blocs: z.array(id).optional(), sources: z.array(url).min(1).optional(), ...checked }).refine(...checkedOk)),
  }),
  'ethnic_groups.json': z.looseObject({
    type: z.literal('FeatureCollection'),
    features: z.array(z.looseObject({
      properties: z.looseObject({ groupId: id, nameAr: z.string(), nameEn: z.string(), family: id, countries: z.array(iso).optional(), sources: z.array(url).min(1).optional(), ...checked }).refine(...checkedOk),
    })),
  }),
  'relations.json': z.looseObject({
    edgeTypes: z.array(z.looseObject({ id })),
    blocs: z.array(z.looseObject({ id, ar: z.string(), en: z.string(), members: z.array(iso), pending: z.array(iso).optional(), note: bi.optional(), evidence: evidence.optional(), ...provenance, ...checked }).refine(...checkedOk).refine(...endsAfterStart)),
    edges: z.array(z.looseObject({ a: iso, b: iso, type: id, kind: z.enum(['treaty', 'assessed']), defence: z.literal(true).optional(), flow: z.literal(true).optional(), confidence: z.enum(['high', 'medium', 'low']), evidence: evidence.optional(), ...provenance, ...checked }).refine(...checkedOk).refine(...endsAfterStart)),
    // the written criterion for each weight level
    weights: z.record(z.string().regex(/^[1-5]$/), bi).optional(),
    // how firmly a tie is sourced; check-data recomputes it from the tie's sources and verified flag
    confidenceNote: bi.optional(),
    bilateral: z.record(z.string().regex(/^[A-Z]{3}\|[A-Z]{3}$/, 'expected ISO|ISO'), z.looseObject({ ar: z.string().min(1), en: z.string().min(1), sources: z.array(url).min(1).optional(), ...checked }).refine(...checkedOk)),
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
      sources: z.array(url).min(1), ...checked,
    }).refine(...checkedOk)),
  }),
  'resources.json': z.looseObject({
    types: z.array(z.looseObject({ id, ar: z.string(), en: z.string() })),
    entries: z.array(z.looseObject({ iso3: iso, type: id, conflictIds: z.array(id).optional(), ...provenance, ...checked }).refine(...checkedOk)),
    sites: z.array(z.looseObject({ id, iso3: iso, type: id, ar: z.string(), en: z.string(), ...provenance, ...checked }).refine(...checkedOk)),
  }),
  'sources.json': z.looseObject({
    // every dataset says who to credit, when its copy was last updated, what it covers, how it was made and under what terms
    datasets: z.array(z.looseObject({
      id, file: z.string().min(1), title: bi, license: z.string().min(1), attribution: z.string().min(1), lastUpdated: date,
      url: url.optional(), published: date.optional(), lastRetrieved: date.optional(),
      coverage: z.object({ geographic: bi, temporal: bi }), methodology: bi, limitations: bi, restrictions: bi,
    })),
    references: z.array(z.looseObject({ id, name: bi, url, role: bi })),
  }),
  'timeline.json': z.looseObject({
    categories: z.array(z.looseObject({ id })),
    events: z.array(z.looseObject({
      id, date, ar: z.string(), en: z.string(), countries: z.array(iso).optional(), coords: lonLat, conflictIds: z.array(id).optional(),
      sources: z.array(url).min(1).optional(), ...checked,
    }).refine(...checkedOk)),
    // how one event led to another: a documented link carries its own evidence, an assessed one says so in its text
    linkTypes: z.array(z.object({ id: z.enum(['triggered', 'enabledBy', 'precededBy']), ar: z.string().min(1), en: z.string().min(1) })).optional(),
    links: z.array(z.looseObject({
      from: id, to: id, type: z.enum(['triggered', 'enabledBy', 'precededBy']), basis, ar: z.string().min(1), en: z.string().min(1), evidence: evidence.optional(), ...checked,
    }).refine(...checkedOk).refine((l) => l.basis === 'assessed' || !!l.evidence, { message: 'a documented link needs evidence', path: ['evidence'] })).optional(),
  }),
  'corrections.json': z.array(z.object({ id, where: bi, what: bi })),
  'military.json': z.looseObject({
    source: bi, citation: z.string(), url: z.url(), urlGdp: z.url(), unit: z.string(), lastUpdated: date, retrieved: date, note: bi.optional(),
    world: z.object({ y: z.number().int(), usd: z.number().positive() }),
    values: z.record(iso, z.object({ y: z.number().int().min(2021), usd: z.number().nonnegative(), gdp: z.number().min(0).max(100).optional() })),
  }),
  // SIPRI's Top 100 for one year only (its fair-use terms: less than a tenth of the data set), so at most 100 rows
  'arms.json': z.object({
    datasetId: z.literal('sipri-top100'), source: bi, citation: z.string().min(1), url: z.url(), fileUrl: z.url(), termsUrl: z.url(), unit: z.string().min(1),
    retrieved: date, sourceLine: z.string().min(1), year: z.number().int().min(2002), note: bi, multi: bi,
    // each footnote with the source's own text it was translated from (the monthly refresh stops when that text changes)
    notes: z.record(z.string().regex(/^[a-z]$/), bi.extend({ src: z.string().min(1) })), dropped: z.record(z.string().regex(/^[a-z]$/), z.string().min(1)).optional(),
    companies: z.array(z.object({
      rank: z.number().int().min(1).max(100), name: z.string().min(1), country: z.string().min(1), iso: iso.optional(),
      arms: z.number().positive(), total: z.number().positive().optional(), notes: z.array(z.string().regex(/^[a-z]$/)).min(1).optional(),
    })).min(1).max(100),
  }),
  'nuclear.json': z.looseObject({
    note: bi.optional(), zonesNote: bi.optional(),
    warheads: z.looseObject({
      year: z.number().int(), metric: bi, publisher: z.string(), sources: z.array(url).min(1), lastChecked: day.optional(), values: z.record(iso, z.number().int().min(0)),
      history: z.looseObject({
        title: z.string().min(1), publisher: z.string().min(1), authors: z.string().min(1), via: z.string().optional(), metric: bi, worldMetric: bi, note: bi,
        sources: z.array(url).min(1), from: z.number().int(), values: z.record(iso, z.array(z.number().int().min(0))), world: z.array(z.number().int().min(0)).min(1),
      }).optional(),
    }),
    fleet: z.looseObject({
      year: z.number().int(), publisher: z.string(), sources: z.array(url).min(1), lastChecked: day.optional(), note: bi.optional(),
      columns: z.tuple([z.literal('reactors'), z.literal('mwe'), z.literal('underConstruction')]),
      values: z.record(iso, z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(0)])),
    }),
    countries: z.record(iso, z.looseObject({
      weapons: z.enum(Object.keys(NUCLEAR_STATUS) as [string, ...string[]]).optional(),
      host: iso.optional(),
      civil: z.enum(Object.keys(NUCLEAR_CIVIL) as [string, ...string[]]).optional(),
      npt: z.enum(Object.keys(NUCLEAR_NPT) as [string, ...string[]]).optional(),
      note: bi.optional(), ...provenance, ...checked,
    }).refine(...checkedOk)),
    zones: z.array(z.looseObject({ id, ar: z.string(), en: z.string(), treaty: bi, year: z.number().int(), members: z.array(iso).min(1), sources: z.array(url).min(1), ...checked }).refine(...checkedOk)),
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
      note: bi, conflictIds: z.array(id).optional(), ...provenance, sources: z.array(url).min(1), ...checked,
    }).refine(...checkedOk)).optional(),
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
      note: bi, ...provenance, sources: z.array(url).min(1), ...checked,
    }).refine(...checkedOk).refine((a) => a.ne || a.shape || a.coords, { message: 'needs ne, shape or coords to be drawn' })),
  }),
  // non-state actors and organisations, and who backs, arms or fights whom
  'actors.json': z.looseObject({
    note: bi,
    types: z.array(z.object({ id, ar: z.string().min(1), en: z.string().min(1) })),
    linkTypes: z.array(z.object({ id, ar: z.string().min(1), en: z.string().min(1) })),
    actors: z.array(z.looseObject({ id: z.string().regex(/^[a-z0-9-]+$/), type: id, ar: z.string().min(1), en: z.string().min(1), countries: z.array(iso), conflictIds: z.array(id).min(1), note: bi.optional(), evidence, ...checked }).refine(...checkedOk)),
    links: z.array(z.looseObject({
      from: ref, to: ref, type: id, kind: z.enum(['treaty', 'assessed']), conflictIds: z.array(id).min(1), validFrom: date.nullable().optional(), validTo: date.nullable().optional(),
      ar: z.string().min(1), en: z.string().min(1), evidence, ...checked,
    }).refine(...checkedOk)),
  }),
  // why each conflict is where it is: structured, sourced drivers in four categories
  'drivers.json': z.looseObject({
    note: bi,
    categories: z.array(z.object({ id: z.enum(['historical', 'economic', 'political', 'strategic']), ar: z.string().min(1), en: z.string().min(1) })).length(4),
    drivers: z.array(z.looseObject({
      id: z.string().regex(/^[a-z0-9-]+$/), conflictId: id, category: z.enum(['historical', 'economic', 'political', 'strategic']), ar: z.string().min(1), en: z.string().min(1),
      entities: z.array(ref).min(1), from: date.nullable().optional(), to: date.nullable().optional(), basis, evidence, ...checked,
    }).refine(...checkedOk)),
  }),
  // the class of each domain the records cite (see scripts/integrity.ts)
  'source_classes.json': z.object({
    note: bi,
    classes: z.array(z.object({ id: z.enum(['primary', 'official', 'academic', 'news', 'tertiary']), ar: z.string().min(1), en: z.string().min(1) })).length(5),
    domains: z.record(z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'expected a bare domain'), z.enum(['primary', 'official', 'academic', 'news', 'tertiary'])),
  }),
  // the records that still have no source, by collection: written by `npm run gap-report`, and it may only shrink
  'gaps.json': z.object({ generated: day, note: bi, unsourced: z.record(id, z.array(z.string().min(1)).min(1)) }),
  // a war's toll since it began, as a named body reports it (the Gaza war since 7 October 2023): shown in the files of
  // the states, disputed areas and conflicts it names; `ucdp` asks for the atlas's own UCDP count beside it
  'tolls.json': z.object({
    note: bi,
    tolls: z.array(z.object({
      id, since: day, name: bi, countries: z.array(iso), disputed: z.array(id), conflicts: z.array(id),
      figures: z.array(z.object({ id, value: z.number().int().min(1), atLeast: z.boolean().optional(), label: bi, by: bi, asOf: day })).min(1),
      ucdp: z.object({ iso3: iso, from: z.number().int().min(1989) }).optional(),
      caveat: bi, sources: z.array(url).min(1), lastChecked: day,
    })),
  }),
  'figure_notes.json': z.looseObject({
    note: bi.optional(),
    countries: z.record(iso, z.partialRecord(liveKey, z.object({ ar: z.string().min(1), en: z.string().min(1), sources: z.array(url).min(1), lastChecked: day }))),
  }),
};
