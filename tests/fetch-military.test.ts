import { describe, expect, test } from 'vitest';
import type { MilitaryFile } from '../src/data/types';
import { assemble, MIN_STATES, MIN_YEAR, parseCsv, parseMeta, type Row } from '../scripts/fetch-military';
import { readRaw } from './helpers/readRaw';

const prev = readRaw().military as MilitaryFile;

/** The file's own figures as the two series would give them, with an older year for each state and the world total. */
function rows(file: MilitaryFile): { usd: Row[]; gdp: Row[] } {
  const usd: Row[] = [{ entity: 'World', code: 'OWID_WRL', year: file.world.y, value: file.world.usd }], gdp: Row[] = [];
  for (const [code, v] of Object.entries(file.values)) {
    usd.push({ entity: code, code, year: v.y - 1, value: v.usd / 2 }, { entity: code, code, year: v.y, value: v.usd });
    if (v.gdp != null) gdp.push({ entity: code, code, year: v.y - 1, value: 99 }, { entity: code, code, year: v.y, value: v.gdp });
  }
  return { usd, gdp };
}
const keep = new Set(Object.keys(prev.values));

describe('the military spending refresh', () => {
  test('a grapher CSV: quoted names, blank values and Kosovo\'s own code', () => {
    const csv = '﻿entity,code,year,constant_usd,owid_region\r\n"Korea, South",KOR,2025,48848003000,Asia\nKosovo,OWID_KOS,2025,217296560,Europe\nYemen,YEM,2025,,Asia\nWorld,OWID_WRL,2025,2771294000000,\n';
    expect(parseCsv(csv, 'constant_usd')).toEqual([
      { entity: 'Korea, South', code: 'KOR', year: 2025, value: 48848003000 },
      { entity: 'Kosovo', code: 'KOS', year: 2025, value: 217296560 },
      { entity: 'World', code: 'OWID_WRL', year: 2025, value: 2771294000000 },
    ]);
    expect(() => parseCsv('<html>busy</html>', 'constant_usd')).toThrow(/unexpected columns/);
    expect(() => parseCsv(csv, 'share_gdp')).toThrow(/unexpected columns/);
  });

  test('the metadata: the update date, the unit and the citation, each only when well formed', () => {
    const meta = { columns: { constant_usd: { lastUpdated: '2027-04-26', unit: 'constant 2025 US$', citationShort: ' SIPRI (2027) ' } } };
    expect(parseMeta(meta, 'constant_usd')).toEqual({ lastUpdated: '2027-04-26', unit: 'constant 2025 US$', citation: 'SIPRI (2027)' });
    expect(parseMeta({ columns: { constant_usd: { lastUpdated: 'April', unit: 7 } } }, 'constant_usd')).toEqual({ lastUpdated: undefined, unit: undefined, citation: undefined });
    expect(parseMeta(null, 'constant_usd')).toEqual({ lastUpdated: undefined, unit: undefined, citation: undefined });
  });

  test('unchanged figures leave the file as it is, its retrieved date included', () => {
    const { file, changed } = assemble(rows(prev), keep, '2030-01-01', prev);
    expect(changed).toBe(false);
    expect(file).toBe(prev);
  });

  test('a new year: each state\'s latest figure with that year\'s share of GDP, the hand-written text kept', () => {
    const r = rows(prev), y = prev.world.y + 1;
    r.usd.push({ entity: 'World', code: 'OWID_WRL', year: y, value: prev.world.usd * 1.05 }, { entity: 'United States', code: 'USA', year: y, value: 950e9 }, { entity: 'Atlantis', code: 'ATL', year: y, value: 5e9 });
    r.gdp.push({ entity: 'United States', code: 'USA', year: y, value: 3.204 });
    const { file, changed } = assemble({ ...r, lastUpdated: '2027-04-26', unit: 'constant 2025 US$' }, keep, '2027-05-03', prev);
    expect(changed).toBe(true);
    expect(file.values.USA).toEqual({ y, usd: 950e9, gdp: 3.2 });
    // a state with no newer figure keeps its own latest year; one the atlas does not map is left out
    expect(file.values.FRA).toEqual(prev.values.FRA);
    expect(file.values.ATL).toBeUndefined();
    expect(file.world).toEqual({ y, usd: Math.round(prev.world.usd * 1.05) });
    expect(file).toMatchObject({ retrieved: '2027-05-03', lastUpdated: '2027-04-26', unit: 'constant 2025 US$', source: prev.source, note: prev.note, url: prev.url, citation: prev.citation });
    expect(Object.keys(file.values)).toEqual(Object.keys(file.values).slice().sort());
  });

  test('a share of GDP from another year is not attached; figures older than the first year are left out', () => {
    const r = rows(prev);
    r.gdp = r.gdp.filter((x) => !(x.code === 'FRA' && x.year === prev.values.FRA!.y));
    r.usd = r.usd.filter((x) => x.code !== 'ISL').concat({ entity: 'Iceland', code: 'ISL', year: MIN_YEAR - 1, value: 1e8 });
    const { file } = assemble(r, keep, '2027-05-03', prev);
    expect(file.values.FRA).toEqual({ y: prev.values.FRA!.y, usd: prev.values.FRA!.usd });
    expect(file.values.ISL).toBeUndefined();
  });

  test('a broken fetch writes nothing: too few states, no world total, or figures off by orders of magnitude', () => {
    const r = rows(prev);
    expect(() => assemble({ ...r, usd: r.usd.slice(0, 2 * MIN_STATES - 1) }, keep, '2027-05-03', prev)).toThrow(/expected at least/);
    expect(() => assemble({ ...r, usd: r.usd.filter((x) => x.entity !== 'World') }, keep, '2027-05-03', prev)).toThrow(/no world total/);
    // dollars published in millions
    expect(() => assemble({ ...r, usd: r.usd.map((x) => ({ ...x, value: x.value / 1e6 })) }, keep, '2027-05-03', prev)).toThrow(/sanity check failed/);
    // the world total a year behind the states
    expect(() => assemble({ ...r, usd: r.usd.map((x) => (x.entity === 'World' ? { ...x, year: x.year - 1 } : x)) }, keep, '2027-05-03', prev)).toThrow(/sanity check failed/);
  });
});
