import * as d3 from 'd3';
import { beforeAll, describe, expect, test } from 'vitest';
import { initialState, type AtlasState } from '../src/app/store';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { HATCH_GAP, HATCH_WIDTH, QUIET_HATCH, buildScene, eventAnchor, landTint, tipFor } from '../src/features/map/engine/scene';
import type { Palette } from '../src/ui/palette';
import { readRaw } from './helpers/readRaw';

let db: DB;
let base: AtlasState;
let P: Palette;

beforeAll(() => {
  db = build(readRaw());
  // the boot fills the timeline filter with every category, as legacy main.js did
  const s = initialState();
  base = { ...s, filters: { ...s.filters, timelineCats: new Set(db.timeline.categories.map((c) => c.id)) } };
  const hex = (i: number) => '#' + (0x102030 + i * 0x0b0b0b).toString(16).padStart(6, '0');
  const ids = (list: string[], from: number) => Object.fromEntries(list.map((s, i) => [s, hex(from + i)]));
  P = {
    dark: true, ocean: '#0b1a2a', land: '#2a3440', landHover: '#34404d', landMuted: '#20262e',
    border: '#556070', coast: '#6a7a8a', graticule: '#1a2a3a', fg: '#eeeeee', fg2: '#cccccc', fg3: '#999999', halo: '#000000',
    accent: '#c08040', accent2: '#40a0c0', sel: '#ffd040', hatch: '#888888',
    cat: Array.from({ length: 9 }, (_, i) => hex(i + 1)),
    sev: ids(['war', 'armed-conflict', 'state-collapse', 'high-tension', 'repression', 'frozen', 'post-conflict', 'political'], 20),
    family: {},
    tradition: Object.fromEntries(db.religion.traditions.map((t) => [t.id, '#aa5533'])),
    edge: ids(['alliance', 'military', 'economic', 'influence', 'proxy', 'rivalry', 'territorial', 'diplomatic'], 30),
    resClass: { energy: '#aa0000', critical: '#00aa00', precious: '#0000aa', food: '#aaaa00', tech: '#00aaaa' },
    seq: (t: number) => d3.interpolateLab('#102030', '#f0e0d0')(Math.max(0, Math.min(1, t))),
    div: (t: number) => d3.interpolateLab('#2060c0', '#c06020')(Math.max(0, Math.min(1, t))),
    status: { good: '#00ff00', warn: '#ffaa00', critical: '#ff0000' },
  };
});

const counts = (s: AtlasState) => {
  const sc = buildScene(db, s, P);
  return {
    fill: sc.fill.size, hatch: sc.hatch.size, markers: sc.markers.length, arcs: sc.arcs.length, labels: sc.labels.length,
    badges: sc.badges.length, outlines: sc.outlines.length, polys: sc.polys.length, under: sc.under.length, emph: sc.emph?.size ?? null,
  };
};

// Expected numbers come from the legacy code: `git archive 87784ee js data` into a scratch folder, then legacy
// js/map-scene.js buildScene() run in Node on that data (d3 7.9.0 as a global, fetch read from disk), with legacy
// store.state defaults, timelineCats filled as main.js did, and a fixed-hex palette stub like the one above.
describe('buildScene matches the legacy scene', () => {
  test('overview', () => {
    expect(counts({ ...base, lens: 'overview' })).toEqual({ fill: 233, hatch: 0, markers: 0, arcs: 0, labels: 0, badges: 54, outlines: 0, polys: 0, under: 101, emph: null });
  });
  test('conflicts', () => {
    expect(counts({ ...base, lens: 'conflicts' })).toEqual({ fill: 80, hatch: 0, markers: 40, arcs: 0, labels: 0, badges: 0, outlines: 0, polys: 0, under: 101, emph: null });
    expect(buildScene(db, { ...base, lens: 'conflicts' }, P).pulse).toBe(true);
  });
  test('conflicts with a conflict selected draws its external powers', () => {
    const s = { ...base, lens: 'conflicts' as const, selection: { kind: 'conflict' as const, id: 'sudan' } };
    expect(counts(s)).toEqual({ fill: 80, hatch: 0, markers: 40, arcs: 5, labels: 0, badges: 0, outlines: 4, polys: 0, under: 101, emph: 5 });
  });
  test('religion', () => {
    // the conflicts with a religious dimension are drawn at their location
    // (one mark for all of them, in the ink: a ring for a dimension present today, dashed for one in the conflict's
    // history), and the 17 states with contested estimates get one dotted border, not a badge each
    expect(counts({ ...base, lens: 'religion' })).toEqual({ fill: 241, hatch: 46, markers: 17, arcs: 0, labels: 0, badges: 0, outlines: 1, polys: 0, under: 101, emph: null });
    const all = buildScene(db, { ...base, lens: 'religion' }, P);
    expect(new Set(all.markers.map((m) => m.color))).toEqual(new Set([P.fg]));
    expect(all.markers.find((m) => m.id === 'bosnia')!.shape).toBe('dashed');
    expect(all.markers.find((m) => m.id === 'yemen')!.shape).toBe('ring');
    expect(all.outlines[0]!.iso3).toHaveLength(17);
    const share = { ...base, lens: 'religion' as const, filters: { ...base.filters, religionMode: 'share' as const, religionConflicts: false } };
    expect(counts(share)).toEqual({ fill: 241, hatch: 46, markers: 0, arcs: 0, labels: 0, badges: 0, outlines: 1, polys: 0, under: 101, emph: null });
    // a branch: the states whose Muslims no source splits are hatched as well (Kuwait), those it splits are not (Iraq)
    const sunni = { ...share, filters: { ...share.filters, religionTradition: 'sunni' } };
    const sc = buildScene(db, sunni, P);
    expect(sc.hatch.has('KWT')).toBe(true);
    expect(sc.hatch.has('IRQ')).toBe(false);
    expect(sc.hatch.has('SAU')).toBe(false);
    // where Muslims are under 1% (Papua New Guinea, 0.1%) the branch cannot be more, so it is not hatched
    expect(sc.hatch.has('PNG')).toBe(false);
    // a choice from an older release falls back to Islam
    const old = buildScene(db, { ...share, filters: { ...share.filters, religionTradition: 'jain' } }, P);
    expect(old.hatch.size).toBe(46);
  });
  test('religion: a community is drawn where a source gives it a figure, other states muted, not hatched', () => {
    const druze = buildScene(db, { ...base, lens: 'religion', filters: { ...base.filters, religionMode: 'share', religionTradition: 'druze', religionConflicts: false } }, P);
    expect(druze.fill.get('LBN')).not.toBe(P.landMuted);
    expect(druze.fill.get('SAU')).toBe(P.landMuted);
    expect(druze.hatch.has('SAU')).toBe(false);
    // the Zaydis: only an upper bound (most of Yemen's Shia), drawn at the bound and hatched
    const zaydi = buildScene(db, { ...base, lens: 'religion', filters: { ...base.filters, religionMode: 'share', religionTradition: 'zaydi', religionConflicts: false } }, P);
    expect(zaydi.hatch.has('YEM')).toBe(true);
  });
  test('religion: the Sunni/Shia balance on a diverging scale', () => {
    const sc = buildScene(db, { ...base, lens: 'religion', filters: { ...base.filters, religionMode: 'sect', religionConflicts: false } }, P);
    const irq = db.countries.get('IRQ')!.religion!;
    expect(sc.fill.get('IRQ')).toBe(P.div(irq.groups.shia! / (irq.groups.shia! + irq.groups.sunni!)));
    // a Muslim-majority state with no split is hatched; a state with a Muslim minority and no split is only muted
    expect(sc.hatch.has('KWT')).toBe(true);
    expect(sc.fill.get('USA')).toBe(P.landMuted);
    expect(sc.hatch.has('USA')).toBe(false);
    // many states carry it here, so the hatching is quieter than elsewhere
    expect([sc.hatchGap, sc.hatchWidth, sc.hatchAlpha]).toEqual([QUIET_HATCH.gap, QUIET_HATCH.width, QUIET_HATCH.alpha]);
    const other = buildScene(db, { ...base, lens: 'religion', filters: { ...base.filters, religionConflicts: false } }, P);
    expect([other.hatchGap, other.hatchWidth]).toEqual([HATCH_GAP, HATCH_WIDTH]);
    expect(other.hatchAlpha).toBeGreaterThan(QUIET_HATCH.alpha);
  });
  test('religion: the majority map by religion, and the branches of one religion with the other states muted', () => {
    const fam = { islam: '#118811', christianity: '#1111aa', hindu: '#aa5511', buddhist: '#aaaa11', jewish: '#8811aa', other: '#aa1155', none: '#aaaaaa' };
    const Q = { ...P, family: fam, tradition: { ...P.tradition, muslim: fam.islam, sunni: '#22cc22', shia: '#226622', islam_other: '#aaaa22' } };
    const off = { ...base, lens: 'religion' as const, filters: { ...base.filters, religionConflicts: false } };
    const sc = buildScene(db, off, Q);
    // France: Christians outnumber the unaffiliated taken together, though no single church does
    expect(sc.fill.get('FRA')).toBe(landTint(Q, fam.christianity));
    expect(sc.fill.get('DZA')).toBe(landTint(Q, fam.islam));
    expect(sc.dots.size + sc.stripes.size).toBe(0);
    const isl = buildScene(db, { ...off, filters: { ...off.filters, religionBranches: 'islam' } }, Q);
    expect(isl.fill.get('IRQ')).toBe(landTint(Q, '#226622'));
    expect(isl.fill.get('SAU')).toBe(landTint(Q, '#22cc22'));
    // no source splits Algeria's Muslims: the religion's colour, dotted
    expect(isl.fill.get('DZA')).toBe(landTint(Q, fam.islam));
    expect(isl.dots.has('DZA')).toBe(true);
    // Lebanon's Sunni and Shia ranges overlap: one striped over the other
    expect(isl.stripes.has('LBN')).toBe(true);
    expect(isl.fill.get('FRA')).toBe(Q.landMuted);
    expect(isl.dots.has('FRA')).toBe(false);
  });
  test('powers', () => {
    expect(counts({ ...base, lens: 'powers' })).toEqual({ fill: 0, hatch: 0, markers: 0, arcs: 225, labels: 0, badges: 0, outlines: 0, polys: 0, under: 101, emph: null });
    const nato = { ...base, lens: 'powers' as const, filters: { ...base.filters, bloc: 'nato' } };
    // the map keeps to the bloc: its members coloured and brought forward, and only the ties among them
    const m = new Set(db.relations.blocs.find((b) => b.id === 'nato')!.members);
    const inner = db.relations.edges.filter((e) => m.has(e.a) && m.has(e.b)).length;
    expect(counts(nato)).toEqual({ fill: 32, hatch: 0, markers: 0, arcs: inner, labels: 0, badges: 0, outlines: 0, polys: 0, under: 101, emph: 32 });
    const tur = { ...base, lens: 'powers' as const, selection: { kind: 'country' as const, id: 'TUR' } };
    expect(counts(tur)).toEqual({ fill: 0, hatch: 0, markers: 0, arcs: 17, labels: 0, badges: 0, outlines: 1, polys: 0, under: 101, emph: 1 });
  });
  test('ethnic labels its groups', () => {
    expect(counts({ ...base, lens: 'ethnic' })).toEqual({ fill: 0, hatch: 0, markers: 0, arcs: 0, labels: 41, badges: 0, outlines: 0, polys: 44, under: 101, emph: null });
  });
});

describe('tipFor', () => {
  test('a country hit gives the legacy line, with the year of each figure', () => {
    expect(tipFor({ kind: 'country', id: 'SAU' }, db, { ...base, lens: 'overview' })).toBe(
      '<b>السعودية</b><span class="tip-sub">السكان 34.3 مليون (2019) · الناتج المحلي 793 مليار دولار (2019)</span><span class="tip-sub">آسيا</span><span class="tip-sub">يتوفّر ملف تعريفي</span>');
    expect(tipFor({ kind: 'country', id: 'CIV' }, db, { ...base, lang: 'en', lens: 'overview' })).toBe(
      '<b>Ivory Coast</b><span class="tip-sub">Population 25.7 M (2019) · GDP $58.5 bn (2019)</span><span class="tip-sub">Africa</span>');
  });
  test('a country hit escapes the country name', () => {
    const c = db.countries.get('SAU')!;
    const was = c.nameEn;
    c.nameEn = `<img src=x onerror="alert('x')">`;
    try {
      const html = tipFor({ kind: 'country', id: 'SAU' }, db, { ...base, lang: 'en', lens: 'religion' });
      expect(html.startsWith('<b>&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;</b>')).toBe(true);
      expect(html).not.toContain('<img');
    } finally {
      c.nameEn = was;
    }
  });
  test('an unknown hit gives no tooltip', () => {
    expect(tipFor({ kind: 'country', id: 'XXX' }, db, base)).toBe('');
  });
});

describe('eventAnchor', () => {
  test('pins every event inside one of its own countries, unless it took place at sea', () => {
    const misplaced = db.timeline.events.filter((e) => !(e as { atSea?: boolean }).atSea).filter((e) => {
      const a = eventAnchor(db, e);
      return !a || !(e.countries ?? []).some((iso) => { const c = db.countries.get(iso); return c && d3.geoContains(c.feature, a); });
    }).map((e) => e.id);
    expect(misplaced).toEqual([]);
    expect(db.timeline.events.filter((e) => (e as { atSea?: boolean }).atSea).map((e) => e.id)).toEqual(['paracels-1974']);
  });
  test('the Gaza events sit in the Gaza Strip, not in Saudi Arabia', () => {
    for (const id of ['oct-7-gaza', 'gaza-ceasefire-2025', 'gaza-ceasefire-year']) {
      expect(d3.geoContains(db.countries.get('PSE')!.feature, eventAnchor(db, db.eventById.get(id)!)!), id).toBe(true);
    }
  });
});
