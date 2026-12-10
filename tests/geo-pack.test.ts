// The map's shapes are fetched packed (geo/world.topo.json, scripts/build-geo.ts). Nothing may be lost in the pack:
// it must unpack to exactly the GeoJSON files it was made from, and be the pack those files give today.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { pack } from '../scripts/build-geo';
import { PACKED } from '../src/data/files';
import { unpackCollection, type PackedTopology } from '../src/data/topo';
import { DATA_DIR } from './helpers/readRaw';

const text = (f: string) => fs.readFileSync(path.join(DATA_DIR, f), 'utf8');
const sources = Object.fromEntries(Object.entries(PACKED.sources).map(([k, f]) => [k, JSON.parse(text(f))]));
const packed = JSON.parse(text(PACKED.file)) as PackedTopology;

describe('the packed map', () => {
  test.each(Object.keys(PACKED.sources))('unpacks %s to exactly its source: every feature, property and coordinate', (k) => {
    const out = unpackCollection(packed, k);
    expect(out.features.length).toBe(sources[k].features.length);
    expect(out).toEqual(sources[k]);
    // the same numbers, digit for digit, not numbers that are merely close
    expect(JSON.stringify(out.features.map((f) => f.geometry))).toBe(JSON.stringify(sources[k].features.map((f: { geometry: unknown }) => f.geometry)));
  });

  test('is the pack its sources give today (after editing a source: npm run build-geo)', () => {
    expect(JSON.stringify(pack(sources)) + '\n').toBe(text(PACKED.file));
  });

  test('stores a border two states share once, and is under half the size of its sources compressed', () => {
    const points = (j: { features: { geometry: { coordinates: unknown } | null }[] }) => { let n = 0; const walk = (c: unknown[]): void => { if (typeof c[0] === 'number') n++; else for (const x of c) walk(x as unknown[]); }; for (const f of j.features) if (f.geometry) walk(f.geometry.coordinates as unknown[]); return n; };
    const inSources = Object.values(sources).reduce((n, j) => n + points(j), 0);
    const inPack = packed.arcs.reduce((n, a) => n + a.length / 2, 0);
    expect(inPack).toBeLessThan(inSources * 0.8);
    const gz = (s: string) => zlib.gzipSync(s, { level: 9 }).length;
    expect(gz(text(PACKED.file))).toBeLessThan(0.5 * Object.values(PACKED.sources).reduce((n, f) => n + gz(text(f)), 0));
  });

  test('a coordinate finer than the pack keeps is refused, not rounded', () => {
    const bad = { c: { features: [{ properties: {}, geometry: { type: 'LineString', coordinates: [[1.0004, 2], [3, 4]] } }] } };
    expect(() => pack(bad)).toThrow(/finer/);
  });

  test('an unknown object is an error', () => {
    expect(() => unpackCollection(packed, 'nope')).toThrow();
  });
});
