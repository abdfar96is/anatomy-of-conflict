// The map's provinces layer: the borders between the provinces inside the states, and their names. Fetched the first
// time the layer is switched on, with data/admin1.ts, so the first load carries neither. The engine hands over the few
// things of its own the drawing needs (makeProvinces's arguments) and calls lines() and names() from its base pass.

import type { Position } from 'geojson';
import type { AtlasState } from '../../app/store';
import { getProvinceAreas, getProvinces, subscribeProvinces } from '../../data/admin1';
import { CELL_BREAKS, getViolence, violYear, type ViolType } from '../../data/violence';
import { getViolProvinces, loadViolProvinces, provinceFigures, subscribeViolProvinces } from '../../data/violProvinces';
import type { Palette } from '../../ui/palette';

/** Zoom (times the world view) from which every state in view shows its province borders, and their names. */
export const PROVINCE_K = 3, PROVINCE_NAMES_K = 4.5;

// what the Organized violence card reads of the same data, so that it comes in this chunk
export { getProvinceAreas, getProvinces, subscribeProvinces } from '../../data/admin1';
export { getViolProvinces, loadViolProvinces, provinceFigures, subscribeViolProvinces } from '../../data/violProvinces';

/** How strong the hatching of a province is, by the class of its deaths (data/violence.ts cellClass). */
export const SHADE_ALPHA = [0.3, 0.45, 0.6, 0.8, 1] as const;

type Pt = [number, number];
type Rect = [number, number, number, number];
type LonLat = [number, number];
export interface ProvincesLayer {
  /** Province borders: thin dashed lines over the states' fills and under what the lens draws. With the Organized
   *  violence lens, first the shading of the provinces that have events known only to the province. */
  lines(ctx: CanvasRenderingContext2D, S: AtlasState, cen: LonLat, P: Palette): void;
  /** Province names at their label points, from the close view on, the largest first and only where they fit. */
  names(ctx: CanvasRenderingContext2D, grid: { free(r: Rect): boolean; mark(r: Rect): void }, S: AtlasState, cen: LonLat, P: Palette, fontFamily: string): void;
}

export function makeProvinces(
  /** The states in view (the engine's projected paths, by code). */
  inView: { keys(): Iterable<string>; has(iso3: string): boolean; get(iso3: string): Path2D | undefined },
  /** The zoom, times the world view. */
  zoom: () => number,
  /** Whether the map is being moved or is in flight. */
  moving: () => boolean,
  /** The viewport's width and height. */
  size: () => Pt,
  traceItems: (target: Path2D, items: { lines: Position[][] }[], cen: LonLat) => void,
  projectVisible: (ll: LonLat, cen: LonLat) => Pt | null,
  textW: (ctx: CanvasRenderingContext2D, font: string, s: string) => number,
  drawText: (ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, size: number, font: string, fill: string, halo: string) => void,
  redraw: () => void,
): ProvincesLayer {
  subscribeProvinces(redraw);
  subscribeViolProvinces(redraw);
  // diagonal hatching in a colour, one pattern per colour
  const hatches = new Map<string, CanvasPattern | null>();
  const hatch = (ctx: CanvasRenderingContext2D, color: string) => {
    let p = hatches.get(color);
    if (p === undefined) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 6;
      if (g) { g.strokeStyle = color; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-1, 7); g.lineTo(7, -1); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(2, 10); g.lineTo(10, 2); g.stroke(); }
      hatches.set(color, (p = g ? ctx.createPattern(c, 'repeat') : null));
    }
    return p;
  };
  // the provinces with events of organized violence known only to the province, hatched by the class of their deaths
  // and clipped to the state's own shape (the areas' outer edges are coarser than the map's)
  const shade = (ctx: CanvasRenderingContext2D, S: AtlasState, cen: LonLat, P: Palette, rest: boolean) => {
    const M = getViolence();
    if (!M || (S.lens !== 'violence' && !S.layers.violence)) return;
    const V = getViolProvinces();
    if (!V) { loadViolProvinces(); return; }
    // the colour of the lens's circles (scene.ts violPointColor; not imported, so the scene stays in the first script's chunk)
    const y = violYear(M, S), fill = hatch(ctx, P.cat[2] ?? P.accent);
    if (!fill) return;
    for (const iso of states(S)) {
      const clip = inView.get(iso);
      if (!clip || !V.byState.has(iso)) continue;
      const figures = provinceFigures(V, iso, y, S.filters.violType as ViolType);
      if (!figures.size) continue;
      const A = getProvinceAreas(iso, rest), names = getProvinces(iso, false)?.names;
      if (!A || !names) continue;
      const byClass: (Path2D | undefined)[] = [];
      A.ids.forEach((id, i) => {
        const f = figures.get(id), at = names[i];
        // on the globe a province near the edge is left out: its rings cannot be closed there
        if (!f || !at || !projectVisible([at.lon, at.lat], cen)) return;
        const cls = CELL_BREAKS.filter((b) => f.deaths >= b).length; // data/violence.ts cellClass
        traceItems((byClass[cls] ??= new Path2D()), [{ lines: A.rings[i]! }], cen);
      });
      ctx.save();
      ctx.clip(clip);
      ctx.fillStyle = fill;
      byClass.forEach((path, cls) => { if (path) { ctx.globalAlpha = SHADE_ALPHA[cls]!; ctx.fill(path, 'evenodd'); } });
      ctx.restore();
    }
  };
  // every state in view from the regional view on, and the selected state at any zoom
  const states = (S: AtlasState): string[] => {
    const sel = S.selection?.kind === 'country' ? S.selection.id : null;
    return zoom() >= PROVINCE_K ? [...inView.keys()] : sel && inView.has(sel) ? [sel] : [];
  };
  return {
    lines(ctx, S, cen, P) {
      // files are asked for once the map rests, so a flight across the world does not fetch every state it passes
      const rest = !moving();
      shade(ctx, S, cen, P, rest);
      const path = new Path2D();
      for (const iso of states(S)) { const p = getProvinces(iso, rest); if (p) traceItems(path, [p], cen); }
      ctx.lineJoin = 'round';
      ctx.strokeStyle = P.fg3;
      ctx.lineWidth = 0.7;
      ctx.globalAlpha = 0.8;
      ctx.setLineDash([4, 3]);
      ctx.stroke(path);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    },
    names(ctx, grid, S, cen, P, fontFamily) {
      if (zoom() < PROVINCE_NAMES_K) return;
      const px = 10, font = `italic 500 ${px}px ${fontFamily}`, h = px + 3, ar = S.lang === 'ar', [W, H] = size();
      let n = 0;
      for (const iso of states(S)) {
        for (const d of getProvinces(iso, false)?.names ?? []) {
          const p = projectVisible([d.lon, d.lat], cen);
          if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
          const text = ar && d.ar ? d.ar : d.en, w = textW(ctx, font, text);
          const box: Rect = [p[0] - w / 2 - 2, p[1] - h / 2, p[0] + w / 2 + 2, p[1] + h / 2];
          if (!grid.free(box)) continue;
          grid.mark(box);
          drawText(ctx, [text], p[0], p[1], px, font, P.fg3, P.halo);
          if (++n >= 300) return;
        }
      }
    },
  };
}
