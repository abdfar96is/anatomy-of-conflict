// The map's provinces layer: the borders between the provinces inside the states, and their names. Fetched the first
// time the layer is switched on, with data/admin1.ts, so the first load carries neither. The engine hands over the few
// things of its own the drawing needs (makeProvinces's arguments) and calls lines() and names() from its base pass.

import type { Position } from 'geojson';
import type { AtlasState } from '../../app/store';
import { getProvinces, subscribeProvinces } from '../../data/admin1';
import type { Palette } from '../../ui/palette';

/** Zoom (times the world view) from which every state in view shows its province borders, and their names. */
export const PROVINCE_K = 3, PROVINCE_NAMES_K = 4.5;

type Pt = [number, number];
type Rect = [number, number, number, number];
type LonLat = [number, number];
export interface ProvincesLayer {
  /** Province borders: thin dashed lines over the states' fills and under what the lens draws. */
  lines(ctx: CanvasRenderingContext2D, S: AtlasState, cen: LonLat, P: Palette): void;
  /** Province names at their label points, from the close view on, the largest first and only where they fit. */
  names(ctx: CanvasRenderingContext2D, grid: { free(r: Rect): boolean; mark(r: Rect): void }, S: AtlasState, cen: LonLat, P: Palette, fontFamily: string): void;
}

export function makeProvinces(
  /** The states in view (the engine's projected paths, by code). */
  inView: { keys(): Iterable<string>; has(iso3: string): boolean },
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
  // every state in view from the regional view on, and the selected state at any zoom
  const states = (S: AtlasState): string[] => {
    const sel = S.selection?.kind === 'country' ? S.selection.id : null;
    return zoom() >= PROVINCE_K ? [...inView.keys()] : sel && inView.has(sel) ? [sel] : [];
  };
  return {
    lines(ctx, S, cen, P) {
      // files are asked for once the map rests, so a flight across the world does not fetch every state it passes
      const rest = !moving();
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
