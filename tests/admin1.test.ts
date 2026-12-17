// The provinces layer: the build's line work and names, the files it wrote, and the loader.

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { inRings, sharedLines, shortAr, thin, topology } from '../scripts/build-admin1';
import { buildAreas, buildProvinces, getProvinces, setProvinces, subscribeProvinces } from '../src/data/admin1';
import { buildViolProvinces, provinceFigures } from '../src/data/violProvinces';
import { DATA_DIR } from './helpers/readRaw';

type Pt = [number, number];
const dir = path.join(DATA_DIR, 'geo', 'admin1');
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const square = (x: number, y: number): Pt[] => [[x, y], [x + 10, y], [x + 10, y + 10], [x, y + 10], [x, y]];
afterEach(() => { setProvinces(null); vi.unstubAllGlobals(); });

describe('the build', () => {
  test('only the border two provinces share is kept, once, whichever way each ring runs', () => {
    const a = square(0, 0), b = [...square(10, 0)].reverse();
    const lines = sharedLines([[a], [b]]);
    expect(lines).toHaveLength(1);
    expect(new Set(lines[0]!.map(String))).toEqual(new Set(['10,0', '10,10']));
    // one province alone, or two that do not touch, share nothing
    expect(sharedLines([[a]])).toEqual([]);
    expect(sharedLines([[a], [square(30, 0)]])).toEqual([]);
  });

  test('lines are cut where three borders meet', () => {
    // two squares side by side and one across the top of both: three borders meet at (10,10)
    const top: Pt[] = [[0, 10], [10, 10], [20, 10], [20, 20], [0, 20], [0, 10]];
    const lines = sharedLines([[square(0, 0)], [square(10, 0)], [top]]);
    expect(lines).toHaveLength(3);
    expect(lines.every((l) => String(l[0]) === '10,10' || String(l.at(-1)) === '10,10')).toBe(true);
  });

  test('the areas are rings of edges stored once: the shared edge forwards in one ring and backwards in the other', () => {
    const T = topology([[square(0, 0)], [square(10, 0)]]);
    expect(T.lines).toHaveLength(1);
    expect(T.outer).toHaveLength(2);
    const [a, b] = [T.rings[0]![0]!, T.rings[1]![0]!];
    expect(a).toHaveLength(2);
    expect(a.includes(0) || a.includes(-1)).toBe(true);
    expect(a.includes(0)).not.toBe(b.includes(0));
  });

  test('a point is in a ring, and not in its hole', () => {
    const hole: Pt[] = [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]];
    expect(inRings([square(0, 0)], 5, 5)).toBe(true);
    expect(inRings([square(0, 0), hole], 5, 5)).toBe(false);
    expect(inRings([square(0, 0), hole], 2, 2)).toBe(true);
    expect(inRings([square(0, 0)], 12, 5)).toBe(false);
  });

  test('thinning keeps the two ends and drops what is nearer the line than the tolerance', () => {
    expect(thin([[0, 0], [5, 1], [10, 0]], 3)).toEqual([[0, 0], [10, 0]]);
    expect(thin([[0, 0], [5, 8], [10, 0]], 3)).toEqual([[0, 0], [5, 8], [10, 0]]);
  });

  test('the generic first word of an Arabic name is dropped, and nothing else', () => {
    expect(shortAr('محافظة إربد')).toBe('إربد');
    expect(shortAr('ولاية الخرطوم')).toBe('الخرطوم');
    expect(shortAr('خاركيف أوبلاست')).toBe('خاركيف');
    expect(shortAr('المنطقة الشرقية')).toBe('المنطقة الشرقية');
    expect(shortAr('مادبا')).toBe('مادبا');
  });
});

describe('the files', () => {
  test('the list names the states that have a file, with the source', () => {
    const index = read('index.json');
    expect(index.source.license).toBe('Public domain');
    expect(index.counts.states).toBe(Object.keys(index.states).length);
    expect(index.counts.states).toBeGreaterThan(180);
    // the state files, the list and the areas folder, which holds a file per state too
    expect(fs.readdirSync(dir).length).toBe(index.counts.states + 2);
    expect(fs.readdirSync(path.join(dir, 'areas')).length).toBe(index.counts.states);
  });

  test("Jordan: twelve governorates with their Arabic names, and lines inside the state's box", () => {
    const P = buildProvinces(read('JOR.json'));
    expect(P.names).toHaveLength(12);
    expect(P.names.map((n) => n.ar)).toEqual(expect.arrayContaining(['إربد', 'العقبة', 'معان', 'الزرقاء']));
    expect(P.lines.length).toBeGreaterThan(10);
    expect(P.lines.flat().every(([x, y]) => x! > 34.8 && x! < 39.4 && y! > 29 && y! < 33.5)).toBe(true);
  });
});

describe('the areas and the events known only to a province', () => {
  test("Jordan's areas: a code and closed rings for each governorate, and its own label point inside it", () => {
    const P = buildProvinces(read('JOR.json')), A = buildAreas(read('areas/JOR.json'), P.lines);
    expect(A.ids).toHaveLength(12);
    expect(new Set(A.ids).size).toBe(12);
    for (const u of A.rings) for (const r of u) expect(r[0]).toEqual(r.at(-1));
    const hits = P.names.filter((n, i) => inRings(A.rings[i]!.map((r) => r.map(([x, y]): Pt => [x!, y!])), n.lon, n.lat));
    expect(hits.length).toBeGreaterThanOrEqual(11);
  });

  test('provinces.json: Sudan in 2025 has provinces with such events, each a province of its areas file, and the type filters', () => {
    const V = buildViolProvinces(JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'violence/provinces.json'), 'utf8')));
    const ids = new Set(read('areas/SDN.json').ids as string[]);
    const all = provinceFigures(V, 'SDN', 2025, 'all');
    expect(all.size).toBeGreaterThan(0);
    for (const [code, f] of all) { expect(ids.has(code)).toBe(true); expect(f.events).toBeGreaterThan(0); }
    const sb = provinceFigures(V, 'SDN', 2025, 'sb');
    expect(sb.size).toBeLessThanOrEqual(all.size);
    for (const f of sb.values()) expect(f.deaths).toBeGreaterThan(0);
    expect(provinceFigures(V, 'SDN', 1900, 'all').size).toBe(0);
    expect(provinceFigures(V, 'XXX', 2025, 'all').size).toBe(0);
  });
});

describe('the loader', () => {
  test('the list first, then the file of a state that has one; nothing while the map moves', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      asked.push(url.split('data/geo/')[1]!);
      return Promise.resolve({ ok: true, json: () => Promise.resolve(read(url.split('admin1/')[1]!)) });
    }));
    const changed = () => new Promise<void>((done) => { const off = subscribeProvinces(() => { off(); done(); }); });
    expect(getProvinces('JOR', false)).toBeNull();
    expect(asked).toEqual([]);
    let next = changed();
    expect(getProvinces('JOR')).toBeNull();
    await next;
    expect(asked).toEqual(['admin1/index.json']);
    next = changed();
    expect(getProvinces('JOR')).toBeNull();
    // a state without a file is never asked for
    expect(getProvinces('PSE')).toBeNull();
    await next;
    expect(asked).toEqual(['admin1/index.json', 'admin1/JOR.json']);
    expect(getProvinces('JOR')!.names).toHaveLength(12);
  });
});
