import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { blocOverlaps, blocSum } from '../src/data/blocs';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { ALIGN_CLASSES, BLOC_OUT_ALPHA, HUBS_SHOWN, PICK_EMPH_T, REL_WEIGHTS, hubRadius, hubs, alignFill, alignment, MIL_BREAKS, background, milClass, milCounts, milFill, blocPair, blocTies, buildScene, compareBloc, drawnTies, filteredEdges, pairFills, tipFor, blocsBy, firstTieYear, shownBlocs, sinceYear, undatedTies } from '../src/features/map/engine/scene';
import '../src/i18n/core';
import { fmtGdp, fmtPct } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const en = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
const translatePct = (v: number) => fmtPct(v, 'en', 1);
const powers = (f: Partial<ReturnType<typeof initialState>['filters']> = {}) => {
  const s = initialState();
  return { ...s, lens: 'powers' as const, lang: 'en' as const, filters: { ...s.filters, ...f } };
};

describe('the strength of the ties drawn', () => {
  test('every tie by default; the stronger ones only at 3, 4 or 5 and up', () => {
    const n = (w: number) => db.relations.edges.filter((e) => Number(e.weight) >= w).length;
    expect(REL_WEIGHTS.map((w) => filteredEdges(db, powers({ relWeight: w })).length)).toEqual([db.relations.edges.length, n(3), n(4), n(5)]);
    expect(filteredEdges(db, powers()).length).toBe(db.relations.edges.length);
    // with the type and evidence filters
    expect(filteredEdges(db, powers({ relWeight: 4, relKinds: new Set(['assessed']) })).every((e) => e.kind === 'assessed' && Number(e.weight) >= 4)).toBe(true);
    // the map draws them, each with the two states it joins
    const sc = buildScene(db, powers({ relWeight: 4 }), pal());
    expect(sc.arcs).toHaveLength(n(4));
    const e = db.edgeById.get(sc.arcs[0]!.id)!;
    expect(sc.arcs[0]!.ends).toEqual([e.a, e.b]);
  });

  test('the card: a chip for each step with its number of ties, and how many the map shows', () => {
    atlas.set(powers());
    withDb(<Legend />);
    const chip = (w: number) => document.querySelector<HTMLButtonElement>(`#legend [data-key="relWeight"][data-val="${w}"]`)!;
    expect(chip(2).getAttribute('aria-pressed')).toBe('true');
    expect(chip(4).textContent).toContain('⁦4+⁩');
    expect(document.querySelector('#legend .lc-shown')!.textContent).toBe(en('map.pw.shown', { n: db.relations.edges.length, all: db.relations.edges.length }));
    act(() => { chip(5).click(); });
    expect(atlas.get().filters.relWeight).toBe(5);
    const n5 = db.relations.edges.filter((e) => Number(e.weight) >= 5).length;
    expect(document.querySelector('#legend .lc-shown')!.textContent).toBe(en('map.pw.shown', { n: n5, all: db.relations.edges.length }));
    expect(Number(chip(5).querySelector('.n')!.textContent)).toBe(n5);
  });
});

describe('a bloc picked keeps the map to it', () => {
  const nato = () => db.relations.blocs.find((b) => b.id === 'nato')!;

  test('the ties among its members, its ties outside it when asked for, and a selected state keeps all its own', () => {
    const m = new Set(nato().members);
    const { inner, outer } = blocTies(db.relations.edges, nato().members);
    expect(inner.length).toBeGreaterThan(0);
    expect(inner.every((e) => m.has(e.a) && m.has(e.b))).toBe(true);
    expect(outer.every((e) => m.has(e.a) !== m.has(e.b))).toBe(true);
    expect(inner.length + outer.length).toBe(db.relations.edges.filter((e) => m.has(e.a) || m.has(e.b)).length);

    const sc = buildScene(db, powers({ bloc: 'nato' }), pal());
    expect(sc.arcs.map((a) => a.id).sort()).toEqual(inner.map((e) => e.id).sort());
    expect(sc.arcs.every((a) => a.alpha === 1)).toBe(true);
    // its members brought forward, the rest dimmed
    expect([...sc.emph!].sort()).toEqual([...m].sort());
    expect(sc.emphT).toBe(PICK_EMPH_T);

    const out = buildScene(db, powers({ bloc: 'nato', relBlocOut: true }), pal());
    expect(out.arcs).toHaveLength(inner.length + outer.length);
    const faint = new Set(outer.map((e) => e.id));
    expect(out.arcs.filter((a) => faint.has(a.id)).every((a) => a.alpha === BLOC_OUT_ALPHA)).toBe(true);
    expect(out.arcs.filter((a) => !faint.has(a.id)).every((a) => a.alpha === 1)).toBe(true);

    // the weight filter still applies within the bloc
    const strong = drawnTies(db, powers({ bloc: 'nato', relWeight: 4 })).edges;
    expect(strong.every((e) => Number(e.weight) >= 4 && m.has(e.a) && m.has(e.b))).toBe(true);

    // a state selected: all its own ties, the bloc still coloured
    const tur = { ...powers({ bloc: 'nato' }), selection: { kind: 'country' as const, id: 'TUR' } };
    const own = db.relations.edges.filter((e) => e.a === 'TUR' || e.b === 'TUR');
    expect(drawnTies(db, tur)).toMatchObject({ mine: true });
    expect(buildScene(db, tur, pal()).arcs).toHaveLength(own.length);
  });

  test('the card: the member key, how many ties run within and without, and the switch for the outside ones', () => {
    const { inner, outer } = blocTies(db.relations.edges, nato().members);
    atlas.set(powers({ bloc: 'nato' }));
    withDb(<Legend />);
    const lines = () => [...document.querySelectorAll('#legend .lc-shown')].map((p) => p.textContent);
    // one line only: the bloc's (the general one would count ties the map does not draw)
    expect(lines()).toEqual([en('map.pw.blocTies', { n: inner.length, m: outer.length })]);
    const btn = () => document.querySelector<HTMLButtonElement>('#legend [data-act="blocOut"]')!;
    expect(btn().getAttribute('aria-pressed')).toBe('false');
    expect(btn().textContent).toBe(en('map.pw.blocOut'));
    act(() => { btn().click(); });
    expect(atlas.get().filters.relBlocOut).toBe(true);
    expect(btn().textContent).toBe(en('map.pw.blocIn'));
    // the bloc dropped: the general line again
    act(() => { atlas.setFilter('bloc', null); });
    expect(lines()).toEqual([en('map.pw.shown', { n: db.relations.edges.length, all: db.relations.edges.length })]);
  });
});

describe('two blocs compared', () => {
  const members = (id: string) => db.relations.blocs.find((b) => b.id === id)!.members;

  test('the states of the first only, of both and of the second only, and the ties among them all', () => {
    const { onlyA, both, onlyB } = blocPair(members('nato'), members('eu'));
    expect([onlyA.length, both.length, onlyB.length]).toEqual([9, 23, 4]);
    expect(onlyA).toContain('USA'); expect(both).toContain('FRA'); expect(onlyB).toContain('AUT');
    expect(compareBloc(powers({ bloc: 'nato', bloc2: 'eu' }))).toBe('eu');
    expect(compareBloc(powers({ bloc: 'nato', bloc2: 'nato' }))).toBeNull();
    expect(compareBloc(powers({ bloc2: 'eu' }))).toBeNull();

    const P = pal(), [ca, cb] = pairFills(P);
    const sc = buildScene(db, powers({ bloc: 'nato', bloc2: 'eu' }), P);
    expect([sc.fill.get('USA'), sc.fill.get('AUT'), sc.fill.get('FRA')]).toEqual([ca, cb, ca]);
    expect(sc.stripes.get('FRA')).toBe(cb);
    expect(sc.stripes.has('USA') || sc.stripes.has('AUT')).toBe(false);
    expect(sc.emph!.size).toBe(36);
    const { inner } = blocTies(db.relations.edges, [...sc.emph!]);
    expect(sc.arcs.map((a) => a.id).sort()).toEqual(inner.map((e) => e.id).sort());
    // two blocs with no member in common: the rivals' tie between them is drawn
    const rivals = buildScene(db, powers({ bloc: 'nato', bloc2: 'csto' }), P);
    expect(rivals.stripes.size).toBe(0);
    expect(rivals.arcs.some((a) => a.ends!.includes('USA') && a.ends!.includes('RUS'))).toBe(true);
  });

  test('the card: each other bloc with the members it shares, the three-way key and the shared states named', () => {
    atlas.set(powers({ bloc: 'nato' }));
    withDb(<Legend />);
    const chip = (id: string) => document.querySelector<HTMLButtonElement>(`#legend [data-act="bloc2"][data-val="${id}"]`)!;
    expect(chip('nato')).toBeNull();
    expect(Number(chip('eu').querySelector('.n')!.textContent)).toBe(23);
    expect(Number(chip('csto').querySelector('.n')!.textContent)).toBe(0);
    act(() => { chip('eu').click(); });
    expect(atlas.get().filters.bloc2).toBe('eu');
    expect(chip('eu').getAttribute('aria-pressed')).toBe('true');
    const rows = [...document.querySelectorAll('#legend [data-fold="map.pw.bloc"] .lc-keys li')].map((r) => [r.querySelector('.k-l')!.textContent, r.querySelector('.n')!.textContent]);
    expect(rows).toEqual([[en('map.pw.only', { name: 'NATO' }), '9'], [en('map.pw.both'), '23'], [en('map.pw.only', { name: 'European Union' }), '4']]);
    expect(document.querySelector('#legend .lc-shared')!.textContent).toMatch(/^Shared: .*and 17 more$/);
    // the bloc dropped: the comparison goes with it
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-act="bloc"][data-val="nato"]')!.click(); });
    expect(atlas.get().filters).toMatchObject({ bloc: null, bloc2: null });
    expect(chip('eu')).toBeNull();
  });
});

describe('the treaty alignment map', () => {
  test('each state from its documented memberships and defence treaties', () => {
    // a defence commitment is marked only on alliance ties the record documents
    expect(db.relations.edges.filter((e) => e.defence).every((e) => e.type === 'alliance' && e.kind === 'treaty')).toBe(true);
    const al = alignment(db), cls = (iso: string) => al.get(iso)?.cls ?? null;
    // NATO, or a defence treaty with the US; the leader itself
    expect(['USA', 'FRA', 'TUR', 'JPN', 'KOR', 'PHL', 'AUS', 'THA'].map(cls)).toEqual(Array(8).fill('us'));
    // a major non-NATO ally only: Israel's protection rests on memoranda, not a defence treaty
    expect(['ISR', 'EGY', 'SAU', 'TWN'].map(cls)).toEqual(Array(4).fill('usDesig'));
    // the CSTO, or a defence treaty with Russia or China (China's one: North Korea, 1961)
    expect(['RUS', 'CHN', 'PRK', 'BLR', 'UZB', 'ARM'].map(cls)).toEqual(Array(6).fill('ruCn'));
    expect(al.get('CHN')!.treaties).toEqual(['PRK']);
    expect(al.get('PRK')!.treaties.sort()).toEqual(['CHN', 'RUS']);
    // the SCO alone, and a major non-NATO ally that is also in the SCO
    expect(['IND', 'IRN'].map(cls)).toEqual(['sco', 'sco']);
    expect(cls('PAK')).toBe('both');
    expect(cls('MNG')).toBeNull();
    const n = (c: string) => [...al.values()].filter((a) => a.cls === c).length;
    expect(ALIGN_CLASSES.map(n)).toEqual([37, 16, 1, 2, 9]);
  });

  test('the map colours each state and draws no ties; the tooltip gives the reasons', () => {
    const P = pal(), al = alignment(db);
    const sc = buildScene(db, powers({ powersMode: 'align' }), P);
    expect(sc.arcs).toHaveLength(0);
    expect(sc.fill.size).toBe(al.size);
    expect(sc.fill.get('JPN')).toBe(alignFill(P, 'us')[0]);
    expect([sc.fill.get('PAK'), sc.stripes.get('PAK')]).toEqual(alignFill(P, 'both'));
    expect(sc.fill.has('MNG')).toBe(false);
    const tip = (iso: string) => tipFor({ kind: 'country', id: iso }, db, powers({ powersMode: 'align' }));
    expect(tip('JPN')).toContain(en('map.al.us'));
    expect(tip('JPN')).toContain(en('map.al.treaty', { name: 'United States' }));
    expect(tip('ISR')).toContain(en('map.al.usDesig'));
    expect(tip('ISR')).toContain('US major non-NATO allies');
    expect(tip('MNG')).toContain(en('map.al.none'));
  });

  test('the card: the two views, the key with its counts and the method', () => {
    atlas.set(powers());
    withDb(<Legend />);
    const chip = (m: string) => document.querySelector<HTMLButtonElement>(`#legend [data-key="powersMode"][data-val="${m}"]`)!;
    expect(chip('network').getAttribute('aria-pressed')).toBe('true');
    act(() => { chip('align').click(); });
    expect(atlas.get().filters.powersMode).toBe('align');
    // the network's own controls give way to the key
    expect(document.querySelector('#legend [data-act="bloc"]')).toBeNull();
    // the lens's own key (the lens layers' keys follow it in the card)
    const rows = [...document.querySelectorAll('#legend .lc-keys li')].filter((r) => !r.closest('.lc-layers')).map((r) => [r.querySelector('.k-l')!.textContent, r.querySelector('.n')?.textContent ?? null]);
    expect(rows).toEqual([...ALIGN_CLASSES.map((c, i) => [en('map.al.' + c), String([37, 16, 1, 2, 9][i])]), [en('map.al.noneKey'), null]]);
    act(() => { document.querySelector<HTMLButtonElement>('#legend .lc-more')!.click(); });
    const note = document.querySelector('#legend .lc-note')!.textContent!;
    expect(note).toContain(en('map.al.method'));
    expect(note).toMatch(/defence treaty with it \(.*Japan.*\)/);
    expect(note).toMatch(/defence treaty with either \(.*North Korea.*\)/);
  });
});

describe('the direction of a tie', () => {
  const edge = (a: string, b: string, type: string) => db.relations.edges.find((e) => e.a === a && e.b === b && e.type === type)!;

  test('marked only where the record documents arms, troops, bases or backing going one way', () => {
    const flows = db.relations.edges.filter((e) => e.flow);
    expect(flows).toHaveLength(74);
    expect(flows.every((e) => ['military', 'influence', 'proxy'].includes(e.type))).toBe(true);
    // a supplier, a base abroad, a backer
    expect([edge('USA', 'TWN', 'military').flow, edge('CHN', 'DJI', 'military').flow, edge('IRN', 'YEM', 'proxy').flow]).toEqual([true, true, true]);
    // partnerships between peers, alliances and rivalries carry none
    expect([edge('RUS', 'CHN', 'military').flow, edge('USA', 'IND', 'military').flow, edge('USA', 'JPN', 'alliance').flow]).toEqual([undefined, undefined, undefined]);
    // influence the text describes as mutual pressure or a shared border carries none
    expect([edge('IND', 'LKA', 'influence').flow, edge('COL', 'VEN', 'influence').flow]).toEqual([undefined, undefined]);
  });

  test('the map draws an arrowhead on those ties, the tooltip writes them with an arrow, and the card keys it', () => {
    const sc = buildScene(db, powers(), pal());
    for (const a of sc.arcs) expect(a.arrow).toBe(!!db.edgeById.get(a.id)!.flow);
    // the arrow runs from the arc's start to its end: the backer first
    const iy = sc.arcs.find((a) => a.id === edge('IRN', 'YEM', 'proxy').id)!;
    expect(iy.ends).toEqual(['IRN', 'YEM']);
    const tip = (e: { id: string }) => tipFor({ kind: 'edge', id: e.id }, db, powers());
    expect(tip(edge('IRN', 'YEM', 'proxy'))).toContain(en('map.tip.flow', { a: 'Iran', b: 'Yemen' }));
    expect(tip(edge('RUS', 'IRN', 'military'))).toContain(en('map.tip.pair', { a: 'Russia', b: 'Iran' }));
    atlas.set(powers());
    withDb(<Legend />);
    expect([...document.querySelectorAll('#legend .lc-keys .k-l')].map((x) => x.textContent)).toContain(en('map.pw.arrow'));
    expect(document.querySelector('#legend .glyph-arrow')).not.toBeNull();
  });
});

describe('the most connected states', () => {
  test('ranked by the ties drawn, each split by type; the list holds still while one of its states is open', () => {
    const all = hubs(db, powers());
    expect(all.slice(0, 5).map((h) => [h.iso, h.n])).toEqual([['USA', 51], ['RUS', 36], ['CHN', 29], ['FRA', 18], ['TUR', 17]]);
    for (const h of all) expect([...h.byType.values()].reduce((a, b) => a + b, 0)).toBe(h.n);
    // every tie counts at both its ends
    expect(all.reduce((a, h) => a + h.n, 0)).toBe(2 * db.relations.edges.length);
    // the filters apply: the strongest ties only, or one type
    const strong = hubs(db, powers({ relWeight: 5 }));
    expect(strong[0]!.n).toBeLessThan(51);
    expect(strong.reduce((a, h) => a + h.n, 0)).toBe(2 * db.relations.edges.filter((e) => Number(e.weight) >= 5).length);
    expect(hubs(db, powers({ relTypes: new Set(['rivalry']) })).every((h) => h.byType.size === 1 && h.byType.has('rivalry'))).toBe(true);
    // a state selected draws its ties alone, but the ranking stays
    const open = { ...powers(), selection: { kind: 'country' as const, id: 'TUR' } };
    expect(hubs(db, open).map((h) => [h.iso, h.n])).toEqual(all.map((h) => [h.iso, h.n]));
    // within a bloc picked: the ties among its members
    const nato = new Set(db.relations.blocs.find((b) => b.id === 'nato')!.members);
    expect(hubs(db, powers({ bloc: 'nato' })).every((h) => nato.has(h.iso))).toBe(true);
    // the node on the map grows with the number, its area in step with it
    expect(hubRadius(1)).toBeLessThan(hubRadius(16));
    expect(hubRadius(16)).toBeLessThan(hubRadius(51));
    expect((hubRadius(51) - 2) ** 2 / (hubRadius(1) - 2) ** 2).toBeCloseTo(51, 5);
  });

  test('the card lists them with a bar by type; a row shows that state\'s ties alone; the tooltip names the types', () => {
    atlas.set(powers());
    withDb(<Legend />);
    const rows = () => [...document.querySelectorAll<HTMLButtonElement>('#legend .lc-hubs .lc-hub')];
    expect(rows()).toHaveLength(HUBS_SHOWN);
    expect(rows().slice(0, 3).map((r) => [r.dataset.country, r.querySelector('.lc-hub-v')!.textContent])).toEqual([['USA', '51'], ['RUS', '36'], ['CHN', '29']]);
    const usa = hubs(db, powers())[0]!;
    const bar = rows()[0]!.querySelector('.lc-hub-bar')!;
    // one segment per type the state has, in the types' fixed order, sized by its number
    const order = db.relations.edgeTypes.map((ty) => ty.id).filter((id) => usa.byType.has(id));
    expect([...bar.querySelectorAll('i')].map((i) => [i.dataset.type, Number(i.style.flexGrow)])).toEqual(order.map((id) => [id, usa.byType.get(id)]));
    expect(bar.getAttribute('aria-label')).toContain(`Military partnership ${usa.byType.get('military')}`);
    // the longest bar is the first; the others in proportion
    expect((rows()[0]!.querySelector('.lc-hub-bar') as HTMLElement).style.inlineSize).toBe('100%');
    act(() => { rows()[4]!.click(); });
    expect(atlas.get().selection).toEqual({ kind: 'country', id: 'TUR' });
    expect(rows()[4]!.getAttribute('aria-pressed')).toBe('true');
    act(() => { rows()[4]!.click(); });
    expect(atlas.get().selection).toBeNull();

    const tip = tipFor({ kind: 'country', id: 'USA' }, db, powers());
    expect(tip).toContain(`51 tracked relations: Military partnership ${usa.byType.get('military')}`);
  });
});

describe('the bloc file', () => {
  const bloc = (id: string) => db.relations.blocs.find((b) => b.id === id)!;

  test('the members\' figures added up, with their share of the atlas\'s world total', () => {
    const gcc = bloc('gcc');
    const pop = blocSum(db, gcc.members, 'pop');
    expect(pop.n).toBe(6);
    expect(pop.v).toBe(gcc.members.reduce((a, iso) => a + db.countries.get(iso)!.stats.pop!.v, 0));
    const world = [...db.countries.values()].reduce((a, c) => a + (c.stats.pop?.v ?? 0), 0);
    expect(pop.share).toBeCloseTo((100 * pop.v) / world, 8);
    expect(pop.years![0]).toBeLessThanOrEqual(pop.years![1]);
    // no member with a figure: nothing to show
    expect(blocSum(db, ['XXX'], 'gdp')).toMatchObject({ v: 0, n: 0, years: null, share: null });
    // every member of every bloc is a state the atlas has
    for (const b of db.relations.blocs) expect(blocSum(db, b.members, 'pop').n).toBe(b.members.length);
  });

  test('the blocs it shares members with, the most shared first', () => {
    const o = blocOverlaps(db, bloc('nato'));
    expect(o.map((x) => [x.bloc.id, x.shared.length])).toEqual([['eu', 23], ['five-eyes', 3], ['turkic', 2], ['aukus', 2], ['oic', 2], ['mecca', 1], ['quad', 1]]);
    expect(o[2]!.shared.sort()).toEqual(['HUN', 'TUR']);
    expect(blocOverlaps(db, bloc('aes')).map((x) => [x.bloc.id, x.shared.length])).toEqual([['au', 3], ['oic', 3]]);
    // a state in no bloc shares none
    expect(blocOverlaps(db, { ...bloc('aes'), members: ['CHE'] })).toEqual([]);
  });

  test('the wider blocs: member counts as sourced, and a grouping with no founding treaty says so', () => {
    const n = (id: string) => bloc(id).members.length;
    expect(['asean', 'au', 'opec-plus', 'quad', 'aukus', 'five-eyes', 'ecowas', 'eaeu', 'oic'].map(n)).toEqual([11, 55, 22, 4, 3, 5, 12, 5, 57]);
    // those that left are not listed: the Sahel three in ECOWAS, the Emirates in OPEC+
    expect(bloc('ecowas').members.filter((m) => bloc('aes').members.includes(m))).toEqual([]);
    expect(bloc('opec-plus').members).not.toContain('ARE');
    for (const b of db.relations.blocs.slice(11)) expect(b).toMatchObject({ lastChecked: '2026-12-08', verified: true });
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('bloc', 'quad', { fly: false }); });
    expect(document.getElementById('dossier')!.textContent).toContain(en('dz.b.forum'));
    expect(db.relations.blocs.filter((b) => (b as { kind?: string }).kind === 'forum').map((b) => b.id)).toEqual(['brics', 'mnna', 'opec-plus', 'quad', 'aukus']);
    act(() => { atlas.select('bloc', 'asean', { fly: false }); });
    expect(document.getElementById('dossier')!.textContent).toContain(en('dz.b.treaty'));
  });

  test('the file shows the sums, the overlaps as links to the other blocs, and the ties among members by name', () => {
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('bloc', 'nato', { fly: false }); });
    const dz = document.getElementById('dossier')!;
    const facts = [...dz.querySelectorAll('.dz-fact dt')].map((x) => x.textContent);
    expect(facts).toEqual(expect.arrayContaining([en('dz.b.pop'), en('dz.b.gdp')]));
    const share = blocSum(db, bloc('nato').members, 'pop').share!;
    expect([...dz.querySelectorAll('.dz-b-share')].map((x) => x.textContent)).toContain(en('dz.b.popShare', { p: translatePct(share) }));
    const rows = [...dz.querySelectorAll<HTMLButtonElement>('#dz-a-overlap .dz-row')];
    expect(rows.map((r) => r.dataset.selId)).toEqual(['eu', 'five-eyes', 'turkic', 'aukus', 'oic', 'mecca', 'quad']);
    expect(rows[0]!.textContent).toContain(en('dz.b.sharedN', { n: 23, m: 27 }));
    expect(rows[0]!.textContent).toContain(en('dz.b.sharedMore', { n: 18 }));
    const m = new Set(bloc('nato').members);
    const inner = db.relations.edges.filter((e) => m.has(e.a) && m.has(e.b));
    const ties = [...dz.querySelectorAll('#dz-a-inner .dz-rel')];
    expect(ties).toHaveLength(inner.length);
    // strongest first, each with its two states, its type and its text
    const first = [...inner].sort((x, y) => Number(y.weight) - Number(x.weight))[0]!;
    expect(ties[0]!.textContent).toContain(first.en as string);
    expect(ties[0]!.querySelector('.dz-b-ty')!.textContent).toBe(db.relations.edgeTypeById.get(first.type)!.en);
    // a small bloc inside two wide ones: all three members shared with each
    act(() => { atlas.select('bloc', 'aes', { fly: false }); });
    expect([...dz.querySelectorAll<HTMLButtonElement>('#dz-a-overlap .dz-row')].map((r) => r.dataset.selId)).toEqual(['au', 'oic']);
  });
});

describe('the network as of a year', () => {
  const at = (year: number, f: Parameters<typeof powers>[0] = {}) => ({ ...powers(f), year, yearFilter: true });
  const dated = () => db.relations.edges.filter((e) => sinceYear(e) != null);

  test('a start year from a year, a month or a full date; none when the record gives none', () => {
    expect([sinceYear({ since: '1958' }), sinceYear({ since: '2013-11' }), sinceYear({ since: '2024-06-19' }), sinceYear({})]).toEqual([1958, 2013, 2024, null]);
    expect(dated().length + undatedTies(db, powers())).toBe(db.relations.edges.length);
    expect(undatedTies(db, powers())).toBe(10);
    // colonial rule on record began long before; play starts where the atlas's timeline does
    expect(firstTieYear(db)).toBe(1900);
  });

  test('with the timeline on, only the ties that had begun by its year; the undated are left out', () => {
    // off: every tie, dated or not
    expect(filteredEdges(db, { ...powers(), year: 1995 })).toHaveLength(db.relations.edges.length);
    for (const y of [1945, 1970, 1995, 2020, 2026]) {
      const got = filteredEdges(db, at(y));
      // in force that year: begun by then and, for a tie that ended, not yet ended
      expect(got).toHaveLength(db.relations.allEdges.filter((e) => sinceYear(e) != null && sinceYear(e)! <= y && (!e.validTo || Number(e.validTo.slice(0, 4)) >= y)).length);
      expect(got.every((e) => sinceYear(e)! <= y)).toBe(true);
    }
    expect(filteredEdges(db, at(2026))).toHaveLength(dated().length);
    // 1980: the Soviet war in Afghanistan is on the map, today's ties that began later are not
    expect(filteredEdges(db, at(1980)).some((e) => e.a === 'RUS' && e.b === 'AFG' && e.validTo === '1989')).toBe(true);
    expect(filteredEdges(db, at(1980)).every((e) => sinceYear(e)! <= 1980 && (!e.validTo || Number(e.validTo.slice(0, 4)) >= 1980))).toBe(true);
    // the other filters still apply
    expect(filteredEdges(db, at(2026, { relWeight: 5 })).every((e) => Number(e.weight) >= 5)).toBe(true);
    // the map, the count of ties drawn and the most connected states follow it
    expect(buildScene(db, at(1995), pal()).arcs).toHaveLength(filteredEdges(db, at(1995)).length);
    expect(hubs(db, at(1995)).reduce((a, h) => a + h.n, 0)).toBe(2 * filteredEdges(db, at(1995)).length);
  });

  test('a bloc is offered and drawn only once founded; its members are those of today', () => {
    expect(blocsBy(db, powers()).length).toBe(db.relations.blocs.length);
    expect(blocsBy(db, at(1995)).map((b) => b.id).sort()).toEqual(['arab-league', 'asean', 'csto', 'ecowas', 'eu', 'five-eyes', 'gcc', 'mnna', 'nato', 'oic']);
    // an ended pact is offered only in its own years
    expect(blocsBy(db, at(1944)).map((b) => b.id)).toEqual(['tripartite-pact']);
    expect(blocsBy(db, at(1970)).map((b) => b.id)).toContain('warsaw-pact');
    expect(blocsBy(db, at(1900))).toEqual([]);
    // the Alliance of Sahel States (2023) picked, the year before it
    expect(shownBlocs(db, at(2022, { bloc: 'aes' }))).toEqual([undefined, undefined]);
    expect(buildScene(db, at(2022, { bloc: 'aes' }), pal()).fill.size).toBe(0);
    expect(shownBlocs(db, at(2023, { bloc: 'aes' }))[0]!.id).toBe('aes');
    // a comparison needs both founded: NATO (1949) with the SCO (2001)
    expect(shownBlocs(db, at(1995, { bloc: 'nato', bloc2: 'sco' })).map((b) => b?.id)).toEqual(['nato', undefined]);
    expect(buildScene(db, at(1995, { bloc: 'nato' }), pal()).fill.size).toBe(32);
  });

  test('the card: play from the first dated tie; on, what the map shows and what it leaves out', () => {
    atlas.set(powers());
    withDb(<Legend />);
    const play = document.querySelector<HTMLButtonElement>('#legend .tl-play')!;
    expect(play.textContent).toBe(en('map.pw.tl.play', { y: 1900 }));
    act(() => { play.click(); });
    expect(atlas.get()).toMatchObject({ yearFilter: true, year: 1900, playing: true });
    act(() => { atlas.set({ playing: false, year: 1995 }); });
    const notes = () => [...document.querySelectorAll('#legend .lc-note')].map((x) => x.textContent!);
    expect(notes()[0]).toBe([en('map.pw.tl.on', { y: 1995 }), en('map.pw.tl.undated', { n: 10 }), en('map.pw.tl.caveat')].join(' '));
    expect(document.querySelectorAll('#legend [data-act="bloc"]')).toHaveLength(10);
    expect(notes()).toContain(en('map.pw.tl.later', { n: 10, y: 1995 }));
    expect(document.querySelector('#legend .lc-shown')!.textContent).toBe(en('map.pw.shown', { n: filteredEdges(db, at(1995)).length, all: db.relations.allEdges.length }));
    // a bloc picked: its members are those of today, and the card says so
    act(() => { document.querySelector<HTMLButtonElement>('#legend [data-act="bloc"][data-val="nato"]')!.click(); });
    expect(notes()).toContain(en('map.pw.tl.members'));
    // the alignment view does not follow the year, and says so
    act(() => { atlas.setFilter('powersMode', 'align'); });
    expect(notes()).toContain(en('map.al.today'));
    act(() => { atlas.set({ yearFilter: false }); });
    expect(notes()).not.toContain(en('map.al.today'));
  });

  test('a tie\'s tooltip gives its start', () => {
    const e = db.relations.edges.find((x) => x.a === 'USA' && x.b === 'JPN')!;
    expect(tipFor({ kind: 'edge', id: e.id }, db, powers())).toContain('Since ');
    const u = db.relations.edges.find((x) => sinceYear(x) == null)!;
    expect(tipFor({ kind: 'edge', id: u.id }, db, powers())).not.toContain('Since ');
  });
});

describe('military spending', () => {
  const spend = (m: 'usd' | 'gdp' = 'usd') => powers({ powersMode: 'spend', milMeasure: m });

  test('each state with a published figure is filled by its class; no ties are drawn', () => {
    const P = pal(), sc = buildScene(db, spend(), P);
    const have = [...db.countries.values()].filter((c) => c.military);
    expect(have.length).toBe(155);
    expect(sc.fill.size).toBe(have.length);
    expect(sc.arcs).toEqual([]);
    expect(sc.fill.get('USA')).toBe(milFill(P, MIL_BREAKS.usd.length, 'usd'));
    expect(sc.fill.has('PRK')).toBe(false);
    // classes: lower bounds, the first below the first break
    expect([0, 1e9 - 1, 1e9, 60e9, 100e9].map((v) => milClass(v, 'usd'))).toEqual([0, 0, 1, 4, 5]);
    expect([0.5, 1, 2.9, 5, 40].map((v) => milClass(v, 'gdp'))).toEqual([0, 1, 2, 4, 4]);
    expect(milCounts(db, 'usd').reduce((a, n) => a + n, 0)).toBe(have.length);
    // the other measure fills from the share of GDP
    const ukr = db.countries.get('UKR')!;
    expect(buildScene(db, spend('gdp'), P).fill.get('UKR')).toBe(milFill(P, milClass(ukr.military!.gdp!, 'gdp'), 'gdp'));
    // no state is above the world total, and the source is named
    expect(have.every((c) => c.military!.usd < db.military.world.usd && c.military!.y >= 2021)).toBe(true);
    expect(db.military.url).toMatch(/^https:\/\/ourworldindata\.org\//);
  });

  test('the tooltip gives the figure, its year and the share of GDP; a state without one says so', () => {
    const usa = db.countries.get('USA')!.military!;
    const tip = tipFor({ kind: 'country', id: 'USA' }, db, spend());
    expect(tip).toContain(en('map.ml.tip', { v: fmtGdp(usa.usd / 1e6, 'en'), y: usa.y }));
    expect(tip).toContain(en('map.ml.tipGdp', { p: fmtPct(usa.gdp!, 'en', 1) }));
    expect(tipFor({ kind: 'country', id: 'PRK' }, db, spend())).toContain(en('map.ml.none'));
  });

  test('the card: the measure, the classes with their counts, and the highest spenders', () => {
    atlas.set(spend());
    withDb(<Legend />);
    // the lens's own card (the lens layers' keys follow it)
    const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
    expect(q('[data-key="powersMode"]').map((x) => x.dataset.val)).toEqual(['network', 'align', 'spend']);
    expect(q('.lc-keys li')).toHaveLength(MIL_BREAKS.usd.length + 2);
    expect(q('.lc-hub').map((x) => x.dataset.country).slice(0, 3)).toEqual(['USA', 'CHN', 'RUS']);
    expect(q('[data-act="bloc"]')).toEqual([]);
    act(() => { q('[data-key="milMeasure"][data-val="gdp"]')[0]!.click(); });
    expect(atlas.get().filters.milMeasure).toBe('gdp');
    expect(q('.lc-keys li')).toHaveLength(MIL_BREAKS.gdp.length + 2);
    expect(q('.lc-hub')[0]!.dataset.country).toBe('UKR');
    expect(q('a.lc-link')[0]!.getAttribute('href')).toBe(db.military.urlGdp);
  });

  test('the bloc file adds up its members\' spending', () => {
    atlas.set({ lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('bloc', 'nato', { fly: false }); });
    const dz = document.getElementById('dossier')!;
    expect([...dz.querySelectorAll('.dz-fact dt')].map((x) => x.textContent)).toContain(en('dz.b.mil'));
    const sum = db.relations.blocById.get('nato')!.members.reduce((a, iso) => a + (db.countries.get(iso)!.military?.usd ?? 0), 0);
    expect(dz.textContent).toContain(en('dz.b.milShare', { p: translatePct((100 * sum) / db.military.world.usd) }));
  });
});

describe('small things', () => {
  test('a tie between two states with a background note opens with its first sentence', () => {
    const e = db.relations.edges.find((x) => (x.a === 'USA' && x.b === 'IRN') || (x.a === 'IRN' && x.b === 'USA'))!;
    const note = (db.bilateralFor('USA', 'IRN') as { en: string }).en;
    const bg = background(db, 'USA', 'IRN', 'en');
    expect(bg).toBe(en('map.tip.background', { text: note.slice(0, note.indexOf('. ') + 1) }));
    expect(tipFor({ kind: 'edge', id: e.id }, db, powers())).toContain(bg);
    expect(background(db, 'FRA', 'DEU', 'en')).toBe('');
  });

  test('on a phone, the closed sheet keeps a small key for each view', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width: 760px'), media: q, addEventListener() {}, removeEventListener() {} }));
    try {
      atlas.set(powers());
      const { unmount } = withDb(<Legend />);
      const card = document.getElementById('legend')!;
      expect(card).toHaveClass('collapsed');
      expect(card.querySelectorAll('.lc-mini-items > span')).toHaveLength(3);
      act(() => { atlas.setFilter('powersMode', 'align'); });
      expect([...card.querySelectorAll('.lc-mini-ends > span')].map((x) => x.textContent)).toEqual([en('map.al.usShort'), en('map.al.rcShort')]);
      act(() => { atlas.setFilter('powersMode', 'spend'); });
      expect(card.querySelectorAll('.lc-mini-strip i')).toHaveLength(MIL_BREAKS.usd.length + 1);
      unmount();
    } finally { vi.unstubAllGlobals(); }
  });
});
