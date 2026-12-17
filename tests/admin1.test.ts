// The provinces layer: the build's line work and names, the files it wrote, and the loader.

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { sharedLines, shortAr, thin } from '../scripts/build-admin1';
import { buildProvinces, getProvinces, setProvinces, subscribeProvinces } from '../src/data/admin1';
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
    expect(fs.readdirSync(dir).length).toBe(index.counts.states + 1);
  });

  test("Jordan: twelve governorates with their Arabic names, and lines inside the state's box", () => {
    const P = buildProvinces(read('JOR.json'));
    expect(P.names).toHaveLength(12);
    expect(P.names.map((n) => n.ar)).toEqual(expect.arrayContaining(['إربد', 'العقبة', 'معان', 'الزرقاء']));
    expect(P.lines.length).toBeGreaterThan(10);
    expect(P.lines.flat().every(([x, y]) => x! > 34.8 && x! < 39.4 && y! > 29 && y! < 33.5)).toBe(true);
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
