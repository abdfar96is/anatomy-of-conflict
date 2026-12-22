// The Overview's continent fills: six different palette slots whose tints over the land stay apart in both themes.
// (They were three look-alike pairs once: orange and red, blue and violet, teal and green.)
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import * as d3 from 'd3';
import { CONTINENTS, CONTINENT_TINT } from '../src/features/map/engine/scene';

const css = fs.readFileSync('src/styles/base.css', 'utf8');
/** Every value a custom property is given in the stylesheet: the dark theme's first, then the light theme's. */
const values = (name: string) => [...css.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'g'))].map((m) => m[1]!);
const dist = (a: string, b: string) => { const x = d3.lab(a), y = d3.lab(b); return Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b); };
// continents that touch on the map (index into CONTINENTS)
const id = (n: string) => CONTINENTS.findIndex((c) => c.id === n);
const TOUCH = [['Asia', 'Europe'], ['Asia', 'Africa'], ['Europe', 'Africa'], ['North America', 'South America'], ['Asia', 'Oceania']].map(([a, b]) => [id(a!), id(b!)] as const);

describe('continent colours', () => {
  it('each continent has a slot of its own', () => {
    expect(new Set(CONTINENTS.map((c) => c.slot)).size).toBe(CONTINENTS.length);
  });
  it('the tints are apart in both themes, and further apart where continents touch', () => {
    const lands = values('land');
    expect(lands.length).toBeGreaterThanOrEqual(2);
    const themes = [0, 1].map((i) => ({ land: lands[i]!, cat: (slot: number) => values(`cat-${slot}`)[i]! }));
    for (const th of themes) {
      const fills = CONTINENTS.map((c) => d3.interpolateLab(th.land, th.cat(c.slot))(CONTINENT_TINT));
      for (let i = 0; i < fills.length; i++) for (let j = i + 1; j < fills.length; j++) expect(dist(fills[i]!, fills[j]!), `${CONTINENTS[i]!.id} / ${CONTINENTS[j]!.id}`).toBeGreaterThan(10);
      for (const [a, b] of TOUCH) expect(dist(fills[a]!, fills[b]!), `${CONTINENTS[a]!.id} / ${CONTINENTS[b]!.id}`).toBeGreaterThan(20);
    }
  });
});
