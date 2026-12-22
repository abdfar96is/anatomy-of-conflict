// The atlas map engine: a Canvas 2D globe (orthographic) or flat map (Equal Earth) with lenses, selection,
// flights, labels and hit-testing. Two stacked canvases: the base (ocean, land, borders, lens polygons, labels)
// is redrawn only when the view or the scene changes; the overlay (outlines, arcs, markers, hover) also redraws
// on hover and while a marker pulses. A rAF loop runs only while something moves.
// createMap() owns one map; destroy() removes every listener, observer, timer, frame and canvas it added.

import * as d3 from 'd3';
import type { Feature, Geometry, Position } from 'geojson';
import { onStateChange } from '../../../app/compat';
import { emit, on } from '../../../app/events';
import { atlas, type AtlasState } from '../../../app/store';
import { setInView, type InViewItem } from '../inview';
import { getCities, getRivers, getWater, subscribeBasemap, type River } from '../../../data/basemap';
import type { ProvincesLayer } from '../provinces';
import { getEnergy } from '../../../data/energy';
import { subscribeArms } from '../../../data/arms';
import { subscribeParts } from '../../../data/parts';
import { subscribeMilsites } from '../../../data/milsites';
import { subscribePorts } from '../../../data/ports';
import { subscribeMemberships } from '../../../data/memberships';
import { subscribeDisplacement } from '../../../data/displacement';
import { subscribeViolence } from '../../../data/violence';
import { subscribeMinerals } from '../../../data/minerals';
import { subscribeSanctions } from '../../../data/sanctions';
import { subscribeFood } from '../../../data/food';
import { subscribeAid } from '../../../data/aid';
import { subscribePeace } from '../../../data/peace';
import { subscribeDisasters } from '../../../data/disasters';
import { subscribePetro } from '../../../data/petro';
import { subscribeTransits } from '../../../data/transits';
import { subscribeTraffic } from '../../../data/portwatch';
import { subscribeContainers } from '../../../data/containers';
import { getUcdp, subscribeUcdp, ucdpPoints, ucdpYear } from '../../../data/ucdp';
import { getGeoEpr } from '../../../data/geoepr';
import type { Country, DB, Kind } from '../../../data/types';
import type { Lang } from '../../../i18n/format';
import { pickKey, registerStrings, translate } from '../../../i18n/strings';
import { cssVar, reducedMotion } from '../../../ui/dom';
import { pal, type Palette } from '../../../ui/palette';
import { PICTO, pictoColor, type PictoLayer } from '../../../ui/pictograms';
import { hideTip, showTip } from '../../../ui/tooltip';
import {
  capOf, focusGeometry, inBounds, packFeature, packLines, segDist, simplifyFeature, simplifyLine, traceFlat, traceGlobe, traceLinesFlat,
  traceLinesGlobe, viewAngle, type Bounds, type Cap, type FastQ, type LonLat, type Packed, type PackedRing,
} from './geo';
import { HATCH_GAP, HATCH_WIDTH, buildScene, emptyScene, eventAnchor, hubRadius, softAt, tipFor, type Arc, type Hit, type LineItem, type LineSet, type Marker, type PointItem, type Poly, type Scene } from './scene';

registerStrings({
  ar: { 'map.aria': 'خريطة تفاعلية. اسحب لتحريكها، والأسهم للتنقّل، و+ و− للتكبير والتصغير، و0 لإعادة الضبط.' },
  en: { 'map.aria': 'Interactive map. Drag to move it; arrow keys pan, + and − zoom, 0 resets the view.' },
});

/** What the map chrome needs from the engine, plus teardown. */
export interface MapApi {
  zoom(f: number): void;
  reset(): void;
  /** Removes every listener, observer, timer, frame, store subscription and canvas. Safe to call twice. */
  destroy(): void;
}

const TAU = Math.PI * 2;
const DPR_CAP = 2;
/** A relation not touching the hovered state: faded well back, so that the state's own ties read. */
const ARC_FADED = 0.1;
/** A state's node on the relations map is drawn solid up to this radius, and as a ring over it. */
const HUB_SOLID_R = 4.6;
const K_MIN = 0.8, K_MAX = 60, K_FIT_MAX = 28;
const HOME: LonLat = [35, 25];
const TOL_COARSE = 0.12, TOL_FINE = 0.02;
const SCENE_KEYS = new Set<keyof AtlasState>(['lens', 'selection', 'filters', 'layers', 'year', 'yearFilter', 'theme', 'compare', 'view', 'lang']);
/** Landmark names show from this zoom factor (about a region filling the screen). */
const PIN_K = 2.2;
const POINT_KINDS: Kind[] = ['conflict', 'choke', 'site', 'plant', 'lng', 'field', 'station', 'facility', 'nsite', 'milsite', 'port', 'pwport'];
/** Grid cell size (degrees) of the line hit-test index. */
const LINE_CELL = 2;
const lineCell = (lon: number, lat: number) => (Math.floor(lat / LINE_CELL) + 46) * 182 + Math.floor(lon / LINE_CELL) + 91;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const PICTO_PATHS = new Map<PictoLayer, Path2D>();
/** A pictogram layer as a Path2D (with its transform), built once. */
function pictoPath(l: PictoLayer): Path2D {
  let p = PICTO_PATHS.get(l);
  if (!p) {
    const raw = new Path2D(l.d);
    if (l.t) { p = new Path2D(); p.addPath(raw, new DOMMatrix(l.t)); } else p = raw;
    PICTO_PATHS.set(l, p);
  }
  return p;
}
const SHADES = new Map<string, [string, string]>();
/** A colour's darker and lighter shades: a pipe's rim and highlight, a pictogram's outline and detail. */
function shadesOf(c: string): [string, string] {
  let s = SHADES.get(c);
  if (!s) SHADES.set(c, (s = [d3.interpolateLab(c, '#000')(0.55), d3.interpolateLab(c, '#fff')(0.6)]));
  return s;
}
const clampK = (k: number) => clamp(k, K_MIN, K_MAX);
const dir = (): 'rtl' | 'ltr' => (atlas.get().lang === 'ar' ? 'rtl' : 'ltr');
const t = (key: string) => translate(atlas.get().lang, key);

const GRAT10 = d3.geoGraticule10();
const GRAT5 = d3.geoGraticule().step([5, 5])();

// Map labels use the short forms cartographers print; the dossier keeps the full names.
const SHORT_NAME: Record<Lang, Record<string, string>> = {
  en: { CHN: 'China', USA: 'United States', COD: 'DR Congo', COG: 'Congo', CAF: 'Central African Rep.', BIH: 'Bosnia & Herz.', ARE: 'UAE', CYN: 'N. Cyprus' },
  ar: { COD: 'الكونغو الديمقراطية', CAF: 'أفريقيا الوسطى', ARE: 'الإمارات' },
};
const mapName = (c: Country) => { const lang = atlas.get().lang; return SHORT_NAME[lang][c.iso3] || pickKey(lang, c, 'name'); };

type Level = 'full' | 'coarse' | 'fine';
type Rect = [number, number, number, number];
type Pt = [number, number];
type Target = { center: LonLat; scale: number };
/** A shape at three levels of detail; country records and lens polygons both trace through traceShape. */
interface ShapeRec { full: Feature; coarse: Feature; fine: Feature | null; cap: { center: LonLat; r: number } | null; am: boolean; pk?: Partial<Record<Level, Packed>> }
interface GeoRec extends ShapeRec { iso3: string; c: Country; focus?: Geometry | null; bbox: Bounds; cap: { center: LonLat; r: number }; ub: Bounds; area: number }
interface PolyMeta extends ShapeRec { bbox: Bounds; area: number }
interface Colors {
  P: Palette; bg: string; surface: string; ink: string; font: string; fontData: string; oceanHi: string; river: string; waterInk: string;
  glow: string; glow0: string; limb0: string; limb: string; rim: string; dimTo: string;
}
interface Motion { step(now: number): boolean }
interface HitMarker { x: number; y: number; r: number; kind: Kind; id: string }
interface HitArc { pts: (Pt | null)[]; kind: Arc['kind']; id: string; conflict?: string }
interface Pinch { d: number; mx: number; my: number }
interface Drag {
  sx: number; sy: number; lx: number; ly: number; t0: number; moved: boolean; pinched: boolean;
  samples: [number, number, number][]; touch: boolean; pinch?: Pinch | null;
}
/** A Path2D that d3-geo accepts as its context (see GeoPath2D in createMap). */
type GeoPath2D = Path2D & { beginPath(): void };
type Sink = GeoPath2D | CanvasRenderingContext2D;

// ===================================================================== labels
class Grid {
  c: number; cols: number; rows: number; a: Uint8Array; w: number; h: number;
  constructor(w: number, h: number, cell = 8) { this.c = cell; this.w = w; this.h = h; this.cols = Math.ceil(w / cell) + 1; this.rows = Math.ceil(h / cell) + 1; this.a = new Uint8Array(this.cols * this.rows); }
  scan(r: Rect, set: boolean) {
    const c = this.c;
    const i0 = Math.max(0, Math.floor(r[0] / c)), i1 = Math.min(this.cols - 1, Math.floor(r[2] / c));
    const j0 = Math.max(0, Math.floor(r[1] / c)), j1 = Math.min(this.rows - 1, Math.floor(r[3] / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * this.cols + i;
      if (set) this.a[k] = 1; else if (this.a[k]) return false;
    }
    return true;
  }
  free(r: Rect) { return r[0] >= 0 && r[1] >= 0 && r[2] <= this.w && r[3] <= this.h && this.scan(r, false); }
  mark(r: Rect) { this.scan(r, true); }
  cost(r: Rect) {
    const c = this.c;
    let n = r[0] < 0 || r[2] > this.w || r[1] < 0 || r[3] > this.h ? 1000 : 0;
    for (let j = Math.max(0, Math.floor(r[1] / c)); j <= Math.min(this.rows - 1, Math.floor(r[3] / c)); j++) {
      for (let i = Math.max(0, Math.floor(r[0] / c)); i <= Math.min(this.cols - 1, Math.floor(r[2] / c)); i++) n += this.a[j * this.cols + i]!;
    }
    return n;
  }
}

// ======================================================================= init
export function createMap(mount: HTMLElement, db: DB): MapApi {
  const DB = db;
  const el = mount;
  // d3-geo draws into its context with moveTo/lineTo/arc/closePath and never calls beginPath, so a Path2D works
  // as one; the subclass only satisfies the type. Declared here because Path2D is browser-only.
  const GeoPath2D = class extends Path2D { beginPath() { /* a Path2D starts empty; nothing to reset */ } };
  let W = 0, H = 0, DPR = 1;
  let mode: 'globe' | 'flat' = atlas.get().projection === 'flat' ? 'flat' : 'globe';
  const V = { rot: [-HOME[0], -HOME[1]] as Pt, gk: 1, cx: 0, cy: 0, fk: 1, off: [0, 0] as Pt };
  let offTarget = 0;
  let gBase = 1, s0 = 1;
  const ortho = d3.geoOrthographic().clipAngle(90);
  const flat = d3.geoEqualEarth();
  // Direct-projection parameters for shapes that need no clipping (see traceShape): most of the world, most frames.
  const fastQ: FastQ = { cl: 1, sl: 0, cp: 1, sp: 0, k: 1, tx: 0, ty: 0 };
  const P0 = d3.geoEqualEarth().scale(1).translate([0, 0]);
  let sphereUnit: Bounds = [[-3, -1.5], [3, 1.5]];
  let proj: d3.GeoProjection = ortho;
  const geoList: GeoRec[] = [];  // country geometry records, smallest first (picking order)
  let labelOrder: GeoRec[] = [];  // largest first
  const geoBy = new Map<string, GeoRec>();
  const paths = new Map<string, Path2D>(); // iso3 → Path2D for the current frame
  let scene: Scene | null = null;
  let hits: { markers: HitMarker[]; arcs: HitArc[] } = { markers: [], arcs: [] };
  let hover: Hit | null = null, tipHtml = '';
  let hl: { iso3: string[]; lonlat?: [number, number] } | null = null;
  let interacting = false, endTimer: ReturnType<typeof setTimeout> | undefined;
  /** The pending "In view" update (see scheduleInView). */
  let inViewTimer = 0;
  let motion: Motion | null = null;
  let frame = 0, needBase = false, needOver = false, lastNow = 0;
  let colors: Colors | null = null;
  /** Hatch patterns by colour and device pixel ratio (the disputed lens hatches each area in its state's colour). */
  const hatches = new Map<string, CanvasPattern>();
  const dimCache = new Map<string, string>();
  const measure = new Map<string, number>();
  const labelRects = new Map<string, Rect>();
  const topLabels: { lines: string[]; x: number; y: number; size: number; font: string }[] = [];
  const geoMeta = new WeakMap<Feature, PolyMeta>(); // feature → {bbox, area, levels of detail}
  let pendingVisible = false;
  let offTimers: ReturnType<typeof setTimeout>[] = [];
  const gratPacks = new Map<object, PackedRing[]>();
  // lens lines (pipelines): packed once per item; a 2° grid of their segments for picking, rebuilt per scene
  type LineRec = { lines: Position[][]; pk: Partial<Record<Level, PackedRing[]>>; ext: Partial<Record<Level, Float32Array>>; cap: Cap | null };
  const lineRecs = new WeakMap<Position[][], LineRec>();
  let provinces: ProvincesLayer | null | undefined;
  let riverSets: { src: River[]; sets: [number, { lines: Position[][] }[]][] } | null = null;
  let lineGrid: { sc: Scene; cells: Map<number, [LineItem, number, number][]> } | null = null;
  // base-layer points (oil and gas fields) where the last base frame drew them, for picking and hover rings
  let pointHits: { x: number; y: number; r: number; p: PointItem }[] = [];
  let drag: Drag | null = null;
  const ptrs = new Map<number, { x: number; y: number }>();
  let hoverReq: [number, number, number, number, boolean] | null = null, hoverRaf = 0;

  // ---- teardown bookkeeping
  let destroyed = false;
  const ac = new AbortController();
  const { signal } = ac;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  const cancel = (id: ReturnType<typeof setTimeout> | undefined) => { if (id === undefined) return; clearTimeout(id); timers.delete(id); };

  el.classList.add('map-root');
  el.tabIndex = 0;
  el.setAttribute('role', 'application');
  el.setAttribute('aria-label', t('map.aria'));
  const baseC = makeCanvas('map-layer map-base');
  const overC = makeCanvas('map-layer map-over');
  const ctx2d = [baseC.getContext('2d'), overC.getContext('2d')] as const;
  if (!ctx2d[0] || !ctx2d[1]) {
    clearDom();
    throw new Error('[atlas] the map needs Canvas 2D');
  }
  const bctx: CanvasRenderingContext2D = ctx2d[0], octx: CanvasRenderingContext2D = ctx2d[1];
  prepGeometry();

  bindInput();
  const unbindStore = bindStore();
  // the base layers' files arrive after the first draw
  const offBasemap = subscribeBasemap(() => { if (!destroyed) request(true); });
  // the Defense industries list arrives after its lens opens: colour the states then
  const offUcdp = subscribeUcdp(() => { if (!destroyed) { scene = null; request(true); } });
  const offMilsites = subscribeMilsites(() => { if (!destroyed) { scene = null; request(true); } });
  const offPorts = subscribePorts(() => { if (!destroyed) { scene = null; request(true); } });
  const offBlocs = subscribeMemberships(() => { if (!destroyed) { scene = null; request(true); } });
  const offDisp = subscribeDisplacement(() => { if (!destroyed) { scene = null; request(true); } });
  const offViol = subscribeViolence(() => { if (!destroyed) { scene = null; request(true); } });
  const offMinerals = subscribeMinerals(() => { if (!destroyed) { scene = null; request(true); } });
  const offSan = subscribeSanctions(() => { if (!destroyed) { scene = null; request(true); } });
  const offFood = subscribeFood(() => { if (!destroyed) { scene = null; request(true); } });
  const offAid = subscribeAid(() => { if (!destroyed) { scene = null; request(true); } });
  const offPeace = subscribePeace(() => { if (!destroyed) { scene = null; request(true); } });
  const offDisasters = subscribeDisasters(() => { if (!destroyed) { scene = null; request(true); } });
  const offPetro = subscribePetro(() => { if (!destroyed) { scene = null; request(true); } });
  // the chokepoints' hover lines read the transits
  const offTransits = subscribeTransits(() => { if (!destroyed) { scene = null; request(true); } });
  const offTraffic = subscribeTraffic(() => { if (!destroyed) { scene = null; request(true); } });
  const offContainers = subscribeContainers(() => { if (!destroyed) { scene = null; request(true); } });
  const offArms = subscribeArms(() => { if (!destroyed) { scene = null; request(true); } });
  // a part of the atlas's own data that arrives after the first load (data/parts.ts)
  const offParts = subscribeParts(() => { if (!destroyed) { scene = null; request(true); } });
  const ro = new ResizeObserver(() => resize());
  ro.observe(el);
  // the tour's card appears, grows and goes: the clear part of the stage follows it
  // (the card's element is the player's own once its code is in: the observer follows it when a tour starts)
  let tourCard: HTMLElement | null = null;
  const roTour = new ResizeObserver(() => scheduleOffset());
  function watchTour() {
    const tc = document.getElementById('tour');
    if (tc === tourCard) return;
    roTour.disconnect();
    tourCard = tc;
    if (tc) roTour.observe(tc);
  }
  watchTour();
  resize();

  // canvas text needs the web fonts loaded before measuring; redraw once they arrive
  const X0 = xc();
  Promise.all([
    document.fonts?.load(`500 12px ${X0.font}`, 'عربي Abc'),
    document.fonts?.load(`600 12px ${X0.font}`, 'عربي Abc'),
  ]).then(() => { if (destroyed) return; measure.clear(); request(true); }).catch(() => { /* fonts are optional: canvas text falls back to the system face */ });
  document.fonts?.addEventListener?.('loadingdone', () => { measure.clear(); request(true); }, { signal });

  function makeCanvas(cls: string) {
    const c = document.createElement('canvas');
    c.className = cls;
    c.dir = dir();
    c.setAttribute('aria-hidden', 'true');
    el.append(c);
    return c;
  }

  function prepGeometry() {
    const unit = d3.geoPath(P0);
    sphereUnit = unit.bounds({ type: 'Sphere' });
    // culling and picking prefilters are computed on the coarse copy and padded past its 0.12° error
    const pad = 0.2, padU = 0.004;
    for (const c of DB.countries.values()) {
      const f = c.feature;
      const coarse = simplifyFeature(f, TOL_COARSE);
      const cap = capOf([coarse.geometry]) || { center: [c.lon ?? 0, c.lat ?? 0] as LonLat, r: 0.1 };
      const [[w, s], [e, n]] = d3.geoBounds(coarse);
      const am = w > e || w < -179.9 || e > 179.9;
      const [[ux0, uy0], [ux1, uy1]] = unit.bounds(coarse);
      const g: GeoRec = {
        iso3: c.iso3, c, full: f, coarse, fine: null,
        bbox: [[w - pad, Math.max(-90, s - pad)], [e + pad, Math.min(90, n + pad)]],
        cap: { center: cap.center, r: cap.r + 0.03 },
        ub: [[ux0 - padU, uy0 - padU], [ux1 + padU, uy1 + padU]],
        area: c.areaKm2 || 0, am,
      };
      geoList.push(g);
      geoBy.set(c.iso3, g);
    }
    geoList.sort((a, b) => a.area - b.area);
    labelOrder = [...geoList].reverse().filter((g) => g.c.lon != null && g.iso3 !== 'ATA');
    // the medium level of detail is built after first paint
    later(() => { for (const g of geoList) g.fine = simplifyFeature(g.full, TOL_FINE, 1); request(true); }, 300);
  }

  /** Main-body geometry of a country for fitting flights (built on first use). */
  function focusOf(iso: string): Geometry | null {
    const g = geoBy.get(iso);
    if (!g) return null;
    return g.focus || (g.focus = focusGeometry(g.full));
  }

  /** Cached bounds, area and level-of-detail copies for a lens polygon (ethnic extents, disputed areas). */
  function meta(f: Feature): PolyMeta {
    let m = geoMeta.get(f);
    if (!m) {
      const coarse = simplifyFeature(f, TOL_COARSE), b = d3.geoBounds(coarse), cap = capOf([coarse.geometry]);
      m = {
        bbox: d3.geoBounds(f), area: d3.geoArea(f), coarse, fine: simplifyFeature(f, TOL_FINE, 1), full: f,
        cap: cap && { center: cap.center, r: cap.r + 0.03 }, am: b[0][0] > b[1][0] || b[0][0] < -179.9 || b[1][0] > 179.9,
      };
      geoMeta.set(f, m);
    }
    return m;
  }

  /**
   * Trace a shape record ({full, coarse, fine, cap, am}) at a level of detail into a Path2D or context.
   * Shapes wholly on the near side of the globe (or clear of the antimeridian on the flat map) are projected
   * directly from packed arrays; only shapes that cross the horizon or the antimeridian go through d3's clipping.
   * Returns false when the shape is on the far side.
   */
  function traceShape(rec: ShapeRec, level: Level, cen: LonLat, clipPath: d3.GeoPath, target: Sink): boolean {
    const key: Level = rec[level] ? level : 'full';
    const geo = rec[key] ?? rec.full;
    const store = rec.pk || (rec.pk = {});
    const pk = store[key] || (store[key] = packFeature(geo, P0));
    if (mode === 'flat') {
      if (rec.am) clipPath.context(target)(geo);
      else traceFlat(target, pk.rings, fastQ);
      return true;
    }
    const half = Math.PI / 2;
    if (rec.cap) {
      const d = d3.geoDistance(cen, rec.cap.center);
      if (d - rec.cap.r > half + 0.04) return false;
      if (d + rec.cap.r < half - 0.01) { traceGlobe(target, pk.rings, fastQ); return true; }
    }
    // crossing the horizon: only the polygons that actually cross it go through d3's clipping
    let any = false;
    for (const part of pk.parts) {
      const d = viewAngle(fastQ, part.cx, part.cy, part.cz);
      if (d - part.r > half) continue;
      any = true;
      if (d + part.r < half - 0.005) traceGlobe(target, part.rings, fastQ);
      else clipPath.context(target)({ type: 'Polygon', coordinates: part.coords });
    }
    return any;
  }

  function drawGraticule(ctx: CanvasRenderingContext2D) {
    const grat = (absScale() * Math.PI) / 180 > 40 ? GRAT5 : GRAT10;
    let lines = gratPacks.get(grat);
    if (!lines) gratPacks.set(grat, (lines = packLines(grat, P0)));
    ctx.beginPath();
    (mode === 'globe' ? traceLinesGlobe : traceLinesFlat)(ctx, lines, fastQ);
  }

  // ================================================================= projection
  function baseScale() { return mode === 'globe' ? gBase : s0; }
  function absScale() { return mode === 'globe' ? gBase * V.gk : s0 * V.fk; }
  function gBaseFor(w: number, h: number) { return (Math.min(w, h) / 2) * 0.86; }
  function s0For(w: number, h: number) { return d3.geoEqualEarth().fitExtent([[14, 14], [Math.max(15, w - 14), Math.max(15, h - 14)]], { type: 'Sphere' }).scale(); }

  function updateProjection() {
    const tx = W / 2 + V.off[0], ty = H / 2 + V.off[1];
    if (mode === 'globe') {
      proj = ortho.rotate([V.rot[0], V.rot[1], 0]).scale(gBase * V.gk).translate([tx, ty]);
    } else {
      const s = s0 * V.fk;
      proj = flat.scale(s).translate([tx - V.cx * s, ty - V.cy * s]);
    }
    proj.precision(interacting ? 1 : 0.5);
    const [tx2, ty2] = proj.translate();
    fastQ.k = proj.scale(); fastQ.tx = tx2; fastQ.ty = ty2;
    if (mode === 'globe') {
      const l = (V.rot[0] * Math.PI) / 180, p = (V.rot[1] * Math.PI) / 180;
      fastQ.cl = Math.cos(l); fastQ.sl = Math.sin(l); fastQ.cp = Math.cos(p); fastQ.sp = Math.sin(p);
    }
  }

  function centerLL(): LonLat {
    if (mode === 'globe') return [-V.rot[0], -V.rot[1]];
    const ll = P0.invert?.([V.cx, V.cy]);
    return ll && Number.isFinite(ll[0]) ? ll : [0, 0];
  }

  function setView(c: LonLat, s: number) {
    if (mode === 'globe') { V.rot = [-c[0], clamp(-c[1], -88, 88)]; V.gk = clampK(s / gBase); }
    else { const u = P0(c); if (u) { V.cx = u[0]; V.cy = u[1]; } V.fk = clampK(s / s0); }
  }

  function clampFlat() {
    const s = s0 * V.fk;
    const [[x0, y0], [x1, y1]] = sphereUnit;
    const hw = W / 2 / s, hh = H / 2 / s;
    const fit = (v: number, lo: number, hi: number, half: number) => {
      const a = lo + half * 0.94, b = hi - half * 0.94;
      return a > b ? (lo + hi) / 2 : clamp(v, a, b);
    };
    V.cx = fit(V.cx, x0, x1, hw);
    V.cy = fit(V.cy, y0, y1, hh);
  }

  function panBy(dx: number, dy: number) {
    if (mode === 'globe') {
      const s = 180 / (Math.PI * gBase * V.gk);
      V.rot[0] = ((V.rot[0] + dx * s + 540) % 360) - 180;
      V.rot[1] = clamp(V.rot[1] - dy * s, -88, 88);
    } else {
      const s = s0 * V.fk;
      V.cx -= dx / s;
      V.cy -= dy / s;
      clampFlat();
    }
  }

  function zoomAt(f: number, x = W / 2 + V.off[0], y = H / 2 + V.off[1]) {
    updateProjection();
    if (mode === 'globe') {
      const before = proj.invert?.([x, y]);
      V.gk = clampK(V.gk * f);
      if (before && Number.isFinite(before[0]) && d3.geoDistance(before, centerLL()) < 1.2) {
        updateProjection();
        const after = proj(before);
        if (after) panBy(clamp(x - after[0], -300, 300), clamp(y - after[1], -300, 300));
      }
    } else {
      const ox = W / 2 + V.off[0], oy = H / 2 + V.off[1];
      const s = s0 * V.fk, ux = V.cx + (x - ox) / s, uy = V.cy + (y - oy) / s;
      V.fk = clampK(V.fk * f);
      const s2 = s0 * V.fk;
      V.cx = ux - (x - ox) / s2;
      V.cy = uy - (y - oy) / s2;
      clampFlat();
    }
  }

  /** Screen point of [lon, lat] if it is on the visible side and near the frame; else null. */
  function projectVisible(ll: LonLat | null | undefined, cen: LonLat, maxAng = 1.53): Pt | null {
    if (!ll || !Number.isFinite(ll[0])) return null;
    if (mode === 'globe' && d3.geoDistance(ll, cen) > maxAng) return null;
    const p = proj(ll);
    if (!p || !Number.isFinite(p[0])) return null;
    if (p[0] < -60 || p[0] > W + 60 || p[1] < -60 || p[1] > H + 60) return null;
    return p;
  }

  function invert(x: number, y: number): LonLat | null {
    const ll = proj.invert?.([x, y]);
    if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return null;
    if (mode === 'globe') return d3.geoDistance(ll, centerLL()) <= Math.PI / 2 ? ll : null;
    const back = proj(ll);
    return back && Math.hypot(back[0] - x, back[1] - y) < 1.5 ? ll : null;
  }

  function countryVisible(g: GeoRec, cen: LonLat) {
    if (mode === 'globe') return d3.geoDistance(cen, g.cap.center) - g.cap.r < Math.PI / 2 + 0.04;
    const s = s0 * V.fk, [tx, ty] = proj.translate();
    return tx + g.ub[1][0] * s >= -2 && tx + g.ub[0][0] * s <= W + 2 && ty + g.ub[1][1] * s >= -2 && ty + g.ub[0][1] * s <= H + 2;
  }

  function lod(): Level {
    const pxPerDeg = (absScale() * Math.PI) / 180;
    if (interacting) return pxPerDeg < 16 || !geoList[0]?.fine ? 'coarse' : 'fine';
    return pxPerDeg < 28 && geoList[0]?.fine ? 'fine' : 'full';
  }

  // ===================================================================== colors
  function xc(): Colors {
    const P = pal();
    if (colors && colors.P === P) return colors;
    const dark = P.dark;
    const rgba = (c: string, a: number) => { const x = d3.color(c); if (!x) return c; x.opacity = a; return x.formatRgb(); };
    const surface = cssVar('--surface');
    dimCache.clear();
    colors = {
      P,
      bg: cssVar('--bg'),
      surface,
      ink: cssVar('--accent-ink'),
      font: cssVar('--font-ui') || 'sans-serif',
      fontData: cssVar('--font-data') || 'monospace',
      oceanHi: d3.interpolateLab(P.ocean, dark ? P.fg3 : surface)(dark ? 0.1 : 0.55),
      // rivers: the sea's hue, lifted toward blue so they read as water on any land fill
      river: d3.interpolateLab(P.ocean, dark ? '#6aa6dc' : '#3f87c4')(dark ? 0.6 : 0.55),
      // water names: the rivers' blue, softened toward the muted ink
      waterInk: d3.interpolateLab(P.fg3, dark ? '#7fb4e4' : '#2f6fa8')(dark ? 0.55 : 0.6),
      glow: rgba(P.fg3, dark ? 0.2 : 0.16),
      glow0: rgba(P.fg3, 0),
      limb0: rgba(dark ? cssVar('--bg') : P.fg3, 0),
      limb: rgba(dark ? cssVar('--bg') : P.fg3, dark ? 0.55 : 0.2),
      rim: rgba(P.coast, dark ? 0.9 : 0.7),
      dimTo: dark ? d3.interpolateLab(P.landMuted, P.ocean)(0.25) : P.landMuted,
    };
    return colors;
  }

  function dim(col: string, X: Colors, t: number) {
    const k = `${col} ${t}`;
    let d = dimCache.get(k);
    if (!d) dimCache.set(k, (d = d3.interpolateLab(col, X.dimTo)(t)));
    return d;
  }

  /** Diagonal lines in a colour (`width` in CSS pixels), or with `dots` a grid of fine dots. */
  function hatchPattern(ctx: CanvasRenderingContext2D, P: Palette, color = P.hatch, width = HATCH_WIDTH, dots = false, gap = HATCH_GAP): CanvasPattern | string {
    const key = color + '|' + DPR + '|' + width + '|' + gap + (dots ? '|dots' : ''), cached = hatches.get(key);
    if (cached) return cached;
    const px = Math.max(4, Math.round((dots ? 5 : gap) * DPR));
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    if (!g) return 'transparent';
    if (dots) {
      g.fillStyle = color;
      g.beginPath(); g.arc(px / 2, px / 2, Math.max(0.8, 0.95 * DPR), 0, TAU); g.fill();
    } else {
      g.strokeStyle = color;
      g.lineWidth = Math.max(1, width * DPR);
      g.beginPath();
      for (const o of [-px, 0, px]) { g.moveTo(o, px); g.lineTo(o + px, 0); }
      g.stroke();
    }
    const pat = ctx.createPattern(c, 'repeat');
    if (!pat) return 'transparent';
    try { pat.setTransform(new DOMMatrix([1 / DPR, 0, 0, 1 / DPR, 0, 0])); } catch { /* engines without pattern transforms draw device-scale tiles */ }
    hatches.set(key, pat);
    return pat;
  }

  // ===================================================================== render
  function request(base = true) {
    if (destroyed) return;
    if (base) needBase = true;
    needOver = true;
    if (!frame) frame = requestAnimationFrame(loop);
  }

  function loop(now: number) {
    frame = 0;
    const dt = lastNow ? Math.min(64, now - lastNow) : 16;
    lastNow = now;
    let moving = false;
    if (motion) {
      needBase = true;
      if (motion.step(now)) { motion = null; endInteraction(0); } else moving = true;
    }
    if (V.off[1] !== offTarget) {
      const d = offTarget - V.off[1];
      V.off[1] = Math.abs(d) < 0.5 || reducedMotion() ? offTarget : V.off[1] + d * Math.min(1, dt / 110);
      needBase = true;
      if (V.off[1] !== offTarget) moving = true;
    }
    if (!W) return;
    if (!scene) {
      try { scene = buildScene(DB, atlas.get(), pal()); } catch (err) { console.error('[atlas] map scene failed', err); scene = emptyScene(); }
    }
    if (needBase) { renderBase(scene); scheduleInView(); }
    if (needBase || needOver) renderOverlay(scene, now);
    needBase = needOver = false;
    if (moving) frame = requestAnimationFrame(loop);
    else if (pulsing()) { needOver = true; frame = requestAnimationFrame(loop); }
    else lastNow = 0;
  }

  // ---- what the frame shows, for the lens card's "In view" list: worked out a moment after the map settles
  function scheduleInView() {
    clearTimeout(inViewTimer);
    inViewTimer = window.setTimeout(() => { if (!interacting && !motion && !destroyed) computeInView(); }, 300);
  }
  function computeInView() {
    const sc = scene;
    if (!sc || !W) return;
    const cen = centerLL();
    const inside = (ll: LonLat | null | undefined) => {
      const q = projectVisible(ll, cen);
      return !!q && q[0] >= 0 && q[0] <= W && q[1] >= 0 && q[1] <= H;
    };
    const out: InViewItem[] = [];
    // lines first, then points, then markers: the list groups kinds in this order
    for (const ls of sc.lines) {
      for (const it of ls.items) {
        // a line is in view when its ends or the middle of its longest part are
        const part = it.lines.reduce((a, b) => (b.length > a.length ? b : a), it.lines[0] ?? []);
        const probe = [part[0], part[Math.floor(part.length / 2)], part[part.length - 1]];
        if (probe.some((pt) => pt && inside(pt as LonLat))) out.push({ kind: it.kind, id: it.id, r: ls.width, v: it.v ?? 0 });
      }
    }
    for (const p of sc.points) if (inside(p.lonlat)) out.push({ kind: p.kind, id: p.id, r: p.r, v: p.v ?? 0 });
    for (const m of sc.markers) if (m.id && inside(m.lonlat)) out.push({ kind: m.kind, id: m.id, r: m.r, v: 0 });
    // areas (disputed territories) by a point inside them, ranked by size
    for (const p of sc.polys) if (p.kind && p.id && p.at && inside(p.at)) out.push({ kind: p.kind, id: p.id, r: 5, v: p.v ?? 0 });
    setInView(out);
  }

  function pulsing() { return !!scene?.pulse && !reducedMotion() && !atlas.get().view && !document.hidden; }

  function renderNow() {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    needBase = needOver = true;
    loop(performance.now());
  }

  function renderBase(sc: Scene) {
    const P = pal(), X = xc(), ctx = bctx, S = atlas.get();
    updateProjection();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = X.bg;
    ctx.fillRect(0, 0, W, H);
    const path = d3.geoPath(proj, ctx);
    const cen = centerLL();

    drawSphere(ctx, path, P, X);
    if (S.layers.graticule) {
      drawGraticule(ctx);
      ctx.strokeStyle = P.graticule;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    // project every visible country once into a Path2D; fills, strokes, outlines and hover reuse it
    paths.clear();
    const level = lod();
    const clipPath = d3.geoPath(proj);
    for (const g of geoList) {
      if (!countryVisible(g, cen)) continue;
      const p2 = new GeoPath2D();
      if (traceShape(g, level, cen, clipPath, p2)) paths.set(g.iso3, p2);
    }
    drawLand(ctx, sc, S, P, X);
    if (S.layers.provinces) {
      if (provinces) provinces.lines(ctx, S, cen, P);
      // the layer's code and data arrive the first time it is switched on (features/map/provinces.ts)
      else if (provinces === undefined) {
        provinces = null;
        void import('../provinces').then((m) => {
          provinces = m.makeProvinces(paths, () => absScale() / baseScale(), () => interacting || !!motion, () => [W, H], traceItems, projectVisible, textW, drawText, () => { if (!destroyed) request(true); });
          if (!destroyed) request(true);
        });
      }
    }
    if (S.layers.rivers) drawRivers(ctx, cen, X);
    for (const p of sc.under) drawPoly(ctx, clipPath, cen, level, p, P);
    for (const p of sc.polys) drawPoly(ctx, clipPath, cen, level, p, P);
    drawBubbles(ctx, sc, cen, P);
    for (const ls of sc.lines) drawLineSet(ctx, ls, cen);
    drawPoints(ctx, sc, cen, P);
    if (mode === 'globe') drawLimb(ctx, X);
    drawLabels(ctx, sc, S, P, X, cen);
  }

  function drawSphere(ctx: CanvasRenderingContext2D, path: d3.GeoPath, P: Palette, X: Colors) {
    if (mode === 'globe') {
      const [cx, cy] = proj.translate(), r = proj.scale();
      const glow = ctx.createRadialGradient(cx, cy, r * 0.98, cx, cy, r * 1.075);
      glow.addColorStop(0, X.glow);
      glow.addColorStop(1, X.glow0);
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.075, 0, TAU); ctx.fill();
      const sea = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
      sea.addColorStop(0, X.oceanHi);
      sea.addColorStop(1, P.ocean);
      ctx.fillStyle = sea;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); path({ type: 'Sphere' });
      ctx.fillStyle = X.oceanHi;
      ctx.fill();
      ctx.strokeStyle = X.rim;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  function drawLimb(ctx: CanvasRenderingContext2D, X: Colors) {
    const [cx, cy] = proj.translate(), r = proj.scale();
    const g = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r);
    g.addColorStop(0, X.limb0);
    g.addColorStop(1, X.limb);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = X.rim;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawLand(ctx: CanvasRenderingContext2D, sc: Scene, S: AtlasState, P: Palette, X: Colors) {
    const all = new Path2D();
    for (const p of paths.values()) all.addPath(p);
    ctx.lineJoin = 'round';
    // coast: a wide stroke whose inner half the fills cover, leaving a hairline outside the land
    ctx.strokeStyle = P.coast;
    ctx.lineWidth = 1.3;
    ctx.stroke(all);
    // zoomed out with a far view: the states fade from their near fills to the far ones over the last fifth of the zoom range
    const t = farness(sc);
    for (const [iso, p] of paths) {
      let col = sc.fill.get(iso) || P.land;
      if (t > 0) { const f = sc.far!.fill.get(iso) || col; col = t >= 1 ? f : d3.interpolateRgb(col, f)(t); }
      if (sc.emph && !sc.emph.has(iso)) col = dim(col, X, sc.emphT);
      ctx.fillStyle = col;
      ctx.fill(p);
    }
    // a second colour striped over the fill; fine dots in the land's colour
    for (const [iso, col] of sc.stripes) { const p = paths.get(iso); if (p) { ctx.fillStyle = hatchPattern(ctx, P, col, 2.2); ctx.fill(p); } }
    if (sc.dots.size) {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = hatchPattern(ctx, P, P.land, 1, true);
      for (const iso of sc.dots) { const p = paths.get(iso); if (p) ctx.fill(p); }
      ctx.globalAlpha = 1;
    }
    if (sc.hatch.size) {
      ctx.globalAlpha = sc.hatchAlpha;
      ctx.fillStyle = hatchPattern(ctx, P, P.hatch, sc.hatchWidth, false, sc.hatchGap);
      for (const iso of sc.hatch) { const p = paths.get(iso); if (p) ctx.fill(p); }
      ctx.globalAlpha = 1;
    }
    if (S.layers.boundaries) {
      ctx.strokeStyle = P.border;
      ctx.lineWidth = 0.6;
      ctx.stroke(all);
    }
  }

  /**
   * Natural Earth rivers: the largest from the world view, smaller ones as the map zooms in (by their scale rank),
   * as thin water lines under everything the lens draws.
   */
  function drawRivers(ctx: CanvasRenderingContext2D, cen: LonLat, X: Colors) {
    const R = getRivers();
    if (!R) return;
    if (riverSets?.src !== R) {
      const by = new Map<number, { lines: Position[][] }[]>();
      for (const r of R) { let a = by.get(r.rank); if (!a) by.set(r.rank, (a = [])); a.push({ lines: r.lines }); }
      riverSets = { src: R, sets: [...by].sort((a, b) => a[0] - b[0]) };
    }
    const k = absScale() / baseScale();
    const maxRank = riverRank(k);
    const zw = Math.sqrt(lineZoom());
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = X.river;
    ctx.globalAlpha = 0.9;
    for (const [rank, items] of riverSets.sets) {
      if (rank > maxRank) break;
      const path = new Path2D();
      traceItems(path, items, cen);
      ctx.lineWidth = (rank <= 1 ? 1.5 : rank <= 3 ? 1.1 : 0.8) * zw;
      ctx.stroke(path);
    }
    ctx.globalAlpha = 1;
  }

  /** Proportional circles (warheads, followers): a light veil with a firm rim, so they read over any state fill and
   *  over each other; largest first. A coloured circle takes a stronger veil. */
  function drawBubbles(ctx: CanvasRenderingContext2D, sc: Scene, cen: LonLat, P: Palette) {
    for (const b of sc.bubbles) {
      const p = projectVisible(b.lonlat, cen);
      if (!p) continue;
      const col = b.color || P.fg;
      ctx.beginPath();
      ctx.arc(p[0] + (b.dx ?? 0), p[1], b.r, 0, TAU);
      ctx.globalAlpha = b.color ? 0.38 : 0.16; ctx.fillStyle = col; ctx.fill();
      ctx.globalAlpha = 0.9; ctx.lineWidth = b.color ? 1.1 : 1.3; ctx.strokeStyle = col; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawPoly(ctx: CanvasRenderingContext2D, clipPath: d3.GeoPath, cen: LonLat, level: Level, p: Poly, P: Palette) {
    ctx.beginPath();
    if (!traceShape(meta(p.feature), level, cen, clipPath, ctx)) return;
    // a fill under the hatching when both are given (a disputed area tinted by its state)
    if (p.fill) { ctx.globalAlpha = p.fillAlpha ?? 1; ctx.fillStyle = p.fill; ctx.fill(); }
    if (p.hatch) { ctx.globalAlpha = p.hatchAlpha ?? 1; ctx.fillStyle = hatchPattern(ctx, P, p.hatchColor); ctx.fill(); }
    if (p.stroke) {
      ctx.globalAlpha = p.strokeAlpha ?? 1;
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = p.width || 1;
      ctx.setLineDash(p.dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }

  /** A line item packed at a level of detail (simplified copies are made on first use, like country shapes). */
  function lineRec(lines: Position[][]) {
    let r = lineRecs.get(lines);
    if (!r) {
      const cap = capOf([{ type: 'MultiLineString', coordinates: lines }]);
      r = { lines, pk: {}, ext: {}, cap: cap && { center: cap.center, r: cap.r + 0.01 } };
      lineRecs.set(lines, r);
    }
    return r;
  }
  /** Packed parts at a level, with each part's extent (degrees, the larger side of its box). */
  function linePack(r: LineRec, level: Level): [PackedRing[], Float32Array] {
    let pk = r.pk[level], ext = r.ext[level];
    if (!pk || !ext) {
      const tol = level === 'coarse' ? TOL_COARSE : level === 'fine' ? TOL_FINE : 0;
      const parts = tol ? r.lines.map((l) => simplifyLine(l, tol)) : r.lines;
      pk = r.pk[level] = packLines({ type: 'MultiLineString', coordinates: parts }, P0);
      ext = r.ext[level] = Float32Array.from(parts, (l) => {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of l) { x0 = Math.min(x0, p[0]!); x1 = Math.max(x1, p[0]!); y0 = Math.min(y0, p[1]!); y1 = Math.max(y1, p[1]!); }
        return Math.max(x1 - x0, y1 - y0);
      });
    }
    return [pk, ext];
  }

  /**
   * Trace line items into a path, projected point by point. Items wholly behind the globe are skipped; while the map
   * moves, so are items shorter than a pixel or two, and every item is drawn from its simplified copy.
   */
  function traceItems(target: Path2D, items: Pick<LineItem, 'lines'>[], cen: LonLat, level: Level = lod()) {
    // while moving, parts under ~3 px across are left out (they come back when the map settles)
    const minDeg = interacting ? 3 / ((absScale() * Math.PI) / 180) : 0;
    const half = Math.PI / 2 + 0.02;
    const c = d3.geoRotation([-cen[0], -cen[1]]), toRad = Math.PI / 180;
    for (const it of items) {
      const r = lineRec(it.lines);
      if (r.cap && 2 * (r.cap.r / toRad) < minDeg) continue;
      // on the globe, skip items wholly on the far side (angle of the cap centre from the view centre)
      if (mode === 'globe' && r.cap) {
        const [lon, lat] = c(r.cap.center);
        const ang = Math.acos(Math.max(-1, Math.min(1, Math.cos(lat * toRad) * Math.cos(lon * toRad))));
        if (ang - r.cap.r > half) continue;
      }
      const [pk, ext] = linePack(r, level);
      (mode === 'flat' ? traceLinesFlat : traceLinesGlobe)(target, minDeg ? pk.filter((_, i) => ext[i]! >= minDeg) : pk, fastQ);
    }
  }

  /** Lines thicken as the map zooms in, so trunk lines stay legible and have room to read as pipes. */
  const lineZoom = () => clamp(Math.pow(absScale() / baseScale(), 0.4), 1, 3);

  /**
   * How much of a pipe a tube line set shows: 0 a flat line (the world view, and always while the map moves),
   * 1 a shaded tube (regional view), 2 a raised tube with a cast shadow and joint rings (close up).
   */
  function tubeLevel(): 0 | 1 | 2 {
    if (interacting) return 0;
    const k = absScale() / baseScale();
    return k >= 7 ? 2 : k >= 2.5 ? 1 : 0;
  }

  function drawLineSet(ctx: CanvasRenderingContext2D, ls: LineSet, cen: LonLat, over?: { color: string; extra: number; alpha: number }) {
    const path = new Path2D();
    traceItems(path, ls.items, cen);
    const w = ls.width * lineZoom() + (over?.extra ?? 0);
    // lines too thin to show their roundness stay flat at any zoom
    const level = !over && ls.tube && w >= 2 ? tubeLevel() : 0;
    const sections = level > 0 && ls.tube === 'sections' ? [w * 3.4, w * 1.4] : null;
    // round joins and caps cost a lot to rasterise across thousands of parts: only when the map is still
    ctx.lineJoin = interacting ? 'bevel' : 'round';
    if (ls.glow && !over) {
      ctx.globalAlpha = 0.5; ctx.strokeStyle = ls.glow; ctx.lineWidth = w + (level ? 4.4 : 3);
      ctx.lineCap = sections || interacting ? 'butt' : 'round'; ctx.setLineDash(sections ?? []);
      ctx.stroke(path);
    }
    ctx.lineCap = ls.cap === 'round' && !interacting ? 'round' : (ls.dash && !over) || interacting ? 'butt' : 'round';
    if (ls.casing) {
      ctx.globalAlpha = 0.85; ctx.strokeStyle = ls.casing; ctx.lineWidth = w + 2.4; ctx.setLineDash([]);
      ctx.stroke(path);
    }
    if (level) { drawTube(ctx, path, ls.color, w, level, sections); return; }
    ctx.globalAlpha = over?.alpha ?? ls.alpha;
    ctx.strokeStyle = over?.color ?? ls.color;
    ctx.lineWidth = w;
    // dotted lines need round caps; while moving (butt caps) their dots become short dashes so they stay visible
    ctx.setLineDash(over ? [] : ls.cap === 'round' && interacting ? [1.6, 2.4] : ls.dash ?? []);
    ctx.stroke(path);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /**
   * A pipe drawn in strokes: (close up) a shadow cast down and to the side away from a top-left light, a dark rim, the
   * body, a light core (nudged toward the light close up) and joint rings. `sections` draws pipe lengths with gaps.
   */
  function drawTube(ctx: CanvasRenderingContext2D, path: Path2D, color: string, w: number, level: 1 | 2, sections: number[] | null) {
    const [rim, hi] = shadesOf(color);
    ctx.lineCap = sections ? 'butt' : 'round';
    ctx.setLineDash(sections ?? []);
    if (level === 2) {
      ctx.save(); ctx.translate(w * 0.45, w * 0.55);
      ctx.globalAlpha = pal().dark ? 0.5 : 0.25; ctx.strokeStyle = '#000'; ctx.lineWidth = w + 2;
      ctx.stroke(path); ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = rim; ctx.lineWidth = w + 1.6; ctx.stroke(path);
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(path);
    ctx.save();
    if (level === 2) ctx.translate(-w * 0.16, -w * 0.2);
    ctx.globalAlpha = 0.9; ctx.strokeStyle = hi; ctx.lineWidth = Math.max(0.7, w * 0.3); ctx.stroke(path);
    ctx.restore();
    if (level === 2 && !sections) {
      ctx.lineCap = 'butt'; ctx.setLineDash([Math.max(1, w * 0.28), Math.max(14, w * 7)]);
      ctx.globalAlpha = 0.9; ctx.strokeStyle = rim; ctx.lineWidth = w + 1.8; ctx.stroke(path);
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /**
   * Base-layer points: a dot in the fuel colour (split in two for oil-and-gas fields), or the pictogram for the largest
   * ones and for all once the map is zoomed in (from about 4×). While the map moves, small points are left out.
   */
  /** How far into the scene's far view the map is: 0 near, 1 at a fifth below its zoom threshold or more. */
  function farness(sc: Scene): number {
    if (!sc.far) return 0;
    const k = absScale() / baseScale(), lo = sc.far.k * 0.8;
    return k >= sc.far.k ? 0 : k <= lo ? 1 : (sc.far.k - k) / (sc.far.k - lo);
  }

  function drawPoints(ctx: CanvasRenderingContext2D, sc: Scene, cen: LonLat, P: Palette) {
    pointHits = [];
    if (!sc.points.length) return;
    const k = absScale() / baseScale(), allPicto = !interacting && k >= 4;
    // in the far view only the large points (and the selection) stay, as landmarks over the coloured states
    const far = farness(sc) > 0.5;
    // a selection or an owner in focus: the other points are drawn faint, under the lit ones
    const f = sc.focus;
    const faint = (p: PointItem) => !!f && p.id !== f.id && (f.owner ? p.own !== f.owner : true);
    // on a light map the light halo does little for pale hues: each dot gets an outline in its own darker shade
    const light = d3.hsl(P.land).l > 0.6;
    // dots are batched by size (smallest first, so the large ones stay on top): per size, one path for the halos and
    // one per colour, so thousands of points stay cheap
    type Bucket = { halo: Path2D; rings: Path2D; fills: Map<string, Path2D>; strokes: Map<string, Path2D>; bubbles: Map<string, Path2D>; cores: Path2D; dots: Map<string, Path2D>; halves: { x: number; y: number; p: PointItem }[]; r: number; soft: number };
    // soft circles (the Organized violence lens's places) are smaller and paler from afar, full by SOFT_FULL_K
    const soft = softAt(k);
    const layers = [new Map<number, Bucket>(), new Map<number, Bucket>()]; // faint, lit
    const add = (m: Map<string, Path2D>, color: string) => { let path = m.get(color); if (!path) m.set(color, path = new Path2D()); return path; };
    const pictos: { x: number; y: number; p: PointItem; dim: boolean }[] = [];
    for (const p of sc.points) {
      if (far && !p.big && !p.keep) continue;
      if (interacting && p.r < 3 && k < 4) continue;
      const q = projectVisible(p.lonlat, cen);
      if (!q) continue;
      const [x, y] = q;
      const dim = faint(p);
      if ((allPicto || (p.big && !p.square)) && !p.dot) { pictos.push({ x, y, p, dim }); pointHits.push({ x, y, r: p.rp, p }); continue; }
      const buckets = layers[dim ? 0 : 1]!;
      // a soft circle has a bucket of its own (the negative key), at the size the zoom gives it
      const pr = p.soft ? p.r * soft : p.r, key = p.soft ? -p.r : p.r;
      let b = buckets.get(key);
      if (!b) buckets.set(key, b = { halo: new Path2D(), rings: new Path2D(), fills: new Map(), strokes: new Map(), bubbles: new Map(), cores: new Path2D(), dots: new Map(), halves: [], r: pr, soft: p.soft ? soft : 1 });
      if (p.bubble) {
        // a graduated circle (drawn below: a soft fill, a halo band, the rim in the colour)
        const path = add(b.bubbles, p.color);
        path.moveTo(x + pr, y); path.arc(x, y, pr, 0, TAU);
        if (p.core) { const c = add(b.dots, p.color), cr = Math.max(1.2, pr * 0.26); c.moveTo(x + cr, y); c.arc(x, y, cr, 0, TAU); }
      } else if (p.hollow) {
        b.rings.moveTo(x + p.r, y); b.rings.arc(x, y, p.r, 0, TAU);
        const path = add(b.strokes, p.color);
        path.moveTo(x + p.r, y); path.arc(x, y, p.r, 0, TAU);
      } else if (p.square) {
        // a mapped military site in the far view: a small square, the shape its symbol has up close
        b.halo.rect(x - p.r - 0.9, y - p.r - 0.9, 2 * p.r + 1.8, 2 * p.r + 1.8);
        add(b.fills, p.color).rect(x - p.r, y - p.r, 2 * p.r, 2 * p.r);
      } else {
        b.halo.moveTo(x + p.r + 0.9, y); b.halo.arc(x, y, p.r + 0.9, 0, TAU);
        const path = add(b.fills, p.color);
        path.moveTo(x + p.r, y); path.arc(x, y, p.r, 0, TAU);
        if (p.color2) b.halves.push({ x, y, p });
        if (p.core) { const cr = Math.max(1.1, p.r * 0.36); b.cores.moveTo(x + cr, y); b.cores.arc(x, y, cr, 0, TAU); }
      }
      pointHits.push({ x, y, r: Math.max(pr, 2.5), p });
    }
    layers.forEach((buckets, lit) => {
      ctx.globalAlpha = lit ? 1 : 0.28;
      for (const b of buckets.values()) {
        const r = b.r;
        ctx.fillStyle = P.halo; ctx.fill(b.halo);
        for (const [color, path] of b.fills) {
          ctx.fillStyle = color; ctx.fill(path);
          if (light) { ctx.strokeStyle = shadesOf(color)[0]; ctx.lineWidth = 0.8; ctx.stroke(path); }
        }
        for (const { x, y, p } of b.halves) { ctx.beginPath(); ctx.arc(x, y, p.r, -Math.PI / 2, Math.PI / 2); ctx.closePath(); ctx.fillStyle = p.color2!; ctx.fill(); }
        // rings (under construction): a dark band under a coloured one, so they read on land and sea
        ctx.strokeStyle = P.halo; ctx.lineWidth = 2.8; ctx.stroke(b.rings);
        ctx.lineWidth = 1.3;
        for (const [color, path] of b.strokes) { ctx.strokeStyle = light ? shadesOf(color)[0] : color; ctx.stroke(path); }
        // the light centre of the largest solid dots
        ctx.fillStyle = P.halo; ctx.fill(b.cores);
        // graduated circles: a soft fill, a halo band, the rim in the colour, and the top class's solid centre
        const base = ctx.globalAlpha;
        for (const [color, path] of b.bubbles) {
          ctx.globalAlpha = base * 0.3 * b.soft; ctx.fillStyle = color; ctx.fill(path);
          // the small circles keep a thin rim and no band, so a crowded coast stays legible
          if (r >= 4) { ctx.globalAlpha = base * 0.55 * b.soft; ctx.strokeStyle = P.halo; ctx.lineWidth = 2.4; ctx.stroke(path); }
          ctx.globalAlpha = base * (r >= 4 ? 1 : 0.85) * b.soft; ctx.strokeStyle = light ? shadesOf(color)[0] : color; ctx.lineWidth = r >= 4 ? 1.2 : 0.8; ctx.stroke(path);
          ctx.globalAlpha = base;
        }
        for (const [color, path] of b.dots) { ctx.fillStyle = light ? shadesOf(color)[0] : color; ctx.fill(path); }
      }
    });
    // symbols: the faint first, then the lit
    for (const pass of [true, false]) {
      ctx.globalAlpha = pass ? 0.28 : 1;
      for (const { x, y, p, dim } of pictos) {
        if (dim !== pass) continue;
        ctx.save(); ctx.translate(x, y); drawPicto(ctx, p.picto, p.rp, p.pictoColor, P); ctx.restore();
        if (p.hollow) ring(ctx, x, y, p.rp + 1.6, p.pictoColor, 1.1, P.halo);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Segment grid of the scene's lines: cell → [item, part, vertex index of the segment's end]. */
  function lineIndex(sc: Scene) {
    if (lineGrid?.sc === sc) return lineGrid.cells;
    const cells = new Map<number, [LineItem, number, number][]>();
    for (const ls of sc.lines) for (const it of ls.items) {
      it.lines.forEach((line, li) => {
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1]!, b = line[i]!;
          const x0 = Math.floor(Math.min(a[0]!, b[0]!) / LINE_CELL), x1 = Math.floor(Math.max(a[0]!, b[0]!) / LINE_CELL);
          const y0 = Math.floor(Math.min(a[1]!, b[1]!) / LINE_CELL), y1 = Math.floor(Math.max(a[1]!, b[1]!) / LINE_CELL);
          for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
            const k = (cy + 46) * 182 + cx + 91;
            const l = cells.get(k);
            if (l) l.push([it, li, i]); else cells.set(k, [[it, li, i]]);
          }
        }
      });
    }
    lineGrid = { sc, cells };
    return cells;
  }

  /** The nearest scene line within a few pixels of (x, y), searched in the grid cells around the pointer. */
  function pickLine(x: number, y: number, touch: boolean): Hit | null {
    if (!scene?.lines.length) return null;
    const ll = invert(x, y);
    if (!ll) return null;
    const cells = lineIndex(scene), cen = centerLL();
    let best: LineItem | null = null, bd = touch ? 12 : 5;
    const seen = new Set<string>();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      for (const [it, li, i] of cells.get(lineCell(ll[0] + dx * LINE_CELL, ll[1] + dy * LINE_CELL)) ?? []) {
        const key = `${it.id}:${li}:${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const line = it.lines[li]!;
        const p = projectVisible(line[i - 1] as LonLat, cen, 1.57), q = projectVisible(line[i] as LonLat, cen, 1.57);
        if (!p || !q) continue;
        const d = segDist(x, y, p[0], p[1], q[0], q[1]);
        if (d < bd) { bd = d; best = it; }
      }
    }
    return best ? { kind: best.kind, id: best.id } : null;
  }

  // ===================================================================== labels
  function textW(ctx: CanvasRenderingContext2D, font: string, s: string) {
    const k = font + '|' + s;
    let w = measure.get(k);
    if (w == null) { ctx.font = font; w = ctx.measureText(s).width; measure.set(k, w); }
    return w;
  }

  function wrapLabel(ctx: CanvasRenderingContext2D, font: string, text: string, max = 96) {
    const w = textW(ctx, font, text);
    if (w <= max || !text.includes(' ')) return { lines: [text], w };
    const mid = text.length / 2;
    let cut = -1;
    for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
    const a = text.slice(0, cut), b = text.slice(cut + 1);
    return { lines: [a, b], w: Math.max(textW(ctx, font, a), textW(ctx, font, b)) };
  }

  function drawText(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, size: number, font: string, fill: string, halo: string) {
    ctx.font = font;
    ctx.textAlign = 'center';
    const lh = size * 1.2;
    let yy = y - ((lines.length - 1) * lh) / 2;
    for (const ln of lines) {
      ctx.strokeStyle = halo;
      ctx.lineWidth = 3;
      ctx.strokeText(ln, x, yy);
      ctx.fillStyle = fill;
      ctx.fillText(ln, x, yy);
      yy += lh;
    }
  }

  function drawLabels(ctx: CanvasRenderingContext2D, sc: Scene, S: AtlasState, P: Palette, X: Colors, cen: LonLat) {
    labelRects.clear();
    topLabels.length = 0;
    const grid = new Grid(W, H);
    ctx.direction = dir();
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const pxPerKm = absScale() / 6371;

    // markers keep their footprint clear of text
    const named: [Marker, Pt, string][] = [];
    for (const m of sc.markers) {
      const p = projectVisible(m.lonlat, cen);
      if (!p) continue;
      const r = m.r + 2;
      grid.mark([p[0] - r, p[1] - r, p[0] + r, p[1] + r]);
      if (m.label) named.push([m, p, m.label]);
    }
    // marker names are always on: beside the marker, the other side, below, or forced beside it
    for (const [m, p, label] of named) {
      const size = 11.5, font = `600 ${size}px ${X.font}`;
      const w = textW(ctx, font, label), h = size + 4;
      const endSide = dir() === 'rtl' ? -1 : 1;
      const opts: Rect[] = [];
      for (const dy of [0, -h * 0.8, h * 0.8]) {
        for (const sd of [endSide, -endSide]) {
          const x0 = sd > 0 ? p[0] + m.r + 5 : p[0] - m.r - 5 - w;
          opts.push([x0 - 2, p[1] - h / 2 + dy, x0 + w + 2, p[1] + h / 2 + dy]);
        }
      }
      opts.push([p[0] - w / 2 - 2, p[1] + m.r + 3, p[0] + w / 2 + 2, p[1] + m.r + 3 + h]);
      opts.push([p[0] - w / 2 - 2, p[1] - m.r - 3 - h, p[0] + w / 2 + 2, p[1] - m.r - 3]);
      // first free slot; when all collide, the one overlapping the fewest cells (these names are always shown)
      const r = opts.find((o) => grid.free(o)) || opts.reduce((a, b) => (grid.cost(b) < grid.cost(a) ? b : a));
      grid.mark(r);
      drawText(ctx, [label], (r[0] + r[2]) / 2, (r[1] + r[3]) / 2, size, font, P.fg, P.halo);
    }

    // landmark names (fields, dams, plants) from mid zoom: beside their point where there is room, the largest first;
    // their points keep their footprint clear first, so one name never covers another landmark
    const k = absScale() / baseScale();
    if (sc.pins.length && k >= PIN_K) {
      const placed: [Pt, (typeof sc.pins)[number]][] = [];
      const far = farness(sc) > 0.5;
      for (const pin of [...sc.pins].sort((a, b) => b.pri - a.pri)) {
        if (far && !pin.big) continue; // in the far view only the large points are drawn
        const p = projectVisible(pin.lonlat, cen);
        if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
        // the footprint inset by half a cell and the names set a cell beyond it, so the grid never puts the two in one cell
        grid.mark([p[0] - pin.r + 4, p[1] - pin.r + 4, p[0] + pin.r - 4, p[1] + pin.r - 4]);
        placed.push([p, pin]);
      }
      const size = 11, font = `600 ${size}px ${X.font}`, endSide = dir() === 'rtl' ? -1 : 1;
      for (const [p, pin] of placed) {
        const w = textW(ctx, font, pin.text), h = size + 4;
        const opts: Rect[] = [];
        for (const sd of [endSide, -endSide]) {
          const x0 = sd > 0 ? p[0] + pin.r + 6 : p[0] - pin.r - 6 - w;
          opts.push([x0 - 2, p[1] - h / 2, x0 + w + 2, p[1] + h / 2]);
        }
        opts.push([p[0] - w / 2 - 2, p[1] + pin.r + 4, p[0] + w / 2 + 2, p[1] + pin.r + 4 + h]);
        opts.push([p[0] - w / 2 - 2, p[1] - pin.r - 4 - h, p[0] + w / 2 + 2, p[1] - pin.r - 4]);
        const r = opts.find((o) => grid.free(o));
        if (!r) continue;
        grid.mark(r);
        drawText(ctx, [pin.text], (r[0] + r[2]) / 2, (r[1] + r[3]) / 2, size, font, P.fg, P.halo);
      }
    }

    // the circles' figures, always shown, under each circle (the state's name keeps the centre)
    for (const b of sc.bubbles) {
      const p = b.text ? projectVisible(b.lonlat, cen) : null;
      if (!p) continue;
      const size = 11.5, font = `600 ${size}px ${X.fontData}`, h = size + 4;
      const w = textW(ctx, font, b.text), y = p[1] + Math.max(b.r, 9) + 10, x = p[0] + (b.dx ?? 0);
      grid.mark([x - w / 2 - 2, y - h / 2, x + w / 2 + 2, y + h / 2]);
      drawText(ctx, [b.text], x, y, size, font, P.fg, P.halo);
    }

    // lens labels (ethnic group names) before country names
    for (const lb of [...sc.labels].sort((a, b) => b.pri - a.pri)) {
      const p = projectVisible(lb.lonlat, cen, 1.35);
      if (!p) continue;
      const size = 11.5, font = `italic 500 ${size}px ${X.font}`;
      const { lines, w } = wrapLabel(ctx, font, lb.text, 110);
      const diam = 2 * Math.sqrt(lb.areaKm2 / Math.PI) * pxPerKm;
      const isSel = S.selection?.kind === lb.kind && S.selection.id === lb.id;
      if (!isSel && diam < w * 0.7) continue;
      const h = lines.length * size * 1.2;
      const r: Rect = [p[0] - w / 2 - 3, p[1] - h / 2, p[0] + w / 2 + 3, p[1] + h / 2];
      if (!grid.free(r)) continue;
      grid.mark(r);
      drawText(ctx, lines, p[0], p[1], size, font, P.fg, P.halo);
    }

    // country names, largest first; the selection and compared states go first
    const sel = S.selection?.kind === 'country' ? S.selection.id : null;
    const cmp = S.view === 'compare' ? S.compare.filter((x): x is string => !!x) : [];
    const first = new Set([sel, ...cmp].filter((x): x is string => !!x));
    const order = first.size ? [...[...first].map((iso) => geoBy.get(iso)).filter((g): g is GeoRec => !!g), ...labelOrder.filter((g) => !first.has(g.iso3))] : labelOrder;
    const badgeOf = new Map(sc.badges.filter((b) => b.type !== 'cmp').map((b) => [b.iso3, b.type]));
    const rtl = dir() === 'rtl';
    if (S.layers.labels && !sc.hideCountryLabels) {
      for (const g of order) {
        const c = g.c;
        const forced = first.has(g.iso3);
        const diam = 2 * Math.sqrt(g.area / Math.PI) * pxPerKm;
        if (!forced && diam < 16) continue;
        if (!paths.has(g.iso3) || c.lon == null || c.lat == null) continue;
        const p = projectVisible([c.lon, c.lat], cen, 1.32);
        if (!p) continue;
        const tier = g.area > 2.5e6 ? 0 : g.area > 6e5 ? 1 : 2;
        const size = [12.5, 12, 11][tier]!;
        const font = `${forced || tier === 0 ? 600 : 500} ${size}px ${X.font}`;
        const { lines, w } = wrapLabel(ctx, font, mapName(c));
        if (!forced && diam < w * 0.6) continue;
        const h = lines.length * size * 1.2;
        const r: Rect = [p[0] - w / 2 - 3, p[1] - h / 2 - 1, p[0] + w / 2 + 3, p[1] + h / 2 + 1];
        // room for the badge: the profile dot before the name (reading direction)
        const bt = badgeOf.get(g.iso3);
        if (bt === 'intel') { if (rtl) r[2] += 7; else r[0] -= 7; }
        if (!grid.free(r) && !(forced && r[0] >= 0 && r[2] <= W)) continue;
        grid.mark(r);
        labelRects.set(g.iso3, r);
        // the selected / compared names are repeated on the overlay so arcs and markers never cover them
        if (forced) topLabels.push({ lines, x: p[0], y: p[1], size, font });
        // country names step back when the lens labels its own features (ethnic groups) or a selection dims the rest
        const muted = (sc.emph && !sc.emph.has(g.iso3)) || sc.labels.length > 0;
        drawText(ctx, lines, p[0], p[1], size, font, forced ? P.fg : muted ? P.fg3 : P.fg2, P.halo);
      }
    }
    if (S.layers.cities) drawCities(ctx, grid, P, X, cen, k);
    if (S.layers.provinces) provinces?.names(ctx, grid, S, cen, P, X.font);
    if (S.layers.rivers) drawRiverNames(ctx, grid, P, X, cen, k);
    if (S.layers.seas) drawSeaNames(ctx, grid, P, X, cen, k);
    drawBadges(ctx, sc, P, X, cen, grid);
  }

  /** River ranks shown at a zoom (the river lines and their names). */
  function riverRank(k: number) { return k < 1.5 ? 2 : k < 2.5 ? 3 : k < 4 ? 4 : k < 7 ? 5 : 6; }

  /**
   * Major rivers' names along the river (turned to read left to right, set just above the line), after every other
   * name: half way down its longest line, or a third or two thirds of the way where that is taken, or not at all.
   */
  function drawRiverNames(ctx: CanvasRenderingContext2D, grid: Grid, P: Palette, X: Colors, cen: LonLat, k: number) {
    const Wt = getWater();
    if (!Wt) return;
    const max = riverRank(k), ar = atlas.get().lang === 'ar';
    const size = 10.5, font = `italic 500 ${size}px ${X.font}`, h = size + 3;
    for (const r of Wt.rivers) {
      if (r.rank > max) continue;
      const text = ar ? r.ar : r.en, w = textW(ctx, font, text);
      for (const [lon, lat, lon2, lat2] of r.places) {
        const a = projectVisible([lon, lat], cen), b = projectVisible([lon2, lat2], cen);
        if (!a || !b || a[0] < 0 || a[0] > W || a[1] < 0 || a[1] > H) continue;
        let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        if (ang > Math.PI / 2) ang -= Math.PI;
        if (ang < -Math.PI / 2) ang += Math.PI;
        // set off the line by half a line height, on the upper side
        const off = h / 2 + 1, x = a[0] + Math.sin(ang) * off, y = a[1] - Math.cos(ang) * off;
        const c = Math.abs(Math.cos(ang)), s = Math.abs(Math.sin(ang));
        const hx = (c * w + s * h) / 2 + 1, hy = (s * w + c * h) / 2 + 1;
        const box: Rect = [x - hx, y - hy, x + hx, y + hy];
        if (!grid.free(box)) continue;
        grid.mark(box);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        drawText(ctx, [text], 0, 0, size, font, X.waterInk, P.halo);
        ctx.restore();
        break;
      }
    }
  }

  /**
   * Sea and ocean names, after every other name and only where they fit: the oceans at every zoom, the large seas
   * and gulfs from the world view, the smaller ones (and straits) as the map zooms in.
   */
  function drawSeaNames(ctx: CanvasRenderingContext2D, grid: Grid, P: Palette, X: Colors, cen: LonLat, k: number) {
    const Wt = getWater();
    if (!Wt) return;
    const max = k < 2 ? 1 : k < 3 ? 2 : k < 5 ? 3 : 4, ar = atlas.get().lang === 'ar';
    for (const s of Wt.seas) {
      if (s.rank > max) continue;
      const p = projectVisible([s.lon, s.lat], cen);
      if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
      const size = s.cla === 'ocean' ? 13 : s.rank <= 1 ? 11.5 : 10.5, font = `italic 500 ${size}px ${X.font}`;
      const { lines, w } = wrapLabel(ctx, font, ar ? s.ar : s.en, s.cla === 'ocean' ? 140 : 100);
      const hh = (lines.length * size * 1.2) / 2 + 1;
      const box: Rect = [p[0] - w / 2 - 2, p[1] - hh, p[0] + w / 2 + 2, p[1] + hh];
      if (!grid.free(box)) continue;
      grid.mark(box);
      drawText(ctx, lines, p[0], p[1], size, font, X.waterInk, P.halo);
    }
  }

  /**
   * Natural Earth cities after every other name, the most populous first, more of them as the map zooms in (by
   * scale rank; capitals from the regional view): a dot with its name beside it where both fit, else nothing.
   */
  function drawCities(ctx: CanvasRenderingContext2D, grid: Grid, P: Palette, X: Colors, cen: LonLat, k: number) {
    const C = getCities();
    if (!C) return;
    const maxRank = k < 1.5 ? 1 : k < 2.5 ? 2 : k < 4 ? 3 : k < 7 ? 4 : 10;
    const size = 10.5, font = `500 ${size}px ${X.font}`, h = size + 3;
    const ar = atlas.get().lang === 'ar', endSide = dir() === 'rtl' ? -1 : 1;
    let n = 0;
    for (const c of C) {
      if (c.rank > maxRank && !(c.capital && k >= 2.5)) continue;
      const p = projectVisible([c.lon, c.lat], cen);
      if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
      const r = c.capital ? 3 : 2.2;
      const dot: Rect = [p[0] - r - 1, p[1] - r - 1, p[0] + r + 1, p[1] + r + 1];
      if (!grid.free(dot)) continue;
      const text = ar && c.ar ? c.ar : c.en;
      const w = textW(ctx, font, text);
      const opts: Rect[] = [endSide, -endSide].map((sd) => {
        const x0 = sd > 0 ? p[0] + r + 4 : p[0] - r - 4 - w;
        return [x0 - 1, p[1] - h / 2, x0 + w + 1, p[1] + h / 2];
      });
      const at = opts.find((o) => grid.free(o));
      if (!at) continue;
      grid.mark(dot);
      grid.mark(at);
      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, TAU);
      ctx.fillStyle = c.capital ? P.halo : P.fg2;
      ctx.fill();
      ctx.lineWidth = c.capital ? 1.4 : 1;
      ctx.strokeStyle = c.capital ? P.fg : P.halo;
      ctx.stroke();
      if (c.capital) { ctx.beginPath(); ctx.arc(p[0], p[1], 1.1, 0, TAU); ctx.fillStyle = P.fg; ctx.fill(); }
      drawText(ctx, [text], (at[0] + at[2]) / 2, (at[1] + at[3]) / 2, size, font, P.fg2, P.halo);
      if (++n >= 400) break;
    }
  }

  /** Small marks tied to a country's name: profile dot, compare numbers. */
  function drawBadges(ctx: CanvasRenderingContext2D, sc: Scene, P: Palette, X: Colors, cen: LonLat, grid: Grid) {
    const rtl = dir() === 'rtl';
    for (const b of sc.badges) {
      const g = geoBy.get(b.iso3);
      if (!g || !paths.has(b.iso3)) continue;
      const r = labelRects.get(b.iso3);
      let x: number, y: number;
      if (r) {
        // the label's reserved box already includes room for its badge on the matching side
        y = (r[1] + r[3]) / 2;
        if (b.type === 'intel') x = rtl ? r[2] - 3 : r[0] + 3;
        else { x = (r[0] + r[2]) / 2; y = r[1] - 9; }
      } else {
        const p = g.c.lon != null && g.c.lat != null ? projectVisible([g.c.lon, g.c.lat], cen, 1.4) : null;
        if (!p) continue;
        [x, y] = p;
        if (b.type === 'cmp') y -= 12;
        // a badge without its name only shows where it does not sit on another label
        const rad = b.type === 'intel' ? 3 : 6;
        const box: Rect = [x - rad, y - rad, x + rad, y + rad];
        if (b.type !== 'cmp') { if (!grid.free(box)) continue; grid.mark(box); }
      }
      if (b.type === 'intel') {
        ctx.beginPath(); ctx.arc(x, y, 2.3, 0, TAU);
        ctx.fillStyle = P.accent; ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = P.halo; ctx.stroke();
      } else if (b.type === 'cmp') {
        ctx.beginPath(); ctx.arc(x, y, 7.5, 0, TAU);
        ctx.fillStyle = P.sel; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = P.halo; ctx.stroke();
        ctx.font = `600 10px ${X.fontData}`; ctx.textAlign = 'center'; ctx.fillStyle = X.ink;
        ctx.fillText(String(b.n), x, y + 0.5);
      }
    }
  }

  // ===================================================================== overlay
  function renderOverlay(sc: Scene, now: number) {
    const P = pal(), X = xc(), ctx = octx;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const path = d3.geoPath(proj, ctx);
    const cen = centerLL();
    hits = { markers: [], arcs: [] };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const o of sc.outlines) {
      ctx.strokeStyle = o.color;
      ctx.lineWidth = o.width;
      ctx.setLineDash(o.dash || []);
      for (const iso of o.iso3) { const p = paths.get(iso); if (p) ctx.stroke(p); }
    }
    ctx.setLineDash([]);
    const clipPath = d3.geoPath(proj), level = lod();
    for (const p of sc.selPolys) drawPoly(ctx, clipPath, cen, level, p, P);
    if (hover?.kind === 'pipeline') {
      for (const ls of sc.lines) {
        const it = ls.items.find((x) => x.id === hover!.id);
        if (it) { drawLineSet(ctx, { ...ls, items: [it] }, cen, { color: P.fg, extra: 1.2, alpha: 0.95 }); break; }
      }
    }
    for (const ls of sc.selLines) drawLineSet(ctx, ls, cen);
    if (hover?.kind === 'field' || hover?.kind === 'station' || hover?.kind === 'facility' || hover?.kind === 'milsite' || hover?.kind === 'port' || hover?.kind === 'pwport') {
      const h = pointHits.find((x) => x.p.id === hover!.id);
      if (h) ring(ctx, h.x, h.y, h.r + 3, P.fg, 1.3, P.halo);
    }

    if (hl) {
      ctx.strokeStyle = P.accent2;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      for (const iso of hl.iso3 || []) { const p = paths.get(iso); if (p) ctx.stroke(p); }
      ctx.setLineDash([]);
      const p = hl.lonlat && projectVisible(hl.lonlat, cen);
      if (p) ring(ctx, p[0], p[1], 8, P.accent2, 2, P.halo);
    }

    if (hover?.kind === 'country') {
      const p = paths.get(hover.id);
      if (p) { ctx.globalAlpha = 0.8; ctx.strokeStyle = P.fg; ctx.lineWidth = 1.2; ctx.stroke(p); ctx.globalAlpha = 1; }
    } else if (hover && (hover.kind === 'group' || hover.kind === 'disputed')) {
      for (const p of sc.polys) if (p.kind === hover.kind && p.id === hover.id) drawPoly(ctx, clipPath, cen, level, { feature: p.feature, stroke: P.fg, width: 1.4, strokeAlpha: 0.85 }, P);
    }

    // a hovered state with relations drawn: its ties forward, the rest faded
    const hc = hover?.kind === 'country' && sc.arcs.some((a) => a.ends?.includes(hover!.id)) ? hover.id : null;
    for (const a of sc.arcs) drawArc(ctx, path, a, cen, hc);
    // arc ends: one quiet node per state so bundles read as starting somewhere; on the relations map it grows with the
    // number of the state's ties drawn
    const ends = new Map<string, { ll: LonLat; n: number; hub: boolean }>();
    for (const a of sc.arcs) for (const ll of [a.from, a.to]) {
      const k = ll.join(','), e = ends.get(k);
      if (e) e.n++; else ends.set(k, { ll, n: 1, hub: !!a.ends });
    }
    for (const { ll, n, hub } of ends.values()) {
      const p = projectVisible(ll, cen);
      if (!p) continue;
      const r = hub ? hubRadius(n) : 2.4;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU);
      // a large node is a veil with a firm rim, so the state's name under it stays readable
      if (r > HUB_SOLID_R) {
        ctx.globalAlpha = 0.2; ctx.fillStyle = P.fg; ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = P.halo; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = P.fg2; ctx.lineWidth = 1.4; ctx.stroke();
        continue;
      }
      ctx.fillStyle = P.fg2; ctx.fill();
      ctx.strokeStyle = P.halo; ctx.lineWidth = 1.2; ctx.stroke();
    }
    for (const m of sc.markers) drawMarker(ctx, m, cen, P, X, now);

    if (sc.selRing) {
      const sr = sc.selRing;
      const p = projectVisible(sr.lonlat, cen);
      if (p) {
        const m = sc.markers.find((x) => x.kind === sr.kind && x.id === sr.id);
        ring(ctx, p[0], p[1], (m ? m.r : 4) + 5, P.sel, 2, P.halo);
      }
    }
    ctx.direction = dir();
    ctx.textBaseline = 'middle';
    for (const lb of topLabels) drawText(ctx, lb.lines, lb.x, lb.y, lb.size, lb.font, P.fg, P.halo);
  }

  function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, w: number, halo: string) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = halo; ctx.lineWidth = w + 2.5; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  }

  function drawArc(ctx: CanvasRenderingContext2D, path: d3.GeoPath, a: Arc, cen: LonLat, focus: string | null = null) {
    const near = !!focus && !!a.ends?.includes(focus);
    const on = (hover && hover.kind === a.kind && hover.id === a.id) || near;
    ctx.globalAlpha = on ? 1 : focus ? ARC_FADED : a.alpha ?? 1;
    ctx.strokeStyle = a.color;
    ctx.lineWidth = a.width + (near ? 0.6 : on ? 1.2 : 0);
    ctx.setLineDash(a.dash || []);
    ctx.lineCap = a.round || !a.dash ? 'round' : 'butt';
    ctx.beginPath();
    path({ type: 'LineString', coordinates: [a.from, a.to] });
    ctx.stroke();
    ctx.setLineDash([]);
    const ip = d3.geoInterpolate(a.from, a.to);
    const pts: (Pt | null)[] = [];
    for (let i = 0; i <= 24; i++) pts.push(projectVisible(ip(i / 24), cen));
    if (a.arrow) drawArrowhead(ctx, pts, a.width + (near ? 0.6 : on ? 1.2 : 0));
    ctx.globalAlpha = 1;
    hits.arcs.push({ pts, kind: a.kind, id: a.id, conflict: a.conflict });
  }

  /** An arrowhead a little past the middle of an arc, pointing on toward its end; none where the arc is too short on
   *  screen to carry one, or its middle is out of sight. */
  function drawArrowhead(ctx: CanvasRenderingContext2D, pts: (Pt | null)[], width: number) {
    const p = pts[14], q = pts[13], s = pts[0], e = pts[24];
    if (!p || !q) return;
    const len = 4.5 + width * 1.6;
    if (s && e && Math.hypot(e[0] - s[0], e[1] - s[1]) < len * 4) return;
    const ang = Math.atan2(p[1] - q[1], p[0] - q[0]);
    ctx.save();
    ctx.translate(p[0], p[1]); ctx.rotate(ang);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.moveTo(len * 0.55, 0); ctx.lineTo(-len * 0.45, len * 0.5); ctx.lineTo(-len * 0.2, 0); ctx.lineTo(-len * 0.45, -len * 0.5); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function shapePath(ctx: CanvasRenderingContext2D, shape: string, r: number) {
    ctx.beginPath();
    switch (shape) {
      case 'square': ctx.rect(-r * 0.86, -r * 0.86, r * 1.72, r * 1.72); break;
      case 'diamond': ctx.moveTo(0, -r * 1.2); ctx.lineTo(r * 1.2, 0); ctx.lineTo(0, r * 1.2); ctx.lineTo(-r * 1.2, 0); ctx.closePath(); break;
      case 'triangle': ctx.moveTo(0, -r * 1.15); ctx.lineTo(r * 1.1, r * 0.85); ctx.lineTo(-r * 1.1, r * 0.85); ctx.closePath(); break;
      case 'hex':
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 3, px = Math.cos(a) * r * 1.1, py = Math.sin(a) * r * 1.1;
          if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.closePath();
        break;
      default: ctx.arc(0, 0, r, 0, TAU);
    }
  }

  /** A resource pictogram (pictograms.ts) at radius r around the current origin, with a halo around its silhouette. */
  function drawPicto(ctx: CanvasRenderingContext2D, id: string, r: number, color: string, P: Palette) {
    const layers = PICTO[id];
    if (!layers) return;
    const k = r / 6, [dark, light] = shadesOf(color);
    ctx.save();
    ctx.scale(k, k);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = P.halo; ctx.lineWidth = 3 / k;
    for (const l of layers) if (l.fill) ctx.stroke(pictoPath(l));
    for (const l of layers) {
      const p = pictoPath(l);
      if (l.fill) { ctx.fillStyle = pictoColor(l.fill, color, dark, light); ctx.fill(p); }
      if (l.stroke) { ctx.strokeStyle = pictoColor(l.stroke, color, dark, light); ctx.lineWidth = l.width ?? 1; ctx.stroke(p); }
    }
    ctx.restore();
  }

  function drawMarker(ctx: CanvasRenderingContext2D, m: Marker, cen: LonLat, P: Palette, X: Colors, now: number) {
    const p = projectVisible(m.lonlat, cen);
    if (!p) return;
    const [x, y] = p;
    const on = hover && hover.kind === m.kind && hover.id === m.id;
    const r = m.r;
    const S = atlas.get();
    hits.markers.push({ x, y, r: Math.max(r, 6), kind: m.kind, id: m.id });
    ctx.save();
    ctx.translate(x, y);
    const halo = (w: number) => { ctx.strokeStyle = P.halo; ctx.lineWidth = w; ctx.stroke(); };
    const fill = (col: string | CanvasPattern) => { ctx.fillStyle = col; ctx.fill(); };
    const line = (col: string, w: number, dash?: number[]) => { ctx.setLineDash(dash || []); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.setLineDash([]); };
    if (m.shape.startsWith('picto:')) { drawPicto(ctx, m.shape.slice(6), r, m.color, P); if (on) { shapePath(ctx, 'disc', r + 4); line(P.fg, 1.3); } ctx.restore(); return; }
    switch (m.shape) {
      case 'pulse': {
        shapePath(ctx, 'disc', r * 0.85); halo(3); fill(m.color);
        if (reducedMotion() || S.view) {
          shapePath(ctx, 'disc', r + 3.5); line(m.color, 1.3);
          ctx.globalAlpha = 0.45; shapePath(ctx, 'disc', r + 7); line(m.color, 1); ctx.globalAlpha = 1;
        } else {
          for (const off of [0, 0.5]) {
            const ph = ((now / 1900) + off) % 1;
            ctx.globalAlpha = (1 - ph) * 0.75;
            shapePath(ctx, 'disc', r + 2 + ph * 13); line(m.color, 1.4);
          }
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'ring': shapePath(ctx, 'disc', r * 0.85); halo(5); line(m.color, 2.3); break;
      case 'dashed': shapePath(ctx, 'disc', r); halo(4); line(m.color, 1.7, [2.6, 2.2]); break;
      case 'hollow': shapePath(ctx, 'disc', r * 0.9); halo(3.5); line(m.color, 1.3); break;
      case 'dot': shapePath(ctx, 'disc', r * 0.55); halo(2.5); fill(m.color); break;
      case 'choke': {
        shapePath(ctx, 'disc', r);
        ctx.globalAlpha = 0.22; fill(m.color); ctx.globalAlpha = 1;
        halo(4.5); line(m.color, 2);
        shapePath(ctx, 'disc', 1.8); fill(P.fg);
        break;
      }
      case 'hatchdot': shapePath(ctx, 'disc', r); halo(3); fill(X.surface); fill(hatchPattern(ctx, P, m.color)); line(m.color, 1.1); break;
      case 'pin': {
        const isSel = S.selection?.kind === m.kind && S.selection.id === m.id;
        shapePath(ctx, 'disc', r); halo(3); fill(isSel ? P.accent : m.color);
        break;
      }
      default: shapePath(ctx, m.shape, r * 0.9); halo(3); fill(m.color);
    }
    if (on) { shapePath(ctx, 'disc', r + 4); line(P.fg, 1.3); }
    ctx.restore();
  }

  // ===================================================================== picking
  function pick(x: number, y: number, touch = false, exact = false): Hit | null {
    const slop = touch ? 10 : 3;
    for (let i = hits.markers.length - 1; i >= 0; i--) {
      const m = hits.markers[i]!;
      if (Math.hypot(m.x - x, m.y - y) <= m.r + slop) return { kind: m.kind, id: m.id };
    }
    let best: HitArc | null = null, bd = touch ? 12 : 5;
    for (const a of hits.arcs) {
      for (let i = 1; i < a.pts.length; i++) {
        const p = a.pts[i - 1], q = a.pts[i];
        if (!p || !q || Math.abs(p[0] - q[0]) > W / 2) continue;
        const d = segDist(x, y, p[0], p[1], q[0], q[1]);
        if (d < bd) { bd = d; best = a; }
      }
    }
    if (best) {
      // the powers map: a state with ties drawn takes the pointer from an arc that only passes near it, or that ends
      // at its capital (where its ties meet), so that its ties can be brought forward; elsewhere on the arc, the arc
      const ends = [best.pts[0], best.pts.at(-1)].filter((p): p is Pt => !!p);
      const atEnd = ends.some((p) => Math.hypot(p[0] - x, p[1] - y) < (touch ? 16 : 10));
      if ((bd > (touch ? 6 : 2) || atEnd) && scene?.arcs.some((a) => a.ends)) {
        const iso = countryAt(x, y, exact);
        if (iso && scene.arcs.some((a) => a.ends?.includes(iso))) return { kind: 'country', id: iso };
      }
      return { kind: best.kind, id: best.id, conflict: best.conflict };
    }
    // base-layer points, topmost (largest, drawn last) first
    for (let i = pointHits.length - 1; i >= 0; i--) {
      const h = pointHits[i]!;
      if (Math.hypot(h.x - x, h.y - y) <= Math.max(h.r, 3) + slop) return { kind: h.p.kind, id: h.p.id };
    }
    const line = pickLine(x, y, touch);
    if (line) return line;
    const ll = invert(x, y);
    if (!ll) return null;
    let poly: Poly | null = null, pa = Infinity;
    for (const p of scene?.polys ?? []) {
      if (!p.kind) continue;
      const m = meta(p.feature);
      if (m.area < pa && inBounds(m.bbox, ll[0], ll[1]) && d3.geoContains(p.feature, ll)) { pa = m.area; poly = p; }
    }
    if (poly?.kind && poly.id != null) return { kind: poly.kind, id: poly.id };
    const iso = countryAt(x, y, exact);
    return iso ? { kind: 'country', id: iso } : null;
  }

  /** The state under a screen point, if any. */
  function countryAt(x: number, y: number, exact = false): string | null {
    const ll = invert(x, y);
    if (!ll) return null;
    for (const g of geoList) {
      if (inBounds(g.bbox, ll[0], ll[1]) && d3.geoContains(exact ? g.full : g.fine || g.full, ll)) return g.iso3;
    }
    return null;
  }

  function queueHover(x: number, y: number, cx: number, cy: number, touch: boolean) {
    hoverReq = [x, y, cx, cy, touch];
    if (!hoverRaf) hoverRaf = requestAnimationFrame(doHover);
  }

  function doHover() {
    hoverRaf = 0;
    if (!hoverReq || drag || !scene) return;
    const [x, y, cx, cy, touch] = hoverReq;
    const hit = pick(x, y, touch);
    setHover(hit, cx, cy);
    if (tipHtml) showTip(tipHtml, cx, cy);
  }

  function setHover(hit: Hit | null, cx = 0, cy = 0) {
    const key = hit ? `${hit.kind}:${hit.id}` : '';
    const prev = hover ? `${hover.kind}:${hover.id}` : '';
    if (key === prev) return;
    hover = hit;
    el.classList.toggle('hot', !!hit);
    tipHtml = hit ? tipFor(hit, DB, atlas.get()) : '';
    if (!tipHtml) hideTip();
    // events.ts types hover with record kinds; a relation edge is not one, so it reports no hovered record
    const kind = !hit ? null : hit.kind === 'power' ? 'country' : hit.kind;
    emit('hover', hit && kind && kind !== 'edge' ? { kind, id: hit.id, x: cx, y: cy } : null);
    request(false);
  }

  function clearHover() {
    hoverReq = null;
    if (hover) setHover(null);
    hideTip();
  }

  function click(x: number, y: number, touch: boolean) {
    const hit = pick(x, y, touch, true);
    if (!hit) { if (atlas.get().selection) atlas.select(null); return; }
    if (hit.kind === 'edge') {
      const e = DB.edgeById.get(hit.id);
      if (e) atlas.set({ view: 'compare', compare: [e.a, e.b] });
      return;
    }
    pendingVisible = true;
    atlas.select(hit.kind === 'power' ? 'country' : hit.kind, hit.id, { fly: false });
  }

  // ===================================================================== motion
  function beginInteraction() { interacting = true; cancel(endTimer); }
  function endInteraction(delay = 160) {
    cancel(endTimer);
    endTimer = later(() => {
      if (drag || motion) return;
      interacting = false;
      request(true);
    }, delay);
  }
  function stopMotion() { motion = null; }

  /** Animated flight to {center:[lon,lat], scale: px per radian}. */
  function flyTo(target: Target, maxDur = 900) {
    stopMotion();
    const c1 = target.center, s1 = target.scale;
    if (!c1 || !Number.isFinite(c1[0]) || !Number.isFinite(s1)) return;
    if (reducedMotion()) {
      setView(c1, s1);
      if (mode === 'flat') clampFlat();
      request(true);
      return;
    }
    const t0 = performance.now();
    if (mode === 'globe') {
      const c0 = centerLL(), sA = absScale();
      const ip = d3.geoInterpolate(c0, c1), dist = d3.geoDistance(c0, c1);
      const l0 = Math.log(sA), l1 = Math.log(s1);
      // long hops between close-ups pull back toward the whole globe mid-flight
      const dip = Math.max(0, Math.min(l0, l1) - Math.log(gBase)) * Math.min(1, dist / 1.2) * 0.9;
      const dur = Math.min(maxDur, 420 + 480 * Math.min(1, dist / 1.6 + Math.abs(l1 - l0) / 4));
      motion = {
        step(now) {
          const u = Math.min(1, (now - t0) / dur), e = d3.easeCubicInOut(u);
          setView(ip(e), Math.exp(l0 + (l1 - l0) * e - dip * Math.sin(Math.PI * e)));
          return u >= 1;
        },
      };
    } else {
      const b = P0(c1) ?? [V.cx, V.cy];
      const vw = Math.max(1, W);
      const iz = d3.interpolateZoom([V.cx, V.cy, vw / absScale()], [b[0], b[1], vw / s1]);
      const dur = clamp(iz.duration * 0.55, 420, maxDur);
      motion = {
        step(now) {
          const u = Math.min(1, (now - t0) / dur), [x, y, w] = iz(d3.easeCubicInOut(u));
          V.cx = x; V.cy = y; V.fk = clampK(vw / w / s0);
          if (u >= 1) clampFlat();
          return u >= 1;
        },
      };
    }
    beginInteraction();
    request(true);
  }

  function startInertia(vx: number, vy: number) {
    let last = performance.now();
    motion = {
      step(now) {
        const dt = Math.min(48, now - last);
        last = now;
        panBy(vx * dt, vy * dt);
        const k = Math.pow(0.925, dt / 16);
        vx *= k; vy *= k;
        return Math.hypot(vx, vy) < 0.015;
      },
    };
    beginInteraction();
    request(true);
  }

  /** Fit target for some geometries (+ points) inside the unobscured part of the stage. */
  function fitTarget(geoms: (Geometry | null | undefined)[], pts: LonLat[]): Target | null {
    const cap = capOf(geoms, pts);
    return cap ? capTarget(cap.center, cap.r) : null;
  }

  /** Scale that shows a cap of angular radius r around `center` inside the unobscured part of the stage. */
  function capTarget(center: LonLat, r: number): Target {
    const rect = el.getBoundingClientRect(), sr = safeRect();
    // leave context around the target; small states never zoom past a ~7° wide window
    const R = 0.31 * Math.min(sr.w, sr.h);
    const rr = Math.max(r, 0.06);
    if (mode === 'globe') {
      const gb = gBaseFor(rect.width, rect.height);
      return { center, scale: clamp(R / Math.sin(Math.min(rr, 1.4)), gb * 0.95, gb * K_FIT_MAX) };
    }
    const fb = s0For(rect.width, rect.height);
    return { center, scale: clamp(R / (rr * 1.1), fb, fb * K_FIT_MAX) };
  }

  function selectionTarget(kind: Kind, id: string): Target | null {
    if (!DB.get(kind, id)) return null;
    let geoms: (Geometry | null | undefined)[];
    if (kind === 'pipeline') {
      const p = getEnergy()?.byId.get(id);
      return p ? fitTarget([{ type: 'MultiLineString', coordinates: p.lines }], []) : null;
    }
    if (kind === 'group') geoms = DB.ethnic.groups.get(id)?.features.map((f) => f.geometry) ?? [];
    else if (kind === 'epr') geoms = [getGeoEpr()?.byId.get(id)?.feature?.geometry];
    else if (kind === 'ucdp') {
      // the places of the year shown, when it has any; otherwise the conflict's state
      const U = getUcdp(), pts = U ? ucdpPoints(U, id, ucdpYear(U, atlas.get())) : [];
      geoms = pts.length ? [{ type: 'MultiPoint', coordinates: pts.map((p) => [p.lon, p.lat]) }] : DB.countriesOf(kind, id).map((iso) => focusOf(iso)).filter(Boolean);
    }
    else if (kind === 'disputed') geoms = [DB.disputedById.get(id)?.feature.geometry];
    else geoms = DB.countriesOf(kind, id).map((iso) => focusOf(iso)).filter(Boolean);
    if (POINT_KINDS.includes(kind)) {
      // a place (conflict, strait, site) stays the centre; its states set the zoom, within a regional window
      // so a conflict involving Russia frames the front line, not Siberia
      const a = DB.anchorOf(kind, id);
      if (a) {
        const cap = capOf(geoms, [a]);
        const reach = cap ? d3.geoDistance(a, cap.center) + cap.r : 0;
        return capTarget(a, clamp(reach, 0.08, 0.38));
      }
    }
    const ev = kind === 'event' ? DB.eventById.get(id) : undefined;
    const a = ev ? eventAnchor(DB, ev) : null;
    return fitTarget(geoms, a ? [a] : []);
  }

  function anchorFor(sel: AtlasState['selection']): LonLat | null {
    if (!sel) return null;
    if (sel.kind === 'country') { const c = DB.countries.get(sel.id); return c && c.lon != null && c.lat != null ? [c.lon, c.lat] : null; }
    if (sel.kind === 'event') { const e = DB.eventById.get(sel.id); return e ? eventAnchor(DB, e) : null; }
    return DB.anchorOf(sel.kind, sel.id);
  }

  /** After a map click opens the dossier, glide the selection back into the clear part of the stage if needed. */
  function ensureVisible() {
    const a = anchorFor(atlas.get().selection);
    if (!a || motion) return;
    updateProjection();
    const p = projectVisible(a, centerLL());
    const sr = safeRect();
    const inside = p && p[0] > sr.w * 0.1 && p[0] < sr.w * 0.9 && p[1] > sr.h * 0.1 && p[1] < sr.h * 0.9;
    if (!inside) flyTo({ center: a, scale: absScale() }, 650);
  }

  function resetView() {
    if (mode === 'globe') flyTo({ center: HOME, scale: gBase });
    else flyTo({ center: [0, 0], scale: s0 });
  }

  function zoomButton(f: number) {
    if (reducedMotion()) { zoomAt(f); request(true); return; }
    flyTo({ center: centerLL(), scale: clamp(absScale() * f, baseScale() * K_MIN, baseScale() * K_MAX) }, 320);
  }

  // ===================================================================== projection switch
  function applyProjection(to: 'globe' | 'flat') {
    if (to === mode) return;
    const c = centerLL(), s = absScale(), k = s / baseScale();
    stopMotion();
    mode = to;
    if (k < 1.35) {
      if (to === 'flat') { V.cx = 0; V.cy = 0; V.fk = 1; }
      else { V.rot = [-HOME[0], -HOME[1]]; V.gk = 1; }
    } else {
      setView(c, s);
      if (to === 'flat') clampFlat();
    }
  }

  function switchProjection(to: 'globe' | 'flat') {
    if (to === mode) return;
    if (reducedMotion() || !W) { applyProjection(to); request(true); return; }
    // cross-fade: the old frame scales out while the new projection settles in (≤ 650 ms)
    const ghost = document.createElement('canvas');
    ghost.className = 'map-ghost';
    ghost.width = baseC.width; ghost.height = baseC.height;
    ghost.style.width = W + 'px'; ghost.style.height = H + 'px';
    const g = ghost.getContext('2d');
    g?.drawImage(baseC, 0, 0);
    g?.drawImage(overC, 0, 0);
    el.append(ghost);
    el.classList.add('map-enter');
    applyProjection(to);
    renderNow();
    void el.offsetWidth;
    el.classList.remove('map-enter');
    ghost.classList.add('out');
    later(() => ghost.remove(), 700);
  }

  // ===================================================================== layout
  function safeRect() {
    const r = el.getBoundingClientRect();
    let h = r.height;
    const dz = document.getElementById('dossier');
    if (dz && !dz.hidden) {
      const d = dz.getBoundingClientRect();
      const spans = d.width > 0 && d.left <= r.left + 8 && d.right >= r.right - 8;
      if (spans && d.top > r.top + 60 && d.top < r.bottom - 10) h = d.top - r.top;
    }
    // on narrow stages the lens card runs along the bottom: keep its header row clear (stable whether the card is open or not)
    const lg = document.getElementById('legend');
    const head = lg?.querySelector<HTMLElement>('.lc-head');
    if (lg && head) {
      const c = lg.getBoundingClientRect();
      if (c.width > r.width * 0.6) h = Math.min(h, c.bottom - head.offsetHeight - r.top - 6);
    }
    // a tour's card lies along the foot of the stage: the stop it tells of is framed above it
    const tc = document.getElementById('tour');
    if (tc && !tc.hidden) {
      const c = tc.getBoundingClientRect();
      if (c.height > 0 && c.top > r.top + 60 && c.top < r.bottom) h = Math.min(h, c.top - r.top - 6);
    }
    return { w: r.width, h: Math.max(h, r.height * 0.3) };
  }

  function computeOffset(snap: boolean) {
    const sr = safeRect();
    offTarget = Math.round((sr.h - H) / 2);
    if (snap) V.off[1] = offTarget;
    if (V.off[1] !== offTarget) request(true);
  }

  function scheduleOffset() {
    offTimers.forEach(cancel);
    offTimers = [
      later(() => computeOffset(false), 60),
      later(() => {
        computeOffset(false);
        if (pendingVisible) { pendingVisible = false; later(ensureVisible, 240); }
      }, 460),
    ];
  }

  function resize() {
    const r = el.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
    if (w === W && h === H && dpr === DPR) return;
    const first = !W, both = w !== W && h !== H;
    const absG = gBase * V.gk, absF = s0 * V.fk;
    W = w; H = h;
    if (dpr !== DPR) { DPR = dpr; hatches.clear(); }
    for (const c of [baseC, overC]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = w + 'px';
      c.style.height = h + 'px';
    }
    gBase = gBaseFor(w, h);
    s0 = s0For(w, h);
    if (!first && !both) {
      // one side changed (a panel opened or closed): keep the map still, only the frame moves
      V.gk = clampK(absG / gBase);
      V.fk = clampK(absF / s0);
    }
    if (mode === 'flat') clampFlat();
    computeOffset(true);
    if (!first) beginInteraction();
    renderNow();
    if (!first) endInteraction(200);
  }

  // ===================================================================== input
  function local(e: MouseEvent): Pt {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  function pinchState(): Pinch {
    const [a, b] = [...ptrs.values()];
    if (!a || !b) return { d: 0, mx: 0, my: 0 };
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }

  function bindInput() {
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target !== el && !(e.target instanceof Element && e.target.classList.contains('map-layer'))) return;
      stopMotion();
      const [x, y] = local(e);
      ptrs.set(e.pointerId, { x, y });
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
      const now = performance.now();
      if (ptrs.size === 1) drag = { sx: x, sy: y, lx: x, ly: y, t0: now, moved: false, pinched: false, samples: [[now, x, y]], touch: e.pointerType === 'touch' };
      else if (ptrs.size === 2 && drag) { drag.moved = true; drag.pinched = true; drag.pinch = pinchState(); clearHover(); }
    }, { signal });

    el.addEventListener('pointermove', (e) => {
      const [x, y] = local(e);
      const p = ptrs.get(e.pointerId);
      if (!p) { if (e.pointerType !== 'touch') queueHover(x, y, e.clientX, e.clientY, false); return; }
      p.x = x; p.y = y;
      if (!drag) return;
      if (ptrs.size >= 2) {
        const ps = pinchState(), pv = drag.pinch;
        if (pv && pv.d > 0) { zoomAt(ps.d / pv.d, ps.mx, ps.my); panBy(ps.mx - pv.mx, ps.my - pv.my); }
        drag.pinch = ps;
        beginInteraction();
        request(true);
        return;
      }
      if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) < (drag.touch ? 8 : 4)) return;
      if (!drag.moved) { drag.moved = true; clearHover(); el.classList.add('dragging'); }
      panBy(x - drag.lx, y - drag.ly);
      drag.lx = x; drag.ly = y;
      const now = performance.now();
      drag.samples.push([now, x, y]);
      if (drag.samples.length > 8) drag.samples.shift();
      beginInteraction();
      request(true);
    }, { signal });

    const up = (e: PointerEvent) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (!drag) return;
      if (ptrs.size === 1) {
        // pinch → pan: continue from the remaining finger without a jump
        const [p] = ptrs.values();
        if (p) { drag.lx = p.x; drag.ly = p.y; }
        drag.pinch = null; drag.samples = [];
        return;
      }
      if (ptrs.size) return;
      const d = drag;
      drag = null;
      el.classList.remove('dragging');
      const [x, y] = local(e);
      if (!d.moved) {
        if (e.type === 'pointerup' && performance.now() - d.t0 < 700) click(x, y, d.touch);
        return;
      }
      const now = performance.now(), s = d.samples;
      const last = s[s.length - 1], firstS = s.find((v) => now - v[0] < 100);
      if (!d.pinched && !reducedMotion() && last && firstS && last !== firstS && now - last[0] < 60) {
        const dt = last[0] - firstS[0];
        if (dt > 0) { startInertia((last[1] - firstS[1]) / dt, (last[2] - firstS[2]) / dt); return; }
      }
      endInteraction();
    };
    el.addEventListener('pointerup', up, { signal });
    el.addEventListener('pointercancel', up, { signal });
    el.addEventListener('pointerleave', (e) => { if (!ptrs.has(e.pointerId)) clearHover(); }, { signal });

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      stopMotion();
      const [x, y] = local(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * H : e.deltaY;
      zoomAt(Math.exp(-clamp(dy, -240, 240) * (e.ctrlKey ? 0.01 : 0.0022)), x, y);
      clearHover();
      beginInteraction();
      request(true);
      endInteraction(180);
    }, { passive: false, signal });

    el.addEventListener('dblclick', (e) => {
      const [x, y] = local(e);
      updateProjection();
      const ll = invert(x, y);
      if (ll) flyTo({ center: ll, scale: Math.min(absScale() * 2, baseScale() * K_MAX) }, 520);
    }, { signal });

    el.addEventListener('keydown', (e) => {
      if (e.target !== el || e.altKey || e.metaKey || e.ctrlKey) return;
      const step = 70;
      switch (e.key) {
        case 'ArrowLeft': panBy(step, 0); break;
        case 'ArrowRight': panBy(-step, 0); break;
        case 'ArrowUp': panBy(0, step); break;
        case 'ArrowDown': panBy(0, -step); break;
        case '+': case '=': zoomButton(1.5); e.preventDefault(); return;
        case '-': case '_': zoomButton(1 / 1.5); e.preventDefault(); return;
        case '0': resetView(); e.preventDefault(); return;
        default: return;
      }
      e.preventDefault();
      stopMotion();
      beginInteraction();
      request(true);
      endInteraction(250);
    }, { signal });
  }

  // ===================================================================== store
  function bindStore(): () => void {
    const offState = onStateChange((all, s) => {
      // the year only matters to the timeline lens (or its events layer) and to the conflicts filter; playback must
      // not repaint every lens
      const yearMatters = s.lens === 'history' || s.layers.events || s.yearFilter;
      if (all.includes('tour')) { watchTour(); scheduleOffset(); }
      const keys = all.filter((k) => (k === 'year' ? yearMatters : SCENE_KEYS.has(k) || k === 'projection' || k === 'theme'));
      if (!keys.length) return;
      if (keys.includes('projection')) switchProjection(s.projection === 'flat' ? 'flat' : 'globe');
      if (keys.includes('theme')) { hatches.clear(); colors = null; }
      if (keys.includes('lang')) {
        baseC.dir = overC.dir = dir();
        el.setAttribute('aria-label', t('map.aria'));
      }
      if (keys.some((k) => SCENE_KEYS.has(k))) scene = null;
      if (keys.includes('selection') || keys.includes('view')) scheduleOffset();
      if (hover) { tipHtml = ''; hover = null; hideTip(); el.classList.remove('hot'); }
      request(true);
    });

    const offFly = on('flyto', (tg) => {
      if (!tg || !W) return;
      if ('home' in tg) { pendingVisible = false; resetView(); return; }
      let target: Target | null = null;
      if ('lonlat' in tg) target = { center: tg.lonlat, scale: baseScale() * (tg.k ?? 4) };
      else if ('iso3' in tg) target = fitTarget(tg.iso3.map((iso) => focusOf(iso)).filter(Boolean), []);
      else if ('kind' in tg) target = selectionTarget(tg.kind, tg.id);
      if (target) { pendingVisible = false; flyTo(target); }
    });

    const offHl = on('highlight', (h) => {
      hl = h && ((h.iso3 && h.iso3.length) || h.lonlat) ? h : null;
      request(false);
    });

    // "system" theme follows the OS; palette.ts drops its cache, the map repaints
    if (typeof matchMedia === 'function') {
      matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
        if (atlas.get().theme !== 'system') return;
        hatches.clear(); colors = null; scene = null;
        request(true);
      }, { signal });
      matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => request(false), { signal });
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) request(false); }, { signal });

    return () => { offState(); offFly(); offHl(); };
  }

  // ===================================================================== teardown
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clearTimeout(inViewTimer);
    ac.abort();
    ro.disconnect();
    roTour.disconnect();
    unbindStore();
    offBasemap();
    offArms();
    offParts();
    offMilsites();
    offPorts();
    offBlocs();
    offDisp();
    offViol();
    offMinerals();
    offSan();
    offFood();
    offAid();
    offPeace();
    offDisasters();
    offPetro();
    offTransits();
    offTraffic();
    offContainers();
    offUcdp();
    if (frame) cancelAnimationFrame(frame);
    if (hoverRaf) cancelAnimationFrame(hoverRaf);
    frame = hoverRaf = 0;
    for (const id of timers) clearTimeout(id);
    timers.clear();
    motion = null;
    if (tipHtml) hideTip();
    clearDom();
  }

  /** Takes back what the engine added to the mount: canvases, classes, focus and ARIA attributes. */
  function clearDom() {
    for (const c of el.querySelectorAll('canvas.map-layer, canvas.map-ghost')) c.remove();
    el.classList.remove('map-root', 'hot', 'dragging', 'map-enter');
    el.removeAttribute('tabindex');
    el.removeAttribute('role');
    el.removeAttribute('aria-label');
  }

  // Two lenses side by side (public/split.html frames the atlas twice): this atlas hands that page its store and its
  // map's view, read with no argument and set with two. Anywhere else there is no `pane` to call.
  try {
    (parent as unknown as { pane(w: Window, a: typeof atlas, v: (c?: LonLat, k?: number) => [LonLat, number]): void }).pane(self, atlas, (c, k) => {
      if (c) { motion = null; setView(c, baseScale() * k!); request(); }
      return [centerLL(), absScale() / baseScale()];
    });
  } catch { /* not framed by that page */ }
  return { zoom: zoomButton, reset: resetView, destroy };
}
