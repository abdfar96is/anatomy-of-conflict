import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { buildSchemas, SCHEMA_DIR } from '../scripts/build-schemas';
import { checkData } from '../scripts/check-data';
import { formatJson } from '../scripts/format-json';
import { build } from '../src/data/build';
import { DATA_DIR, readRaw } from './helpers/readRaw';

describe('check-data', () => {
  test('the repository data is clean', () => expect(checkData(DATA_DIR)).toEqual([]));

  describe('a contributor typo', () => {
    let dir: string;
    let ci: number, cj: number, ek: number, el: number;
    beforeAll(() => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-check-'));
      fs.cpSync(DATA_DIR, dir, { recursive: true });
      const af = path.join(dir, 'curated/conflicts/africa.json');
      const africa = JSON.parse(fs.readFileSync(af, 'utf8'));
      ci = africa.conflicts.findIndex((c: { id: string }) => c.id === 'sudan');
      cj = africa.conflicts[ci].countries.push('SDX') - 1;
      fs.writeFileSync(af, formatJson(africa));
      const tf = path.join(dir, 'curated/timeline.json');
      const tl = JSON.parse(fs.readFileSync(tf, 'utf8'));
      ek = tl.events.findIndex((e: { id: string }) => e.id === 'halabja');
      tl.events[ek].conflictIds = ['nope'];
      el = tl.events.findIndex((e: { id: string }) => e.id === 'oct-7-gaza');
      tl.events[el].coords = [44, 24]; // the middle of Saudi Arabia, a bystander

      fs.writeFileSync(tf, formatJson(tl));
    });
    afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

    test('is reported with file, path and value', () => {
      const lines = checkData(dir).map((p) => `${p.file} › ${p.path} › ${JSON.stringify(p.value)}`);
      expect(lines).toEqual([
        `conflicts/africa.json › conflicts[${ci}].countries[${cj}] › "SDX"`,
        `timeline.json › events[${ek}].conflictIds[0] › "nope"`,
        `timeline.json › events[${el}].coords › [44,24]`,
      ]);
    });

    test('does not break the model build', () => expect(() => build(readRaw(dir))).not.toThrow());
  });

  test('a hand-edited file still gets its link errors reported', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-check-'));
    try {
      fs.cpSync(DATA_DIR, dir, { recursive: true });
      const tf = path.join(dir, 'curated/timeline.json');
      const tl = JSON.parse(fs.readFileSync(tf, 'utf8'));
      const k = tl.events.findIndex((e: { id: string }) => e.id === 'halabja');
      tl.events[k].countries = ['IRX'];
      fs.writeFileSync(tf, JSON.stringify(tl, null, 2));
      const lines = checkData(dir).map((p) => `${p.file} › ${p.path} › ${p.message}`);
      expect(lines).toContain('timeline.json ›  › not in the canonical layout; run npm run format-data');
      expect(lines).toContain(`timeline.json › events[${k}].countries[0] › unknown country code`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  describe('provenance fields', () => {
    let dir: string;
    let ei: number;
    beforeAll(() => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-prov-'));
      fs.cpSync(DATA_DIR, dir, { recursive: true });
      const rf = path.join(dir, 'curated/relations.json');
      const rel = JSON.parse(fs.readFileSync(rf, 'utf8'));
      ei = 0;
      Object.assign(rel.edges[ei], { since: '2021/01', lastChecked: '2999-01-01', sources: ['http://example.org'] });
      fs.writeFileSync(rf, formatJson(rel));
    });
    afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

    test('bad dates and non-https links are reported', () => {
      const paths = checkData(dir).map((p) => `${p.file} › ${p.path}`);
      expect(paths).toEqual([
        `relations.json › edges[${ei}].since`,
        `relations.json › edges[${ei}].sources[0]`,
      ]);
    });

    test('a last-checked date in the future is reported', () => {
      const rf = path.join(dir, 'curated/relations.json');
      const rel = JSON.parse(fs.readFileSync(rf, 'utf8'));
      Object.assign(rel.edges[ei], { since: '2021-01', sources: ['https://www.sipri.org/'] });
      fs.writeFileSync(rf, formatJson(rel));
      expect(checkData(dir).map((p) => `${p.file} › ${p.path} › ${p.message}`)).toEqual([
        `relations.json › edges[${ei}].lastChecked › date is in the future`,
      ]);
    });
  });
});



describe('the evidence rules', () => {
  let dir: string;
  const curated = (f: string) => path.join(dir, 'curated', f);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test fixtures edit raw JSON of many shapes
  type Raw = any;
  const edit = (f: string, fn: (d: Raw) => void) => { const d = JSON.parse(fs.readFileSync(curated(f), 'utf8')); fn(d); fs.writeFileSync(curated(f), formatJson(d)); };
  const run = (opts = {}) => checkData(dir, opts).map((p) => `${p.file} › ${p.path} › ${p.message}`);
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-ev-')); fs.cpSync(DATA_DIR, dir, { recursive: true }); });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('the real data passes, and names every record that still has no source', () => {
    expect(run()).toEqual([]);
    const gaps = JSON.parse(fs.readFileSync(curated('gaps.json'), 'utf8'));
    const tl = JSON.parse(fs.readFileSync(curated('timeline.json'), 'utf8'));
    const unsourced = tl.events.filter((e: Raw) => !e.sources?.length).map((e: Raw) => e.id).sort();
    expect(gaps.unsourced.events ?? []).toEqual(unsourced);
  });

  test('a new record without a source fails the check', () => {
    edit('timeline.json', (d) => { d.events.push({ ...d.events[0], id: 'new-event', sources: undefined }); });
    expect(run()).toContain(`timeline.json › events[${JSON.parse(fs.readFileSync(curated('timeline.json'), 'utf8')).events.length - 1}] › record without a source`);
  });

  test('a listed gap that has since been sourced, or no longer exists, must leave the list', () => {
    edit('gaps.json', (d) => { d.unsourced.events = [...(d.unsourced.events ?? []), 'no-such-event', 'wwi'].sort(); });
    const out = run();
    expect(out).toContain('gaps.json › unsourced.events › listed as unsourced but now has a source; run npm run gap-report');
    expect(out).toContain('gaps.json › unsourced.events › lists a record that does not exist; run npm run gap-report');
  });

  test('strict mode fails while any record has no source', () => {
    edit('timeline.json', (d) => { const e = d.events.find((x: Raw) => x.id === 'wwi'); delete e.sources; e.verified = false; });
    edit('gaps.json', (d) => { d.unsourced.events = [...(d.unsourced.events ?? []), 'wwi'].sort(); });
    expect(run()).toEqual([]);
    expect(run({ strict: true }).filter((m) => m.endsWith('record without a source (strict)'))).toHaveLength(1);
  });

  test('verified needs a check date (a shape error) and a source (an evidence error)', () => {
    edit('timeline.json', (d) => { d.events[1].verified = true; d.events[1].lastChecked = null; d.events[1].sources = ['https://www.sipri.org/']; });
    expect(run()).toEqual(['timeline.json › events[1].lastChecked › a verified record needs a lastChecked date']);
    edit('timeline.json', (d) => { d.events[1].verified = false; d.events[2].verified = true; d.events[2].lastChecked = '2026-12-01'; delete d.events[2].sources; });
    expect(run()).toContain('timeline.json › events[2].verified › verified without a source');
  });

  test('links: https only, well formed, and from a domain with a source class', () => {
    edit('relations.json', (d) => { d.edges[0].sources = ['https://unknown-publisher.example/page']; d.edges[1].sources = ['https://exa mple.org/x']; });
    const out = run();
    expect(out.some((m) => m.startsWith('relations.json › edges[1].sources[0]'))).toBe(true);
    edit('relations.json', (d) => { d.edges[1].sources = ['https://www.sipri.org/']; });
    expect(run()).toContain('relations.json › edges[0].sources[0] › link to a domain with no source class; add it to source_classes.json');
  });

  test('both languages, real dates, and spans that run forward', () => {
    edit('chokepoints.json', (d) => { d.points[0].riskAr = ''; });
    edit('timeline.json', (d) => { d.events[2].sumEn = ' '; });
    edit('relations.json', (d) => { d.blocs[0].since = '1949-02-30'; d.edges[2].since = '2020'; d.edges[2].ended = '2019-05'; });
    const out = run();
    expect(out).toContain('chokepoints.json › points[0].riskAr › missing Arabic text');
    expect(out).toContain('timeline.json › events[2].sumEn › missing English text');
    expect(out).toContain('relations.json › blocs[0].since › not a real date (YYYY, YYYY-MM or YYYY-MM-DD)');
    expect(out).toContain('relations.json › edges[2].ended › ended comes before since');
  });

  test('broken references: a bloc, a conflict and a source id that do not exist', () => {
    edit('country_intel.json', (d) => { d.countries.SAU.blocs.push('no-such-bloc'); });
    edit('timeline.json', (d) => { d.events[0].conflictIds = ['no-such-conflict']; });
    edit('conflicts/africa.json', (d) => { d.conflicts[0].sourceRefs.push('no-such-source'); });
    const out = run();
    expect(out.some((m) => m.includes('country_intel.json › countries.SAU.blocs') && m.endsWith('unknown bloc'))).toBe(true);
    expect(out).toContain('timeline.json › events[0].conflictIds[0] › unknown conflict id');
    expect(out.some((m) => m.startsWith('conflicts/africa.json › conflicts[0].sourceRefs') && m.endsWith('unknown source id'))).toBe(true);
  });

  test('a tie weighted 4 or 5 cannot rest on Wikipedia alone', () => {
    let i = -1;
    edit('relations.json', (d) => { i = d.edges.findIndex((e: Raw) => e.weight >= 4); d.edges[i].sources = ['https://en.wikipedia.org/wiki/NATO']; });
    expect(run()).toContain(`relations.json › edges[${i}].sources › a tie weighted 4 or 5 needs a source other than Wikipedia`);
  });

  test('a pending bloc member must be a member', () => {
    edit('relations.json', (d) => { d.blocs[0].pending = ['ZZZ']; });
    expect(run().some((m) => m.includes('blocs[0].pending'))).toBe(true);
  });

  test('no record can rest on Wikipedia alone', () => {
    edit('timeline.json', (d) => { d.events[0].sources = ['https://en.wikipedia.org/wiki/Balkan_Wars']; });
    expect(run()).toContain('timeline.json › events[0].sources › a record needs a source other than Wikipedia');
  });

  test('Kosovo is KOS in the curated files: a source\'s XKX is an unknown code there', () => {
    edit('timeline.json', (d) => { d.events[0].countries = [...d.events[0].countries, 'XKX']; });
    expect(run()).toContain(`timeline.json › events[0].countries[${JSON.parse(fs.readFileSync(curated('timeline.json'), 'utf8')).events[0].countries.length - 1}] › unknown country code`);
  });
});


describe('the JSON Schemas', () => {
  test('one per data file, and the committed files match scripts/schema.ts (run npm run build-schemas)', () => {
    const built = buildSchemas();
    expect(fs.readdirSync(SCHEMA_DIR).sort()).toEqual(Object.keys(built).sort());
    for (const [f, text] of Object.entries(built)) expect(fs.readFileSync(path.join(SCHEMA_DIR, f), 'utf8').replace(/\r\n/g, '\n'), f).toBe(text);
    const curated = fs.readdirSync(path.join(DATA_DIR, 'curated')).filter((f) => f.endsWith('.json'));
    for (const f of curated) expect(built[f.replace(/\.json$/, '.schema.json')], f).toBeTruthy();
    expect(JSON.parse(built['timeline.schema.json']!).properties.events.items.required).toEqual(expect.arrayContaining(['id', 'date', 'ar', 'en', 'verified', 'lastChecked']));
  });
});

describe('formatJson', () => {
  test('keeps short arrays on one line and packs a long run of numbers into lines of the width', () => {
    expect(formatJson({ a: [1, 2, 3] })).toBe('{ "a": [1, 2, 3] }\n');
    const out = formatJson({ series: Array.from({ length: 60 }, (_, i) => 1000 + i) });
    const lines = out.split('\n');
    expect(lines.length).toBeGreaterThan(3);
    expect(lines.length).toBeLessThan(10);
    expect(lines.every((l) => l.length <= 100)).toBe(true);
    expect(JSON.parse(out).series).toHaveLength(60);
  });
});
