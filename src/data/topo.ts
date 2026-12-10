// Minimal TopoJSON decoder: quantised, delta-encoded arcs → GeoJSON features (polygons and lines).

import type { Feature, FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon, Position } from 'geojson';

export interface Topology {
  type: 'Topology';
  transform?: { scale: [number, number]; translate: [number, number] };
  arcs: number[][][];
  objects: Record<string, { type: 'GeometryCollection'; geometries: TopoGeometry[] }>;
}
export interface TopoGeometry {
  type: 'Polygon' | 'MultiPolygon' | 'LineString' | 'MultiLineString' | null;
  arcs?: number[] | number[][] | number[][][];
  properties?: Record<string, unknown>;
}

type TopoShape = Polygon | MultiPolygon | LineString | MultiLineString;

/** Decode the polygons of one object into GeoJSON features (null geometries and lines are skipped). */
export function topoFeatures<P = Record<string, unknown>>(topo: Topology, object: string): Feature<Polygon | MultiPolygon, P>[] {
  return decode<P>(topo, object).filter((f): f is Feature<Polygon | MultiPolygon, P> => f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon');
}

/** Decode the lines of one object into GeoJSON features (null geometries and polygons are skipped). */
export function topoLines<P = Record<string, unknown>>(topo: Topology, object: string): Feature<LineString | MultiLineString, P>[] {
  return decode<P>(topo, object).filter((f): f is Feature<LineString | MultiLineString, P> => f.geometry.type === 'LineString' || f.geometry.type === 'MultiLineString');
}

function decode<P>(topo: Topology, object: string): Feature<TopoShape, P>[] {
  const t = topo.transform;
  // absolute positions per arc, decoded once
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => {
      if (!t) return [dx!, dy!] as Position;
      x += dx!; y += dy!;
      return [x * t.scale[0] + t.translate[0], y * t.scale[1] + t.translate[1]] as Position;
    });
  });
  const ring = (ids: number[]): Position[] => {
    const out: Position[] = [];
    for (const id of ids) {
      const a = id < 0 ? [...arcs[~id]!].reverse() : arcs[id]!;
      // consecutive arcs share their end point
      out.push(...(out.length ? a.slice(1) : a));
    }
    return out;
  };
  const geoms = topo.objects[object]?.geometries ?? [];
  const features: Feature<TopoShape, P>[] = [];
  for (const g of geoms) {
    const properties = (g.properties ?? {}) as P;
    if (g.type === 'LineString') {
      features.push({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: ring(g.arcs as number[]) } });
    } else if (g.type === 'MultiLineString') {
      features.push({ type: 'Feature', properties, geometry: { type: 'MultiLineString', coordinates: (g.arcs as number[][]).map(ring) } });
    } else if (g.type === 'Polygon') {
      features.push({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: (g.arcs as number[][]).map(ring) } });
    } else if (g.type === 'MultiPolygon') {
      features.push({ type: 'Feature', properties, geometry: { type: 'MultiPolygon', coordinates: (g.arcs as number[][][]).map((p) => p.map(ring)) } });
    }
  }
  return features;
}

/**
 * The map's shapes as scripts/build-geo.ts packs them for the first load: TopoJSON's layout, with each arc one flat
 * list (x, y, then the step to each next point) of whole numbers to divide by `per`. Dividing gives back exactly the
 * number the source file holds, which multiplying by a scale would not.
 */
export interface PackedTopology {
  type: 'PackedTopology';
  per: number;
  arcs: number[][];
  objects: Record<string, { type: 'GeometryCollection'; geometries: (TopoGeometry & { id?: string | number })[] }>;
}

/** One object of a pack as the GeoJSON collection it was packed from: every feature, in order, null geometries too. */
export function unpackCollection(pack: PackedTopology, object: string): FeatureCollection {
  const obj = pack.objects[object];
  if (!obj) throw new Error(`the pack has no "${object}"`);
  const per = pack.per;
  const decoded: (Position[] | undefined)[] = [];
  const arc = (i: number): Position[] => {
    let pts = decoded[i];
    if (!pts) {
      const a = pack.arcs[i]!;
      let x = 0, y = 0;
      pts = [];
      for (let k = 0; k < a.length; k += 2) { x += a[k]!; y += a[k + 1]!; pts.push([x / per, y / per]); }
      decoded[i] = pts;
    }
    return pts;
  };
  const path = (ids: number[]): Position[] => {
    const out: Position[] = [];
    for (const id of ids) {
      const a = id < 0 ? [...arc(~id)].reverse() : arc(id);
      // consecutive arcs share their end point; each position is its own array, as in a parsed file
      for (let k = out.length ? 1 : 0; k < a.length; k++) out.push([a[k]![0]!, a[k]![1]!]);
    }
    return out;
  };
  const features = obj.geometries.map((g): Feature => {
    const geometry = g.type === null ? null
      : g.type === 'LineString' ? { type: g.type, coordinates: path(g.arcs as number[]) }
        : g.type === 'MultiLineString' || g.type === 'Polygon' ? { type: g.type, coordinates: (g.arcs as number[][]).map(path) }
          : { type: g.type, coordinates: (g.arcs as number[][][]).map((p) => p.map(path)) };
    return { type: 'Feature', ...(g.id !== undefined ? { id: g.id } : {}), properties: g.properties ?? {}, geometry: geometry as Feature['geometry'] };
  });
  return { type: 'FeatureCollection', features };
}
