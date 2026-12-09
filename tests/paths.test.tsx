// The path explorer and the ego network: the pure search (src/data/paths.ts), the two small graph models, and the
// network view that shows them.

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { hashToken, parseHash } from '../src/app/hash';
import { atlas, initialState, type AtlasState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { validIn } from '../src/data/entities';
import { PATH_MAX_PATHS, PATH_MAX_STEPS, egoOf, findPaths, isSourced, linkPool, type PathLink } from '../src/data/paths';
import type { Clock } from '../src/data/time';
import type { DB } from '../src/data/types';
import { ViewPanel } from '../src/features/views';
import { egoModel, pathModel } from '../src/features/views/networkGraph';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { cleanup(); atlas.reset(); });

const OFF: Clock = { on: false, year: 0 };
const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const ar = (key: string, vars?: Record<string, string | number>) => translate('ar', key, vars);

/** A made-up link for the search's own logic. These never touch the atlas's data. */
let seq = 0;
const lk = (a: string, b: string, o: Partial<PathLink> = {}): PathLink => ({
  id: `x-${seq++}`, source: 'link', a: `actor:${a}`, b: `actor:${b}`, directed: true, kind: 'treaty', type: 'backs', weight: null, confidence: null,
  contested: false, sources: ['https://example.org/source'], evidence: [], ar: '', en: '', ...o,
});
const R = (id: string) => `actor:${id}`;
const names = (r: ReturnType<typeof findPaths>) => r.paths.map((p) => p.nodes.map((n) => n.slice(6)).join('>'));

describe('findPaths', () => {
  test('returns the shortest path, not a longer one', () => {
    const r = findPaths([lk('a', 'b'), lk('b', 'c'), lk('c', 'd'), lk('a', 'x'), lk('x', 'd')], R('a'), R('d'));
    expect(r.status).toBe('found');
    expect(r.steps).toBe(2);
    expect(names(r)).toEqual(['a>x>d']);
    expect(r.total).toBe(1);
  });

  test('walks a link in either direction: a path is a connection, not a flow', () => {
    const r = findPaths([lk('b', 'a'), lk('b', 'c')], R('a'), R('c'));
    expect(names(r)).toEqual(['a>b>c']);
    expect(r.paths[0]!.hops.map((h) => [h.from, h.to])).toEqual([[R('a'), R('b')], [R('b'), R('c')]]);
  });

  test('returns every path of the same shortest length, documented steps first', () => {
    const links = [lk('a', 'm'), lk('m', 'z'), lk('a', 'k', { kind: 'assessed' }), lk('k', 'z'), lk('a', 'b'), lk('b', 'z')];
    const r = findPaths(links, R('a'), R('z'));
    expect(r.total).toBe(3);
    expect(names(r)).toEqual(['a>b>z', 'a>m>z', 'a>k>z']);
    expect(r.paths.map((p) => p.assessedHops)).toEqual([0, 0, 1]);
  });

  test('a step keeps every link between its two ends, each with its kind, type, strength, confidence and sources', () => {
    const tie = lk('a', 'b', { source: 'tie', directed: false, kind: 'assessed', type: 'rivalry', weight: 4, confidence: 'medium', sources: ['https://example.org/t'] });
    const link = lk('b', 'a', { kind: 'treaty', type: 'hosts', sources: ['https://example.org/k'] });
    const hop = findPaths([tie, link], R('a'), R('b')).paths[0]!.hops[0]!;
    expect(hop.links).toEqual([tie, link]);
    expect(hop.links.map((l) => [l.kind, l.type, l.weight, l.confidence, l.sources])).toEqual([
      ['assessed', 'rivalry', 4, 'medium', ['https://example.org/t']], ['treaty', 'hosts', null, null, ['https://example.org/k']],
    ]);
    // one documented link is enough for the step not to rest on assessment alone
    expect(findPaths([tie, link], R('a'), R('b')).paths[0]!.assessedHops).toBe(0);
    expect(findPaths([tie], R('a'), R('b')).paths[0]!.assessedHops).toBe(1);
  });

  test('says plainly when no path exists, and which end no link names', () => {
    const links = [lk('a', 'b'), lk('c', 'd')];
    const apart = findPaths(links, R('a'), R('d'));
    expect([apart.status, apart.paths, apart.total, apart.isolated]).toEqual(['none', [], 0, []]);
    const alone = findPaths(links, R('a'), R('nobody'));
    expect([alone.status, alone.isolated]).toEqual(['none', [R('nobody')]]);
    expect(findPaths(links, R('a'), R('a')).status).toBe('same');
  });

  test('refuses a link with no source, even when it is the only way through', () => {
    const bare = lk('b', 'c', { sources: [], evidence: [] });
    expect(isSourced(bare)).toBe(false);
    const r = findPaths([lk('a', 'b'), bare], R('a'), R('c'));
    expect(r.status).toBe('none');
    expect(r.refused).toBe(1);
    // the same link with a source is walked; a source given as evidence counts, an empty string does not
    expect(findPaths([lk('a', 'b'), { ...bare, sources: ['https://example.org/s'] }], R('a'), R('c')).status).toBe('found');
    expect(findPaths([lk('a', 'b'), { ...bare, evidence: [{ url: 'https://example.org/e', publisher: 'p', published: null, class: 'news' }] }], R('a'), R('c')).status).toBe('found');
    expect(findPaths([lk('a', 'b'), { ...bare, sources: [''] }], R('a'), R('c')).status).toBe('none');
    // and a longer sourced way round is preferred to the unsourced shortcut
    const round = findPaths([lk('a', 'c', { sources: [] }), lk('a', 'b'), lk('b', 'c')], R('a'), R('c'));
    expect([round.steps, names(round), round.refused]).toEqual([2, ['a>b>c'], 1]);
  });

  test('caps the length of a path, and says the ends are connected further apart', () => {
    const chain = ['a', 'b', 'c', 'd', 'e', 'f'].slice(1).map((n, i) => lk(['a', 'b', 'c', 'd', 'e', 'f'][i]!, n));
    expect(PATH_MAX_STEPS).toBe(4);
    const at = findPaths(chain, R('a'), R('e'));
    expect([at.status, at.steps, at.maxSteps]).toEqual(['found', 4, 4]);
    const over = findPaths(chain, R('a'), R('f'));
    expect([over.status, over.steps, over.paths]).toEqual(['far', 5, []]);
    expect(findPaths(chain, R('a'), R('c'), { maxSteps: 1 }).status).toBe('far');
  });

  test('caps the number of paths returned and still counts them all', () => {
    const mids = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'];
    const links = mids.flatMap((m) => [lk('a', m), lk(m, 'z')]);
    const r = findPaths(links, R('a'), R('z'));
    expect(PATH_MAX_PATHS).toBe(5);
    expect([r.paths.length, r.total, r.maxPaths, r.unranked]).toEqual([5, 7, 5, false]);
    expect(names(r)).toEqual(mids.slice(0, 5).map((m) => `a>${m}>z`));
    expect(findPaths(links, R('a'), R('z'), { maxPaths: 2 }).paths).toHaveLength(2);
  });

  test('walks only the kinds asked for', () => {
    const links = [lk('a', 'b', { kind: 'assessed' }), lk('b', 'c'), lk('a', 'x'), lk('x', 'y'), lk('y', 'c')];
    expect(findPaths(links, R('a'), R('c')).steps).toBe(2);
    const doc = findPaths(links, R('a'), R('c'), { kinds: new Set(['treaty']) });
    expect([doc.steps, names(doc)]).toEqual([3, ['a>x>y>c']]);
    expect(findPaths(links, R('a'), R('b'), { kinds: new Set(['assessed']) }).steps).toBe(1);
  });
});

describe('the pool of links, on the atlas’s own data', () => {
  test('today: every current tie and every actor link that has not ended, each one sourced', () => {
    const pool = linkPool(db, OFF);
    const live = db.graph.links.filter((l) => !l.validTo);
    expect(pool.links).toHaveLength(db.relations.edges.length + live.length);
    expect(pool.ended).toBe(db.relations.pastEdges.length + db.graph.links.length - live.length);
    expect(pool.links.every(isSourced)).toBe(true);
    expect(new Set(pool.links.map((l) => l.id)).size).toBe(pool.links.length);
    expect(pool.links.every((l) => /^[tk]-[\w]+$/.test(l.id))).toBe(true);
    // a tie keeps its strength and confidence; an actor link has neither, and none is made up
    const tie = pool.links.find((l) => l.source === 'tie')!, link = pool.links.find((l) => l.source === 'link')!;
    const e = db.edgeById.get(tie.id.slice(2))!;
    expect([tie.a, tie.b, tie.weight, tie.confidence, tie.kind, tie.type]).toEqual([`state:${e.a}`, `state:${e.b}`, e.weight, e.confidence, e.kind, e.type]);
    expect([link.weight, link.confidence, link.directed]).toEqual([null, null, true]);
  });

  test('with the year on: only what was in force that year, ended links included, undated ones counted', () => {
    const at: Clock = { on: true, year: 1980 };
    const pool = linkPool(db, at);
    const ties = db.relations.allEdges.filter((e) => validIn(e, 1980)), links = db.graph.links.filter((l) => validIn(l, 1980));
    expect(pool.links).toHaveLength(ties.length + links.length);
    expect(pool.links.every((l) => validIn(l, 1980))).toBe(true);
    expect(pool.links.some((l) => !!l.validTo)).toBe(true);
    const all = db.relations.allEdges.length + db.graph.links.length;
    expect(pool.undated + pool.outside).toBe(all - pool.links.length);
    expect(pool.undated).toBeGreaterThan(0);
  });

  test('the year changes the answer: a tie that ended is walked in its years and not today', () => {
    const past = db.relations.pastEdges.find((e) => e.since && e.validTo && !db.edgesBetween(e.a, e.b).length)!;
    const y = Number(past.since!.slice(0, 4));
    const a = `state:${past.a}`, b = `state:${past.b}`;
    const then = findPaths(linkPool(db, { on: true, year: y }).links, a, b);
    expect([then.status, then.steps]).toEqual(['found', 1]);
    expect(then.paths[0]!.hops[0]!.links.map((l) => l.id)).toContain(`t-${past.id}`);
    const now = findPaths(linkPool(db, OFF).links, a, b);
    expect(now.status === 'found' && now.steps === 1).toBe(false);
  });

  test('every step of a real path is a recorded, sourced link between its two ends', () => {
    const r = findPaths(linkPool(db, OFF).links, 'state:SAU', 'actor:hezbollah');
    expect(r.status).toBe('found');
    expect(r.paths.length).toBeLessThanOrEqual(PATH_MAX_PATHS);
    for (const p of r.paths) {
      expect(p.hops).toHaveLength(r.steps);
      for (const h of p.hops) {
        expect(h.links.length).toBeGreaterThan(0);
        for (const l of h.links) {
          expect([l.a, l.b].sort()).toEqual([h.from, h.to].sort());
          expect(isSourced(l)).toBe(true);
          expect(['treaty', 'assessed']).toContain(l.kind);
        }
      }
    }
  });
});

describe('the ego network model', () => {
  test('an entity and its neighbours: every link that names it, grouped by the other end', () => {
    const pool = linkPool(db, OFF).links;
    const ego = egoOf(pool, 'state:IRN');
    const mine = pool.filter((l) => l.a === 'state:IRN' || l.b === 'state:IRN');
    expect(ego.links).toEqual(mine);
    expect(ego.neighbours.map((n) => n.ref).sort()).toEqual([...new Set(mine.map((l) => (l.a === 'state:IRN' ? l.b : l.a)))].sort());
    expect(ego.neighbours.flatMap((n) => n.links)).toHaveLength(mine.length);
    expect(ego.links.filter((l) => l.source === 'tie')).toHaveLength(db.countries.get('IRN')!.edges.length);
    // actor links are in it: a state's ego reaches non-state actors, which the whole network never shows
    expect(ego.neighbours.some((n) => n.ref.startsWith('actor:'))).toBe(true);
  });

  test('an actor has an ego network though it is in no state tie', () => {
    const ego = egoOf(linkPool(db, OFF).links, 'actor:hezbollah');
    expect(ego.links.length).toBeGreaterThan(0);
    expect(ego.links.every((l) => l.source === 'link')).toBe(true);
    expect(ego.links).toHaveLength(db.graph.linksFor('actor:hezbollah').filter((l) => !l.validTo).length);
  });

  test('an unsourced link is left out and counted; an entity no link names stands alone', () => {
    const ego = egoOf([lk('a', 'b'), lk('c', 'a', { sources: [] }), lk('b', 'c')], R('a'));
    expect([ego.neighbours.map((n) => n.ref), ego.links.length, ego.refused]).toEqual([[R('b')], 1, 1]);
    expect(egoOf([lk('a', 'b')], R('z'))).toMatchObject({ neighbours: [], links: [], refused: 0 });
  });

  test('the drawn model: the entity in the middle, one node per neighbour, one edge per link', () => {
    const ego = egoOf(linkPool(db, OFF).links, 'state:USA');
    const M = egoModel(ego);
    expect(M.nodes).toHaveLength(ego.neighbours.length + 1);
    expect(M.nodes[0]).toMatchObject({ id: 'state:USA', p: { x: 0, y: 0 }, rank: 0 });
    expect(M.edges.map((e) => e.id).sort()).toEqual(ego.links.map((l) => l.id).sort());
    // an actor is a square and its links have no strength; a state is a circle and its ties keep theirs
    expect(M.nodes.filter((n) => n.sq).map((n) => n.id).every((id) => !id.startsWith('state:'))).toBe(true);
    expect(M.nodes.some((n) => n.sq)).toBe(true);
    for (const e of M.edges) expect(!!e.unweighted).toBe(e.pl!.weight == null);
    // two links between the same pair are drawn side by side, not on top of each other
    const pair = ego.neighbours.find((n) => n.links.length > 1)!;
    const offs = M.edges.filter((e) => pair.links.includes(e.pl!)).map((e) => Math.abs(e.off!));
    expect(new Set(pair.links.map((l) => M.edgeById.get(l.id)!.off! * (l.a < l.b ? 1 : -1))).size).toBe(pair.links.length);
    expect(Math.max(...offs)).toBeGreaterThan(0);
    // no two nodes share a place
    expect(new Set(M.nodes.map((n) => `${n.p.x.toFixed(1)},${n.p.y.toFixed(1)}`)).size).toBe(M.nodes.length);
  });

  test('the path model puts each entity in the column of its distance from the first end', () => {
    const r = findPaths([lk('a', 'm'), lk('m', 'z'), lk('a', 'k'), lk('k', 'z')], R('a'), R('z'));
    const M = pathModel(r.paths);
    expect(M.nodes.map((n) => [n.id, n.p.x])).toEqual([[R('a'), 0], [R('k'), 210], [R('m'), 210], [R('z'), 420]]);
    expect(M.edges).toHaveLength(4);
    expect(pathModel(r.paths, true).mirror).toBe(true);
  });
});

describe('the share link keeps the network’s scope and the path’s two ends', () => {
  const state = (patch: Partial<AtlasState>): AtlasState => ({ ...initialState(), ...patch });
  const withFilters = (f: Partial<AtlasState['filters']>, rest: Partial<AtlasState> = {}) => state({ ...rest, filters: { ...initialState().filters, ...f } });

  test('the defaults add nothing to the link', () => {
    expect(hashToken(state({ view: 'network' }), db)).toBe('view-network');
    expect(initialState().filters).toMatchObject({ netScope: 'ego', pathFrom: null, pathTo: null });
  });

  test('round trip: scope, both ends, the selection and the year', () => {
    const s = withFilters({ netScope: 'full', pathFrom: 'state:SAU', pathTo: 'actor:hezbollah' },
      { view: 'network', selection: { kind: 'actor', id: 'hezbollah' }, year: 1990, yearFilter: true });
    const token = hashToken(s, db);
    expect(token).toContain('netScope=full');
    expect(token).toContain('pathFrom=state:SAU');
    expect(token).toContain('pathTo=actor:hezbollah');
    const p = parseHash(token, db)!.patch!;
    expect(p.filters).toMatchObject({ netScope: 'full', pathFrom: 'state:SAU', pathTo: 'actor:hezbollah' });
    expect([p.view, p.selection, p.year, p.yearFilter]).toEqual(['network', { kind: 'actor', id: 'hezbollah' }, 1990, true]);
    expect(hashToken(state({ ...p } as Partial<AtlasState>), db)).toBe(token);
  });

  test('one end alone survives, and a link without them resets them', () => {
    const p = parseHash(hashToken(withFilters({ pathFrom: 'state:IRN' }, { view: 'network' }), db), db)!.patch!;
    expect([p.filters!.pathFrom, p.filters!.pathTo, p.filters!.netScope]).toEqual(['state:IRN', null, 'ego']);
    atlas.setFilter('pathFrom', 'state:IRN');
    atlas.setFilter('netScope', 'full');
    const q = parseHash('view-network?y=1980', db)!.patch!;
    expect([q.filters!.pathFrom, q.filters!.netScope]).toEqual([null, 'ego']);
  });

  test('an end the atlas does not know is dropped, never guessed', () => {
    for (const bad of ['state:XXX', 'actor:no-such-actor', 'event:halabja', 'hezbollah', 'state:', 'treaty:npt']) {
      expect(parseHash(`view-network?pathFrom=${bad}&netScope=sideways`, db)!.patch!.filters).toMatchObject({ pathFrom: null, netScope: 'ego' });
    }
    expect(parseHash('view-network?pathTo=bloc:nato', db)!.patch!.filters!.pathTo).toBe('bloc:nato');
  });
});

describe('the network view', () => {
  const mount = () => render(
    <DbContext.Provider value={db}><main id="stage"><ViewPanel /></main><div id="tooltip" role="tooltip" hidden /></DbContext.Provider>,
  );
  const open = () => act(() => { atlas.openView('network'); });

  test('nothing selected: the whole network, with no scope switch', () => {
    mount(); open();
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'full');
    expect(q('.net-scope')).toBeNull();
    expect(qa('.net-li')).toHaveLength(db.relations.edges.length);
  });

  test('a selected state: its own network by default, the whole network one click away, and back', () => {
    mount(); open();
    act(() => { atlas.select('country', 'IRN', { fly: false }); });
    const ego = egoOf(linkPool(db, OFF).links, 'state:IRN');
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'ego');
    expect(qa('.net-svg .net-n')).toHaveLength(ego.neighbours.length + 1);
    expect(qa('.net-svg .net-n.is-sq').length).toBeGreaterThan(0);
    expect(qa('.net-li').map((li) => li.dataset.edge!).sort()).toEqual(ego.links.map((l) => l.id).sort());
    expect(q('.net-scope [data-scope="ego"]')).toHaveAttribute('aria-pressed', 'true');
    expect(q('.net-scope [data-scope="ego"]')).toHaveTextContent(db.nameOf('country', 'IRN', 'ar'));
    expect(q('.net-caption')).toHaveTextContent(db.nameOf('country', 'IRN', 'ar'));
    fireEvent.click(q('.net-scope [data-scope="full"]')!);
    expect(atlas.get().filters.netScope).toBe('full');
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'full');
    expect(qa('.net-li')).toHaveLength(db.relations.edges.length);
    fireEvent.click(q('.net-scope [data-scope="ego"]')!);
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'ego');
  });

  test('a selected actor has a network too; a row opens the link’s evidence', () => {
    act(() => { atlas.select('actor', 'hezbollah', { fly: false }); });
    mount(); open();
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'ego');
    const rows = qa('.net-lk');
    expect(rows.length).toBe(db.graph.linksFor('actor:hezbollah').filter((l) => !l.validTo).length);
    // documented and analytical links are marked apart
    for (const r of rows) expect(r).toHaveClass(r.dataset.basis === 'treaty' ? 'is-doc' : 'is-assessed');
    expect(new Set(rows.map((r) => r.querySelector('.net-kind')!.textContent))).toEqual(new Set(rows.map((r) => ar(r.dataset.basis === 'treaty' ? 'nw.l.doc' : 'nw.l.assessed'))));
    fireEvent.click(rows[0]!.querySelector('.net-row')!);
    expect(rows[0]!.querySelectorAll('.dz-cite a[href^="http"]').length).toBeGreaterThan(0);
    expect(rows[0]!.querySelector('.net-more-k')).toHaveTextContent(ar('nw.l.noWeight'));
  });

  test('the path explorer: pick two ends, see the paths, open a step’s evidence', () => {
    mount(); open();
    expect(q('.net-path-hint')).toHaveTextContent(String(PATH_MAX_STEPS));
    // pick the first end by typing, the second from the store (as a share link would)
    const input = q<HTMLInputElement>('#np-in-0')!;
    fireEvent.change(input, { target: { value: 'السعودية' } });
    fireEvent.click(q('#np-lb-0 [data-ref="state:SAU"]')!);
    expect(atlas.get().filters.pathFrom).toBe('state:SAU');
    expect(q('.net-paths')).toBeNull();
    act(() => { atlas.setFilter('pathTo', 'actor:hezbollah'); });
    const r = findPaths(linkPool(db, OFF).links, 'state:SAU', 'actor:hezbollah');
    expect(q('.net-path-sum')).toHaveAttribute('data-status', 'found');
    expect(q('.net-path-caveat')).toHaveTextContent(ar('nw.p.caveat'));
    expect(qa('.net-p')).toHaveLength(r.paths.length);
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'path');
    expect(qa('.net-svg .net-n')).toHaveLength(new Set(r.paths.flatMap((p) => p.nodes)).size);
    const first = qa('.net-p')[0]!;
    expect([...first.querySelectorAll<HTMLElement>('.net-chain-n [data-ref]')].map((b) => b.dataset.ref)).toEqual(r.paths[0]!.nodes);
    // every link of every step is there, marked by its kind
    const steps = [...first.querySelectorAll<HTMLElement>('.net-hop')];
    expect(steps.map((s) => [...s.querySelectorAll<HTMLElement>('.net-lk')].map((x) => [x.dataset.edge, x.dataset.basis])))
      .toEqual(r.paths[0]!.hops.map((h) => h.links.map((l) => [l.id, l.kind])));
    // one click on a step shows the sources it rests on
    const row = steps[0]!.querySelector<HTMLElement>('.net-lk')!;
    expect(row.querySelector('.dz-cite')).toBeNull();
    fireEvent.click(row.querySelector('.net-row')!);
    expect(row.querySelectorAll('.dz-cite a[href^="http"]').length).toBeGreaterThan(0);
    // no wording of cause anywhere in the result
    expect(q('.net-path')!.textContent).not.toMatch(/بسبب|because/);
    // clearing returns the chart to the network
    fireEvent.click(q('.net-path-acts [data-act="path-clear"]')!);
    expect([atlas.get().filters.pathFrom, atlas.get().filters.pathTo]).toEqual([null, null]);
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'full');
  });

  test('no path is said plainly, and the year narrows the search', () => {
    const pool80 = linkPool(db, { on: true, year: 1980 }).links;
    const named = new Set(pool80.flatMap((l) => [l.a, l.b]));
    const absent = linkPool(db, OFF).links.flatMap((l) => [l.a, l.b]).find((r) => r.startsWith('actor:') && !named.has(r))!;
    atlas.set({ lang: 'en', year: 1980, yearFilter: true });
    atlas.setFilter('pathFrom', 'state:USA');
    atlas.setFilter('pathTo', absent);
    mount(); open();
    expect(q('.net-path-sum')).toHaveAttribute('data-status', 'none');
    expect(q('.net-path-sum')).toHaveTextContent('No path');
    expect(q('.net-paths')).toBeNull();
    expect(q('.net-path-out')).toHaveTextContent(translate('en', 'nw.p.year', { y: 1980, n: String(pool80.length), o: '', u: '' }).slice(0, 40));
    expect(q('.net-svg')).toHaveAttribute('data-mode', 'full');
    // with the year off the same two ends are connected
    act(() => { atlas.set({ yearFilter: false }); });
    expect(q('.net-path-sum')).toHaveAttribute('data-status', findPaths(linkPool(db, OFF).links, 'state:USA', absent).status);
  });

  test('the evidence chips narrow the walk to documented links', () => {
    atlas.setFilter('pathFrom', 'state:SAU');
    atlas.setFilter('pathTo', 'actor:hezbollah');
    atlas.setFilter('relKinds', new Set(['treaty']));
    mount(); open();
    const r = findPaths(linkPool(db, OFF).links, 'state:SAU', 'actor:hezbollah', { kinds: new Set(['treaty']) });
    expect(q('.net-path-sum')).toHaveAttribute('data-status', r.status);
    expect(qa('.net-hop .net-lk').every((x) => x.dataset.basis === 'treaty')).toBe(true);
    expect(q('.net-path-out')).toHaveTextContent(ar('nw.p.kinds', { k: ar('nw.l.doc') }));
  });
});
