// The recorded links as one graph, for the ego network and the path explorer. A link is a state-to-state tie
// (curated/relations.json) or an actor link (curated/actors.json); its ends are entity references (`state:IRN`,
// `actor:hezbollah`, `bloc:nato`). Everything here is pure: it reads the DB and returns plain data.
//
// A path is a chain of recorded links and nothing more. It says that A is linked to B and B to C; it never says that
// A acts through B or that one link is the reason for another. A link with no source is never walked.

import { inForce, type Clock } from './time';
import type { DB, Evidence } from './types';

/** One recorded link, whichever file it comes from, with everything a reader needs to judge it. */
export interface PathLink {
  /** Safe in an HTML id and a CSS selector: `t-<tie id>` or `k-<index of the actor link>`. */
  id: string;
  source: 'tie' | 'link';
  /** Entity references. An actor link runs from `a` to `b`; a tie has no direction unless `directed`. */
  a: string; b: string;
  directed: boolean;
  /** Documented by a treaty or a source that states it, or an analytical assessment: never merged. */
  kind: 'treaty' | 'assessed';
  type: string;
  /** A tie's strength, 2 to 5. Actor links carry none, and none is made up for them. */
  weight: number | null;
  /** A tie's computed confidence. Actor links carry none. */
  confidence: 'high' | 'medium' | 'low' | null;
  contested: boolean;
  sources: string[]; evidence: Evidence[];
  ar: string; en: string;
  validFrom?: string; validTo?: string;
  verified?: boolean; lastChecked?: string | null;
}

/** The longest path the explorer looks for, in links, and the most paths it returns. */
export const PATH_MAX_STEPS = 4;
export const PATH_MAX_PATHS = 5;
/** Shortest paths are listed in full up to this many before the best are kept; past it the result says so. */
const ENUM_LIMIT = 5000;

const kindOf = (k: string): 'treaty' | 'assessed' => (k === 'treaty' ? 'treaty' : 'assessed');
/** A link is sourced when it names at least one source page. */
export const isSourced = (l: Pick<PathLink, 'sources' | 'evidence'>) => l.sources.some((u) => !!u) || l.evidence.some((e) => !!e.url);

export interface LinkPool {
  links: PathLink[];
  /** With the year on: links that give no start date, and dated ones not in force that year. */
  undated: number; outside: number;
  /** With the year off: links that have ended, left out of today's network. */
  ended: number;
}

/**
 * The links in play: today's (nothing that has ended), or with the year on the ones in force that year. A record with
 * no start date cannot be placed in a year and is counted, never walked.
 */
export function linkPool(db: DB, c: Clock): LinkPool {
  const R = db.relations, G = db.graph;
  const tie = (e: (typeof R.allEdges)[number]): PathLink => ({
    id: `t-${e.id}`, source: 'tie', a: `state:${e.a}`, b: `state:${e.b}`, directed: !!e.flow, kind: kindOf(e.kind), type: e.type,
    weight: typeof e.weight === 'number' ? e.weight : null, confidence: e.confidence ?? null, contested: !!e.contested,
    sources: e.sources ?? [], evidence: e.evidence ?? [], ar: String(e.ar ?? ''), en: String(e.en ?? ''),
    validFrom: e.since, validTo: e.validTo, verified: e.verified, lastChecked: e.lastChecked,
  });
  const index = new Map(G.links.map((l, i) => [l, i]));
  const link = (l: (typeof G.links)[number]): PathLink => ({
    id: `k-${index.get(l)}`, source: 'link', a: l.from, b: l.to, directed: true, kind: kindOf(l.kind), type: l.type,
    weight: null, confidence: null, contested: false,
    sources: l.sources ?? [], evidence: l.evidence ?? [], ar: l.ar, en: l.en,
    validFrom: l.validFrom, validTo: l.validTo, verified: l.verified, lastChecked: l.lastChecked,
  });
  if (c.on) {
    const t = inForce(R.allEdges, c), k = inForce(G.links, c);
    return { links: [...t.shown.map(tie), ...k.shown.map(link)], undated: t.undated + k.undated, outside: t.outside + k.outside, ended: 0 };
  }
  const now = G.links.filter((l) => !l.validTo);
  return { links: [...R.edges.map(tie), ...now.map(link)], undated: 0, outside: 0, ended: R.pastEdges.length + G.links.length - now.length };
}

// ---- ego network

export interface EgoNeighbour { ref: string; links: PathLink[] }
export interface Ego { center: string; neighbours: EgoNeighbour[]; links: PathLink[]; refused: number }

/** An entity and its neighbours: every sourced link that names it, grouped by the entity at the other end. */
export function egoOf(links: PathLink[], center: string): Ego {
  const mine = links.filter((l) => (l.a === center || l.b === center) && l.a !== l.b);
  const ok = mine.filter(isSourced);
  const by = new Map<string, PathLink[]>();
  for (const l of ok) {
    const other = l.a === center ? l.b : l.a;
    let list = by.get(other);
    if (!list) by.set(other, (list = []));
    list.push(l);
  }
  const neighbours = [...by].map(([ref, ls]) => ({ ref, links: ls })).sort((x, y) => x.ref.localeCompare(y.ref));
  return { center, neighbours, links: ok, refused: mine.length - ok.length };
}

// ---- path explorer

/** One step of a path: two entities and every recorded link between them. Each link keeps its own kind and sources. */
export interface PathHop { from: string; to: string; links: PathLink[] }
export interface FoundPath {
  nodes: string[]; hops: PathHop[];
  /** Steps that rest on analytical assessment alone: none of the step's links is documented. */
  assessedHops: number;
}
export interface PathResult {
  /**
   * found: `paths` holds the shortest paths. same: both ends are one entity. none: the recorded links do not connect
   * them at all. far: they are connected, but only by more than `maxSteps` links (`steps` says how many).
   */
  status: 'found' | 'same' | 'none' | 'far';
  paths: FoundPath[];
  /** Links in a shortest path (0 when there is none). */
  steps: number;
  /** How many shortest paths exist; `paths` holds at most `maxPaths` of them. */
  total: number;
  /** True when there were more shortest paths than could be ranked: the ones kept are then the first found, not the best. */
  unranked: boolean;
  /** Links left out because they name no source. */
  refused: number;
  /** Ends that no usable link names. */
  isolated: string[];
  maxSteps: number; maxPaths: number;
}

export interface PathOptions {
  maxSteps?: number; maxPaths?: number;
  /** Walk only links of these kinds (documented, assessed). Left out: both. */
  kinds?: ReadonlySet<string>;
}

/**
 * The shortest chains of recorded links between two entities. Links are walked in either direction: a path says the
 * two ends are connected through the entities between them, not that anything flows along it. Unsourced links are
 * refused. Paths with fewer assessment-only steps come first, then in the order of the entities' references.
 */
export function findPaths(all: PathLink[], from: string, to: string, opts: PathOptions = {}): PathResult {
  const maxSteps = opts.maxSteps ?? PATH_MAX_STEPS, maxPaths = opts.maxPaths ?? PATH_MAX_PATHS;
  const base = { paths: [] as FoundPath[], steps: 0, total: 0, unranked: false, maxSteps, maxPaths };
  const sourced = all.filter(isSourced);
  const refused = all.length - sourced.length;
  const links = sourced.filter((l) => l.a !== l.b && (!opts.kinds || opts.kinds.has(l.kind)));
  if (from === to) return { ...base, status: 'same', refused, isolated: [] };

  const adj = new Map<string, Map<string, PathLink[]>>();
  const add = (x: string, y: string, l: PathLink) => {
    let m = adj.get(x);
    if (!m) adj.set(x, (m = new Map()));
    const list = m.get(y);
    if (list) list.push(l);
    else m.set(y, [l]);
  };
  for (const l of links) { add(l.a, l.b, l); add(l.b, l.a, l); }
  const isolated = [from, to].filter((r) => !adj.has(r));
  if (isolated.length) return { ...base, status: 'none', refused, isolated };

  // breadth first from `from`: each entity's distance, and how many shortest paths reach it
  const dist = new Map<string, number>([[from, 0]]), count = new Map<string, number>([[from, 1]]);
  let layer = [from];
  while (layer.length && !dist.has(to)) {
    const next: string[] = [];
    for (const x of layer) {
      for (const y of adj.get(x)!.keys()) {
        if (!dist.has(y)) { dist.set(y, dist.get(x)! + 1); count.set(y, 0); next.push(y); }
        if (dist.get(y) === dist.get(x)! + 1) count.set(y, count.get(y)! + count.get(x)!);
      }
    }
    layer = next;
  }
  const steps = dist.get(to);
  if (steps == null) return { ...base, status: 'none', refused, isolated: [] };
  if (steps > maxSteps) return { ...base, status: 'far', steps, refused, isolated: [] };
  // the last layer was cut short when `to` was found, so its count is recomputed from the complete layer before it
  let total = 0;
  for (const [x, m] of adj) if (dist.get(x) === steps - 1 && m.has(to)) total += count.get(x)!;

  // walk back from `to` along decreasing distance, neighbours in reference order, so the listing is the same every time
  const found: string[][] = [];
  const back = (node: string, tail: string[]) => {
    if (found.length >= ENUM_LIMIT) return;
    if (node === from) { found.push([from, ...tail]); return; }
    const d = dist.get(node)!;
    for (const prev of [...adj.get(node)!.keys()].filter((p) => dist.get(p) === d - 1).sort()) back(prev, [node, ...tail]);
  };
  back(to, []);
  const paths = found.map((nodes): FoundPath => {
    const hops = nodes.slice(1).map((n, i) => ({ from: nodes[i]!, to: n, links: adj.get(nodes[i]!)!.get(n)! }));
    return { nodes, hops, assessedHops: hops.filter((h) => h.links.every((l) => l.kind === 'assessed')).length };
  }).sort((p, q) => p.assessedHops - q.assessedHops || p.nodes.join('|').localeCompare(q.nodes.join('|')));
  return { status: 'found', paths: paths.slice(0, maxPaths), steps, total, unranked: total > found.length, refused, isolated: [], maxSteps, maxPaths };
}
