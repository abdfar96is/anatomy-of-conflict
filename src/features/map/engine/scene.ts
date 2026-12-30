// Lens → scene model. buildScene() turns state + DB into what the engine draws (fills, hatches, polygons,
// arcs, markers, labels, badges); tipFor() writes the hover line for any hit. Rebuilt on state change only.

import { VIOL_BREAKS, cellClass, deathsOf, getViolCells, getViolPop, getViolence, isProvisional, rateClass, violCells, violClass, violFigure, violRate, violYear, type ViolType, type Violence } from '../../../data/violence';
import { MIN_BREAKS, mineralName, controlText, controlsFor, controlsOf, fmtMinValue, fmtShare, getMinerals, minClass, minFigure, type MinMeasure } from '../../../data/minerals';
import { AID_BREAKS, aidClass, aidFigure, aidValue, getAid, type AidMeasure } from '../../../data/aid';
import { peaceMap } from '../../../data/peace';
import { disMap } from '../../../data/disasters';
import { petroMap } from '../../../data/petro';
import { FOOD_BREAKS, foodClass, foodFigure, foodValue, getFood, type FoodMeasure } from '../../../data/food';
import { SAN_BREAKS, getSanctions, sanClass, sanFigure, type SanList } from '../../../data/sanctions';
import { DISP_BREAKS, dispClass, dispFigure, dispYear, getDisplacement, unrwaFigure, type DispMeasure, type Displacement } from '../../../data/displacement';
import { blocYear, blocsOfState, countByState, countClass, COUNT_CLASSES, getMemberships, leftIn, membersIn, standingIn, type BlocCat, type MBloc, type Standing } from '../../../data/memberships';
import * as d3 from 'd3';
import type { Feature, Position } from 'geojson';
import type { AtlasState, Filters } from '../../../app/store';
import { CHOKE_STATUS, DISPUTE_STATUS, NUCLEAR_CIVIL, NUCLEAR_SITE_STATUS, NUCLEAR_SITE_TYPE, NUCLEAR_STATUS, NUCLEAR_TREATIES, NUCLEAR_UNIT, RELIGION_COMMUNITIES, RELIGION_CONFLICT_KINDS, RELIGION_FAMILIES, SEVERITY, TREATY_STATUS, type DisputeStatus, type LensId, type TreatyId } from '../../../config';
import type { Bloc, Country, CountryReligion, DB, Disputed, Edge, Kind, Plant, TimelineEvent } from '../../../data/types';
import { fmtCompact, fmtDate, fmtGdp, fmtNum, fmtPct, fmtPctRange, fmtSigned, fmtSignedCompact, type Bi, type Lang } from '../../../i18n/format';
import { familyOfShare, isCommunity, largestBranch, religionChange, religionShare, religionSpread, sectBalance, shareDigits, shareId } from '../../../data/religion';
import { pick, pickKey, registerStrings, translate } from '../../../i18n/strings';
import { esc } from '../../../ui/dom';
import type { Palette } from '../../../ui/palette';
import { SITE_PICTO, type SitePicto } from '../../../ui/pictograms';
import { type LonLat } from './geo';
import { validIn } from '../../../data/entities';
import { getBorders, rulerColor, rulerName, statusLabel, unitName, unitsAt, yearEnd, type BorderUnit, type Borders } from '../../../data/borders';
import { ARMS_BREAKS, armsClass, getArms } from '../../../data/arms';
import { MIL_CLASS_LABEL, MIL_PICTO, MIL_SLOT, getMilsites, milSize, visibleMilsites, type MilClass } from '../../../data/milsites';
import { getTransits, trChange } from '../../../data/transits';
import { PW_BREAKS, PW_SHIPS, PW_SHIP_LABEL, getTraffic, pwCalls, pwClass, visibleTraffic, type PwShip } from '../../../data/portwatch';
import { CT_BREAKS, ctClass, ctFigure, ctYear, getContainers } from '../../../data/containers';
import { PORT_SIZES, PORT_SIZE_LABEL, PORT_TONE, getPorts, portShown, visiblePorts, type PortSize } from '../../../data/ports';
import { UCDP_INTENSITY_SHORT, getUcdp, ucdpActive, ucdpEvents, ucdpPoints, ucdpSide, ucdpSize, ucdpTerr, ucdpYear } from '../../../data/ucdp';
import { EPR_DRAWN, EPR_SLOT, EPR_TYPE_LABEL, eprAt, eprName, eprState, getGeoEpr, type EprEntry } from '../../../data/geoepr';
import {
  ACCURACY_LABEL, FIELD_FUEL_LABEL, FIELD_STATUS_LABEL, FUEL_LABEL, STATUS_LABEL, capacityClass, fmtCapacity, fmtMtpa, getEnergy, isHalted, pipeName,
  type Energy, type Fuel, type LngTerminal, type OilField, type Pipeline,
} from '../../../data/energy';
import { POWER_LABEL, POWER_PICTO, POWER_SLOT, POWER_STATUS_LABEL, fmtMW, getPower, getPowerCountries, inYear, powerClass, summaryRamp, summaryValue, type Power, type PowerCountries, type PowerPlant, type PowerType } from '../../../data/power';
import { INDUSTRY_STATUS_LABEL, LAYER, LAYER_ONE, facilityClass, fmtTonnes, getIndustry, sizeOf, type Facility, type Industry, type IndustryLayer } from '../../../data/industry';
import { ownerKey, ownerNorm } from '../../../data/owner';
import '../../power/strings';
import { activeOverlays, overlayData, type OverlayId } from '../overlays';

registerStrings({
  ar: {
    'map.tip.pop': 'السكان {v}',
    'map.tip.gdp': 'الناتج المحلي {v}',
    'map.tip.gdpPc': 'نصيب الفرد {v}',
    'map.tip.yr': '{v} ({y})',
    'map.tip.nuc.none': 'لا وضع نووياً عسكرياً مسجّلاً',
    'map.tip.nuc.warheads': 'نحو {n} رأس نووي (تقدير SIPRI، {y})',
    'map.tip.nuc.stock': 'مخزون عسكري من نحو {n} رأس نووي في {y} (تقدير FAS)', 'map.tip.nuc.stock0': 'لا رؤوس نووية في {y} بحسب تقديرات FAS',
    'map.tip.nuc.civil0': 'لا مفاعلات طاقة مسجّلة',
    'map.tip.nuc.zone0': 'خارج المناطق الخالية من السلاح النووي',
    'map.tip.nuc.notParty': 'ليست طرفاً ولم توقّع', 'map.tip.nuc.annex2': 'من دول المرفق 2: المعاهدة تنتظر تصديقها',
    'map.tip.plantMw': '{v} ميغاواط في الخدمة',
    'map.tip.bdRuled': '{s} · تحت حكم {r}', 'map.tip.bdPeriod': 'بهذه الحدود من {a} إلى {b}', 'map.tip.bdCap': 'العاصمة: {c}', 'map.tip.plantBuild': '{v} ميغاواط قيد الإنشاء',
    'map.tip.conflicts0': 'ليست طرفاً في أي ملف نزاع مرصود',
    'map.tip.conflicts': 'طرف في {n} من ملفات النزاع',
    'map.tip.conflict1': 'طرف في ملف نزاع واحد',
    'map.tip.since': 'منذ {y}',
    'map.tip.majority': 'الأغلبية: {name} {pct}',
    'map.tip.largest': 'الدين الأكبر: {name} {pct}',
    'map.tip.branchNone': 'لا مصدر يقسّم أتباع {name} هنا إلى فروع',
    'map.tip.branchOff': 'الدين الأكبر هنا: {name}',
    'map.tip.share': '{name}: {pct}',
    'map.tip.noSplit': '{name}: لا تقسيم مذهبي أو طائفي لهذه الدولة',
    'map.tip.noFigure': '{name}: لا رقم لهذه الجماعة في الدولة',
    'map.tip.upTo': '{name}: حتى {pct} (لا رقم منفصل)',
    'map.tip.sect': 'سنّة {a} · شيعة {b}',
    'map.tip.sectOther': '{name} {pct}',
    'map.tip.sectNone': 'لا مصدر يقسّم مسلمي هذه الدولة إلى سنّة وشيعة',
    'map.tip.relConflict': 'بعد ديني: {kinds}',
    'map.tip.majorityTied': 'الأغلبية: {name} {pct}، وحصتا {a} و{b} متداخلتان',
    'map.tip.diversity': 'احتمال أن يكون شخصان عشوائيان من دينين مختلفين: {v}',
    'map.tip.noRel': 'لا تقدير في هذه النسخة',
    'map.tip.contested': 'تقديرات متنازع عليها',
    'map.tip.relComp': 'تركيب الدولة الديني',
    'map.tip.second': 'الدين الثاني: {name} {pct}',
    'map.tip.change': '{name}: {a} في {y0}، و{b} في {y1}',
    'map.tip.changeBy': 'التغيّر: {d} نقطة مئوية',
    'map.tip.changeNone': 'لا تقدير لهذه الدولة في العامين',
    'map.tip.communitiesNone': 'لا رقم هنا لأيٍّ من الطوائف الثماني',
    'map.tip.spread': '{name}: {range}، فرقٌ قدره {w} نقطة',
    'map.tip.spreadNone': 'رقم واحد لكل دين هنا: لا مدى بين المصادر',
    'map.tip.changeN': 'الأتباع: {a} ← {b} ({d})',
    'map.tip.few': 'أقل من 10 آلاف',
    'map.tip.secondNone': 'لا دين ثانياً له أتباع في التقدير',
    'map.tip.followers': 'نحو {n} من الأتباع (النسبة × سكان {y})',
    'map.tip.relOpen': 'انقر لفتح ملف الدولة: التركيب كاملًا ومصادره',
    'map.tip.groups0': 'لا مجموعات مرصودة في هذه الطبقة',
    'map.tip.groups': 'مجموعات: {list}',
    'map.tip.disputed': 'تسيطر على {n} من الأقاليم المتنازع عليها', 'map.tip.claims': 'وتطالب بـ{n} لا تسيطر عليها',
    'map.tip.disputed0': 'لا تسيطر على أقاليم متنازع عليها',
    'map.tip.admin': 'تديره: {v}', 'map.tip.held': 'تسيطر عليه: {v}', 'map.tip.selfAdmin': 'سلطات فعلية محلية',
    'map.tip.povOf': 'في خريطة {who}: جزء من {v}', 'map.tip.povAlone': 'في خريطة {who}: منطقة قائمة بذاتها لا تتبع دولة', 'map.tip.pov0': 'لا بيانات عن وجهات النظر لهذه المنطقة',
    'map.tip.blocs': 'تكتلات: {list}',
    'map.tip.blocs0': 'لا تكتلات مسجّلة',
    'map.tip.edges': '{n} علاقات مرصودة',
    'map.tip.edgesBy': '{n} علاقات مرصودة: {list}',
    'map.tip.res0': 'لا سجلّ موارد في هذه النسخة',
    'map.tip.rank': '{type} — المرتبة {n} عالمياً',
    'map.tip.resMore': 'و{n} موارد أخرى',
    'map.tip.choke0': 'لا تطلّ على مضيق مرصود',
    'map.tip.chokes': 'تطلّ على: {list}',
    'map.tip.flow': 'تدفّق النفط {v} مليون برميل يومياً ({y})',
    'map.tip.flowNa': 'لا رقم تدفّق نفطي منشور',
    'map.tip.events': '{n} أحداث بين {a} و{b}',
    'map.tip.events0': 'لا أحداث بين {a} و{b}',
    'map.tip.compareHint': 'انقر للمقارنة بين الدولتين',
    'map.tip.contestedEdge': 'تقدير مختلف عليه',
    'map.tip.profile': 'يتوفّر ملف تعريفي',
    'map.tip.inGroup': '{lang} — {family}',
    'map.tip.pp.segment': 'المقطع: {s}',
    'map.tip.pp.km': 'نحو {v} كم',
    'map.tip.pp.lng.import': 'محطة استيراد للغاز المسال', 'map.tip.pp.lng.export': 'محطة تصدير للغاز المسال',
    'map.tip.pp.lng.op': '{v} في الخدمة', 'map.tip.pp.lng.con': '{v} قيد الإنشاء',
    'map.tip.pp.note': 'يتوفّر ملف موثّق عن هذا الخط',
    'map.tip.pp.stopped': 'متوقف منذ {y}',
    'map.tip.fd.liq': '{v} مليون برميل سوائل سنوياً', 'map.tip.fd.gas': '{v} مليون م³ غاز سنوياً',
    'map.tip.fd.project': 'مشروع يضم {n} وحدات', 'map.tip.fd.op': 'المشغّل: {v}',
    'map.kind.treaty': 'موثّقة رسمياً',
    'map.kind.assessed': 'تقدير تحليلي',
    'map.sep': '، ',
  },
  en: {
    'map.tip.pop': 'Population {v}',
    'map.tip.gdp': 'GDP {v}',
    'map.tip.gdpPc': 'Per person {v}',
    'map.tip.yr': '{v} ({y})',
    'map.tip.nuc.none': 'No military nuclear status recorded',
    'map.tip.nuc.warheads': 'About {n} nuclear warheads (SIPRI estimate, {y})',
    'map.tip.nuc.stock': 'A military stockpile of about {n} warheads in {y} (FAS estimate)', 'map.tip.nuc.stock0': 'No nuclear warheads in {y}, by FAS estimates',
    'map.tip.nuc.civil0': 'No power reactors recorded',
    'map.tip.nuc.zone0': 'Outside the nuclear-weapon-free zones',
    'map.tip.nuc.notParty': 'Not a party and not signed', 'map.tip.nuc.annex2': 'An Annex 2 state: the treaty awaits its ratification',
    'map.tip.plantMw': '{v} MWe in service',
    'map.tip.bdRuled': '{s} · ruled by {r}', 'map.tip.bdPeriod': 'With these borders from {a} to {b}', 'map.tip.bdCap': 'Capital: {c}', 'map.tip.plantBuild': '{v} MWe under construction',
    'map.tip.conflicts0': 'Not a party to any tracked conflict',
    'map.tip.conflicts': 'Party to {n} tracked conflicts',
    'map.tip.conflict1': 'Party to 1 tracked conflict',
    'map.tip.since': 'Since {y}',
    'map.tip.majority': 'Majority: {name} {pct}',
    'map.tip.largest': 'Largest religion: {name} {pct}',
    'map.tip.branchNone': 'No source splits the followers of {name} here by branch',
    'map.tip.branchOff': 'Largest religion here: {name}',
    'map.tip.share': '{name}: {pct}',
    'map.tip.noSplit': '{name}: no source splits this state by branch',
    'map.tip.noFigure': '{name}: no figure for this community here',
    'map.tip.upTo': '{name}: up to {pct} (no separate figure)',
    'map.tip.sect': 'Sunni {a} · Shia {b}',
    'map.tip.sectOther': '{name} {pct}',
    'map.tip.sectNone': 'No source splits this state\'s Muslims into Sunni and Shia',
    'map.tip.relConflict': 'Religious dimension: {kinds}',
    'map.tip.majorityTied': 'Majority: {name} {pct}; the {a} and {b} ranges overlap',
    'map.tip.diversity': 'Chance that two people at random differ in religion: {v}',
    'map.tip.noRel': 'No estimate in this edition',
    'map.tip.contested': 'Estimates are contested',
    'map.tip.relComp': 'The state\'s religious make-up',
    'map.tip.second': 'Second religion: {name} {pct}',
    'map.tip.change': '{name}: {a} in {y0}, {b} in {y1}',
    'map.tip.changeBy': 'Change: {d} percentage points',
    'map.tip.changeNone': 'No estimate for this state in both years',
    'map.tip.communitiesNone': 'No figure here for any of the eight communities',
    'map.tip.spread': '{name}: {range}, a gap of {w} points',
    'map.tip.spreadNone': 'One figure for each religion here: no range between sources',
    'map.tip.changeN': 'Followers: {a} → {b} ({d})',
    'map.tip.few': 'under 10,000',
    'map.tip.secondNone': 'No second religion with followers in the estimate',
    'map.tip.followers': 'About {n} followers (the share × the {y} population)',
    'map.tip.relOpen': 'Click for the country file: the full make-up and its sources',
    'map.tip.groups0': 'No groups mapped in this layer',
    'map.tip.groups': 'Groups: {list}',
    'map.tip.disputed': 'Holds {n} disputed areas', 'map.tip.claims': 'Claims {n} it does not hold',
    'map.tip.disputed0': 'Holds no disputed areas',
    'map.tip.admin': 'Administered by {v}', 'map.tip.held': 'Held by {v}', 'map.tip.selfAdmin': 'its own de facto authorities',
    'map.tip.povOf': "On {who}'s map: part of {v}", 'map.tip.povAlone': "On {who}'s map: shown on its own, as no state's", 'map.tip.pov0': 'No point-of-view data for this area',
    'map.tip.blocs': 'Blocs: {list}',
    'map.tip.blocs0': 'No recorded blocs',
    'map.tip.edges': '{n} tracked relations',
    'map.tip.edgesBy': '{n} tracked relations: {list}',
    'map.tip.res0': 'No resource record in this edition',
    'map.tip.rank': '{type} — world rank {n}',
    'map.tip.resMore': 'and {n} more',
    'map.tip.choke0': 'Borders no tracked chokepoint',
    'map.tip.chokes': 'Borders: {list}',
    'map.tip.flow': 'Oil flow {v} million barrels a day ({y})',
    'map.tip.flowNa': 'No published oil-flow figure',
    'map.tip.events': '{n} events, {a}–{b}',
    'map.tip.events0': 'No events, {a}–{b}',
    'map.tip.compareHint': 'Click to compare the two states',
    'map.tip.contestedEdge': 'Contested assessment',
    'map.tip.profile': 'Country profile available',
    'map.tip.inGroup': '{lang} — {family}',
    'map.tip.pp.segment': 'Segment: {s}',
    'map.tip.pp.km': 'About {v} km',
    'map.tip.pp.lng.import': 'LNG import terminal', 'map.tip.pp.lng.export': 'LNG export terminal',
    'map.tip.pp.lng.op': '{v} in service', 'map.tip.pp.lng.con': '{v} under construction',
    'map.tip.pp.note': 'A sourced note on this line is available',
    'map.tip.pp.stopped': 'Stopped since {y}',
    'map.tip.fd.liq': '{v} million barrels of liquids a year', 'map.tip.fd.gas': '{v} million m³ of gas a year',
    'map.tip.fd.project': 'a project of {n} units', 'map.tip.fd.op': 'Operator: {v}',
    'map.kind.treaty': 'Formally documented',
    'map.kind.assessed': 'Analytical assessment',
    'map.sep': ', ',
  },
});

// ---- scene model
/** What a pointer can hit: a record kind, a relation edge, or an external power's arc. */
export type HitKind = Kind | 'edge' | 'power';
export interface Hit { kind: HitKind; id: string; conflict?: string }
export interface Marker { lonlat: LonLat | null; shape: string; r: number; color: string; kind: Kind; id: string; label?: string }
export interface Arc {
  from: LonLat; to: LonLat; color: string; width: number; dash: number[] | null; round?: boolean; alpha: number;
  kind: 'power' | 'edge'; id: string; conflict?: string;
  /** The two states a relation joins: hovering either brings its ties forward. */
  ends?: [string, string];
  /** An arrowhead on the way from `from` to `to`: arms, troops, bases or backing go that way. */
  arrow?: boolean;
}
export interface Label { lonlat: LonLat; text: string; style: string; pri: number; areaKm2: number; kind: Kind; id: string }
/** A landmark's name on the map (a field, a dam, a plant), beside its point from mid zoom when there is room. */
export interface Pin { lonlat: LonLat; text: string; pri: number; r: number; /** Its point stays in the far view. */ big?: boolean }
export interface Badge { iso3: string; type: 'intel' | 'cmp'; n?: number }
export interface Outline { iso3: string[]; color: string; width: number; dash?: number[]; sel?: boolean }
export interface Poly {
  feature: Feature; fill?: string | null; fillAlpha?: number; stroke?: string; width?: number; strokeAlpha?: number;
  dash?: number[]; hatch?: boolean; hatchAlpha?: number; kind?: Kind; id?: string;
  /** The hatching's colour (the palette's hatch colour when unset). A `fill` is drawn under the hatching. */
  hatchColor?: string;
  /** A point inside the area: the "In view" list counts the area when it is in the frame, ranked by `v` (its size). */
  at?: LonLat; v?: number;
}
/**
 * Lines stroked in one style (pipelines); items are hit-tested by kind/id. `casing` draws a wider halo under them, `glow`
 * a soft wider band. With `tube`, the engine draws them as a pipe once the map is zoomed in: a shaded tube, then a raised
 * one with a shadow and joint rings (`sections`: pipe lengths with gaps, for lines under construction).
 */
export interface LineItem { kind: Kind; id: string; lines: Position[][]; /** The figure behind it, for ranking (capacity). */ v?: number }
export interface LineSet {
  items: LineItem[]; color: string; width: number; dash?: number[]; alpha: number; casing?: string; cap?: 'round';
  glow?: string; tube?: 'solid' | 'sections';
}
/**
 * A point drawn in the base layer with the lines (oil and gas fields, thousands of them): a dot in its fuel colour
 * (two-tone with `color2`), or its pictogram when it is large (`big`) or the map is zoomed in.
 */
export interface PointItem {
  lonlat: LonLat; kind: Kind; id: string; color: string; color2?: string; r: number; picto: string; pictoColor: string; rp: number; big: boolean;
  /** Drawn as a ring (under construction; a port whose size the source does not state). */
  hollow?: boolean;
  /** Drawn as a translucent circle with a firm rim (a graduated symbol: its size carries the figure). */
  bubble?: boolean;
  /** A graduated circle that is drawn smaller and paler from afar, and takes its full size by `SOFT_FULL_K` (so
   *  thousands of them do not hide the states' fills on the whole world). */
  soft?: boolean;
  /** A small centre mark: light on a solid dot, solid on a translucent one (the top class of its scale). */
  core?: boolean;
  /** Always a dot, at every zoom: it has no pictogram (a place where events were recorded, not a facility). */
  dot?: boolean;
  /** Its dot is a square (a mapped military site), and its pictogram shows only from regional zoom, even when big. */
  square?: boolean;
  /** Drawn even when the scene's far view keeps only the large points (the selection). */
  keep?: boolean;
  /** The figure behind its size (capacity, output), for ranking. */
  v?: number;
  /** The company it answers to (data/owner.ts), for the owner focus. */
  own?: string;
}
export interface Scene {
  fill: Map<string, string>; hatch: Set<string>; hatchAlpha: number;
  /** The hatching's spacing and line width in CSS pixels (a quieter hatch where many states carry it). */
  hatchGap: number; hatchWidth: number;
  emph: Set<string> | null;
  /** How far the states outside `emph` fade toward the background (0–1): halfway around a selection, further for the
   *  states a key entry picks out. */
  emphT: number;
  /** States drawn with fine dots over their fill (a religion's followers whose branch no source gives). */
  dots: Set<string>;
  /** States striped in a second colour over their fill (two branches whose ranges overlap). */
  stripes: Map<string, string>;
  outlines: Outline[]; polys: Poly[]; under: Poly[]; selPolys: Poly[]; arcs: Arc[]; markers: Marker[]; labels: Label[]; badges: Badge[];
  /** Base-layer lines, thinnest first, and the selection's lines drawn over everything. */
  lines: LineSet[]; selLines: LineSet[]; points: PointItem[];
  /** Landmark names, the most important first claiming room. */
  pins: Pin[];
  selRing: { lonlat: LonLat; kind: Kind; id: string } | null; pulse: boolean;
  /** Zoomed out (below `k`, the map's zoom factor): the states take these fills, and only large or kept points stay. */
  far?: { fill: Map<string, string>; k: number };
  /** Points other than the selected one, or than the focused owner's, are drawn faint. */
  focus?: { id?: string; owner?: string };
  /** Proportional circles over states (nuclear warheads), with their figure below. */
  bubbles: Bubble[];
  /** Today's country names would mislead on a historical map: the borders lens turns them off. */
  hideCountryLabels?: boolean;
}

/** A circle whose area stands for a state's figure, at the state's label point. */
/** A proportional circle: in the ink by default, or in a colour (the religion lens's followers); `text` ('' for none)
 *  is written under it. */
export interface Bubble { lonlat: LonLat; r: number; text: string; iso3: string; color?: string; /** Pixels to the side of the point, where a state has several. */ dx?: number }

/** The hatching that marks a state without data: its spacing and line width, and the quieter one where it covers much
 *  of the map (the Sunni/Shia view, where many Muslim-majority states have no split). */
export const HATCH_GAP = 6, HATCH_WIDTH = 1.05;
export const EMPH_T = 0.5, PICK_EMPH_T = 0.72;
export const QUIET_HATCH = { gap: 9, width: 0.85, alpha: 0.28 };
export function emptyScene(): Scene {
  return { fill: new Map(), hatch: new Set(), hatchAlpha: 0.5, hatchGap: HATCH_GAP, hatchWidth: HATCH_WIDTH, emph: null, emphT: EMPH_T, dots: new Set(), stripes: new Map(), outlines: [], polys: [], under: [], selPolys: [], arcs: [], markers: [], labels: [], badges: [], lines: [], selLines: [], points: [], pins: [], bubbles: [], selRing: null, pulse: false };
}

// ---- fixed lens vocabularies (slots are per entity, never by rank)
export const SEV_SHAPE: Record<string, string> = Object.fromEntries(SEVERITY.map((s) => [s.id, s.shape]));

// The six fills were measured (CIELAB distance between the tints, both themes, with deuteranopia and protanopia
// simulated): no two continents look alike to ordinary sight, and continents that touch stay apart for the colour-blind
// too. The two greens (South America, Oceania) are the nearest pair and lie an ocean apart.
export const CONTINENTS = [
  { id: 'Asia', ar: 'آسيا', en: 'Asia', slot: 1 },
  { id: 'Africa', ar: 'أفريقيا', en: 'Africa', slot: 2 },
  { id: 'Europe', ar: 'أوروبا', en: 'Europe', slot: 5 },
  { id: 'North America', ar: 'أمريكا الشمالية', en: 'North America', slot: 4 },
  { id: 'South America', ar: 'أمريكا الجنوبية', en: 'South America', slot: 3 },
  { id: 'Oceania', ar: 'أوقيانوسيا', en: 'Oceania', slot: 6 },
];
/** How much of its colour a continent's fill takes over the land's (the key's swatch uses the same). */
export const CONTINENT_TINT = 0.4;
const CONTINENT_SLOT: Record<string, number> = Object.fromEntries(CONTINENTS.map((c) => [c.id, c.slot]));

export const INCOME = [
  { n: 1, ar: 'دخل مرتفع (دول OECD)', en: 'High income (OECD)', t: 1 },
  { n: 2, ar: 'دخل مرتفع (خارج OECD)', en: 'High income (non-OECD)', t: 0.78 },
  { n: 3, ar: 'دخل متوسط أعلى', en: 'Upper middle income', t: 0.56 },
  { n: 4, ar: 'دخل متوسط أدنى', en: 'Lower middle income', t: 0.34 },
  { n: 5, ar: 'دخل منخفض', en: 'Low income', t: 0.14 },
];

// Log ranges for the two continuous overview ramps (domain ends shown in the legend).
export const POP_RANGE: [number, number] = [1e5, 1.5e9];
export const GDP_RANGE: [number, number] = [500, 1e5];
/** The diversity map's classes: the chance (percent) that two people chosen at random belong to different religions. */
/** Where the sources disagree: the widest range a state's shares span, in points, in five classes. */
export const SPREAD_BREAKS = [1, 3, 5, 10] as const;
export const spreadClass = (w: number) => SPREAD_BREAKS.filter((b) => w >= b).length;
export const spreadFill = (P: Palette, i: number) => P.seq(0.18 + 0.74 * i / SPREAD_BREAKS.length);
export const DIVERSITY_BREAKS = [10, 25, 40, 55] as const;
export const diversityClass = (d: number) => DIVERSITY_BREAKS.filter((b) => d * 100 >= b).length;
export const diversityFill = (P: Palette, i: number) => P.seq(0.12 + 0.8 * i / DIVERSITY_BREAKS.length);
export const logT = (v: number, [a, b]: [number, number]) => Math.max(0, Math.min(1, (Math.log10(v) - Math.log10(a)) / (Math.log10(b) - Math.log10(a))));

// Ethnic language families → eight broad classes on categorical slots.
export const ETHNIC_CLASSES = [
  { id: 'afroasiatic',  ar: 'الأفريقية الآسيوية', en: 'Afroasiatic',        slot: 3, members: ['semitic', 'cushitic', 'berber', 'chadic'] },
  { id: 'indoeuropean', ar: 'الهندية الأوروبية',  en: 'Indo-European',      slot: 1, members: ['iranian', 'indo-european', 'slavic', 'indo-aryan', 'romance', 'celtic'] },
  { id: 'turkic',       ar: 'التركية والمغولية',  en: 'Turkic & Mongolic',  slot: 2, members: ['turkic', 'mongolic'] },
  { id: 'caucasian',    ar: 'القوقازية',          en: 'Caucasian',          slot: 5, members: ['kartvelian', 'caucasian'] },
  { id: 'sino',         ar: 'الصينية التبتية',     en: 'Sino-Tibetan',       slot: 8, members: ['sino-tibetan'] },
  { id: 'nigercongo',   ar: 'النيجرية الكونغولية', en: 'Niger-Congo',        slot: 7, members: ['bantu', 'niger-congo'] },
  { id: 'dravidian',    ar: 'الدرافيدية',         en: 'Dravidian',          slot: 6, members: ['dravidian'] },
  { id: 'isolate',      ar: 'لغة معزولة',         en: 'Language isolate',   slot: 4, members: ['isolate'] },
];
export const ETHNIC_CLASS_OF: Record<string, string> = Object.fromEntries(ETHNIC_CLASSES.flatMap((c) => c.members.map((m) => [m, c.id])));
const ETHNIC_SLOT: Record<string, number> = Object.fromEntries(ETHNIC_CLASSES.map((c) => [c.id, c.slot]));
export const ethnicClass = (family: string) => ETHNIC_CLASS_OF[family] || 'isolate';
export const ethnicVisible = (family: string, f: string | null) => !f || f === family || f === ethnicClass(family);

// Resource class → marker shape (the secondary encoding beside color).
export const RES_SHAPE: Record<string, string> = { energy: 'disc', critical: 'diamond', precious: 'triangle', food: 'square', tech: 'hex' };

export const TINY_DISPUTED_KM2 = 2500;
const EARTH_R = 6371;

// ---- helpers
const mix = (a: string, b: string, k: number) => d3.interpolateLab(a, b)(k);
/** Categorical land fills sit a step back from full strength so borders and names stay legible. */
export const landTint = (P: Palette, color: string) => mix(P.land, color, 0.8);
/** The second religion map: its colour says which religion, its strength how large its share (<5, 5–20, 20+). */
export const SECOND_BREAKS = [5, 20];
export const secondClass = (v: number) => SECOND_BREAKS.filter((b) => v >= b).length;
export const secondFill = (P: Palette, color: string, i: number) => mix(P.land, color, [0.4, 0.62, 0.85][i] ?? 0.85);
/** The change map's classes: the change in points between Pew's two years, by its size each way (under half a point,
 *  half a point to 2, 2 to 5, 5 or more), from -3 (the largest falls) to 3, in the diverging ramp: falls toward one pole,
 *  rises toward the other, the grey midpoint for little change. */
export const CHANGE_BREAKS = [0.5, 2, 5] as const;
export const changeClass = (d: number) => { const k = CHANGE_BREAKS.filter((b) => Math.abs(d) >= b).length; return d < 0 && k ? -k : k; };
const CHANGE_T = [0, 0.17, 0.33, 0.5];
export const changeFill = (P: Palette, k: number) => P.div(0.5 + Math.sign(k) * CHANGE_T[Math.abs(k)]!);
/** The communities view: each of the eight its own categorical slot, in a fixed order, from slot 1 (slot 0 is the
 *  neutral one); on this view the states are not coloured by religion, so the slots do not meet the religions' colours. */
export const COMMUNITY_IDS = Object.keys(RELIGION_COMMUNITIES);
export const communityColor = (P: Palette, id: string) => P.cat[COMMUNITY_IDS.indexOf(id) + 1] ?? P.fg;
export const COMMUNITY_R = 26;
/** Every community figure: the state, the community and its share (an upper bound where only one is known), largest first. */
export function communityFigures(DB: DB): { iso: string; id: string; mid: number; hi: number; upTo: boolean }[] {
  const out: { iso: string; id: string; mid: number; hi: number; upTo: boolean }[] = [];
  for (const c of DB.countries.values()) for (const [id, k] of Object.entries(c.religion?.community ?? {})) out.push({ iso: c.iso3, id, mid: k.upTo ? k.hi : k.mid, hi: k.hi, upTo: k.upTo });
  return out.sort((a, b) => b.mid - a.mid || COMMUNITY_IDS.indexOf(a.id) - COMMUNITY_IDS.indexOf(b.id));
}
export const communityRadius = (share: number, max: number) => Math.max(4, COMMUNITY_R * Math.sqrt(share / max));

/** The religion map's view as a key pick is tied to: the mode and what it shows. */
export function religionView(f: Filters): string {
  switch (f.religionMode) {
    case 'majority': return `majority/${f.religionBranches}`;
    case 'share': return `share/${shareId(f.religionTradition)}/${f.religionMeasure}`;
    case 'change': return `change/${familyOfShare(shareId(f.religionTradition))}`;
    default: return f.religionMode;
  }
}
/** The key entry picked on the card, if it was picked in the view the map shows now. */
export function pickedKey(f: Filters): string | null {
  const cut = f.religionPick.lastIndexOf('|');
  return cut > 0 && f.religionPick.slice(0, cut) === religionView(f) ? f.religionPick.slice(cut + 1) : null;
}
/** The card's key entries a state falls under in the map's view: its class ('c:<i>'), its religion ('fam:<id>'), its
 *  branch ('br:<id>', 'br:tied', 'br:off') or 'none'; the same ids the card gives its rows and classes. */
export function religionKeys(r: CountryReligion, f: Filters): string[] {
  switch (f.religionMode) {
    case 'majority': {
      const br = f.religionBranches;
      if (!br) return r.majorityFamily ? [`fam:${r.majorityFamily}`] : [];
      const b = r.majorityFamily === br ? largestBranch(r, br) : null;
      return [`br:${!b ? 'off' : b.tied ? 'tied' : b.id}`];
    }
    case 'share': {
      if (f.religionMeasure === 'count') return [];
      const v = shareOf(r, shareId(f.religionTradition));
      return v === null ? [] : [`c:${shareClass(v)}`];
    }
    case 'diversity': return [`c:${diversityClass(r.diversity)}`];
    case 'second': { const s2 = secondReligion(r); return s2 ? [`fam:${s2.id}`, `c:${secondClass(s2.share)}`] : ['none']; }
    case 'change': { const ch = religionChange(r, familyOfShare(shareId(f.religionTradition))); return ch ? [`c:${changeClass(ch.d)}`] : []; }
    case 'communities': return Object.keys(r.community).map((id) => `cm:${id}`);
    case 'disagree': { const s = religionSpread(r)[0]; return s ? [`c:${spreadClass(s.w)}`] : ['none']; }
    default: return [];
  }
}
/** A state's second largest religion and its total, or null where only one has followers. */
export const secondReligion = (r: CountryReligion): { id: string; share: number } | null => {
  const [id, share] = r.families[1] ?? [];
  return id && share ? { id, share } : null;
};
/** Sequential land fill: the --seq ramp without its two extremes (keeps names legible on the darkest and lightest steps). */
export const seqFill = (P: Palette, v: number) => P.seq(0.06 + 0.68 * Math.max(0, Math.min(1, v)));

/** The share map's classes (percent): under 1, 1–10, 10–25, 25–50, 50–75, 75–90, 90 and over. */
export const SHARE_BREAKS = [1, 10, 25, 50, 75, 90] as const;
export const shareClass = (v: number) => SHARE_BREAKS.filter((b) => v >= b).length;
const shareRamps = new Map<string, string[]>();
/** The seven class fills in one religion's own colour: from a step off the land, through the colour, to a lighter (dark
 *  theme) or deeper (light theme) shade of it, in even steps of lightness. */
export function shareFill(P: Palette, color: string, i: number): string {
  const key = `${P.dark ? 'd' : 'l'}${P.land}${color}`;
  let r = shareRamps.get(key);
  if (!r) {
    const low = mix(P.land, color, 0.22), high = mix(color, P.dark ? '#ffffff' : '#000000', P.dark ? 0.5 : 0.45);
    const L = (c: string) => d3.lab(c).l;
    const p = Math.min(0.85, Math.max(0.4, (L(color) - L(low)) / (L(high) - L(low))));
    const at = (t: number) => (t <= p ? mix(low, color, t / p) : mix(color, high, (t - p) / (1 - p)));
    r = Array.from({ length: SHARE_BREAKS.length + 1 }, (_, k) => at(k / SHARE_BREAKS.length));
    shareRamps.set(key, r);
  }
  return r[Math.max(0, Math.min(r.length - 1, i))]!;
}
/** The share the share map draws for a choice: null where a community has no figure or no source splits the state's
 *  followers of the branch's religion, unless that whole religion is under 1% here (the branch can be no more). */
export function shareOf(r: CountryReligion, id: string): number | null {
  const v = religionShare(r, id);
  if (v !== null || isCommunity(id)) return v;
  const all = religionShare(r, familyOfShare(id)) ?? 0;
  return all >= 1 ? null : all;
}
/** The colour a share-map choice is drawn in: its religion's, or its branch's or community's. */
export const shareColor = (P: Palette, id: string) => P.family[id] || P.tradition[id] || P.cat[0]!;
export const BLOC_T = 0.6, CHOKE_T = 0.42;
/** The Displacement lens: a state's fill by the class of its figure (data/displacement.ts dispClass). */
export const dispFill = (P: Palette, cls: number) => P.seq(0.08 + 0.87 * (cls / DISP_BREAKS.length));
/** The Critical minerals lens: a state's fill by the class of its share of the world (data/minerals.ts minClass). */
export const minFill = (P: Palette, cls: number) => P.seq(0.1 + 0.85 * (cls / MIN_BREAKS.length));
/** The dashed border of a state whose export controls name the mineral shown. */
export const MIN_CONTROL_DASH = [4, 2.5];
/** The Sanctions lens: a state's fill by the class of its count (data/sanctions.ts sanClass). */
export const sanFill = (P: Palette, cls: number) => P.seq(0.08 + 0.87 * (cls / SAN_BREAKS.length));
/** The Food insecurity lens: a state's fill by the class of its figure in the measure shown (data/food.ts foodClass). */
export const foodFill = (P: Palette, cls: number) => P.seq(0.08 + 0.87 * (cls / FOOD_BREAKS.share.length));
/** The Humanitarian funding lens: a state's fill by the class of its figure in the measure shown (data/aid.ts aidClass). */
export const aidFill = (P: Palette, m: AidMeasure, cls: number) => P.seq(0.08 + 0.87 * (cls / AID_BREAKS[m].length));
/** A year as the Displacement lens names it: "mid-2026" for UNHCR's mid-year figures. */
export const dispYearLabel = (M: Displacement, y: number, t: (k: string, v?: Record<string, string | number>) => string) => (M.midYear === y ? t('map.dp.mid', { y }) : String(y));
/** A rate as written: two decimals under 1, one under 10, whole above. */
export const rateText = (v: number, num: (n: number, digits?: number) => string) => (v >= 10 ? num(v) : v >= 1 ? num(v, 1) : v >= 0.01 ? num(v, 2) : `< ${num(0.01, 2)}`);
/** The Organized violence lens: a state's fill by the class of its deaths in the year (data/violence.ts violClass). */
export const violFill = (P: Palette, cls: number) => P.seq(0.1 + 0.85 * (cls / VIOL_BREAKS.length));
/** The zoom by which a soft circle has its full size and strength, and what it keeps of them on the whole world. */
export const SOFT_FULL_K = 3;
export const SOFT_FAR = 0.55;
/** A soft circle's share of its full size and strength at a zoom: SOFT_FAR on the whole world, 1 from SOFT_FULL_K. */
export const softAt = (k: number) => SOFT_FAR + (1 - SOFT_FAR) * Math.max(0, Math.min(1, (k - 1) / (SOFT_FULL_K - 1)));
/** The places where events happened: one colour, a graduated circle sized by the cell's deaths (cellClass). */
export const violPointColor = (P: Palette) => P.cat[2] ?? P.accent;
export const VIOL_R = [1.6, 2.4, 3.6, 5.4, 8] as const;
const CELL_TOP = VIOL_R.length - 1;
/** A year as the Organized violence lens names it: "2026 so far" for the provisional year. */
export const violYearLabel = (M: Violence, y: number, t: (k: string, v?: Record<string, string | number>) => string) => (isProvisional(M, y) ? t('map.vi.prov', { y }) : String(y));
/** The Blocs lens: a state's fill by how many blocs of the category it is in (1, 2, 3, 4 or more). */
export const blocCountFill = (P: Palette, cls: number) => P.seq(0.16 + 0.72 * (cls / (COUNT_CLASSES - 1)));
/** The Blocs lens with a bloc picked: a member, and one whose participation is frozen, suspended or ending (also hatched). */
export const blocMemberFill = (P: Palette, held: boolean) => seqFill(P, held ? BLOC_T : 0.22);
/** A bloc shown from outside (the ICC): the states never in it and those that left in strong status colours, as the
 *  nuclear lens draws the NPT's; one that gave notice lighter and hatched; a party in the lens's own colour, light. */
export const BLOC_STANDING: Record<Standing, { tone?: 'warn' | 'critical'; strength: number; hatch?: boolean }> = {
  never: { tone: 'warn', strength: 0.6 },
  withdrew: { tone: 'critical', strength: 0.6 },
  withdrawing: { tone: 'critical', strength: 0.3, hatch: true },
  party: { strength: 0.22 },
};
export const standingFill = (P: Palette, st: Standing) => { const k = BLOC_STANDING[st]; return k.tone ? mix(P.land, P.status[k.tone], k.strength) : seqFill(P, k.strength); };
/** The states a bloc shown from outside is read against: the sovereign states the map draws. */
export const outsideStandings = (DB: DB, b: MBloc, year: number | null) =>
  standingIn(b, year, [...DB.countries.values()].filter((c) => c.isState).map((c) => c.iso3));
// Nuclear lens: military status → status colour at the status's strength; zones → categorical slots.
export const NUCLEAR_ZONE_SLOT: Record<string, number> = { tlatelolco: 1, pelindaba: 2, bangkok: 3, rarotonga: 4, 'central-asia': 7 };
export function nuclearFill(P: Palette, id: keyof typeof NUCLEAR_STATUS): string {
  const s = NUCLEAR_STATUS[id];
  const base = s.tone === 'accent' ? (P.cat[7] ?? P.accent2) : P.status[s.tone];
  return mix(P.land, base, s.strength);
}
/** A nuclear site's marker colour: struck or destroyed in the alarm colour, closed muted, active in the lens's violet. */
export const nsiteColor = (P: Palette, status: string) =>
  status === 'struck' || status === 'destroyed' ? P.status.critical : status === 'closed' || status === 'dormant' ? P.fg3 : status === 'building' ? P.accent2 : (P.cat[7] ?? P.accent2);
/**
 * The sites the military and civil modes draw (all of them, with the sites layer on). Their states are today's, so the
 * timeline hides them rather than show a 2025 strike in 1986.
 */
export const visibleNsites = (DB: DB, S: Pick<AtlasState, 'filters' | 'yearFilter'>) =>
  S.filters.nuclearSites && !S.yearFilter && (S.filters.nuclearMode === 'military' || S.filters.nuclearMode === 'civil') ? DB.nuclear.sites ?? [] : [];

/** A state's fill for its status under a treaty (the land colour pulled toward the status's tone). */
export function treatyFill(P: Palette, tr: TreatyId, status: string): string {
  const s = TREATY_STATUS[tr][status];
  if (!s) return P.land;
  const base = s.tone === 'accent' ? (P.cat[7] ?? P.accent2) : P.status[s.tone];
  return mix(P.land, base, s.strength);
}
/** A state's status under a treaty: [status, year] (the CTBT adds 1 for an Annex 2 state), or undefined. */
export const treatyOf = (DB: DB, tr: TreatyId, iso: string) => DB.nuclear.treaties?.[tr][iso];
/** CTBT: an Annex 2 state that has not ratified, so the treaty cannot enter into force. */
export const blocksCtbt = (v: readonly unknown[] | undefined) => !!v && v[2] === 1 && v[0] !== 'ratified';

export const nuclearCivilFill = (P: Palette, id: keyof typeof NUCLEAR_CIVIL) => (id === 'phased-out' ? P.landMuted : seqFill(P, NUCLEAR_CIVIL[id].t));
/** Plant markers: shape by status (NUCLEAR_UNIT), size by the capacity in service (or under construction). */
export const plantColor = (P: Palette, status: keyof typeof NUCLEAR_UNIT) =>
  status === 'operating' ? P.status.good : status === 'suspended' ? P.status.warn : status === 'building' ? P.accent2 : P.fg3;
export const plantRadius = (mw: number) => 3 + Math.sqrt(Math.max(0, mw)) / 9;
/** The largest warhead circle (the largest arsenal), in pixels; the others by area. */
export const WARHEAD_R = 38;
export const warheadRadius = (n: number, max: number) => WARHEAD_R * Math.sqrt(n / max);
/**
 * FAS's estimates for a year (the last one in the series for later years): the states holding a military stockpile, largest
 * first, and the world total inventory. Before 1945 no state is armed; null without the series.
 */
export function stockpilesIn(DB: DB, year: number): { year: number; values: [string, number][]; world: number } | null {
  const H = DB.nuclear.warheads.history;
  if (!H) return null;
  const y = Math.min(year, H.from + H.world.length - 1), i = y - H.from;
  if (i < 0) return { year: y, values: [], world: 0 };
  const values = Object.entries(H.values).map(([iso, v]) => [iso, v[i] ?? 0] as [string, number]).filter(([, n]) => n > 0);
  return { year: y, values: values.sort((a, b) => b[1] - a[1]), world: H.world[i] ?? 0 };
}
/** The largest stockpile any state held in the series: on the timeline the circles keep this one scale across the years. */
export const stockpilePeak = (DB: DB) => Math.max(1, ...Object.values(DB.nuclear.warheads.history?.values ?? {}).flat());
/** The timeline's circle for the all-time largest stockpile, in pixels; smaller ones by area, never under a dot. */
/** The religion lens's followers: a circle per state, its area by the followers of the chosen religion, the largest at
 *  FOLLOWERS_R; the few largest are labelled. */
export const FOLLOWERS_R = 40, FOLLOWERS_LABELLED = 6;
export const followersRadius = (n: number, max: number) => Math.max(1.5, FOLLOWERS_R * Math.sqrt(n / max));
/** Each state's followers of a share-map choice (its share, a range at its midpoint, times its population), largest
 *  first; states without a figure or a population are left out. */
export function followers(DB: DB, id: string): { iso: string; n: number; share: number }[] {
  const out: { iso: string; n: number; share: number }[] = [];
  for (const c of DB.countries.values()) {
    const v = c.religion && c.pop ? shareOf(c.religion, id) : null;
    if (v !== null && v > 0) out.push({ iso: c.iso3, n: (c.pop! * v) / 100, share: v });
  }
  return out.sort((a, b) => b.n - a.n);
}

export const HISTORY_R = 64;
export const historyRadius = (n: number, peak: number) => Math.max(2.5, HISTORY_R * Math.sqrt(n / peak));
/** With the timeline on, military mode shows FAS's yearly series (when the file has it) instead of today's estimates. */
export const armsByYear = (DB: DB, S: Pick<AtlasState, 'yearFilter' | 'filters'>) =>
  S.yearFilter && S.filters.nuclearMode === 'military' && !!DB.nuclear.warheads.history;

/** GeoEPR's entries with an area for the map's year: the atlas's year when it follows one, else the data's last year. */
export function visibleEpr(S: Pick<AtlasState, 'year' | 'yearFilter'>): EprEntry[] {
  const G = getGeoEpr();
  return G ? eprAt(G, S.yearFilter ? S.year : G.meta.range[1]).filter((e) => e.feature && EPR_DRAWN.includes(e.type)) : [];
}
/** A plant's units in service in a year: started by then and not yet shut for good (idle spells are not recorded). */
export const unitsInYear = (p: Plant, year: number) =>
  p.units.filter((u) => u.status !== 'building' && u.from != null && u.from <= year && (u.to == null || year < u.to));
/**
 * The plants the civil mode draws, each with the status and capacity it is drawn with: today's, or with the timeline on,
 * those with a unit in service that year, sized by the units then in service.
 */
export function visibleNuclear(DB: DB, S: Pick<AtlasState, 'year' | 'yearFilter'>): { p: Plant; status: keyof typeof NUCLEAR_UNIT; mw: number }[] {
  if (!S.yearFilter) return DB.nuclear.plants.map((p) => ({ p, status: p.status, mw: mwShown(p) }));
  const out: { p: Plant; status: keyof typeof NUCLEAR_UNIT; mw: number }[] = [];
  for (const p of DB.nuclear.plants) {
    const us = unitsInYear(p, S.year);
    if (us.length) out.push({ p, status: 'operating', mw: us.reduce((a, u) => a + (u.mw ?? 0), 0) });
  }
  return out;
}
/** A plant as a point: colour by status, a ring under construction or shut, the atom when zoomed in or large. */
export function nuclearPoint(P: Palette, p: Plant, status: keyof typeof NUCLEAR_UNIT, mw: number): PointItem {
  const cls = powerClass(mw), c = plantColor(P, status);
  return {
    lonlat: p.coords, kind: 'plant', id: p.id, r: POWER_R[cls]!, rp: POWER_RP[cls]!, big: cls === 4, v: mw,
    color: c, picto: 'atom', pictoColor: c, hollow: status === 'building' || status === 'shutdown' || undefined,
  };
}

// ---- pipelines: hue by fuel, weight by capacity, dashes for lines under construction
const FUEL_SLOT: Record<Fuel, number> = { gas: 1, oil: 4, ngl: 7 };
export const pipeColor = (P: Palette, fuel: Fuel) => P.cat[FUEL_SLOT[fuel]]!;
export const fuelVar = (fuel: Fuel) => `var(--cat-${FUEL_SLOT[fuel]})`;
/** Stroke width by capacity class (0 = no published capacity). */
export const PIPE_W = [0.6, 0.9, 1.4, 2.1, 3];
export const PIPE_DASH = [5, 3];
/** Halted lines: round dots, so they read apart from the dashes of lines under construction. */
export const PIPE_DOTS = [0.1, 3.6];
export const lngColor = (P: Palette) => P.cat[3]!;
/** Halted lines read as grey steel, keeping a trace of their fuel colour. */
export const haltedColor = (P: Palette, fuel: Fuel) => d3.interpolateLab(pipeColor(P, fuel), P.fg3)(0.65);
/** A resource site's pictogram colour: oil and gas take the pipelines' fuel colours, the rest their own. */
export const sitePictoColor = (P: Palette, sp: SitePicto) => (sp.fuel ? pipeColor(P, sp.fuel) : sp.color ?? P.cat[0]!);
export const lngShape = (t: LngTerminal) => (t.status === 'construction' ? 'dashed' : t.type === 'export' ? 'triangle' : 'square');
export const lngRadius = (t: LngTerminal) => Math.min(7, 2.6 + Math.sqrt(t.mtpa.operating || t.mtpa.construction) * 0.65);

/** Segments the pipelines lens shows under the current filters. */
/** The lens filters, and the timeline when it is on (dated items only, as of its year). */
export type Timed = Pick<AtlasState, 'filters'> & Partial<Pick<AtlasState, 'year' | 'yearFilter'>>;
/** The same with the selection: what the powers map needs to know which ties it draws. */
export type TimedSel = Timed & Pick<AtlasState, 'selection'>;
export function visiblePipes(E: Energy, S: Timed): Pipeline[] {
  const f = S.filters;
  return E.pipes.filter((p) => f.pipeFuels.has(p.fuel) && (isHalted(p) ? f.pipeHalted : f.pipeStatus === 'all' || p.status === f.pipeStatus)
    && (!f.pipeStrategic || E.noteOf.has(p.system)) && inYear(S, p.year));
}
/** GEM oil and gas fields the pipelines lens shows: by fuel, by status (mothballed ones with the halted layer). */
export function visibleFields(E: Energy, S: Timed): OilField[] {
  const f = S.filters;
  if (!f.pipeFields) return [];
  return E.fields.filter((x) => (x.fuel === 'oilgas' ? f.pipeFuels.has('oil') || f.pipeFuels.has('gas') : f.pipeFuels.has(x.fuel))
    && (x.status === 'mothballed' ? f.pipeHalted : f.pipeStatus === 'all' || x.status === f.pipeStatus) && inYear(S, x.start));
}
/** Size class of a field by production (million boe a year): 0 unknown, then under 5, 25, 100, and 100 or more. */
export const fieldClass = (boe?: number) => (!boe ? 0 : boe < 5 ? 1 : boe < 25 ? 2 : boe < 100 ? 3 : 4);
export const FIELD_R = [2, 2.5, 3.2, 4.2, 5.4];
export const FIELD_RP = [4.6, 5, 5.6, 6.6, 8];
export function fieldPoint(P: Palette, x: OilField): PointItem {
  const cls = fieldClass(x.boe), steel = x.status === 'mothballed';
  const oil = steel ? haltedColor(P, 'oil') : pipeColor(P, 'oil'), gas = steel ? haltedColor(P, 'gas') : pipeColor(P, 'gas');
  return {
    lonlat: x.coords, kind: 'field', id: x.id, r: FIELD_R[cls]!, rp: FIELD_RP[cls]!, big: cls === 4, v: x.boe, own: ownerNorm(ownerKey(x.operator)),
    color: x.fuel === 'gas' ? gas : oil, color2: x.fuel === 'oilgas' && !steel ? gas : undefined,
    picto: x.product === 'gas' ? 'flame' : 'barrel', pictoColor: x.product === 'gas' ? gas : oil,
  };
}
// ---- power plants: hue by type (the palette's fixed order), size by capacity, rings under construction, steel when mothballed
export const powerColor = (P: Palette, t: PowerType) => P.cat[POWER_SLOT[t]]!;
export const powerVar = (t: PowerType) => `var(--cat-${POWER_SLOT[t]})`;
export const powerHalted = (P: Palette, t: PowerType) => d3.interpolateLab(powerColor(P, t), P.fg3)(0.65);
export const POWER_R = [1.8, 2.5, 3.3, 4.3, 5.6];
/** Below this zoom factor the power mode shows the country summary. */
export const FAR_K = 2.6;
export const POWER_RP = [4.4, 5, 5.8, 7, 8.6];
/** What the points dim around: the selected point, or the sites of the owner in focus (or nothing). */
function focusOf(S: AtlasState, points: PointItem[]): Scene['focus'] {
  const owner = ownerNorm(S.filters.ownerFocus);
  const id = S.selection && points.some((p) => p.kind === S.selection!.kind && p.id === S.selection!.id) ? S.selection.id : undefined;
  return owner || id ? { owner, id } : undefined;
}
/** Per-state capacity by type of the given plants (the timeline's summary): those under construction apart. */
function countriesOf(plants: PowerPlant[]): PowerCountries {
  const out: PowerCountries = {};
  for (const p of plants) {
    if (!p.iso3) continue;
    const c = (out[p.iso3] ??= {});
    const m = p.status === 'construction' ? (c.con ??= {}) : (c.op ??= {});
    m[p.type] = (m[p.type] ?? 0) + p.mw;
  }
  return out;
}
/** Plants the Power & industry lens shows: by type, by status (mothballed ones with their own layer). */
export function visiblePlants(W: Power, S: Timed): PowerPlant[] {
  const f = S.filters;
  // with the timeline on, a retired plant counts as operating for the status chips (it was, in the years it shows)
  return W.plants.filter((p) => f.powerTypes.has(p.type) && inYear(S, p.start, p.end)
    && (p.status === 'mothballed' ? f.powerHalted : f.powerStatus === 'all' || (p.status === 'retired' ? 'operating' : p.status) === f.powerStatus));
}
export function powerPoint(P: Palette, p: PowerPlant): PointItem {
  const cls = powerClass(p.mw), c = p.status === 'mothballed' ? powerHalted(P, p.type) : powerColor(P, p.type);
  return {
    lonlat: p.coords, kind: 'station', id: p.id, r: POWER_R[cls]!, rp: POWER_RP[cls]!, big: cls === 4, v: p.mw, own: ownerNorm(p.owner),
    color: c, picto: POWER_PICTO[p.type], pictoColor: c, hollow: p.status === 'construction' || undefined,
  };
}

// ---- mines and heavy industry: hue and pictogram by layer, size by capacity within the layer
export const layerColor = (P: Palette, l: IndustryLayer) => P.cat[LAYER[l].slot]!;
export const layerVar = (l: IndustryLayer) => `var(--cat-${LAYER[l].slot})`;
/** Sites the industry mode shows: by layer and by status (mothballed ones with the mothballed layer). */
export function visibleFacilities(X: Industry, S: Timed): Facility[] {
  const f = S.filters;
  return X.sites.filter((x) => f.industryLayers.has(x.l)
    && (x.st === 'mothballed' ? f.powerHalted : f.powerStatus === 'all' || x.st === f.powerStatus) && inYear(S, x.y));
}
export function facilityPoint(P: Palette, x: Facility): PointItem {
  const cls = facilityClass(x), base = layerColor(P, x.l);
  const c = x.st === 'mothballed' ? d3.interpolateLab(base, P.fg3)(0.65) : base;
  return {
    lonlat: [x.lon, x.lat], kind: 'facility', id: x.id, r: POWER_R[cls]!, rp: POWER_RP[cls]!, big: cls === 4, v: sizeOf(x), own: ownerNorm(ownerKey(x.par || x.o)),
    color: c, picto: LAYER[x.l].picto, pictoColor: c, hollow: x.st === 'construction' || undefined,
  };
}

export function visibleLng(E: Energy, S: Timed): LngTerminal[] {
  const f = S.filters;
  return f.pipeLng && f.pipeFuels.has('gas') ? E.lng.filter((t) => (f.pipeStatus === 'all' || t.status === f.pipeStatus) && inYear(S, t.year ?? t.yearPlanned)) : [];
}
const mwShown = (p: Plant) => p.mw.operating + p.mw.suspended || p.mw.building;
/** Historical borders: a colonial power's colour, stronger for its home territory than for its dependencies. */
const BORDER_STRENGTH: Record<string, number> = { independent: 0.78, colony: 0.55, occupied: 0.55, protectorate: 0.4, mandate: 0.4, 'N/A': 0.3 };
export function borderFill(P: Palette, B: Borders, u: BorderUnit): string {
  const c = rulerColor(B, u);
  if (c) return mix(P.land, c, BORDER_STRENGTH[u.status] ?? 0.4);
  // other states: neutral; their few dependencies a little darker
  return u.status === 'independent' ? mix(P.land, P.fg3, 0.12) : mix(P.land, P.fg3, 0.32);
}
const unitGeo = new WeakMap<BorderUnit, { c: LonLat; km2: number }>();
const geoOfUnit = (u: BorderUnit) => {
  let g = unitGeo.get(u);
  if (!g) { g = { c: d3.geoCentroid(u.feature) as LonLat, km2: d3.geoArea(u.feature) * EARTH_R * EARTH_R }; unitGeo.set(u, g); }
  return g;
};
export const nuclearZoneFill = (P: Palette, id: string) => mix(P.land, P.cat[NUCLEAR_ZONE_SLOT[id] ?? 0] ?? P.land, 0.55);
const areaMemo = new WeakMap<Disputed, number>();
const anchorMemo = new WeakMap<TimelineEvent, LonLat | null>();
const cats = (e: TimelineEvent): string[] => [e.cat ?? []].flat().filter((c): c is string => typeof c === 'string');

// Fields the data files carry beyond the typed model (read with narrowing).
const num = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);
const lonlat = (v: unknown): LonLat | null => (Array.isArray(v) && typeof v[0] === 'number' && typeof v[1] === 'number' ? [v[0], v[1]] : null);
const llOf = (c: { lon?: number; lat?: number } | undefined): LonLat | null => (c && c.lon != null && c.lat != null ? [c.lon, c.lat] : null);
/** {ar, en} of a record whose type does not declare them (edge types, edges). */
export const bi = (o: unknown): Partial<Bi> | null => {
  if (!o || typeof o !== 'object') return null;
  const { ar, en } = o as Record<string, unknown>;
  return { ar: typeof ar === 'string' ? ar : undefined, en: typeof en === 'string' ? en : undefined };
};
const CHOKE_TONE: Record<string, string> = Object.fromEntries(Object.entries(CHOKE_STATUS).map(([k, v]) => [k, v.tone]));
const chokeStatus = (status: unknown) => (CHOKE_STATUS as Record<string, (typeof CHOKE_STATUS)['stable'] | undefined>)[String(status)];
const toneOf = (status: unknown): keyof Palette['status'] => {
  const tone = CHOKE_TONE[String(status)];
  return tone === 'good' || tone === 'critical' ? tone : 'warn';
};

/** Strings and formatters for one language (legacy read the language from the live state). */
function words(lang: Lang) {
  return {
    t: (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars),
    L: (obj: Partial<Bi> | string | null | undefined) => pick(lang, obj),
    Lk: (obj: object | null | undefined, base: string) => pickKey(lang, obj, base),
    fmtNum: (n: number | null | undefined, digits?: number) => fmtNum(n, lang, digits),
    fmtPct: (n: number | null | undefined, digits?: number) => fmtPct(n, lang, digits),
    fmtCompact: (n: number | null | undefined) => fmtCompact(n, lang),
    fmtGdp: (n: number | null | undefined) => fmtGdp(n, lang),
    fmtDate: (s: string | null | undefined) => fmtDate(s, lang),
  };
}

/** The name of a share-map choice: a religion family (its total) or a tradition. */
export function shareName(DB: DB, id: string, L: (o: Partial<Bi> | null | undefined) => string): string {
  return L(RELIGION_FAMILIES.find((f) => f.id === id) ?? DB.religion.traditionById.get(id)) || id;
}

// communities drawn under Islam (outside the Sunni/Shia balance unless drawn under one of the two)
const FAMILY_ISLAM = new Set(Object.entries(RELIGION_COMMUNITIES).filter(([, p]) => p === 'islam_other').map(([c]) => c));

/** The conflicts with a religious dimension (their files' `religion` record). */
export const religiousConflicts = (DB: DB) => DB.conflicts.filter((c) => c.religion);

/** A disputed area's state today (the atlas's record; Natural Earth's areas without one count as claims). */
export const statusOf = (d: Disputed): DisputeStatus => (d.rec && d.rec.status in DISPUTE_STATUS ? d.rec.status as DisputeStatus : 'claim');
/** The colour of a state of dispute: its conflict-severity tone, or the muted ink. */
export const disputeColor = (P: Palette, st: DisputeStatus) => { const tone = DISPUTE_STATUS[st].tone; return (tone && P.sev[tone]) || P.fg3; };
/** The areas the lens draws: those in the states the card shows. */
export const visibleDisputed = (DB: DB, S: Pick<AtlasState, 'filters'>) => DB.disputed.filter((d) => S.filters.disputeStatus.has(statusOf(d)));
/** Whether a state holds an area: by the atlas's record, else by Natural Earth's administrator. */
export const heldBy = (DB: DB, d: Disputed, iso: string) => DB.countries.get(iso)?.disputed.includes(d.id) ?? false;

/**
 * How a point of view (geo/disputed_pov.json) shows a disputed area: as the viewer's own territory, as the holder's, as
 * another state's than the holder's, or on its own (no one's, or its own unit). null: no data (areas the atlas adds).
 */
export type PovClass = 'own' | 'holder' | 'other' | 'separate';
export const POV_CLASSES: readonly PovClass[] = ['own', 'holder', 'other', 'separate'];
export const povAt = (DB: DB, code: string) => DB.raw.disputedPov?.povs.findIndex((p) => p.code === code) ?? -1;
/** The state a point of view shows the area as part of: its ISO3, '' for on its own, undefined without data. */
export const povOwner = (DB: DB, d: Disputed, code: string): string | undefined => {
  const i = povAt(DB, code);
  return i < 0 || !d.pov ? undefined : d.pov[i] ?? '';
};
export function povClass(DB: DB, d: Disputed, code: string): PovClass | null {
  const F = DB.raw.disputedPov, owner = povOwner(DB, d, code);
  if (!F || owner === undefined) return null;
  if (!owner) return 'separate';
  const sov = F.sovereign[owner] ?? owner, viewer = F.povs[povAt(DB, code)]?.iso3;
  if (viewer && sov === viewer) return 'own';
  const holder = d.rec?.selfAdmin ? null : d.rec?.control?.[0] ?? [...DB.countries.values()].find((c) => c.nameEn === d.admin || c.sovereign === d.admin)?.iso3;
  return holder && (sov === holder || owner === holder) ? 'holder' : 'other';
}
/** The viewer's own claims in the accent, another state's in blue, the holder's muted, on its own in violet (no data: muted). */
export const povColor = (P: Palette, c: PovClass | null) =>
  c === 'own' ? P.accent : c === 'other' ? (P.cat[1] ?? P.accent2) : c === 'separate' ? (P.cat[7] ?? P.accent2) : P.fg3;
/** A point of view's name: its country's, or its own (the UN, the World Bank). */
export const povName = (DB: DB, code: string, lang: Lang) => {
  const p = DB.raw.disputedPov?.povs[povAt(DB, code)];
  return !p ? code : p.iso3 ? nameOf(DB, p.iso3, lang) : pick(lang, p);
};

/** Areas this large keep their names in the far view (Western Sahara, Kashmir, Crimea). */
export const BIG_DISPUTED_KM2 = 20000;

export function disputedArea(d: Disputed): number {
  let a = areaMemo.get(d);
  if (a == null) areaMemo.set(d, (a = d3.geoArea(d.feature) * EARTH_R * EARTH_R));
  return a;
}

/**
 * Pin position of a timeline event: the place it happened (`coords`), else its primary (first) country's label point.
 * Never the mean of all its countries: for widely spread parties that lands in a bystander state or the sea
 * (7 October with Israel, Palestine, Lebanon, Iran and Yemen fell in the middle of Saudi Arabia).
 */
export function eventAnchor(DB: DB, e: TimelineEvent): LonLat | null {
  if (anchorMemo.has(e)) return anchorMemo.get(e) ?? null;
  const a = e.coords ?? (e.countries || []).map((iso) => llOf(DB.countries.get(iso))).find((p): p is LonLat => !!p) ?? null;
  anchorMemo.set(e, a);
  return a;
}

export function visibleConflicts(DB: DB, S: Pick<AtlasState, 'filters' | 'yearFilter' | 'year'>) {
  return DB.conflicts.filter((c) => S.filters.severity.has(c.severity) && !(S.yearFilter && c.startYear && c.startYear > S.year));
}

/** The fighting the conflicts layer draws over the other lenses: active wars, armed conflicts and collapsed states. */
export const ACTIVE_SEVERITY = ['war', 'armed-conflict', 'state-collapse'] as const;
export function activeConflicts(DB: DB, S: Pick<AtlasState, 'yearFilter' | 'year'>) {
  return DB.conflicts.filter((c) => (ACTIVE_SEVERITY as readonly string[]).includes(c.severity) && !(S.yearFilter && c.startYear && c.startYear > S.year));
}

export function decadeWindow(S: Pick<AtlasState, 'year'>): [number, number] { return [S.year - 9, S.year]; }

export function windowEvents(DB: DB, S: Pick<AtlasState, 'filters' | 'year'>) {
  const [a, b] = decadeWindow(S);
  const set = S.filters.timelineCats;
  return DB.timeline.events.filter((e) => e.year >= a && e.year <= b && (!set || cats(e).some((c) => set.has(c))));
}

/** The year a record began (its `since`: a year, a year and month, or a full date); null when it gives none. */
export const sinceYear = (x: { since?: string }) => { const m = /^(\d{4})/.exec(x.since ?? ''); return m ? Number(m[1]) : null; };
/** With the timeline on, only what was in force in its year: begun by then and not ended before it (`validTo`); a
 *  record with no start date is left out then. */
const begunBy = (x: { since?: string; validTo?: string }, S: Partial<Pick<AtlasState, 'year' | 'yearFilter'>>) => {
  if (!S.yearFilter || S.year == null) return true;
  return validIn(x, S.year);
};
const relPicked = (e: Edge, f: Filters) => f.relTypes.has(e.type) && f.relKinds.has(e.kind) && (num(e.weight) ?? 2) >= (f.relWeight ?? 2);
/** The relations the powers map draws: of the types and evidence picked, at the strength picked or above; with the
 *  timeline on, those of them that had begun by its year. */
export function filteredEdges(DB: DB, S: Timed) {
  return tiesInTime(DB, S).filter((e) => relPicked(e, S.filters));
}
/** The ties there are to draw: today's network, or with the timeline on the ties in force in its year, ended ones
 *  included (a mandate, a dissolved pact) and today's ties that had not begun yet left out. */
export function tiesInTime(DB: DB, S: Partial<Pick<AtlasState, 'year' | 'yearFilter'>>): Edge[] {
  return S.yearFilter && S.year != null ? DB.relations.allEdges.filter((e) => begunBy(e, S)) : DB.relations.edges;
}
/** The relations the filters keep that give no start date: the timeline leaves them out. */
export const undatedTies = (DB: DB, S: Pick<AtlasState, 'filters'>) => DB.relations.edges.filter((e) => relPicked(e, S.filters) && sinceYear(e) == null).length;
/** Where the timeline's play begins: the first year any relation gives as its start, and no earlier than 1900, where
 *  the atlas's timeline begins (a tie older than that, such as colonial rule, is already in force then). */
export const firstTieYear = (DB: DB) => Math.max(1900, Math.min(...DB.relations.allEdges.map((e) => sinceYear(e) ?? Infinity)));
/** The blocs the powers card offers: with the timeline on, those founded by its year. */
export const blocsBy = (DB: DB, S: Partial<Pick<AtlasState, 'year' | 'yearFilter'>>) => (S.yearFilter && S.year != null ? DB.relations.allBlocs.filter((b) => begunBy(b, S)) : DB.relations.blocs);
/** The bloc picked and the one compared with it, as the map shows them: with the timeline on, only a bloc founded by
 *  its year (a comparison needs the first bloc). */
export function shownBlocs(DB: DB, S: TimedSel): [Bloc | undefined, Bloc | undefined] {
  const get = (id: string | null) => { const b = id ? DB.relations.blocById.get(id) : undefined; return b && (S.yearFilter ? begunBy(b, S) : !b.validTo) ? b : undefined; };
  const a = get(activeBloc(S));
  return [a, a ? get(compareBloc(S)) : undefined];
}
/** The strengths the card offers: every tie, then 3 and up, 4 and up, 5. */
export const REL_WEIGHTS = [2, 3, 4, 5] as const;

export const activeBloc = (S: Pick<AtlasState, 'selection' | 'filters'>) => (S.selection?.kind === 'bloc' ? S.selection.id : S.filters.bloc);
/** A bloc's ties as the map draws them: those among its members, and those from a member to a state outside it. */
export function blocTies<E extends { a: string; b: string }>(edges: readonly E[], members: readonly string[]) {
  const set = new Set(members);
  const inner = edges.filter((e) => set.has(e.a) && set.has(e.b));
  const outer = edges.filter((e) => set.has(e.a) !== set.has(e.b));
  return { inner, outer };
}
/** A tie from a bloc member to a state outside it, beside the ties among members: drawn faint. */
export const BLOC_OUT_ALPHA = 0.3;

/** The most connected states among the ties the map draws (those it would draw with no state selected, so the list
 *  holds still while one of its states is open): for each, its number of ties and how many of each type. */
export interface Hub { iso: string; n: number; byType: Map<string, number> }
export function hubs(DB: DB, S: TimedSel): Hub[] {
  const { edges } = drawnTies(DB, { ...S, selection: S.selection?.kind === 'country' ? null : S.selection });
  const by = new Map<string, Hub>();
  for (const e of edges) for (const iso of [e.a, e.b]) {
    let h = by.get(iso);
    if (!h) by.set(iso, (h = { iso, n: 0, byType: new Map() }));
    h.n++; h.byType.set(e.type, (h.byType.get(e.type) || 0) + 1);
  }
  return [...by.values()].sort((a, b) => b.n - a.n || a.iso.localeCompare(b.iso));
}
export const HUBS_SHOWN = 8;
/** A state's node on the powers map: its area grows with the number of its ties drawn. */
export const hubRadius = (n: number) => 2 + 1.1 * Math.sqrt(Math.max(1, n));

/** The treaty alignment map, from documented membership only: a defence commitment with the US (NATO, or a defence
 *  treaty with it), the US's major non-NATO ally designation alone (no commitment to defend), a defence commitment with
 *  Russia or China (the CSTO, or a defence treaty with either), the SCO alone (security cooperation, not a defence pact),
 *  or both sides. Each state's reasons: the blocs, and the partner of each defence treaty. */
export const ALIGN_CLASSES = ['us', 'usDesig', 'both', 'sco', 'ruCn'] as const;
export type AlignClass = (typeof ALIGN_CLASSES)[number];
export interface Alignment { cls: AlignClass; blocs: string[]; treaties: string[] }
const ALIGN_US = 'USA', ALIGN_RC = ['RUS', 'CHN'];
const alignCache = new WeakMap<DB, Map<string, Alignment>>();
export function alignment(DB: DB): Map<string, Alignment> {
  const hit = alignCache.get(DB);
  if (hit) return hit;
  const why = new Map<string, { blocs: string[]; treaties: string[] }>();
  const at = (iso: string) => { let w = why.get(iso); if (!w) why.set(iso, (w = { blocs: [], treaties: [] })); return w; };
  for (const id of ['nato', 'mnna', 'csto', 'sco']) for (const iso of DB.relations.blocById.get(id)?.members ?? []) at(iso).blocs.push(id);
  for (const e of DB.relations.edges) {
    if (!e.defence) continue;
    for (const [p, q] of [[e.a, e.b], [e.b, e.a]] as const) if (p === ALIGN_US || ALIGN_RC.includes(p)) { at(q).treaties.push(p); at(p).treaties.push(q); }
  }
  const out = new Map<string, Alignment>();
  for (const [iso, w] of why) {
    const usD = w.blocs.includes('nato') || w.treaties.includes(ALIGN_US) || (iso === ALIGN_US && w.treaties.length > 0);
    const rcD = w.blocs.includes('csto') || w.treaties.some((x) => ALIGN_RC.includes(x)) || (ALIGN_RC.includes(iso) && w.treaties.length > 0);
    const us = usD || w.blocs.includes('mnna'), rc = rcD || w.blocs.includes('sco');
    const cls: AlignClass = us && rc ? 'both' : usD ? 'us' : us ? 'usDesig' : rcD ? 'ruCn' : 'sco';
    out.set(iso, { cls, blocs: w.blocs, treaties: [...new Set(w.treaties)] });
  }
  alignCache.set(DB, out);
  return out;
}
/** The opening sentence of the two states' bilateral background note, where the atlas has one. */
export function background(DB: DB, a: string, b: string, lang: Lang): string {
  const note = DB.bilateralFor(a, b) as Partial<Bi> | null, text = note?.[lang] ?? '';
  const first = /^.*?\.(?=\s|$)/.exec(text)?.[0] ?? text;
  return first ? words(lang).t('map.tip.background', { text: first }) : '';
}
/** Military spending classes: the lower bounds above the first, in constant US dollars and in percent of GDP. */
export const MIL_BREAKS = { usd: [1e9, 5e9, 20e9, 50e9, 100e9], gdp: [1, 2, 3, 5] } as const;
export type MilMeasure = keyof typeof MIL_BREAKS;
/** A state's figure in one measure, or null where SIPRI publishes none. */
export const milValue = (c: Country | undefined, m: MilMeasure): number | null => (m === 'usd' ? c?.military?.usd : c?.military?.gdp) ?? null;
export const milClass = (v: number, m: MilMeasure) => MIL_BREAKS[m].filter((b) => v >= b).length;
export const milFill = (P: Palette, i: number, m: MilMeasure) => P.seq(0.1 + 0.82 * i / MIL_BREAKS[m].length);
/** How many states fall in each class of one measure. */
export function milCounts(DB: DB, m: MilMeasure): number[] {
  const n = MIL_BREAKS[m].map(() => 0); n.push(0);
  for (const c of DB.countries.values()) { const v = milValue(c, m); if (v != null) n[milClass(v, m)]!++; }
  return n;
}
/** Ports: the colour of a harbor size class (the source's; the largest the darkest, "not stated" grey) and a port's radius by it. */
export const portColor = (P: Palette, size: PortSize) => (size === 'none' ? P.fg3 : P.seq(PORT_TONE[size]));
export const PORT_R: Record<PortSize, number> = { large: 5, medium: 3.5, small: 2.4, vsmall: 1.5, none: 2.1 };
/** How a port of each size class is drawn, so the classes differ in form and not in shade alone: the largest a disc
 *  with a light centre, the next three plain discs of falling size, a port whose size the source does not state a ring. */
export type PortMark = 'core' | 'disc' | 'ring' | 'bubble' | 'bubbleCore';
export const PORT_MARK: Record<PortSize, PortMark> = { large: 'core', medium: 'disc', small: 'disc', vsmall: 'disc', none: 'ring' };
/** Ship traffic (PortWatch): one hue per ship category of the source, and a circle whose radius follows the port's
 *  class of ships calling a year (data/portwatch.ts pwClass). The circles are translucent with a firm rim, so a crowded
 *  coast reads as many ports and not as one blot; the top class carries a solid centre. */
const SHIP_SLOT: Record<PwShip, number> = { total: 0, container: 3, dryBulk: 4, general: 7, roro: 5, tanker: 2 };
const shipKey = (s: string): PwShip => ((PW_SHIPS as readonly string[]).includes(s) ? s as PwShip : 'total');
export const shipColor = (P: Palette, ship: string) => { const k = shipKey(ship); return k === 'total' ? P.seq(0.9) : P.cat[SHIP_SLOT[k]] ?? P.accent; };
/** The ship category's hue from pale to full by class, for the bars and the strips that have no size to show it. */
export const trafficColor = (P: Palette, cls: number, ship: string = 'total') => d3.interpolateLab(P.land, shipColor(P, ship))(0.35 + 0.65 * (cls / (PW_BREAKS.length - 1)));
export const TRAFFIC_R = [1.7, 2.6, 4, 6, 8.6] as const;
export const trafficMark = (cls: number): PortMark => (cls === PW_BREAKS.length - 1 ? 'bubbleCore' : 'bubble');
/** Container traffic by state (World Bank): a state's fill by the class of its figure (data/containers.ts ctClass). */
export const containerFill = (P: Palette, cls: number) => P.seq(0.08 + 0.87 * (cls / CT_BREAKS.length));
/** Mapped military sites: a class's colour, and by a site's size class (data/milsites.ts milSize) the half-side of its
 *  square in the far view and the radius of its symbol from regional zoom (the symbol's box is 14 units at radius 6). */
export const milsiteColor = (P: Palette, cls: MilClass) => P.cat[MIL_SLOT[cls]] ?? P.accent;
export const MILSITE_R = [1.6, 2.4, 3.4, 4.8] as const;
export const MILSITE_RP = [6.2, 7.2, 8.6, 10.2] as const;
/** Armed conflicts over territory (UCDP): a state's fill by the highest intensity level among its conflicts of the year. */
export const ucdpFill = (P: Palette, intensity: number) => P.seq(intensity >= 2 ? 0.78 : 0.3);
/** The colour of the places where events were recorded, and their radius by size class (data/ucdp.ts ucdpSize). */
export const ucdpPointColor = (P: Palette) => P.cat[2] ?? P.accent;
export const UCDP_R = [2, 3, 4.4, 6] as const;
/** The colour of a class of a state's summed arms revenues (the Defense industries lens). */
export const armsFill = (P: Palette, i: number) => P.seq(0.1 + 0.82 * i / ARMS_BREAKS.length);
/** The alignment's colours: the diverging poles, full for a defence commitment and light for the weaker tie; both sides
 *  striped (fill, stripe). */
export function alignFill(P: Palette, cls: AlignClass): [string, string | null] {
  const [a, b] = [P.div(0), P.div(1)], weak = P.dark ? 0.5 : 0.36;
  switch (cls) {
    case 'us': return [landTint(P, a), null];
    case 'usDesig': return [mix(P.land, a, weak), null];
    case 'ruCn': return [landTint(P, b), null];
    case 'sco': return [mix(P.land, b, weak), null];
    case 'both': return [landTint(P, a), landTint(P, b)];
  }
}

/** The bloc compared with the one picked: none when no bloc is picked or it is the same one. */
export const compareBloc = (S: Pick<AtlasState, 'selection' | 'filters'>) => {
  const a = activeBloc(S), b = S.filters.bloc2;
  return a && b && b !== a ? b : null;
};
/** The states of two blocs: in the first only, in both, and in the second only. */
export function blocPair(A: readonly string[], B: readonly string[]) {
  const a = new Set(A), b = new Set(B);
  return { onlyA: A.filter((x) => !b.has(x)), both: A.filter((x) => b.has(x)), onlyB: B.filter((x) => !a.has(x)) };
}
/** Two blocs compared: the first's colour and the second's (the diverging poles, apart for every reader). */
export const pairFills = (P: Palette): [string, string] => [landTint(P, P.div(0)), landTint(P, P.div(1))];
/** The states the powers map keeps to: the bloc picked, with the one compared to it; null with no bloc picked. */
function shownMembers(DB: DB, S: TimedSel) {
  const [A, B] = shownBlocs(DB, S);
  if (!A) return null;
  return B ? [...new Set([...A.members, ...B.members])] : A.members;
}

/** The ties the powers map draws: a selected state's own ties; else, with a bloc picked, the ties among its members
 *  and, when asked for, its ties outside it (`faint`); else every tie the filters keep. */
export function drawnTies(DB: DB, S: TimedSel) {
  let edges = filteredEdges(DB, S);
  const selC = S.selection?.kind === 'country' ? S.selection.id : null;
  const own = selC ? edges.filter((e) => e.a === selC || e.b === selC) : [];
  const members = shownMembers(DB, S);
  let faint = new Set<string>();
  if (own.length) edges = own;
  else if (members) {
    const { inner, outer } = blocTies(edges, members);
    edges = S.filters.relBlocOut ? [...inner, ...outer] : inner;
    faint = new Set(outer.map((e) => e.id));
  }
  return { edges, faint, mine: own.length > 0 };
}

// ---- lens builders: each fills the scene for its lens
type Builder = (sc: Scene, DB: DB, S: AtlasState, P: Palette) => void;
const BUILD: Record<LensId, Builder> = {
  overview(sc, DB, S, P) {
    const mode = S.filters.overviewMode;
    for (const c of DB.countries.values()) {
      let col: string | null = null;
      if (mode === 'continent') { const slot = CONTINENT_SLOT[c.continent ?? '']; if (slot) col = mix(P.land, P.cat[slot]!, CONTINENT_TINT); }
      else if (mode === 'income') { const s = INCOME[parseInt(c.income ?? '', 10) - 1]; col = s ? seqFill(P, s.t) : P.landMuted; }
      else if (mode === 'population') col = c.pop && c.pop > 0 ? seqFill(P, logT(c.pop, POP_RANGE)) : P.landMuted;
      else if (mode === 'gdp') col = c.gdpPerCap && c.gdpPerCap > 0 ? seqFill(P, logT(c.gdpPerCap, GDP_RANGE)) : P.landMuted;
      if (col) sc.fill.set(c.iso3, col);
      if (c.intel) sc.badges.push({ iso3: c.iso3, type: 'intel' });
    }
  },

  conflicts(sc, DB, S, P) {
    const vis = visibleConflicts(DB, S);
    const count = new Map<string, number>();
    for (const c of vis) for (const iso of c.countries || []) count.set(iso, (count.get(iso) || 0) + 1);
    const max = Math.max(1, ...count.values());
    for (const [iso, n] of count) sc.fill.set(iso, seqFill(P, max === 1 ? 0.5 : 0.25 + 0.75 * (n - 1) / (max - 1)));
    const sel = S.selection?.kind === 'conflict' ? DB.conflictById.get(S.selection.id) : undefined;
    const list = sel && !vis.includes(sel) ? [...vis, sel] : vis;
    for (const c of [...list].sort((a, b) => a.rank - b.rank)) {
      sc.markers.push({ lonlat: lonlat(c.coords), shape: SEV_SHAPE[c.severity] ?? 'disc', r: 5.5, color: P.sev[c.severity] ?? '', kind: 'conflict', id: c.id });
    }
    if (sel) {
      const col = P.sev[sel.severity] ?? '';
      const to = lonlat(sel.coords);
      for (const iso of sel.countries || []) sc.fill.set(iso, mix(P.land, col, 0.5));
      for (const e of sel.externalPowers || []) {
        const pc = DB.countries.get(e.iso3);
        if (!pc) continue;
        if (!(sel.countries || []).includes(e.iso3)) sc.outlines.push({ iso3: [e.iso3], color: col, width: 1.5, dash: [4, 3] });
        const from = llOf(pc);
        if (from && to) sc.arcs.push({ from, to, color: col, width: 1.4, dash: e.kind === 'assessed' ? [5, 4] : null, alpha: 0.95, kind: 'power', id: e.iso3, conflict: sel.id });
      }
    }
    sc.pulse = list.some((c) => SEV_SHAPE[c.severity] === 'pulse');
  },

  religion(sc, DB, S, P) {
    const mode = S.filters.religionMode, trad = shareId(S.filters.religionTradition), community = isCommunity(trad);
    const branches = S.filters.religionBranches ?? '', contested: string[] = [];
    const count = mode === 'share' && S.filters.religionMeasure === 'count';
    // a key entry picked on the card: its states keep their colour, the rest dim
    const picked = pickedKey(S.filters), on: string[] = [];
    for (const c of DB.countries.values()) {
      const r = c.religion;
      if (!r) {
        if (c.iso3 !== 'ATA') { sc.fill.set(c.iso3, P.landMuted); sc.hatch.add(c.iso3); }
        continue;
      }
      if (picked && religionKeys(r, S.filters).includes(picked)) on.push(c.iso3);
      let col;
      if (mode === 'share') {
        const v = shareOf(r, trad);
        // a community with no figure in a state: muted, not hatched (it may simply not live there)
        if (v === null && community) { sc.fill.set(c.iso3, P.landMuted); continue; }
        // a branch where no source splits the state's followers of that family: hatched like a state without data
        if (v === null) { sc.fill.set(c.iso3, P.landMuted); sc.hatch.add(c.iso3); continue; }
        // by number the states stay plain under the circles; by share, the share's class
        col = count ? P.land : shareFill(P, shareColor(P, trad), shareClass(v));
        // only an upper bound is known: drawn at the bound, hatched
        if (community && r.community[trad]?.upTo) sc.hatch.add(c.iso3);
      } else if (mode === 'sect') {
        // the Shia share of the Muslims split into Sunni and Shia; a Muslim-majority state with no split is hatched
        const b = sectBalance(r);
        if (!b) {
          sc.fill.set(c.iso3, P.landMuted);
          if ((religionShare(r, 'islam') ?? 0) >= 50) sc.hatch.add(c.iso3);
          continue;
        }
        col = P.div(b.t);
      } else if (mode === 'diversity') col = diversityFill(P, diversityClass(r.diversity));
      else if (mode === 'second') {
        const s2 = secondReligion(r);
        if (!s2) { sc.fill.set(c.iso3, P.landMuted); continue; }
        col = secondFill(P, P.family[s2.id] || P.cat[0]!, secondClass(s2.share));
      } else if (mode === 'communities') {
        // the states where a source gives a figure for one of the eight plain, the rest muted; the circles say the rest
        col = Object.keys(r.community).length ? P.land : P.landMuted;
      } else if (mode === 'disagree') {
        // the widest range among the state's shares; one figure for each: muted (not hatched: the state has a record)
        const s = religionSpread(r)[0];
        if (!s) { sc.fill.set(c.iso3, P.landMuted); continue; }
        col = spreadFill(P, spreadClass(s.w));
      } else if (mode === 'change') {
        // the change in the religion's share between Pew's two years; a state with no figure for both is hatched
        const ch = religionChange(r, familyOfShare(trad));
        if (!ch) { sc.fill.set(c.iso3, P.landMuted); sc.hatch.add(c.iso3); continue; }
        col = changeFill(P, changeClass(ch.d));
      }
      else if (!branches) col = landTint(P, P.family[r.majorityFamily ?? ''] || P.cat[0]!);
      else {
        // one religion's branches where it is the largest religion; elsewhere muted
        const b = r.majorityFamily === branches ? largestBranch(r, branches) : null;
        if (!b) { sc.fill.set(c.iso3, P.landMuted); continue; }
        col = landTint(P, P.tradition[b.tied?.[0] ?? b.id] || P.cat[0]!);
        if (b.tied) sc.stripes.set(c.iso3, landTint(P, P.tradition[b.tied[1]] || P.cat[0]!));
        else if (b.id === RELIGION_FAMILIES.find((f) => f.id === branches)?.members[0]) sc.dots.add(c.iso3);
      }
      sc.fill.set(c.iso3, col);
      if (r.contested) contested.push(c.iso3);
    }
    if (on.length) { sc.emph = new Set(on); sc.emphT = PICK_EMPH_T; }
    sc.hatchAlpha = 0.42;
    if (mode === 'sect') { sc.hatchAlpha = QUIET_HATCH.alpha; sc.hatchGap = QUIET_HATCH.gap; sc.hatchWidth = QUIET_HATCH.width; }
    // the followers: a circle per state in the religion's colour, largest first so the small sit on top; the largest named
    if (count) {
      const rows = followers(DB, trad), max = rows[0]?.n ?? 1, color = shareColor(P, trad);
      rows.forEach((x, i) => {
        const ll = llOf(DB.countries.get(x.iso));
        // in millions, figures only (the card says so): a unit word would need the text face on the canvas
        const text = i < FOLLOWERS_LABELLED ? fmtNum(x.n / 1e6, S.lang, x.n < 1e7 ? 1 : 0) : '';
        if (ll) sc.bubbles.push({ lonlat: ll, r: followersRadius(x.n, max), text, iso3: x.iso, color });
      });
    }
    // the communities: a circle for each figure in the community's colour, its area by its share of the population, side
    // by side where a state has several (the largest at the centre's side), each with its figure under it
    if (mode === 'communities') {
      // a community picked on the card: its circles alone (the scale stays the one all eight share)
      const all = communityFigures(DB), max = all[0]?.mid ?? 1, byState = new Map<string, typeof all>();
      const cm = picked?.startsWith('cm:') ? picked.slice(3) : null, figs = cm ? all.filter((x) => x.id === cm) : all;
      for (const x of figs) { const l = byState.get(x.iso); if (l) l.push(x); else byState.set(x.iso, [x]); }
      for (const [iso, list] of byState) {
        const ll = llOf(DB.countries.get(iso));
        if (!ll) continue;
        // each circle takes the room of its circle or of its figure, whichever is wider, so that the figures do not meet
        const items = list.map((x) => {
          const r = communityRadius(x.mid, max), text = x.upTo ? `\u2066≤${fmtNum(x.mid, S.lang, x.mid < 10 ? 1 : 0)}\u2069` : fmtNum(x.mid, S.lang, x.mid < 10 ? 1 : 0);
          return { x, r, text, w: Math.max(2 * r, text.length * 7.5 + 6) };
        });
        const gap = 3, width = items.reduce((s, it) => s + it.w, 0) + gap * (items.length - 1);
        let x0 = -width / 2;
        for (const it of items) {
          sc.bubbles.push({ lonlat: ll, r: it.r, text: it.text, iso3: iso, color: communityColor(P, it.x.id), dx: x0 + it.w / 2 });
          x0 += it.w + gap;
        }
      }
    }
    // contested estimates: a dotted border in the secondary ink (the tooltip and the file say why)
    if (contested.length) sc.outlines.push({ iso3: contested, color: P.fg2, width: 1.4, dash: [0.4, 3.2] });
    // the conflicts with a religious dimension, one mark for all in the ink: a ring where the dimension is present
    // today, dashed where it belongs to the conflict's history (their severity is the conflicts lens's to show)
    if (S.filters.religionConflicts) {
      for (const k of religiousConflicts(DB).sort((a, b) => a.rank - b.rank)) {
        sc.markers.push({ lonlat: lonlat(k.coords), shape: k.religion!.current ? 'ring' : 'dashed', r: 5.5, color: P.fg, kind: 'conflict', id: k.id });
      }
    }
  },

  ethnic(sc, DB, S, P) {
    // the trial: GeoEPR's coded settlement areas for the year, in place of the atlas's indicative extents
    if (S.filters.ethnicSource === 'geoepr') {
      // larger areas first so smaller ones sit on top (and win the hit test); the dataset's own area orders them
      for (const e of [...visibleEpr(S)].sort((a, b) => (b.km2 ?? 0) - (a.km2 ?? 0))) {
        const col = P.cat[EPR_SLOT[e.type] ?? 0] ?? '';
        // a statewide group fills its whole state: a lighter wash, so the areas inside it stay readable
        sc.polys.push({ feature: e.feature!, fill: col, fillAlpha: e.type === 'statewide' ? 0.1 : 0.16, stroke: col, width: 1, strokeAlpha: 0.85, kind: 'epr', id: e.id });
      }
      return;
    }
    const { Lk } = words(S.lang);
    const f = S.filters.ethnicFamily;
    const feats = DB.ethnic.features.filter((x) => ethnicVisible(x.properties.family, f));
    // larger extents first so smaller groups sit on top (and win the hit test)
    feats.sort((a, b) => d3.geoArea(b) - d3.geoArea(a));
    for (const x of feats) {
      const col = P.cat[ETHNIC_SLOT[ethnicClass(x.properties.family)] ?? 0] ?? '';
      sc.polys.push({ feature: x, fill: col, fillAlpha: 0.18, stroke: col, width: 1.5, strokeAlpha: 0.9, kind: 'group', id: x.properties.groupId });
    }
    const shown = new Set(feats.map((x) => x.properties.groupId));
    for (const g of DB.ethnic.groups.values()) {
      if (!shown.has(g.id)) continue;
      const area = g.features.reduce((s, x) => s + d3.geoArea(x), 0);
      sc.labels.push({ lonlat: [g.lon, g.lat], text: Lk(g, 'name'), style: 'group', pri: area, areaKm2: area * EARTH_R * EARTH_R, kind: 'group', id: g.id });
    }
  },

  disputed(sc, DB, S, P) {
    for (const c of DB.countries.values()) sc.fill.set(c.iso3, P.landMuted);
    // each area tinted and hatched in its state's colour; the states turned off on the card are left out (a selected
    // area always stays)
    const sel = S.selection?.kind === 'disputed' ? S.selection.id : null;
    // with a point of view chosen, the colour says how that state (or body) shows the area instead of its state of dispute
    const pov = S.filters.disputePov;
    for (const d of visibleDisputed(DB, S)) {
      const st = statusOf(d), cls = pov ? povClass(DB, d, pov) : null;
      const color = pov ? povColor(P, cls) : disputeColor(P, st), quiet = pov ? cls === 'holder' || cls === null : !DISPUTE_STATUS[st].tone;
      // an area the atlas adds without a shape (islets) is only a point
      const at = llOf(d), area = disputedArea(d);
      if (d.feature.geometry.type !== 'Point') {
        sc.polys.push({
          feature: d.feature, fill: color, fillAlpha: quiet ? 0.08 : 0.22, hatch: true, hatchColor: color, hatchAlpha: quiet ? 0.55 : 1,
          stroke: color, width: 0.9, strokeAlpha: quiet ? 0.6 : 1, kind: 'disputed', id: d.id, at: at ?? undefined, v: area,
        });
      }
      if (area < TINY_DISPUTED_KM2 && at) sc.markers.push({ lonlat: at, shape: 'hatchdot', r: 4.5, color, kind: 'disputed', id: d.id });
      // its name from mid zoom, the largest areas first
      // set beside the label point, clear of the selection ring drawn there
      if (at) sc.pins.push({ lonlat: at, text: pickKey(S.lang, d, 'name'), pri: area, r: 8, big: area > BIG_DISPUTED_KM2 });
    }
    if (sel && !visibleDisputed(DB, S).some((d) => d.id === sel)) {
      const d = DB.disputedById.get(sel);
      if (d && d.feature.geometry.type !== 'Point') sc.polys.push({ feature: d.feature, hatch: true, hatchColor: disputeColor(P, statusOf(d)), stroke: disputeColor(P, statusOf(d)), width: 0.9, kind: 'disputed', id: d.id });
    }
    // a selected state: what it holds outlined, what it claims without holding outlined in dashes
    const iso = S.selection?.kind === 'country' ? S.selection.id : null;
    if (iso) {
      for (const d of DB.disputed) {
        const held = heldBy(DB, d, iso), claimed = !held && !!d.rec?.parties?.includes(iso);
        if (!held && !claimed) continue;
        if (d.feature.geometry.type === 'Point') {
          const at = llOf(d);
          if (at) sc.markers.push({ lonlat: at, shape: 'ring', r: 9, color: P.sel, kind: 'disputed', id: d.id });
        } else sc.selPolys.push({ feature: d.feature, stroke: P.sel, width: held ? 2 : 1.6, dash: claimed ? [4, 3] : undefined });
      }
    }
  },

  // international blocs (data/memberships.ts), today or in the timeline's year: with a bloc picked its members, a
  // frozen, suspended or departing one lighter and hatched, or for a bloc shown from outside (the ICC) every state by
  // its standing; else each state by how many blocs of the category it is in. A state in no bloc keeps the land's
  // colour. Nothing is drawn until the data has loaded.
  blocs(sc, DB, S, P) {
    const M = getMemberships();
    if (!M) return;
    const y = blocYear(S), b = S.filters.blocPick ? M.byId.get(S.filters.blocPick) : undefined;
    if (b?.view === 'outside') {
      const st = outsideStandings(DB, b, y);
      for (const [iso, v] of st) {
        if (!DB.countries.has(iso)) continue;
        sc.fill.set(iso, standingFill(P, v));
        if (BLOC_STANDING[v].hatch) sc.hatch.add(iso);
      }
      if (st.size) { sc.emph = new Set(st.keys()); sc.emphT = PICK_EMPH_T; }
      return;
    }
    if (b) {
      const { members } = membersIn(b, y);
      for (const [iso, s] of members) {
        if (!DB.countries.has(iso)) continue;
        sc.fill.set(iso, blocMemberFill(P, s.status === 'member'));
        if (s.status !== 'member') sc.hatch.add(iso);
      }
      sc.emph = new Set(members.keys()); sc.emphT = PICK_EMPH_T;
      return;
    }
    const cat = S.filters.blocCat as BlocCat;
    for (const [iso, n] of countByState(M, cat, y)) if (DB.countries.has(iso)) sc.fill.set(iso, blocCountFill(P, countClass(n, cat)));
  },

  // forced displacement (data/displacement.ts), UNHCR's figure in the count picked, for the timeline's year while the
  // map follows one, else the newest year. A state with none counted, or no row, keeps the land's colour; UNRWA's
  // Palestine refugees are never added to UNHCR's figures (the tip and the card give them apart).
  displacement(sc, DB, S, P) {
    const M = getDisplacement();
    if (!M) return;
    const y = dispYear(S), m = S.filters.dispMeasure as DispMeasure;
    for (const s of M.states) {
      const f = dispFigure(M, s, m, y);
      if (f && f.v > 0 && DB.countries.has(s.iso3)) sc.fill.set(s.iso3, dispFill(P, dispClass(f.v)));
    }
  },

  // organized violence (data/violence.ts), UCDP's deaths of the type picked, for the timeline's year while the map
  // follows one, else the last final year. A state with an event but no death gets the first class; one with no event
  // keeps the land's colour. Each 0.5-degree cell where events were located (to a place, within 25 km or a district) is
  // a graduated circle sized by its deaths. Nothing is drawn until the data has loaded.
  violence(sc, DB, S, P) {
    const M = getViolence();
    if (!M) return;
    const y = violYear(M, S), ty = S.filters.violType as ViolType;
    // the populations arrive after the choice of the per-100,000 measure: until then the map keeps the counts
    const Pp = S.filters.violMeasure === 'rate' ? getViolPop() : null;
    for (const s of M.states) {
      const f = violFigure(M, s.iso3, y);
      if (!f || !DB.countries.has(s.iso3)) continue;
      const d = deathsOf(f, ty);
      if (!(d > 0 || (ty === 'all' && f.events > 0))) continue;
      if (!Pp) { sc.fill.set(s.iso3, violFill(P, violClass(d))); continue; }
      // per 100,000 people: a state with no population figure is hatched, not ranked
      const r = violRate(Pp, s.iso3, y, d);
      if (r == null) { sc.fill.set(s.iso3, P.landMuted); sc.hatch.add(s.iso3); } else sc.fill.set(s.iso3, violFill(P, rateClass(r)));
    }
    const C = getViolCells();
    if (!C) return;
    const col = violPointColor(P);
    for (const c of violCells(M, C, y, ty).sort((a, b) => a.deaths - b.deaths)) {
      const cls = cellClass(c.deaths), r = VIOL_R[cls]!;
      sc.points.push({ lonlat: [c.lon, c.lat], kind: 'country', id: c.iso3, color: col, r, rp: r, picto: '', pictoColor: col, big: false, dot: true, bubble: true, soft: true, core: cls === CELL_TOP, v: c.deaths });
    }
  },

  // critical minerals (data/minerals.ts): each state's share of the world's mine production (or reserves) of the mineral
  // picked, in USGS's newest edition; a state with no share (none, zero, withheld, not available) keeps the land's
  // colour. The states whose export controls name the mineral (USGS's table, read by its words) get a dashed border.
  minerals(sc, DB, S, P) {
    const M = getMinerals();
    if (!M) return;
    const m = M.byId.get(S.filters.mineral);
    if (!m) return;
    const measure = S.filters.minMeasure as MinMeasure;
    for (const [iso] of m.rows) {
      const f = iso !== 'other' && DB.countries.has(iso) ? minFigure(m, iso, measure, M.years) : null;
      if (f?.share) sc.fill.set(iso, minFill(P, minClass(f.share.pct)));
    }
    const ctl = [...new Set(controlsFor(M, m.id).map((c) => c.iso))].filter((iso) => DB.countries.has(iso));
    if (ctl.length) sc.outlines.push({ iso3: ctl, color: P.status.critical, width: 1.6, dash: MIN_CONTROL_DASH });
  },

  // acute food insecurity (data/food.ts): the people in IPC phase 3 or worse in each state's latest analysis, for the
  // period in effect today. A state whose last period has ended is hatched over its fill; one whose analysis ended over
  // a year ago, or that has none, keeps the land's colour. The timeline does not move it.
  food(sc, DB, S, P) {
    const M = getFood();
    if (!M) return;
    const m = S.filters.foodMeasure as FoodMeasure;
    for (const iso of Object.keys(M.states)) {
      const f = foodFigure(M, iso);
      if (!f || f.age === 'old' || !DB.countries.has(iso)) continue;
      sc.fill.set(iso, foodFill(P, foodClass(m, foodValue(f, m))));
      if (f.age === 'ended') sc.hatch.add(iso);
    }
  },

  // humanitarian funding (data/aid.ts): each state's response plans in the year shown, by the gap, the funded share
  // or the people in need. A state without a figure in the measure keeps the land's colour. The timeline does not move it.
  aid(sc, DB, S, P) {
    const M = getAid();
    if (!M) return;
    const m = S.filters.aidMeasure as AidMeasure;
    for (const iso of Object.keys(M.states)) {
      const f = aidFigure(M, iso), v = f ? aidValue(f, m) : null;
      if (v != null && DB.countries.has(iso)) sc.fill.set(iso, aidFill(P, m, aidClass(m, v)));
    }
  },

  // peacekeeping contributions: the uniformed personnel each state has in UN missions in the file's latest month. The
  // reading of the file comes with its data (features/peace/model.ts); nothing is drawn before.
  peace(sc, DB, S, P) { peaceMap()?.paint(sc.fill, (iso) => DB.countries.has(iso), S.filters.peaceMeasure, P.seq); },

  // natural disasters: the states GDACS lists as affected by an Orange or Red event of the kind picked in the last
  // twelve months, and a point where a point-like event was placed. The reading of the file comes with its data
  // (features/disasters/model.ts); nothing is drawn before.
  disasters(sc, DB, S, P) { disMap()?.paint(sc, (iso) => DB.countries.has(iso), S.filters.disType, P); },

  // oil and gas production: each state's crude oil in EIA's latest month, or its natural gas in the latest year. The
  // reading of the file comes with its data (features/petro/model.ts); nothing is drawn before.
  petro(sc, DB, S, P) { petroMap()?.paint(sc.fill, (iso) => DB.countries.has(iso), S.filters.petroMeasure, P.seq); },

  // sanctions lists (data/sanctions.ts): the designations on the list picked that are linked to each state, today's
  // list only (the timeline does not move it). A state with none linked keeps the land's colour.
  sanctions(sc, DB, S, P) {
    const M = getSanctions();
    if (!M) return;
    const list = S.filters.sanList as SanList;
    for (const [iso, f] of Object.entries(M.lists[list])) if (f.n > 0 && DB.countries.has(iso)) sc.fill.set(iso, sanFill(P, sanClass(f.n)));
  },

  // defense spending: each state's class in the measure picked, for its latest published figure
  defense(sc, DB, S, P) {
    const m = S.filters.milMeasure;
    for (const c of DB.countries.values()) { const v = milValue(c, m); if (v != null) sc.fill.set(c.iso3, milFill(P, milClass(v, m), m)); }
  },

  // the ports of the World Port Index: a dot per port of the size classes switched on (and, with a cargo facility
  // chosen, only the ports the source says have it), coloured and sized by the source's harbor size class. The small
  // ports are drawn first so the large ones stay on top. No state is filled: the index is a list of places, and the
  // number of ports listed under a state is not a measure of its trade. Nothing is drawn until the data has loaded.
  ports(sc, DB, S, P) {
    // ship traffic: IMF PortWatch's ports with at least one ship of the chosen category calling a year, sized and
    // coloured by the source's estimate of ships calling; the quiet ports first so the busy ones stay on top
    if (S.filters.portView === 'traffic') {
      const T = getTraffic();
      if (!T) return;
      for (const p of visibleTraffic(T, S.filters.portShip).reverse()) {
        const v = pwCalls(p, S.filters.portShip), c = pwClass(v), r = TRAFFIC_R[c]!, col = shipColor(P, S.filters.portShip);
        sc.points.push({ lonlat: p.coords, kind: 'pwport', id: p.id, color: col, r, rp: r, picto: '', pictoColor: col, big: c === PW_BREAKS.length - 1, dot: true, v, bubble: true, core: c === PW_BREAKS.length - 1 });
      }
      if (S.selection?.kind === 'pwport') sc.focus = { id: S.selection.id };
      return;
    }
    // container traffic: the World Bank's figure for each state (all of its ports together), for the timeline's year
    // while the map follows one, else each state's latest. A state without a figure keeps the land's colour.
    if (S.filters.portView === 'containers') {
      const C = getContainers();
      if (!C) return;
      const y = ctYear(S);
      for (const s of C.states) { const f = ctFigure(s, y); if (f && DB.countries.has(s.iso3)) sc.fill.set(s.iso3, containerFill(P, ctClass(f.teu))); }
      return;
    }
    const M = getPorts();
    if (!M) return;
    const shown = visiblePorts(M, S.filters.portSizes, S.filters.portFacility);
    for (const size of [...PORT_SIZES].reverse()) {
      const r = PORT_R[size], col = portColor(P, size), mark = PORT_MARK[size];
      for (const p of shown) if (p.size === size) sc.points.push({ lonlat: p.coords, kind: 'port', id: p.id, color: col, r, rp: r, picto: '', pictoColor: col, big: size === 'large', dot: true, v: PORT_SIZES.length - PORT_SIZES.indexOf(size), ...(mark === 'ring' ? { hollow: true } : mark === 'core' ? { core: true } : {}) });
    }
    if (S.selection?.kind === 'port') sc.focus = { id: S.selection.id };
  },

  // named military areas mapped in OpenStreetMap: per site of the classes switched on, a small square in the far view
  // and from regional zoom a military-style symbol (an installation frame with the class's icon), coloured by class and
  // sized by mapped area, the largest drawn last so they stay on top. No state is filled: how many sites a state has
  // says how much was mapped there, and the data cannot say whose forces use a site, so the colours are the classes'
  // and not friend or foe. Nothing is drawn until the data has loaded.
  milsites(sc, _DB, S, P) {
    const M = getMilsites();
    if (!M) return;
    for (const s of visibleMilsites(M, S.filters.milsiteClasses).sort((a, b) => a.km2 - b.km2)) {
      const size = milSize(s.km2), col = milsiteColor(P, s.cls);
      sc.points.push({ lonlat: s.coords, kind: 'milsite', id: s.id, color: col, r: MILSITE_R[size]!, rp: MILSITE_RP[size]!, picto: MIL_PICTO[s.cls], pictoColor: col, big: size === 3, square: true, v: s.km2 });
    }
    if (S.selection?.kind === 'milsite') sc.focus = { id: S.selection.id };
  },

  // armed conflicts over territory inside states (UCDP), for the year the data shows: the state whose government is a
  // party is filled by the year's highest intensity level, and each place where events were recorded that year is a
  // dot sized by the number of events (1989 onwards). Nothing is drawn until the data has loaded.
  territory(sc, DB, S, P) {
    const U = getUcdp();
    if (!U) return;
    const y = ucdpYear(U, S), active = ucdpActive(U, y), col = ucdpPointColor(P);
    const level = new Map<string, number>();
    for (const c of active) level.set(c.iso, Math.max(level.get(c.iso) ?? 0, c.byYear.get(y)![1]));
    for (const [iso, lvl] of level) if (DB.countries.has(iso)) sc.fill.set(iso, ucdpFill(P, lvl));
    for (const c of active) {
      for (const p of ucdpPoints(U, c.id, y)) {
        const r = UCDP_R[ucdpSize(p.n)]!;
        sc.points.push({ lonlat: [p.lon, p.lat], kind: 'ucdp', id: c.id, color: col, r, rp: r, picto: '', pictoColor: col, big: false, dot: true, v: p.n });
      }
    }
    if (S.selection?.kind === 'ucdp') sc.focus = { id: S.selection.id };
  },

  // defense industries: the states SIPRI's Top 100 companies are headquartered in, by the sum of their arms revenues
  // (the sum is worked out in data/arms.ts). Nothing is drawn until the list has loaded; no point is ever drawn, since
  // the source places a company by its state only.
  arms(sc, DB, _S, P) {
    const A = getArms();
    if (!A) return;
    for (const s of A.states) if (DB.countries.has(s.iso)) sc.fill.set(s.iso, armsFill(P, armsClass(s.arms)));
  },

  powers(sc, DB, S, P) {
    // the alignment map: each state's colour from its documented memberships, no ties drawn
    if (S.filters.powersMode === 'align') {
      for (const [iso, a] of alignment(DB)) {
        const [fill, stripe] = alignFill(P, a.cls);
        sc.fill.set(iso, fill);
        if (stripe) sc.stripes.set(iso, stripe);
      }
      return;
    }
    // a bloc picked: its members in colour and the rest dimmed; compared with a second, the states of the first only,
    // of the second only, and of both (the first's colour striped with the second's)
    const [b, b2] = shownBlocs(DB, S);
    if (b && b2) {
      const { onlyA, both, onlyB } = blocPair(b.members, b2.members), [ca, cb] = pairFills(P);
      for (const iso of onlyA) sc.fill.set(iso, ca);
      for (const iso of onlyB) sc.fill.set(iso, cb);
      for (const iso of both) { sc.fill.set(iso, ca); sc.stripes.set(iso, cb); }
      sc.emph = new Set([...b.members, ...b2.members]); sc.emphT = PICK_EMPH_T;
    } else if (b) {
      for (const iso of b.members) sc.fill.set(iso, seqFill(P, BLOC_T));
      sc.emph = new Set(b.members); sc.emphT = PICK_EMPH_T;
    }
    const { edges, faint, mine } = drawnTies(DB, S);
    for (const e of edges) {
      const A = llOf(DB.countries.get(e.a)), B = llOf(DB.countries.get(e.b));
      if (!A || !B) continue;
      sc.arcs.push({
        from: A, to: B, color: P.edge[e.type] ?? '', width: 0.8 + ((num(e.weight) ?? 1) - 1) * 0.55,
        dash: e.contested ? [1.2, 3.4] : e.kind === 'assessed' ? [6, 4] : null, round: !!e.contested,
        alpha: mine || (b && !faint.has(e.id)) ? 1 : faint.has(e.id) ? BLOC_OUT_ALPHA : 0.42, kind: 'edge', id: e.id, ends: [e.a, e.b], arrow: !!e.flow,
      });
    }
  },

  nuclear(sc, DB, S, P) {
    const mode = S.filters.nuclearMode;
    // with the timeline on, military mode draws the year: the states then holding warheads, and their stockpiles
    const years = armsByYear(DB, S) ? stockpilesIn(DB, S.year) : null;
    for (const c of years ? [] : DB.countries.values()) {
      const n = c.nuclear;
      if (mode === 'military' && n.weapons) {
        sc.fill.set(c.iso3, nuclearFill(P, n.weapons));
        if ('unconfirmed' in NUCLEAR_STATUS[n.weapons]) sc.hatch.add(c.iso3);
      } else if (mode === 'civil' && n.civil && !S.yearFilter) {
        sc.fill.set(c.iso3, nuclearCivilFill(P, n.civil));
        if (n.civil === 'phased-out') sc.hatch.add(c.iso3);
      } else if (mode === 'zones' && n.zones[0]) {
        sc.fill.set(c.iso3, nuclearZoneFill(P, n.zones[0]));
      } else if (mode === 'treaties') {
        const tr = S.filters.nuclearTreaty, v = treatyOf(DB, tr, c.iso3);
        if (v) {
          sc.fill.set(c.iso3, treatyFill(P, tr, v[0]));
          if (TREATY_STATUS[tr][v[0]]?.hatch || (tr === 'ctbt' && blocksCtbt(v))) sc.hatch.add(c.iso3);
        }
      }
    }
    sc.hatchAlpha = 0.5;
    // the arsenals: a circle per armed state, its area by the warheads
    if (years) {
      const peak = stockpilePeak(DB);
      for (const [iso, n] of years.values) {
        sc.fill.set(iso, nuclearFill(P, 'non-npt'));
        const ll = llOf(DB.countries.get(iso));
        if (ll) sc.bubbles.push({ lonlat: ll, r: historyRadius(n, peak), text: fmtNum(n, S.lang), iso3: iso });
      }
    } else if (mode === 'military') {
      const W = DB.nuclear.warheads.values, max = Math.max(1, ...Object.values(W));
      for (const [iso, n] of Object.entries(W).sort((a, b) => b[1] - a[1])) {
        const ll = llOf(DB.countries.get(iso));
        if (ll) sc.bubbles.push({ lonlat: ll, r: warheadRadius(n, max), text: fmtNum(n, S.lang), iso3: iso });
      }
    }
    // plants: every plant in civil mode (with the timeline, those in service that year); elsewhere only a selected one.
    // With the timeline on, the states are coloured by whether they ran a reactor that year.
    const selPlant = S.selection?.kind === 'plant' ? S.selection.id : null;
    const shown = mode === 'civil' ? visibleNuclear(DB, S) : DB.nuclear.plants.filter((p) => p.id === selPlant).map((p) => ({ p, status: p.status, mw: mwShown(p) }));
    if (mode === 'civil' && S.yearFilter) for (const { p } of shown) sc.fill.set(p.iso3, nuclearCivilFill(P, 'operating'));
    const sel = selPlant ? DB.plantById.get(selPlant) : undefined;
    if (sel && !shown.some((x) => x.p === sel)) shown.push({ p: sel, status: sel.status, mw: mwShown(sel) });
    for (const { p, status, mw } of shown) {
      sc.points.push(p === sel ? { ...nuclearPoint(P, p, status, mw), keep: true } : nuclearPoint(P, p, status, mw));
      // names from mid zoom, the largest first (shut plants only with the timeline, when they were running)
      if (status !== 'shutdown') sc.pins.push({ lonlat: p.coords, text: pick(S.lang, p), pri: mw, r: POWER_RP[powerClass(mw)]!, big: powerClass(mw) === 4 });
    }
    sc.points.sort((a, b) => (a.v ?? 0) - (b.v ?? 0));
    if (sel) sc.focus = { id: sel.id };
    // fuel-cycle, weapons and test sites: a marker shaped by what the site does; a selected one is always drawn
    const selSite = S.selection?.kind === 'nsite' ? DB.nsiteById.get(S.selection.id) : undefined;
    const sites = visibleNsites(DB, S);
    for (const x of selSite && !sites.includes(selSite) ? [...sites, selSite] : sites) {
      sc.markers.push({ lonlat: x.coords, shape: NUCLEAR_SITE_TYPE[x.type as keyof typeof NUCLEAR_SITE_TYPE]?.shape ?? 'disc', r: 5, color: nsiteColor(P, x.status), kind: 'nsite', id: x.id });
    }
  },

  borders(sc, DB, S, P) {
    for (const c of DB.countries.values()) sc.fill.set(c.iso3, P.landMuted);
    const B = getBorders();
    if (!B) return;
    sc.hideCountryLabels = true;
    const { lang } = S, at = yearEnd(S.filters.bordersYear);
    for (const u of unitsAt(B, S.filters.bordersYear)) {
      sc.polys.push({
        feature: u.feature, fill: borderFill(P, B, u), fillAlpha: 0.9, stroke: P.fg2, width: 0.7, strokeAlpha: 0.55,
        dash: u.status === 'occupied' || !u.defined ? [3, 2] : undefined, kind: 'border', id: u.id,
      });
      const g = geoOfUnit(u);
      sc.labels.push({ lonlat: g.c, text: unitName(B, u, lang, at), style: 'group', pri: g.km2, areaKm2: g.km2, kind: 'border', id: u.id });
    }
    const sel = S.selection?.kind === 'border' ? B.byId.get(S.selection.id) : undefined;
    if (sel) sc.selPolys.push({ feature: sel.feature, stroke: P.sel, width: 2.2 });
  },

  industry(sc, DB, S, P) {
    for (const c of DB.countries.values()) sc.fill.set(c.iso3, P.landMuted);
    const points: PointItem[] = [];
    // power plants, or mines and heavy industry: one mode at a time, so the two colour sets never share the map
    const W = getPower();
    let shown: PowerPlant[] = [];
    if (W) {
      const plants = S.filters.industryMode === 'power' ? visiblePlants(W, S) : [];
      shown = [...plants];
      // a selected plant stays drawn whatever the filters
      const sel = S.selection?.kind === 'station' ? W.byId.get(S.selection.id) : undefined;
      if (sel && !plants.includes(sel)) plants.push(sel);
      for (const p of plants) points.push(p === sel ? { ...powerPoint(P, p), keep: true } : powerPoint(P, p));
      const LM = W.meta.landmarks ?? {};
      for (const p of plants) {
        const lm = LM[p.id];
        if (lm) sc.pins.push({ lonlat: p.coords, text: pick(S.lang, lm), pri: p.mw, r: POWER_RP[powerClass(p.mw)]!, big: powerClass(p.mw) === 4 });
      }
    }
    // zoomed out in power mode: the states by the chosen summary, with only the largest plants as landmarks; with the
    // timeline on, the summary sums the plants standing that year instead of today's totals
    const C = S.yearFilter ? (W ? countriesOf(shown) : null) : getPowerCountries(), m = S.filters.powerSummary;
    if (C && m !== 'off' && S.filters.industryMode === 'power') {
      const fill = new Map<string, string>();
      for (const c of DB.countries.values()) {
        const v = summaryValue(C[c.iso3], m);
        fill.set(c.iso3, v == null ? P.landMuted : seqFill(P, summaryRamp(m, v)));
      }
      sc.far = { fill, k: FAR_K };
    }
    const X = getIndustry();
    if (X) {
      const sites = S.filters.industryMode === 'industry' ? visibleFacilities(X, S) : [];
      const sel = S.selection?.kind === 'facility' ? X.byId.get(S.selection.id) : undefined;
      if (sel && !sites.includes(sel)) sites.push(sel);
      for (const x of sites) points.push(x === sel ? { ...facilityPoint(P, x), keep: true } : facilityPoint(P, x));
    }
    sc.points = points.sort((a, b) => a.r - b.r);
    sc.focus = focusOf(S, sc.points);
  },

  pipelines(sc, DB, S, P) {
    for (const c of DB.countries.values()) sc.fill.set(c.iso3, P.landMuted);
    const E = getEnergy();
    if (!E) return;
    const groups = new Map<string, LineSet>();
    // a selection or an owner in focus dims the other lines (the selected system is drawn over all)
    const owner = ownerNorm(S.filters.ownerFocus), dimAll = S.selection?.kind === 'pipeline' || S.selection?.kind === 'field' || S.selection?.kind === 'lng';
    for (const p of visiblePipes(E, S)) {
      const cls = capacityClass(p.boe), strategic = E.noteOf.has(p.system);
      const faint = owner ? ownerNorm(ownerKey(p.owner)) !== owner : dimAll;
      const key = `${p.fuel}|${p.status}|${cls}|${strategic ? 1 : 0}|${faint ? 1 : 0}`;
      let g = groups.get(key);
      if (!g) {
        const glow = strategic ? P.sel : undefined;
        g = isHalted(p)
          ? { items: [], color: haltedColor(P, p.fuel), width: Math.max(1.6, PIPE_W[cls]!), dash: PIPE_DOTS, cap: 'round', alpha: 0.85, glow, tube: 'solid' }
          : p.status === 'construction'
            ? { items: [], color: pipeColor(P, p.fuel), width: PIPE_W[cls]!, dash: PIPE_DASH, alpha: cls ? 0.95 : 0.7, glow, tube: 'sections' }
            : { items: [], color: pipeColor(P, p.fuel), width: PIPE_W[cls]!, alpha: cls ? 0.95 : 0.7, glow, tube: 'solid' };
        if (faint) { g.alpha *= 0.35; g.glow = undefined; }
        groups.set(key, g);
      }
      g.items.push({ kind: 'pipeline', id: p.id, lines: p.lines, v: p.boe });
    }
    // thin lines first so trunk lines sit on top; the sourced strategic lines last of their weight
    sc.lines = [...groups.values()].sort((a, b) => a.width - b.width || Number(!!a.glow) - Number(!!b.glow));
    const sel = S.selection?.kind === 'pipeline' ? E.byId.get(S.selection.id) : undefined;
    if (sel) {
      const sys = E.bySystem.get(sel.system) ?? [sel];
      sc.selLines.push({ items: sys.map((p) => ({ kind: 'pipeline', id: p.id, lines: p.lines })), color: P.sel, width: 2.4, alpha: 0.75, casing: P.halo });
      sc.selLines.push({ items: [{ kind: 'pipeline', id: sel.id, lines: sel.lines }], color: P.sel, width: Math.max(3, PIPE_W[capacityClass(sel.boe)]! + 1.6), alpha: 1, casing: P.halo });
    }
    // GEM oil and gas fields, drawn with the lines (smallest first); a selected one stays drawn whatever the filters
    const fields = visibleFields(E, S);
    const selField = S.selection?.kind === 'field' ? E.fieldById.get(S.selection.id) : undefined;
    if (selField && !fields.includes(selField)) fields.push(selField);
    sc.points = fields.map((x) => fieldPoint(P, x)).sort((a, b) => a.r - b.r);
    sc.focus = focusOf(S, sc.points);
    const LM = E.meta.landmarks ?? {};
    for (const x of fields) {
      const lm = LM[x.id];
      if (lm) sc.pins.push({ lonlat: x.coords, text: pick(S.lang, lm), pri: x.boe ?? 0, r: FIELD_RP[fieldClass(x.boe)]! });
    }
    const lng = visibleLng(E, S);
    const selLng = S.selection?.kind === 'lng' ? E.lngById.get(S.selection.id) : undefined;
    if (selLng && !lng.includes(selLng)) lng.push(selLng);
    for (const t of [...lng].sort((a, b) => lngRadius(b) - lngRadius(a))) {
      sc.markers.push({ lonlat: t.coords, shape: lngShape(t), r: lngRadius(t), color: lngColor(P), kind: 'lng', id: t.id });
    }
  },

  resources(sc, DB, S, P) {
    const cls = S.filters.resourceClass;
    const best = new Map<string, number>();
    for (const e of DB.resources.entries) {
      if (cls && DB.resources.classOf[e.type] !== cls) continue;
      const rank = num(e.rank);
      const v = rank ? Math.max(0.3, 1 - (rank - 1) * 0.08) : 0.3;
      best.set(e.iso3, Math.max(best.get(e.iso3) || 0, v));
    }
    for (const [iso, v] of best) sc.fill.set(iso, seqFill(P, v));
    for (const s of DB.resources.sites) {
      const k = DB.resources.classOf[s.type] ?? '';
      if (cls && k !== cls) continue;
      const sp = SITE_PICTO[s.type];
      sc.markers.push(sp
        ? { lonlat: s.coords ?? null, shape: `picto:${sp.picto}`, r: 6.5, color: sitePictoColor(P, sp), kind: 'site', id: s.id }
        : { lonlat: s.coords ?? null, shape: RES_SHAPE[k] || 'disc', r: 5, color: P.resClass[k] || P.cat[0]!, kind: 'site', id: s.id });
    }
  },

  chokepoints(sc, DB, S, P) {
    const { L } = words(S.lang);
    for (const p of DB.chokepoints) for (const iso of p.borderStates || []) sc.fill.set(iso, seqFill(P, CHOKE_T));
    for (const p of [...DB.chokepoints].sort((a, b) => (num(b.oilFlowMbd) || 0) - (num(a.oilFlowMbd) || 0))) {
      const flow = num(p.oilFlowMbd);
      sc.markers.push({
        lonlat: p.coords ?? null, shape: 'choke', r: flow ? 3.5 + 2.6 * Math.sqrt(flow) : 4.5,
        color: p.status ? P.status[toneOf(p.status)] : P.fg2, kind: 'choke', id: p.id, label: L(p),
      });
    }
  },

  history(sc, DB, S, P) {
    const evs = windowEvents(DB, S);
    const count = new Map<string, number>();
    for (const e of evs) for (const iso of e.countries || []) count.set(iso, (count.get(iso) || 0) + 1);
    const max = Math.max(1, ...count.values());
    for (const [iso, n] of count) sc.fill.set(iso, seqFill(P, max === 1 ? 0.5 : 0.25 + 0.75 * (n - 1) / (max - 1)));
    const sel = S.selection?.kind === 'event' ? DB.eventById.get(S.selection.id) : undefined;
    const list = sel && !evs.includes(sel) ? [...evs, sel] : evs;
    for (const e of list) {
      const a = eventAnchor(DB, e);
      if (a) sc.markers.push({ lonlat: a, shape: 'pin', r: 4.5, color: P.fg2, kind: 'event', id: e.id });
    }
  },
};

/** Selection, compare and overlay emphasis that applies in every lens. */
function emphasis(sc: Scene, DB: DB, S: AtlasState, P: Palette) {
  const sel = S.selection;
  if (sel && DB.exists(sel.kind, sel.id)) {
    const isos = DB.countriesOf(sel.kind, sel.id).filter((iso) => DB.countries.has(iso));
    if (isos.length) { sc.emph = new Set(isos); sc.emphT = EMPH_T; }
    if (sel.kind === 'country') sc.outlines.push({ iso3: [sel.id], color: P.sel, width: 2, sel: true });
    else if (isos.length) sc.outlines.push({ iso3: isos, color: P.sel, width: 1.25, sel: true });
    if (sel.kind === 'group') {
      for (const f of DB.ethnic.groups.get(sel.id)?.features ?? []) sc.selPolys.push({ feature: f, stroke: P.sel, width: 2, fill: S.lens === 'ethnic' ? null : P.sel, fillAlpha: 0.12 });
    }
    if (sel.kind === 'epr') {
      const f = getGeoEpr()?.byId.get(sel.id)?.feature;
      if (f) sc.selPolys.push({ feature: f, stroke: P.sel, width: 2, fill: null, fillAlpha: 0.12 });
    }
    if (sel.kind === 'disputed') {
      const d = DB.disputedById.get(sel.id);
      if (d && d.feature.geometry.type !== 'Point') sc.selPolys.push({ feature: d.feature, stroke: P.sel, width: 2 });
      else if (d && d.lon != null && d.lat != null) sc.selRing = { lonlat: [d.lon, d.lat], kind: 'disputed', id: d.id };
    }
    let anchor: LonLat | null = null;
    if (sel.kind === 'event') { const e = DB.eventById.get(sel.id); anchor = e ? eventAnchor(DB, e) : null; }
    else if (['conflict', 'choke', 'site', 'disputed', 'plant', 'border', 'lng', 'field', 'station', 'facility', 'nsite', 'milsite', 'port', 'pwport'].includes(sel.kind)) anchor = DB.anchorOf(sel.kind, sel.id);
    if (anchor) sc.selRing = { lonlat: anchor, kind: sel.kind, id: sel.id };
  }
  if (S.view === 'compare') {
    const [a, b] = S.compare;
    if (a && DB.countries.has(a)) { sc.outlines.push({ iso3: [a], color: P.sel, width: 2 }); sc.badges.push({ iso3: a, type: 'cmp', n: 1 }); }
    if (b && DB.countries.has(b)) { sc.outlines.push({ iso3: [b], color: P.sel, width: 2, dash: [5, 3] }); sc.badges.push({ iso3: b, type: 'cmp', n: 2 }); }
  }
}

/**
 * The conflicts layer: active fighting as the conflicts lens draws it, over any other lens (the infrastructure lenses
 * offer it on their card). A selected conflict stays drawn whatever its severity.
 */
function conflictLayer(sc: Scene, DB: DB, S: AtlasState, P: Palette): number {
  // a conflict the lens has drawn already (the religion lens's conflicts) is not drawn twice
  const drawn = new Set(sc.markers.filter((m) => m.kind === 'conflict').map((m) => m.id));
  const list = activeConflicts(DB, S);
  const sel = S.selection?.kind === 'conflict' ? DB.conflictById.get(S.selection.id) : undefined;
  if (sel && !list.includes(sel)) list.push(sel);
  for (const c of [...list].filter((x) => !drawn.has(x.id)).sort((a, b) => a.rank - b.rank)) {
    sc.markers.push({ lonlat: lonlat(c.coords), shape: SEV_SHAPE[c.severity] ?? 'disc', r: 5.5, color: P.sev[c.severity] ?? '', kind: 'conflict', id: c.id });
  }
  if (list.some((c) => SEV_SHAPE[c.severity] === 'pulse')) sc.pulse = true;
  return list.length;
}

// ---- lens layers: a lens's marks over the active lens (the registry is features/map/overlays.ts)
/** The scene a lens would draw on its own, with the filters as they stand (or with `f` over them). */
function lensScene(lens: LensId, DB: DB, S: AtlasState, P: Palette, f?: Partial<Filters>): Scene {
  const sc = emptyScene();
  BUILD[lens](sc, DB, { ...S, lens, filters: f ? { ...S.filters, ...f } : S.filters }, P);
  return sc;
}
/** A lens's points over another lens: kept in the far view, where the base lens would drop all but its largest. */
const kept = (points: PointItem[]) => points.map((p) => (p.keep ? p : { ...p, keep: true }));
/** The outline's width for a lens's areas drawn without their fill. */
export const OUTLINE_W = 1.2;

/**
 * What each lens layer adds to the scene: the lens's own builder is run aside and only its marks are taken, never its
 * fills, hatching, emphasis or names, so the base lens keeps the states and a layer always matches its lens. Each
 * returns the number of records it drew (0 while its data is not in).
 */
const OVERLAY_DRAW: Record<OverlayId, (sc: Scene, DB: DB, S: AtlasState, P: Palette) => number> = {
  // quiet hatching in every other lens (not interactive there)
  disputed(sc, DB) {
    const areas = DB.disputed.filter((d) => d.feature.geometry.type !== 'Point');
    for (const d of areas) sc.under.push({ feature: d.feature, hatch: true, hatchAlpha: 0.5 });
    return areas.length;
  },
  // each group's extent as an outline in its family's colour: no fill, no name, not interactive
  ethnic(sc, DB, S, P) {
    // the layer over another lens is always the atlas's own extents: the GeoEPR trial shows in the Ethnic lens only
    const src = lensScene('ethnic', DB, S, P, { ethnicSource: 'atlas' });
    for (const p of src.polys) sc.polys.push({ feature: p.feature, stroke: p.stroke, width: OUTLINE_W, strokeAlpha: 0.9 });
    return new Set(src.polys.map((p) => p.id)).size;
  },
  // the borders of the lens's year as lines over today's map
  borders(sc, DB, S, P) {
    const src = lensScene('borders', DB, S, P);
    for (const p of src.polys) sc.polys.push({ feature: p.feature, stroke: P.fg, width: OUTLINE_W, strokeAlpha: 0.75, dash: p.dash });
    return src.polys.length;
  },
  pipelines(sc, DB, S, P) {
    const src = lensScene('pipelines', DB, S, P);
    sc.lines.push(...src.lines); sc.selLines.push(...src.selLines); sc.points.push(...kept(src.points)); sc.markers.push(...src.markers); sc.pins.push(...src.pins);
    return src.lines.reduce((n, l) => n + l.items.length, 0) + src.points.length + src.markers.length;
  },
  milsites(sc, DB, S, P) {
    const src = lensScene('milsites', DB, S, P);
    sc.points.push(...kept(src.points));
    return src.points.length;
  },
  ports(sc, DB, S, P) {
    // over another lens the layer is the ports themselves: the container figures colour whole states, which a layer never does
    const src = lensScene('ports', DB, S, P, S.filters.portView === 'containers' ? { portView: 'index' } : undefined);
    sc.points.push(...kept(src.points));
    return src.points.length;
  },
  // the places where events of the year's territorial conflicts were recorded; the states' fills stay the base lens's
  territory(sc, DB, S, P) {
    const src = lensScene('territory', DB, S, P);
    sc.points.push(...kept(src.points));
    return new Set(src.points.map((p) => p.id)).size;
  },
  // the cells where events of organized violence were located in the year, sized by deaths; the fills stay the base lens's
  violence(sc, DB, S, P) {
    const src = lensScene('violence', DB, S, P);
    sc.points.push(...kept(src.points));
    return src.points.length;
  },
  industry(sc, DB, S, P) {
    const src = lensScene('industry', DB, S, P);
    sc.points.push(...kept(src.points)); sc.pins.push(...src.pins);
    return src.points.length;
  },
  // the power reactors and the fuel-cycle, weapons and test sites, whatever the nuclear lens's own mode
  nuclear(sc, DB, S, P) {
    const src = lensScene('nuclear', DB, S, P, { nuclearMode: 'civil', nuclearSites: true });
    sc.points.push(...kept(src.points)); sc.markers.push(...src.markers); sc.pins.push(...src.pins);
    return src.points.length + src.markers.length;
  },
  resources(sc, DB, S, P) {
    const src = lensScene('resources', DB, S, P);
    sc.markers.push(...src.markers);
    return src.markers.length;
  },
  chokepoints(sc, DB, S, P) {
    const src = lensScene('chokepoints', DB, S, P);
    sc.markers.push(...src.markers);
    return src.markers.length;
  },
  events(sc, DB, S, P) {
    const src = lensScene('history', DB, S, P);
    sc.markers.push(...src.markers);
    return src.markers.length;
  },
  conflicts: conflictLayer,
  // the relations the powers network draws, whatever the powers lens's own mode
  arcs(sc, DB, S, P) {
    const src = lensScene('powers', DB, S, P, { powersMode: 'network' });
    sc.arcs.push(...src.arcs);
    return src.arcs.length;
  },
};

/** Draw the active lens layers into the scene; returns how many records each drew. */
function drawOverlays(sc: Scene, DB: DB, S: AtlasState, P: Palette): Map<OverlayId, number> {
  const out = new Map<OverlayId, number>();
  for (const o of activeOverlays(S)) {
    try { out.set(o.id, overlayData(o, S) === 'ready' ? OVERLAY_DRAW[o.id](sc, DB, S, P) : 0); }
    catch (err) { console.error(`[atlas] layer ${o.id} failed`, err); out.set(o.id, 0); }
  }
  return out;
}
/** How many records each active lens layer draws as the state stands (for the keys). */
export const overlayCounts = (DB: DB, S: AtlasState, P: Palette): Map<OverlayId, number> => drawOverlays(emptyScene(), DB, S, P);

export function buildScene(DB: DB, S: AtlasState, P: Palette): Scene {
  const sc = emptyScene();
  (BUILD[S.lens] ?? BUILD.overview)(sc, DB, S, P);
  drawOverlays(sc, DB, S, P);
  emphasis(sc, DB, S, P);
  return sc;
}

// ---- hover text
/** A tooltip line that is markup already (built from escaped parts), not text. */
interface TipHtml { html: string }
type TipLine = string | TipHtml | null | undefined;
const tip = (title: string, ...lines: TipLine[]) =>
  `<b>${esc(title)}</b>${lines.filter(Boolean).map((l) => (typeof l === 'string' ? `<span class="tip-sub">${esc(l)}</span>` : l!.html)).join('')}`;
const nameOf = (DB: DB, iso: string, lang: Lang) => { const c = DB.countries.get(iso); return c ? pickKey(lang, c, 'name') : iso; };

function countryLine(c: Country, DB: DB, S: AtlasState): TipLine[] {
  const { t, L, Lk, fmtNum, fmtPct, fmtCompact, fmtGdp } = words(S.lang);
  const list3 = (arr: string[]) => (arr.length > 3 ? `${arr.slice(0, 3).join(t('map.sep'))} …` : arr.join(t('map.sep')));
  const f = S.filters;
  switch (S.lens) {
    case 'overview': {
      // each figure carries its year; the legend note names the sources
      const yr = (v: string, y?: number) => (y && v !== '—' ? t('map.tip.yr', { v, y }) : v);
      const base = [t('map.tip.pop', { v: yr(fmtCompact(c.pop), c.popYear) }), t('map.tip.gdp', { v: yr(fmtGdp(c.gdp), c.gdpYear) })].join(' · ');
      const extra = f.overviewMode === 'continent' ? L(CONTINENTS.find((x) => x.id === c.continent))
        : f.overviewMode === 'income' ? L(INCOME[parseInt(c.income ?? '', 10) - 1])
          : f.overviewMode === 'gdp' && c.gdpPerCap ? t('map.tip.gdpPc', { v: yr(fmtGdp(c.gdpPerCap / 1e6), c.stats.gdpPc?.y) }) : '';
      return [base, extra, c.intel ? t('map.tip.profile') : ''];
    }
    case 'conflicts': {
      const vis = new Set(visibleConflicts(DB, S).map((x) => x.id));
      const mine = c.conflicts.filter((id) => vis.has(id));
      if (!mine.length) return [t('map.tip.conflicts0')];
      return [mine.length === 1 ? t('map.tip.conflict1') : t('map.tip.conflicts', { n: fmtNum(mine.length) }), list3(mine.map((id) => L(DB.conflictById.get(id)?.name)))];
    }
    case 'religion': {
      const r = c.religion;
      if (!r) return [t('map.tip.noRel')];
      const tr = (id: string | null) => L(id ? DB.religion.traditionById.get(id) : undefined) || (id ?? '');
      const pct = (id: string | null, v: number) => { const g = id ? r.ranges[id] : undefined; return g ? fmtPctRange(g[0], g[1], S.lang) : fmtPct(v, shareDigits(v)); };
      const cpct = (id: string) => { const k = r.community[id]!; return k.lo === k.hi || k.upTo ? fmtPct(k.hi, k.hi < 10 ? 1 : 0) : fmtPctRange(k.lo, k.hi, S.lang); };
      const sid = shareId(f.religionTradition), v = religionShare(r, sid);
      let line: string, more = '';
      if (f.religionMode === 'share') {
        const name = shareName(DB, sid, L);
        if (isCommunity(sid)) line = v === null ? t('map.tip.noFigure', { name }) : r.community[sid]!.upTo ? t('map.tip.upTo', { name, pct: cpct(sid) }) : t('map.tip.share', { name, pct: cpct(sid) });
        else line = v === null ? t('map.tip.noSplit', { name }) : t('map.tip.share', { name, pct: pct(sid, v) });
        // by number: the followers, worked out from the share and the population
        if (f.religionMeasure === 'count' && v !== null && v > 0 && c.pop) more = t('map.tip.followers', { n: fmtCompact((c.pop * v) / 100), y: c.popYear ?? '' });
      } else if (f.religionMode === 'sect') {
        const b = sectBalance(r);
        line = b ? t('map.tip.sect', { a: pct('sunni', b.sunni), b: pct('shia', b.shia) }) : t('map.tip.sectNone');
        // the other branches outside the balance: other Islamic traditions and the communities with figures here
        const others = [
          ...(r.groups.islam_other ? [t('map.tip.sectOther', { name: tr('islam_other'), pct: pct('islam_other', r.groups.islam_other) })] : []),
          ...Object.keys(r.community).filter((id) => FAMILY_ISLAM.has(id)).map((id) => t('map.tip.sectOther', { name: tr(id), pct: cpct(id) })),
        ];
        more = b ? others.join(' · ') : '';
      } else if (f.religionMode === 'diversity') line = t('map.tip.diversity', { v: fmtPct(r.diversity * 100) });
      else if (f.religionMode === 'second') {
        const s2 = secondReligion(r);
        line = s2 ? t('map.tip.second', { name: L(RELIGION_FAMILIES.find((x) => x.id === s2.id)), pct: pct(s2.id, s2.share) }) : t('map.tip.secondNone');
      } else if (f.religionMode === 'disagree') {
        // the widest range first, with its width; then up to three more
        const sp = religionSpread(r), nm = (id: string) => L(RELIGION_FAMILIES.find((x) => x.id === id)) || tr(id);
        line = sp[0] ? t('map.tip.spread', { name: nm(sp[0].id), range: fmtPctRange(sp[0].lo, sp[0].hi, S.lang), w: fmtNum(sp[0].w, 1) }) : t('map.tip.spreadNone');
        more = sp.slice(1, 4).map((x) => t('map.tip.sectOther', { name: nm(x.id), pct: fmtPctRange(x.lo, x.hi, S.lang) })).join(' · ');
      } else if (f.religionMode === 'communities') {
        const ids = COMMUNITY_IDS.filter((id) => r.community[id]);
        line = ids.length ? ids.map((id) => t('map.tip.sectOther', { name: tr(id), pct: cpct(id) })).join(' · ') : t('map.tip.communitiesNone');
      } else if (f.religionMode === 'change') {
        const fam = familyOfShare(sid), ch = religionChange(r, fam), span = DB.religion.change;
        const p = (v: number) => fmtPct(v, shareDigits(v));
        line = ch && span ? t('map.tip.change', { name: L(RELIGION_FAMILIES.find((x) => x.id === fam)), a: p(ch.from), y0: span.from, b: p(ch.to), y1: span.to }) : t('map.tip.changeNone');
        if (ch) more = t('map.tip.changeBy', { d: fmtSigned(ch.d, S.lang) });
        // Pew's followers in both years, where it counts them: the change in number beside the change in share
        const n = r.changeN?.[fam];
        if (ch && n) {
          const ppl = (x: number | null) => (x === null ? t('map.tip.few') : fmtCompact(x));
          const d = n[0] !== null && n[1] !== null ? fmtSignedCompact(n[1] - n[0], S.lang) : '—';
          more += ` · ${t('map.tip.changeN', { a: ppl(n[0]), b: ppl(n[1]), d })}`;
        }
      }
      else {
        const fam = r.majorityFamily ?? '', famName = L(RELIGION_FAMILIES.find((x) => x.id === fam)), famTotal = r.families[0]?.[1] ?? 0;
        const famPct = pct(fam, famTotal);
        const br = f.religionBranches ?? '';
        if (!br) line = t('map.tip.largest', { name: famName, pct: famPct });
        else if (fam !== br) line = t('map.tip.branchOff', { name: famName });
        else {
          const b = largestBranch(r, br)!;
          line = b.tied ? t('map.tip.majorityTied', { name: famName, pct: famPct, a: tr(b.tied[0]), b: tr(b.tied[1]) })
            : b.id === RELIGION_FAMILIES.find((x) => x.id === br)?.members[0] ? `${t('map.tip.largest', { name: famName, pct: famPct })} · ${t('map.tip.branchNone', { name: famName })}`
              : t('map.tip.majority', { name: tr(b.id), pct: pct(b.id, r.groups[b.id] ?? 0) });
        }
      }
      // the state's make-up under the line: a bar of its religions (those of half a percent or more) and the three largest
      // named with their shares, so the colour is never the only key; then where the rest is
      const relName = (id: string) => L(RELIGION_FAMILIES.find((x) => x.id === id)) || id;
      const fams = r.families.filter(([, p]) => p > 0);
      const swatch = (id: string) => `<i style="background:var(--rel-${esc(id)})"></i>`;
      const bar = `<span class="tip-comp" role="img" aria-label="${esc(t('map.tip.relComp'))}">${fams.filter(([, p]) => p >= 0.5)
        .map(([id, p]) => `<i style="flex-grow:${p};background:var(--rel-${esc(id)})"></i>`).join('')}</span>`;
      const key = `<span class="tip-key">${fams.slice(0, 3).map(([id, p]) => `<span>${swatch(id)}${esc(relName(id))} ${esc(pct(id, p))}</span>`).join('')}</span>`;
      return [line, more, { html: bar + key }, r.contested ? t('map.tip.contested') : '', { html: `<span class="tip-sub tip-hint">${esc(t('map.tip.relOpen'))}</span>` }];
    }
    case 'industry': {
      // the power mode's country summary: GW in operation and its renewable and coal shares, GW being built
      const pc = getPowerCountries()?.[c.iso3];
      if (S.filters.industryMode !== 'power' || !pc) return [];
      const tot = summaryValue(pc, 'total'), con = summaryValue(pc, 'con');
      if (tot == null && con == null) return [t('map.tip.pw.none')];
      return [
        tot != null ? t('map.tip.pw.total', { v: fmtNum(tot, tot < 10 ? 1 : 0) }) : '',
        tot != null ? t('map.tip.pw.shares', { r: fmtPct(summaryValue(pc, 'renew')!), c: fmtPct(summaryValue(pc, 'coal')!) }) : '',
        con != null ? t('map.tip.pw.building', { v: fmtNum(con, con < 10 ? 1 : 0) }) : '',
      ];
    }
    case 'ethnic':
      return [c.groups.length ? t('map.tip.groups', { list: list3(c.groups.map((id) => Lk(DB.ethnic.groups.get(id), 'name'))) }) : t('map.tip.groups0')];
    case 'disputed':
      return [c.disputed.length ? t('map.tip.disputed', { n: fmtNum(c.disputed.length) }) : t('map.tip.disputed0'), c.claims.length ? t('map.tip.claims', { n: fmtNum(c.claims.length) }) : ''];
    case 'ports': {
      if (S.filters.portView === 'containers') {
        const C = getContainers();
        if (!C) return [t('map.ctn.loading')];
        const y = ctYear(S), f = ctFigure(C.byIso.get(c.iso3), y);
        return [f ? t('map.ctn.tip', { v: fmtNum(Math.round(f.teu)), y: f.year }) : t(y != null ? 'map.ctn.tip0y' : 'map.ctn.tip0', { y: y ?? '' }), f ? t('map.ctn.tipAll') : ''];
      }
      if (S.filters.portView === 'traffic') {
        const T = getTraffic();
        if (!T) return [t('map.shp.loading')];
        const mine = (T.byState.get(c.iso3) ?? []).filter((p) => pwCalls(p, S.filters.portShip) > 0);
        return [mine.length ? t('map.shp.tip', { n: fmtNum(mine.length), v: fmtNum(mine.reduce((a, p) => a + pwCalls(p, S.filters.portShip), 0)) }) : t('map.shp.tip0')];
      }
      const M = getPorts();
      if (!M) return [t('map.pt.loading')];
      const n = (M.byState.get(c.iso3) ?? []).filter((p) => portShown(p, S.filters.portSizes, S.filters.portFacility)).length;
      return [n ? t('map.pt.tip', { n: fmtNum(n) }) : t('map.pt.tip0')];
    }
    case 'milsites': {
      const M = getMilsites();
      if (!M) return [t('map.ms.loading')];
      const n = (M.byState.get(c.iso3) ?? []).filter((s) => S.filters.milsiteClasses.has(s.cls)).length;
      return [n ? t('map.ms.tip', { n: fmtNum(n) }) : t('map.ms.tip0')];
    }
    case 'territory': {
      const U = getUcdp();
      if (!U) return [t('map.tr.loading')];
      const y = ucdpYear(U, S), mine = ucdpActive(U, y).filter((x) => x.iso === c.iso3);
      return [mine.length ? t('map.tr.tip', { n: fmtNum(mine.length), y, list: list3(mine.map((x) => ucdpTerr(U, x, S.lang))) }) : t('map.tr.tip0', { y })];
    }
    case 'arms': {
      const A = getArms();
      if (!A) return [t('map.ar.loading')];
      const s = A.byState.get(c.iso3);
      return [s ? t('map.ar.tip', { n: fmtNum(s.companies.length), v: fmtGdp(s.arms), y: A.meta.year }) : t('map.ar.none', { y: A.meta.year })];
    }
    case 'blocs': {
      const M = getMemberships();
      if (!M) return [t('map.bl.loading')];
      const y = blocYear(S), b = f.blocPick ? M.byId.get(f.blocPick) : undefined;
      if (b?.view === 'outside') {
        const st = outsideStandings(DB, b, y).get(c.iso3);
        if (!st) return [t('map.bl.tip.notState')];
        const s = membersIn(b, y).members.get(c.iso3);
        return [t('map.bl.st.' + st, { name: L(b), y: st === 'withdrew' ? leftIn(b, c.iso3, y) : '' }), s?.note ? L(s.note) : ''];
      }
      if (b) {
        const s = membersIn(b, y).members.get(c.iso3);
        return [s ? t('map.bl.tip.' + s.status, { name: L(b) }) : t('map.bl.tip.out', { name: L(b) }), s?.note ? L(s.note) : ''];
      }
      const mine = blocsOfState(M, f.blocCat as BlocCat, c.iso3, y).filter((x) => x.spell.status !== 'invited');
      return [mine.length ? t('map.bl.tip', { n: fmtNum(mine.length), list: list3(mine.map((x) => L(x.bloc))) }) : t('map.bl.tip0')];
    }
    case 'violence': {
      const M = getViolence();
      if (!M) return [t('map.vi.loading')];
      const y = violYear(M, S), ty = f.violType as ViolType, fig = violFigure(M, c.iso3, y), yl = violYearLabel(M, y, t);
      if (!fig) return [t('map.vi.outside', { y, a: M.years[0]!, b: violYearLabel(M, M.years[M.years.length - 1]!, t) })];
      if (!fig.events) return [t('map.vi.tip0', { y: yl })];
      const Pp = f.violMeasure === 'rate' ? getViolPop() : null, rate = Pp ? violRate(Pp, c.iso3, y, deathsOf(fig, ty)) : null;
      return [t('map.vi.tip.' + ty, { v: fmtNum(deathsOf(fig, ty)), y: yl }), ...(Pp ? [rate == null ? t('map.vi.rate.none') : t('map.vi.rate.tip', { v: rateText(rate, fmtNum) })] : []), t('map.vi.tipEv', { n: fmtNum(fig.events) })];
    }
    case 'displacement': {
      const M = getDisplacement();
      if (!M) return [t('map.dp.loading')];
      const y = dispYear(S), m = f.dispMeasure as DispMeasure, s = M.byIso.get(c.iso3), fig = dispFigure(M, s, m, y);
      const yl = (yy: number) => dispYearLabel(M, yy, t);
      if (y != null && !M.years.includes(y)) return [t('map.dp.outside', { y, a: M.years[0]!, b: yl(M.years[M.years.length - 1]!) })];
      const lines = [fig && fig.v > 0 ? t('map.dp.tip.' + m, { v: fmtNum(fig.v), y: yl(fig.year) }) : t('map.dp.tip0.' + m, { y: yl(y ?? M.years[M.years.length - 1]!) })];
      const u = unrwaFigure(M, c.iso3, m, y);
      if (u) lines.push(t('map.dp.unrwa.' + m, { v: fmtNum(u.v) }));
      const R = m === 'idps' || (y != null && y !== M.routes.year) ? undefined : (m === 'fled' ? M.routes.out : M.routes.in)[c.iso3];
      const nm = (iso: string) => Lk(DB.countries.get(iso), 'name') || M.byIso.get(iso)?.name || iso;
      if (R?.length && fig && fig.v > 0) lines.push(t('map.dp.routes.' + m, { list: list3(R.map(([iso]) => nm(iso))) }));
      return lines;
    }
    case 'minerals': {
      const M = getMinerals();
      if (!M) return [t('map.mn.loading')];
      const m = M.byId.get(f.mineral);
      if (!m) return [''];
      const measure = f.minMeasure as MinMeasure, fig = minFigure(m, c.iso3, measure, M.years), name = mineralName(m.id, S.lang);
      const lines = [fig?.share
        ? t('map.mn.tip.' + measure, { name, p: fmtShare(fig.share, S.lang), y: fig.year })
        : fig ? t('map.mn.tipCode.' + measure, { name, v: fmtMinValue(fig.v, S.lang), y: fig.year }) : t('map.mn.tip0.' + measure, { name })];
      const mine = controlsOf(M, c.iso3).filter((x) => controlsFor(M, m.id).includes(x));
      if (mine.length) lines.push(t('map.mn.tipCtl', { type: controlText(M, mine[0]!, S.lang).type }));
      return lines;
    }
    case 'food': {
      const M = getFood();
      if (!M) return [t('map.fd.loading')];
      const fig = foodFigure(M, c.iso3);
      if (!fig) return [t('map.fd.tip0')];
      const span = t('map.fd.span', { a: fmtDate(fig.period.from, S.lang), b: fmtDate(fig.period.to, S.lang) });
      return [
        t('map.fd.tip', { n: fmtCompact(fig.people), p: fmtPct(fig.share, 0) }),
        t('map.fd.tipAge.' + fig.age, { k: t('map.fd.k.' + fig.period.k), span }),
        fig.period.n[4] > 0 ? t('map.fd.tip5', { n: fmtNum(fig.period.n[4]) }) : '',
      ];
    }
    case 'aid': {
      const M = getAid();
      if (!M) return [t('map.hf.loading')];
      const fig = aidFigure(M, c.iso3), usd = (v: number) => t('map.hf.usd', { v: fmtCompact(v) });
      if (!fig) return [t('map.hf.tip0', { y: M.year })];
      return [
        fig.req != null ? t('map.hf.tip', { y: M.year, fund: usd(fig.fund), req: usd(fig.req), p: fmtPct(fig.funded!, 0) }) : t('map.hf.tip0', { y: M.year }),
        fig.gap != null ? t('map.hf.tipGap', { v: usd(fig.gap) }) : '',
        fig.need != null ? t('map.hf.tipNeed', { y: M.needYear ?? M.year, n: fmtCompact(fig.need) }) : '',
      ];
    }
    case 'peace': return peaceMap()?.tip(c.iso3, S.lang) ?? [t('map.pk.loading')];
    case 'disasters': return disMap()?.tip(c.iso3, S.filters.disType, S.lang) ?? [t('map.dx.loading')];
    case 'petro': return petroMap()?.tip(c.iso3, S.filters.petroMeasure, S.lang) ?? [t('map.og.loading')];
    case 'sanctions': {
      const M = getSanctions();
      if (!M) return [t('map.sn.loading')];
      const list = f.sanList as SanList, fig = sanFigure(M, c.iso3, list), d = fmtDate(M.meta.lists[list].date, S.lang);
      if (!fig) return [t('map.sn.tip0.' + list, { d })];
      return [t('map.sn.tip.' + list, { n: fmtNum(fig.n), d }), t('map.sn.tipKinds', { p: fmtNum(fig.p), e: fmtNum(fig.e), v: fmtNum(fig.v) })];
    }
    case 'defense': {
      const m = c.military;
      if (!m) return [t('map.ml.none')];
      return [t('map.ml.tip', { v: fmtGdp(m.usd / 1e6), y: m.y }), m.gdp != null ? t('map.ml.tipGdp', { p: fmtPct(m.gdp, 1) }) : ''];
    }
    case 'powers': {
      if (f.powersMode === 'align') {
        const a = alignment(DB).get(c.iso3);
        if (!a) return [t('map.al.none')];
        const why = [...a.blocs.map((id) => L(DB.relations.blocById.get(id))), ...a.treaties.map((iso) => t('map.al.treaty', { name: Lk(DB.countries.get(iso), 'name') || iso }))];
        return [t('map.al.' + a.cls), why.join(t('map.sep'))];
      }
      const bl = c.blocs.map((id) => DB.relations.blocById.get(id)).filter((b): b is Bloc => !!b).map((b) => L(b));
      // its ties by type, the three most numerous named
      const by = new Map<string, number>();
      for (const id of c.edges) { const ty = DB.edgeById.get(id)?.type; if (ty) by.set(ty, (by.get(ty) || 0) + 1); }
      const types = [...by].sort((a, b) => b[1] - a[1]).map(([ty, n]) => `${L(bi(DB.relations.edgeTypeById.get(ty)))} ${fmtNum(n)}`);
      return [bl.length ? t('map.tip.blocs', { list: list3(bl) }) : t('map.tip.blocs0'), c.edges.length ? t(types.length > 1 ? 'map.tip.edgesBy' : 'map.tip.edges', { n: fmtNum(c.edges.length), list: list3(types) }) : ''];
    }
    case 'resources': {
      const cls = f.resourceClass;
      const rows = c.resources.filter((e) => !cls || DB.resources.classOf[e.type] === cls).sort((a, b) => (num(a.rank) || 99) - (num(b.rank) || 99));
      const top = rows[0];
      if (!top) return [t('map.tip.res0')];
      const ty = L(DB.resources.typeById.get(top.type)) || top.type, rank = num(top.rank);
      return [rank ? t('map.tip.rank', { type: ty, n: fmtNum(rank) }) : ty, rows.length > 1 ? t('map.tip.resMore', { n: fmtNum(rows.length - 1) }) : ''];
    }
    case 'nuclear': {
      const n = c.nuclear;
      if (f.nuclearMode === 'civil') return [n.civil ? L(NUCLEAR_CIVIL[n.civil]) : t('map.tip.nuc.civil0')];
      if (f.nuclearMode === 'treaties') {
        const tr = f.nuclearTreaty, v = treatyOf(DB, tr, c.iso3);
        const name = L(NUCLEAR_TREATIES[tr].short);
        if (!v) return [`${name}: ${t('map.tip.nuc.notParty')}`];
        return [`${name}: ${L(TREATY_STATUS[tr][v[0]])}${v[1] ? ` (${v[1]})` : ''}`, tr === 'ctbt' && blocksCtbt(v) ? t('map.tip.nuc.annex2') : ''];
      }
      if (f.nuclearMode === 'zones') {
        const z = n.zones.map((id) => DB.nuclear.zoneById.get(id)).filter((x) => !!x);
        return [z.length ? z.map((x) => `${L(x.treaty)} (${x.year})`).join(t('map.sep')) : t('map.tip.nuc.zone0')];
      }
      // the timeline's year: this state's FAS stockpile then
      const years = armsByYear(DB, S) ? stockpilesIn(DB, S.year) : null;
      if (years) {
        const v = years.values.find(([iso]) => iso === c.iso3)?.[1];
        return [v ? t('map.tip.nuc.stock', { n: fmtNum(v), y: years.year }) : t('map.tip.nuc.stock0', { y: years.year })];
      }
      if (!n.weapons) return [t('map.tip.nuc.none')];
      return [L(NUCLEAR_STATUS[n.weapons]), n.warheads ? t('map.tip.nuc.warheads', { n: fmtNum(n.warheads), y: DB.nuclear.warheads.year }) : ''];
    }
    case 'chokepoints':
      return [c.chokepoints.length ? t('map.tip.chokes', { list: list3(c.chokepoints.map((id) => L(DB.chokeById.get(id)))) }) : t('map.tip.choke0')];
    case 'history': {
      const [a, b] = decadeWindow(S);
      const evs = new Set(windowEvents(DB, S).map((e) => e.id));
      const n = c.events.filter((id) => evs.has(id)).length;
      return [n ? t('map.tip.events', { n: fmtNum(n), a, b }) : t('map.tip.events0', { a, b })];
    }
    default: return [];
  }
}

/** Tooltip HTML for a map hit ({kind, id}); every data string is escaped by tip(). */
export function tipFor(hit: Hit, DB: DB, S: AtlasState): string {
  const { t, L, Lk, fmtNum, fmtDate } = words(S.lang);
  switch (hit.kind) {
    case 'country': {
      const x = DB.countries.get(hit.id);
      return x ? tip(Lk(x, 'name'), ...countryLine(x, DB, S)) : '';
    }
    case 'conflict': {
      const x = DB.conflictById.get(hit.id);
      if (!x) return '';
      const sev = SEVERITY.find((s) => s.id === x.severity);
      const rel = S.lens === 'religion' && x.religion ? t('map.tip.relConflict', { kinds: x.religion.kinds.map((k) => L(RELIGION_CONFLICT_KINDS[k as keyof typeof RELIGION_CONFLICT_KINDS])).join(S.lang === 'ar' ? '، ' : ', ') }) : '';
      return tip(L(x.name), L(sev), x.started ? t('map.tip.since', { y: x.started }) : '', rel);
    }
    case 'choke': {
      const x = DB.chokeById.get(hit.id);
      if (!x) return '';
      const flow = num(x.oilFlowMbd), year = x.flowYear;
      // the ships crossing it a day over the newest week, against the baseline years (PortWatch), once loaded
      const tr = getTransits(), tx = tr?.byId.get(x.id), ch = trChange(tx);
      const ships = tx && ch != null ? t('map.ck.tip', { v: fmtNum(tx.week[0], 1), pct: fmtSigned(ch * 100, S.lang, 0) + (S.lang === 'ar' ? '٪' : '%'), a: tr!.base[0], b: tr!.base[1] }) : null;
      return tip(L(x), L(chokeStatus(x.status)), flow ? t('map.tip.flow', { v: fmtNum(flow, 1), y: typeof year === 'number' || typeof year === 'string' ? year : '' }) : t('map.tip.flowNa'), ships);
    }
    case 'pwport': {
      const x = getTraffic()?.byId.get(hit.id);
      if (!x) return '';
      const k = ((S.filters.portShip in PW_SHIP_LABEL) ? S.filters.portShip : 'total') as PwShip;
      return tip(x.name, DB.countries.has(x.iso3) ? nameOf(DB, x.iso3, S.lang) : x.land, t('map.shp.tipCalls', { v: fmtNum(x.calls[k]), s: L(PW_SHIP_LABEL[k]) }), t('map.shp.tipSrc'));
    }
    case 'port': {
      const x = getPorts()?.byId.get(hit.id);
      if (!x) return '';
      return tip(x.name, L(PORT_SIZE_LABEL[x.size]), x.iso3 ? nameOf(DB, x.iso3, S.lang) : x.land, t('map.pt.tipSrc'));
    }
    case 'milsite': {
      const x = getMilsites()?.byId.get(hit.id);
      if (!x) return '';
      return tip(x.name, L(MIL_CLASS_LABEL[x.cls]), x.iso3 ? t('map.ms.tipIn', { name: nameOf(DB, x.iso3, S.lang) }) : '', t('map.ms.tipSrc'));
    }
    case 'ucdp': {
      const U = getUcdp(), c = U?.byId.get(hit.id);
      if (!U || !c) return '';
      const y = ucdpYear(U, S), row = c.byYear.get(y), ev = ucdpEvents(U, c.id, y);
      return tip(DB.nameOf('ucdp', c.id, S.lang), `${c.a} – ${ucdpSide(c, y)}`,
        row ? t('map.tr.tipYear', { y, level: L(UCDP_INTENSITY_SHORT[row[1]]!) }) : t('map.tr.tipIdle', { y }),
        ev.drawn + ev.coarse ? t('map.tr.tipEvents', { n: fmtNum(ev.drawn + ev.coarse), y }) : '');
    }
    case 'epr': {
      const G = getGeoEpr(), e = G?.byId.get(hit.id);
      return G && e ? tip(eprName(DB, e, S.lang), eprState(G, e, S.lang), L(EPR_TYPE_LABEL[e.type])) : '';
    }
    case 'border': {
      const B = getBorders(), u = B?.byId.get(hit.id);
      if (!B || !u) return '';
      const st = L(statusLabel(u.status)), at = yearEnd(S.filters.bordersYear);
      const status = u.status === 'independent' ? st : t('map.tip.bdRuled', { s: st, r: rulerName(B, u, S.lang, at) });
      return tip(unitName(B, u, S.lang, at), status, t('map.tip.bdPeriod', { a: fmtDate(u.start), b: fmtDate(u.end) }), u.capital ? t('map.tip.bdCap', { c: u.capital }) : '');
    }
    case 'plant': {
      const x = DB.plantById.get(hit.id);
      if (!x) return '';
      const mw = x.mw.operating + x.mw.suspended;
      const units = (Object.keys(NUCLEAR_UNIT) as (keyof typeof NUCLEAR_UNIT)[]).filter((s) => x.count[s]).map((s) => `${fmtNum(x.count[s])} ${L(NUCLEAR_UNIT[s])}`).join(t('map.sep'));
      return tip(L(x), nameOf(DB, x.iso3, S.lang), units, mw ? t('map.tip.plantMw', { v: fmtNum(mw) }) : x.mw.building ? t('map.tip.plantBuild', { v: fmtNum(x.mw.building) }) : '');
    }
    case 'nsite': {
      const x = DB.nsiteById.get(hit.id);
      if (!x) return '';
      const kind = [L(NUCLEAR_SITE_TYPE[x.type as keyof typeof NUCLEAR_SITE_TYPE]), L(NUCLEAR_SITE_STATUS[x.status as keyof typeof NUCLEAR_SITE_STATUS])].filter(Boolean).join(t('map.sep'));
      const years = x.from || x.to ? `\u2066${x.from ?? '…'}${x.to ? `–${x.to}` : ''}\u2069` : '';
      return tip(L(x), kind, [nameOf(DB, x.iso3, S.lang), years].filter(Boolean).join(t('map.sep')));
    }
    case 'pipeline': {
      const E = getEnergy(), x = E?.byId.get(hit.id);
      if (!E || !x) return '';
      const cap = fmtCapacity(x, S.lang);
      const places = x.countries.map((iso) => nameOf(DB, iso, S.lang)).join(t('map.sep'));
      return tip(pipeName(E, x, S.lang), x.segment ? t('map.tip.pp.segment', { s: x.segment }) : '',
        `${L(FUEL_LABEL[x.fuel])} · ${L(STATUS_LABEL[x.status])}${isHalted(x) && x.stopYear ? ` · ${t('map.tip.pp.stopped', { y: x.stopYear })}` : ''}`,
        [cap, x.km ? t('map.tip.pp.km', { v: fmtNum(x.km) }) : ''].filter(Boolean).join(' · '), places,
        x.accuracy === 'low' ? L(ACCURACY_LABEL.low) : '', E.noteOf.has(x.system) ? t('map.tip.pp.note') : '');
    }
    case 'field': {
      const x = getEnergy()?.fieldById.get(hit.id);
      if (!x) return '';
      const out = [x.liquids ? t('map.tip.fd.liq', { v: fmtNum(x.liquids, x.liquids < 10 ? 1 : 0) }) : '', x.gas ? t('map.tip.fd.gas', { v: fmtNum(x.gas) }) : ''].filter(Boolean).join(' · ');
      return tip((S.lang === 'ar' && x.nameAr) || x.name, `${L(FIELD_FUEL_LABEL[x.fuel])} · ${L(FIELD_STATUS_LABEL[x.status])}${x.project ? ` · ${t('map.tip.fd.project', { n: x.units.length })}` : ''}`,
        out ? (x.year ? `${out} (${x.year})` : out) : '', x.countries.map((iso) => nameOf(DB, iso, S.lang)).join(t('map.sep')), x.operator ? t('map.tip.fd.op', { v: x.operator }) : '');
    }
    case 'facility': {
      const x = getIndustry()?.byId.get(hit.id);
      if (!x) return '';
      const v = x.cap || x.capc, line = v ? t('map.tip.fc.cap', { v: fmtTonnes(x, v, S.lang) }) : x.prod ? t('map.tip.fc.prod', { v: fmtTonnes(x, x.prod, S.lang) }) : '';
      return tip(S.lang === 'ar' && x.ar ? x.ar : x.n, `${L(LAYER_ONE[x.l])} · ${L(INDUSTRY_STATUS_LABEL[x.st])}`, line,
        x.c ? nameOf(DB, x.c, S.lang) : '');
    }
    case 'station': {
      const x = getPower()?.byId.get(hit.id);
      if (!x) return '';
      const name = S.lang === 'ar' && x.nameAr ? x.nameAr : x.name;
      return tip(name, `${L(POWER_LABEL[x.type])} · ${L(POWER_STATUS_LABEL[x.status])}`, fmtMW(x.mw, S.lang),
        x.iso3 ? nameOf(DB, x.iso3, S.lang) : '');
    }
    case 'lng': {
      const x = getEnergy()?.lngById.get(hit.id);
      if (!x) return '';
      return tip(x.name, `${t('map.tip.pp.lng.' + x.type)} · ${L(STATUS_LABEL[x.status])}`,
        x.mtpa.operating ? t('map.tip.pp.lng.op', { v: fmtMtpa(x.mtpa.operating, S.lang) }) : '', x.mtpa.construction ? t('map.tip.pp.lng.con', { v: fmtMtpa(x.mtpa.construction, S.lang) }) : '',
        x.iso3 ? nameOf(DB, x.iso3, S.lang) : '');
    }
    case 'site': {
      const x = DB.siteById.get(hit.id);
      return x ? tip(L(x), L(DB.resources.typeById.get(x.type)), nameOf(DB, x.iso3, S.lang)) : '';
    }
    case 'event': {
      const x = DB.eventById.get(hit.id);
      return x ? tip(L(x), fmtDate(x.date)) : '';
    }
    case 'group': {
      const x = DB.ethnic.groups.get(hit.id);
      if (!x) return '';
      const cls = ETHNIC_CLASSES.find((c) => c.id === ethnicClass(x.family));
      return tip(Lk(x, 'name'), t('map.tip.inGroup', { lang: Lk(x, 'lang'), family: L(cls) }), Lk(x, 'region'));
    }
    case 'disputed': {
      const x = DB.disputedById.get(hit.id);
      if (!x) return '';
      // with a point of view chosen: whom it shows the area as part of
      const pov = S.lens === 'disputed' ? S.filters.disputePov : null;
      if (pov) {
        const owner = povOwner(DB, x, pov), who = povName(DB, pov, S.lang);
        const line = owner === undefined ? t('map.tip.pov0') : owner ? t('map.tip.povOf', { who, v: nameOf(DB, owner, S.lang) }) : t('map.tip.povAlone', { who });
        return tip(Lk(x, 'name'), line, x.rec ? L(DISPUTE_STATUS[statusOf(x)]) : '');
      }
      // the atlas's record: its state today and who holds it
      if (x.rec) {
        const st = DISPUTE_STATUS[x.rec.status as DisputeStatus];
        const held = x.rec.selfAdmin ? t('map.tip.selfAdmin') : (x.rec.control ?? []).map((iso) => nameOf(DB, iso, S.lang)).join(t('map.sep'));
        return tip(Lk(x, 'name'), st ? L(st) : '', held ? t('map.tip.held', { v: held }) : '');
      }
      const adm = [...DB.countries.values()].find((c) => c.nameEn === x.admin || c.sovereign === x.admin);
      // NE's `claimant` repeats the de-facto sovereign, so it is never shown; `note` is NE's English source note
      const admin = adm ? Lk(adm, 'name') : x.admin;
      return tip(Lk(x, 'name'), admin ? t('map.tip.admin', { v: admin }) : '', S.lang === 'en' ? x.note : '');
    }
    case 'edge': {
      const x = DB.edgeById.get(hit.id);
      if (!x) return '';
      const ty = DB.relations.edgeTypeById.get(x.type);
      return tip(t(x.flow ? 'map.tip.flow' : 'map.tip.pair', { a: nameOf(DB, x.a, S.lang), b: nameOf(DB, x.b, S.lang) }), `${L(bi(ty))} · ${t('map.kind.' + x.kind)}${x.since ? ` · ${t('map.tip.since', { y: fmtDate(x.since) })}` : ''}`, L(bi(x)), x.contested ? t('map.tip.contestedEdge') : '', background(DB, x.a, x.b, S.lang), t('map.tip.compareHint'));
    }
    case 'power': {
      const x = DB.countries.get(hit.id);
      if (!x) return '';
      const c = hit.conflict ? DB.conflictById.get(hit.conflict) : undefined;
      const e = (c?.externalPowers || []).find((p) => p.iso3 === hit.id);
      return tip(Lk(x, 'name'), e ? L(e.role) : '', e ? t('map.kind.' + String(e.kind)) : '');
    }
    default: return '';
  }
}
