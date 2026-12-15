// The layer registry: the lenses that can draw over the active lens, and what each needs to do so. The active lens is
// the base and alone colours the states; a lens layer adds only its marks (points, lines, arcs, outlines or hatching),
// so two lenses never compete for the same polygons. Each entry is a key of `layers` in the store, which the share link
// already carries. Drawing is in engine/scene.ts (OVERLAY_DRAW), the keys in LayerKeys.tsx: both are records over
// OverlayId, so a layer registered here without its drawing or without its key does not compile.
//
// Two layers on one map are an overlap in space and nothing more: nothing here, or in the keys, relates one layer's
// records to another's.

import { useAtlas, type AtlasState } from '../../app/store';
import type { LensId } from '../../config';
import { bordersFailed, getBorders, loadBorders } from '../../data/borders';
import { energyFailed, getEnergy, loadEnergy } from '../../data/energy';
import { getIndustry, industryFailed, loadIndustry } from '../../data/industry';
import { getPower, loadPower, powerFailed } from '../../data/power';
import { getMilsites, loadMilsites, milsitesFailed } from '../../data/milsites';
import { getPorts, loadPorts, portsFailed } from '../../data/ports';
import { getTraffic, loadTraffic, trafficFailed } from '../../data/portwatch';
import { getUcdp, loadUcdp, ucdpFailed } from '../../data/ucdp';
import { getViolCells, getViolence, loadViolCells, loadViolence, violCellsFailed, violenceFailed } from '../../data/violence';

export type OverlayId = 'conflicts' | 'disputed' | 'ethnic' | 'arcs' | 'chokepoints' | 'resources' | 'nuclear' | 'pipelines' | 'industry' | 'events' | 'borders' | 'territory' | 'violence' | 'milsites' | 'ports';
/** How a lens is drawn over another: the mark it keeps once its fills are left to the base lens. */
export type OverlayForm = 'points' | 'lines' | 'arcs' | 'outlines' | 'hatch';

/** A data file a layer needs that is not in the first load. */
export interface OverlaySource { get(): unknown; failed(): boolean; load(): Promise<unknown> }
const ENERGY: OverlaySource = { get: getEnergy, failed: energyFailed, load: () => loadEnergy() };
const POWER: OverlaySource = { get: getPower, failed: powerFailed, load: () => loadPower() };
const INDUSTRY: OverlaySource = { get: getIndustry, failed: industryFailed, load: () => loadIndustry() };
const MILSITES: OverlaySource = { get: getMilsites, failed: milsitesFailed, load: () => loadMilsites() };
const PORTS: OverlaySource = { get: getPorts, failed: portsFailed, load: () => loadPorts() };
const TRAFFIC: OverlaySource = { get: getTraffic, failed: trafficFailed, load: () => loadTraffic() };
const UCDP: OverlaySource = { get: getUcdp, failed: ucdpFailed, load: () => loadUcdp() };
const VIOLENCE: OverlaySource = { get: () => (getViolence() && getViolCells()) || null, failed: () => violenceFailed() || violCellsFailed(), load: () => Promise.all([loadViolence(), loadViolCells()]) };
const BORDERS: OverlaySource = { get: getBorders, failed: bordersFailed, load: () => loadBorders() };

type LayerState = Pick<AtlasState, 'lens' | 'layers' | 'filters'>;
export interface Overlay {
  id: OverlayId;
  /** The lens whose marks it draws; with that lens as the base, the layer is already on the map and is not offered. */
  lens: LensId;
  form: OverlayForm;
  /** Its records carry dates: with the map following a year, it draws that year's. */
  dated: boolean;
  /** Its marks can be pointed at and opened; the others are read from their key. */
  interactive: boolean;
  /** The files it needs beyond the first load; they are fetched when the layer is turned on. */
  sources?: (S: LayerState) => OverlaySource[];
}

/** In drawing order: areas first, then lines and points, the relations' arcs last. */
export const OVERLAYS: readonly Overlay[] = [
  { id: 'disputed', lens: 'disputed', form: 'hatch', dated: false, interactive: false },
  { id: 'ethnic', lens: 'ethnic', form: 'outlines', dated: false, interactive: false },
  { id: 'borders', lens: 'borders', form: 'outlines', dated: true, interactive: false, sources: () => [BORDERS] },
  { id: 'pipelines', lens: 'pipelines', form: 'lines', dated: true, interactive: true, sources: () => [ENERGY] },
  { id: 'industry', lens: 'industry', form: 'points', dated: true, interactive: true, sources: (S) => [S.filters.industryMode === 'power' ? POWER : INDUSTRY] },
  { id: 'nuclear', lens: 'nuclear', form: 'points', dated: true, interactive: true },
  { id: 'resources', lens: 'resources', form: 'points', dated: false, interactive: true },
  { id: 'chokepoints', lens: 'chokepoints', form: 'points', dated: false, interactive: true },
  { id: 'events', lens: 'history', form: 'points', dated: true, interactive: true },
  { id: 'ports', lens: 'ports', form: 'points', dated: false, interactive: true, sources: (S) => [S.filters.portView === 'traffic' ? TRAFFIC : PORTS] },
  { id: 'milsites', lens: 'milsites', form: 'points', dated: false, interactive: true, sources: () => [MILSITES] },
  { id: 'territory', lens: 'territory', form: 'points', dated: true, interactive: true, sources: () => [UCDP] },
  { id: 'violence', lens: 'violence', form: 'points', dated: true, interactive: true, sources: () => [VIOLENCE] },
  { id: 'conflicts', lens: 'conflicts', form: 'points', dated: true, interactive: true },
  { id: 'arcs', lens: 'powers', form: 'arcs', dated: true, interactive: true },
];
export const OVERLAY_BY_ID = Object.fromEntries(OVERLAYS.map((o) => [o.id, o])) as Record<OverlayId, Overlay>;

/** The lenses that are a base only: they colour every state and have no other mark to keep. */
export const BASE_ONLY: readonly LensId[] = ['overview', 'religion', 'defense', 'arms', 'blocs', 'displacement', 'minerals', 'sanctions', 'food', 'aid', 'peace', 'disasters', 'petro'];

/** Whether a layer can be put over this lens: every layer can, except the lens's own. */
export const canOverlay = (o: Overlay, lens: LensId) => o.lens !== lens;
/** The layers drawn over the active lens, in drawing order. */
export const activeOverlays = (S: Pick<AtlasState, 'lens' | 'layers'>) => OVERLAYS.filter((o) => S.layers[o.id] && canOverlay(o, S.lens));

export type OverlayData = 'ready' | 'loading' | 'failed';
/** Where a layer's data stands. A layer that is not `ready` draws nothing, and its key says which of the two it is. */
export function overlayData(o: Overlay, S: LayerState): OverlayData {
  const src = o.sources?.(S) ?? [];
  if (src.every((x) => x.get())) return 'ready';
  return src.some((x) => !x.get() && x.failed()) ? 'failed' : 'loading';
}

/** The files asked for already: each is fetched once on its own, and again only when the reader asks (retryOverlay). */
const asked = new WeakSet<OverlaySource>();
/** The scene is rebuilt from the store: a fresh `layers` object redraws it, and the keys, without changing what it says. */
const redraw = () => { useAtlas.setState({ layers: { ...useAtlas.getState().layers } }); };

/** Fetch what the active layers still lack; the map and the keys are redrawn when a file arrives or fails. */
export function loadOverlayData(S: LayerState): void {
  for (const o of activeOverlays(S)) {
    for (const src of o.sources?.(S) ?? []) {
      if (src.get() || src.failed() || asked.has(src)) continue;
      asked.add(src);
      src.load().then(redraw, redraw);
    }
  }
}
/** Try a failed layer's files again. */
export function retryOverlay(o: Overlay, S: LayerState): void {
  for (const src of o.sources?.(S) ?? []) {
    if (src.get()) continue;
    asked.add(src);
    src.load().then(redraw, redraw);
  }
  // the key shows "loading" at once
  redraw();
}

/** Keep the active layers' data loading as layers, the lens or the industry mode change. Returns a stop function. */
export function startOverlayData(): () => void {
  loadOverlayData(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => {
    if (s.layers !== prev.layers || s.lens !== prev.lens || s.filters.industryMode !== prev.filters.industryMode) loadOverlayData(s);
  });
}
