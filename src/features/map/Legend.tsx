// The lens card (#legend): title, mode/filter chips, key, caveat. It lives inside #stage, sits under any open
// view panel and talks to the rest of the app only through the store.

import * as d3 from 'd3';
import { useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type SyntheticEvent } from 'react';
import { SHARED_FIRST, atlas, useAtlas, type AtlasState } from '../../app/store';
import { useDb, useT } from '../../app/useT';
import { CHOKE_STATUS, DISPUTE_STATUS, LENSES, NUCLEAR_CIVIL, NUCLEAR_SITE_STATUS, NUCLEAR_SITE_TYPE, NUCLEAR_STATUS, NUCLEAR_TREATIES, NUCLEAR_UNIT, RELIGION_CONFLICT_KINDS, RELIGION_FAMILIES, RESOURCE_CLASSES, SEVERITY, TREATY_STATUS, type DisputeStatus } from '../../config';
import type { DB } from '../../data/types';
import { esc } from '../../ui/dom';
import { fmtCompact, fmtPctRange, fmtSigned, fmtSignedCompact } from '../../i18n/format';
import { Icon } from '../../ui/Icon';
import { Num } from '../../ui/Num';
import { Picto } from '../../ui/Picto';
import { PICTO_GROUPS, SITE_PICTO } from '../../ui/pictograms';
import { catVar, edgeVar, pal, resClassVar, sevVar, traditionColor, type Palette } from '../../ui/palette';
import {
  BLOC_T, CHOKE_T, CONTINENTS, ETHNIC_CLASSES, GDP_RANGE, INCOME, POP_RANGE, RES_SHAPE,
  PIPE_DASH, PIPE_DOTS, PIPE_W, REL_WEIGHTS, HUBS_SHOWN, hubs, ALIGN_CLASSES, alignFill, armsFill, ucdpFill, ucdpPointColor, UCDP_R, milsiteColor, MILSITE_R, MILSITE_RP, portColor, PORT_R, PORT_MARK, trafficColor, TRAFFIC_R, trafficMark, shipColor, containerFill, type PortMark, alignment, activeBloc, pairFills, blocPair, blocTies, blocsBy, drawnTies, filteredEdges, firstTieYear, shownBlocs, tiesInTime, undatedTies, type Timed, type TimedSel, bi, borderFill, decadeWindow, ethnicClass, fuelVar, landTint, lngColor, nuclearCivilFill, nuclearFill, nuclearZoneFill, plantColor, seqFill,
  activeConflicts, armsByYear, statusOf, POV_CLASSES, povClass, povName, visibleDisputed, type PovClass, HISTORY_R, historyRadius, WARHEAD_R, nsiteColor, stockpilePeak, stockpilesIn, treatyFill, visibleConflicts, visibleFields, visibleNuclear, warheadRadius, visibleLng, visiblePipes, visiblePlants, visibleFacilities, windowEvents, POWER_R, layerVar, powerHalted, powerVar, religiousConflicts, shareName, SECOND_BREAKS, secondClass, secondFill, secondReligion, CHANGE_BREAKS, changeClass, changeFill, pickedKey, religionKeys, religionView, FOLLOWERS_R, followers, followersRadius, SHARE_BREAKS, shareClass, shareColor, shareFill, shareOf, DIVERSITY_BREAKS, diversityClass, diversityFill, COMMUNITY_IDS, communityColor, communityFigures, SPREAD_BREAKS, spreadClass, spreadFill, MIL_BREAKS, milClass, milCounts, milValue, milFill, blocCountFill, blocMemberFill, dispFill, dispYearLabel, violFill, violPointColor, violYearLabel, VIOL_R, BLOC_STANDING, standingFill, outsideStandings,
} from './engine/scene';
import { SHARE_OPTIONS, familyOfShare, isCommunity, largestBranch, regionMix, religionChange, religionSpread, shareDigits, shareId, worldMix } from '../../data/religion';
import { FUELS, FUEL_LABEL, PIPE_STATUS, STATUS_LABEL, capacityClass, isHalted, systemName } from '../../data/energy';
import { useEnergy } from '../pipelines/useEnergy';
import { POWER_LABEL, POWER_PICTO, POWER_STATUS_LABEL, POWER_TYPES, SUMMARY_ENDS, inYear, powerClass } from '../../data/power';
import { usePower } from '../power/usePower';
import { InViewList } from './InView';
import { LayerKeys } from './LayerKeys';
import { activeOverlays } from './overlays';
import { frameSect, sectStates } from './frame';
import { emit } from '../../app/events';
import { OwnerChip } from '../power/owner';
import { useIndustry } from '../power/useIndustry';
import { INDUSTRY_LAYERS, INDUSTRY_STATUS_LABEL, LAYER, LAYER_LABEL } from '../../data/industry';
import '../power/strings';
import '../pipelines/strings';
import { getBorders, unitsAt } from '../../data/borders';
import { changeLine } from '../borders/changes';
import '../borders/strings';
import { ARMS_BREAKS, armsClass, armsCounts, type ArmsCompany } from '../../data/arms';
import { fetchArms, useArms } from '../arms/useArms';
import { UCDP_INTENSITY, UCDP_INTENSITY_SHORT, UCDP_SIZE, ucdpActive, ucdpEvents, ucdpSide, ucdpTerr, ucdpYear } from '../../data/ucdp';
import { fetchUcdp, useUcdp } from '../territory/useUcdp';
import { MIL_AREA, MIL_CLASSES, MIL_CLASS_LABEL, MIL_PICTO, visibleMilsites } from '../../data/milsites';
import { fetchMilsites, useMilsites } from '../milsites/useMilsites';
import { PORT_CARGO, PORT_FLAG_LABEL, PORT_SIZES, PORT_SIZE_LABEL, portShown, portsStated, visiblePorts } from '../../data/ports';
import { fetchPorts, usePorts } from '../ports/usePorts';
import { PW_BREAKS, PW_SHIPS, PW_SHIP_LABEL, pwCalls, pwClass, visibleTraffic } from '../../data/portwatch';
import { fetchTraffic, useTraffic } from '../ports/useTraffic';
import { CT_BREAKS, ctClass, ctFigure, ctRanked, ctYear } from '../../data/containers';
import { fetchContainers, useContainers } from '../ports/useContainers';
import { BLOC_CATS, BLOC_CAT_LABEL, CLASS_FLOORS, COUNT_CLASSES, SPELL_LABEL, STANDINGS, STANDING_LABEL, blocYear, blocsIn, blocsOfState, countByState, countClass, membersIn, yearOf, type BlocCat, type MBloc } from '../../data/memberships';
import { fetchMemberships, useMemberships } from '../blocs/useMemberships';
import { DISP_BREAKS, DISP_MEASURES, dispClass, dispFigure, dispRanked, dispYear, unrwaFigure, type DispMeasure } from '../../data/displacement';
import { fetchDisplacement, useDisplacement } from '../displacement/useDisplacement';
import { CELL_BREAKS, VIOL_BREAKS, VIOL_TYPES, deathsOf, hasRange, violClass, violFigure, violRanked, violWorld, violYear, type ViolType } from '../../data/violence';
import { fetchViolenceAll, useViolence } from '../violence/useViolence';
import { fetchTransits, useTransits } from '../transits/useTransits';
import { trChange, trStep, type TrStep } from '../../data/transits';
import { EPR_DRAWN, EPR_SLOT, EPR_TYPE_LABEL, eprAt, eprYear, type EprType } from '../../data/geoepr';
import { fetchGeoEpr, useGeoEpr } from '../ethnic/useGeoEpr';

import '../ethnic/strings';
import './strings';

// ---- small builders
const STATUS_ICON: Record<string, string> = { good: 'check', warn: 'alert', critical: 'alert' };

/** Marker glyph mirroring the canvas shapes (secondary encoding next to color). */
export function Glyph({ shape, color, size = 14 }: { shape: string; color: string; size?: number }) {
  const f: CSSProperties = { fill: color, stroke: 'none' }, s: CSSProperties = { fill: 'none', stroke: color };
  let body: ReactNode;
  switch (shape) {
    case 'pulse': body = <><circle r="3.4" style={f} /><circle r="6" style={{ ...s, strokeWidth: 1.2 }} /></>; break;
    case 'square': body = <rect x="-4.2" y="-4.2" width="8.4" height="8.4" style={f} />; break;
    case 'ring': body = <circle r="4.3" style={{ ...s, strokeWidth: 2.2 }} />; break;
    case 'diamond': body = <path d="M0-5.6L5.6 0 0 5.6-5.6 0z" style={f} />; break;
    case 'dashed': body = <circle r="4.6" style={{ ...s, strokeWidth: 1.6, strokeDasharray: '2.2 1.8' }} />; break;
    case 'dot': body = <circle r="2.6" style={f} />; break;
    case 'hollow': body = <circle r="4.3" style={{ ...s, strokeWidth: 1.3 }} />; break;
    case 'triangle': body = <path d="M0-5.4L5.2 4.2H-5.2z" style={f} />; break;
    case 'hex': body = <path d="M0-5.4L4.7-2.7V2.7L0 5.4-4.7 2.7V-2.7z" style={f} />; break;
    case 'pin': body = <circle r="3.8" style={f} />; break;
    case 'choke': body = <circle r="5" style={{ fill: `color-mix(in srgb, ${color} 22%, transparent)`, stroke: color, strokeWidth: 2 }} />; break;
    default: body = <circle r="4.6" style={f} />;
  }
  return <svg className="glyph" width={size} height={size} viewBox="-7 -7 14 14" aria-hidden="true">{body}</svg>;
}

export function LineGlyph({ color, dash = '', width = 2, round = false }: { color: string; dash?: string; width?: number; round?: boolean }) {
  const style: CSSProperties = { stroke: color, strokeWidth: width };
  if (dash) style.strokeDasharray = dash;
  if (round) style.strokeLinecap = 'round';
  return <svg className="glyph line" width="26" height="10" viewBox="0 0 26 10" aria-hidden="true"><line x1="2" y1="5" x2="24" y2="5" style={style} /></svg>;
}

/** A tie with a direction: a line with an arrowhead toward its far end (the reading direction's end). */
function ArrowGlyph({ color }: { color: string }) {
  return (
    <svg className="glyph line glyph-arrow" width="26" height="10" viewBox="0 0 26 10" aria-hidden="true">
      <line x1="2" y1="5" x2="22" y2="5" style={{ stroke: color, strokeWidth: 1.6 }} />
      <path d="M13.5 5 L9.5 1.6 L10.6 5 L9.5 8.4 Z" style={{ fill: color }} />
    </svg>
  );
}

/** A field as the map draws it: a dot in its fuel colour, split in two for oil-and-gas fields. */
export function FieldDot({ colors, r = 4 }: { colors: string[]; r?: number }) {
  return (
    <svg className="glyph" width={2 * r + 4} height={14} viewBox={`${-r - 2} -7 ${2 * r + 4} 14`} aria-hidden="true">
      <circle r={r + 0.9} style={{ fill: 'var(--label-halo)' }} />
      <circle r={r} style={{ fill: colors[0] }} />
      {colors[1] ? <path d={`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}Z`} style={{ fill: colors[1] }} /> : null}
    </svg>
  );
}

/** A plant's dot: filled, or a ring for one under construction. */
export function PlantDot({ color, r = 4, ring = false }: { color: string; r?: number; ring?: boolean }) {
  return (
    <svg className="glyph" width={2 * r + 6} height={14} viewBox={`${-r - 3} -7 ${2 * r + 6} 14`} aria-hidden="true">
      {ring
        ? <><circle r={r} style={{ fill: 'none', stroke: 'var(--label-halo)', strokeWidth: 2.8 }} /><circle r={r} style={{ fill: 'none', stroke: color, strokeWidth: 1.3 }} /></>
        : <><circle r={r + 0.9} style={{ fill: 'var(--label-halo)' }} /><circle r={r} style={{ fill: color }} /></>}
    </svg>
  );
}

/** A mapped military site as the far view draws it (engine drawPoints): a small square with a halo. */
export function MilSquare({ color, r }: { color: string; r: number }) {
  return (
    <svg className="glyph" width={2 * r + 6} height={14} viewBox={`${-r - 3} -7 ${2 * r + 6} 14`} aria-hidden="true">
      <rect x={-r - 0.9} y={-r - 0.9} width={2 * r + 1.8} height={2 * r + 1.8} style={{ fill: 'var(--label-halo)' }} /><rect x={-r} y={-r} width={2 * r} height={2 * r} style={{ fill: color }} />
    </svg>
  );
}

/** A port as the Ports lens draws it (engine drawPoints): a disc, a disc with a light centre, a ring, or a graduated
 *  circle (translucent, firm rim; the top class with a solid centre). */
export function PortGlyph({ color, r, mark }: { color: string; r: number; mark: PortMark }) {
  const h = Math.max(14, 2 * r + 4), w = 2 * r + 6, halo = 'var(--label-halo)';
  return (
    <svg className="glyph" data-mark={mark} width={w} height={h} viewBox={`${-w / 2} ${-h / 2} ${w} ${h}`} aria-hidden="true">
      {mark === 'ring' ? <><circle r={r} style={{ fill: 'none', stroke: halo, strokeWidth: 2.8 }} /><circle r={r} style={{ fill: 'none', stroke: color, strokeWidth: 1.3 }} /></>
        : mark === 'bubble' || mark === 'bubbleCore' ? <>
          <circle r={r} style={{ fill: color, fillOpacity: 0.3, stroke: halo, strokeWidth: r >= 4 ? 2.4 : 0, strokeOpacity: 0.55 }} />
          <circle r={r} style={{ fill: 'none', stroke: color, strokeWidth: r >= 4 ? 1.2 : 0.8 }} />
          {mark === 'bubbleCore' ? <circle r={Math.max(1.2, r * 0.26)} style={{ fill: color }} /> : null}
        </>
        : <><circle r={r + 0.9} style={{ fill: halo }} /><circle r={r} style={{ fill: color }} />{mark === 'core' ? <circle r={Math.max(1.1, r * 0.36)} style={{ fill: halo }} /> : null}</>}
    </svg>
  );
}

/** A short pipe as the map draws it zoomed in: rim, body, light core (and a soft glow for the sourced lines). */
function TubeGlyph({ color, dash = '', glow = false }: { color: string; dash?: string; glow?: boolean }) {
  const line = (stroke: string, width: number, extra: CSSProperties = {}) =>
    <line x1="4" y1="5" x2="22" y2="5" style={{ stroke, strokeWidth: width, strokeLinecap: dash ? 'butt' : 'round', strokeDasharray: dash || undefined, ...extra }} />;
  return (
    <svg className="glyph line" width="26" height="10" viewBox="0 0 26 10" aria-hidden="true">
      {glow ? line('var(--sel)', 8, { opacity: 0.5 }) : null}
      {line(`color-mix(in srgb, ${color} 45%, black)`, 5.6)}{line(color, 4)}{line(`color-mix(in srgb, ${color} 40%, white)`, 1.2, { opacity: 0.9 })}
    </svg>
  );
}

const Sw = ({ bg, cls = '', stripe }: { bg: string; cls?: string; stripe?: string }) => (
  <span className={`sw ${cls}`} style={{ background: bg, ...(stripe ? { '--sw2': stripe } as CSSProperties : null) }} aria-hidden="true" />
);

interface ChipProps { act: string; k?: string; val?: string; pressed: boolean; label: string; n?: number; lead?: ReactNode; onClick: () => void }
function Chip({ act, k = '', val = '', pressed, label, n, lead, onClick }: ChipProps) {
  const { fmt } = useT();
  return (
    <button className="chip" type="button" aria-pressed={pressed} data-act={act} data-key={k} data-val={val} onClick={onClick}>
      {lead}<span>{label}</span>{n != null && <span className="n">{fmt.num(n)}</span>}
    </button>
  );
}

// ---- folding: a section the reader closes stays closed (per section key, across lenses and visits)
const FOLD_PREF = 'atlas-map-folds';
/** Long sections that start closed: the plant size classes and the list of sourced pipeline systems. */
const FOLD_DEFAULT: Record<string, boolean> = { 'pw.size': true, 'pp.notes': true };
function readFolds(): Record<string, boolean> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(FOLD_PREF) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}
function useFold(id: string | undefined): [boolean, () => void] {
  const [folded, setFolded] = useState(() => (id ? readFolds()[id] ?? FOLD_DEFAULT[id] ?? false : false));
  const toggle = () => {
    if (!id) return;
    const v = !folded;
    setFolded(v);
    try { localStorage.setItem(FOLD_PREF, JSON.stringify({ ...readFolds(), [id]: v })); } catch { /* storage unavailable: lasts this visit */ }
  };
  return [folded, toggle];
}

/**
 * A card section. With `k` (the label's string key) its label is a button that folds the section; `label` overrides
 * the text when it takes parameters.
 */
function Sec({ k, label, wrap, children }: { k?: string; label?: string; wrap?: string; children: ReactNode }) {
  const { t } = useT();
  const [folded, toggle] = useFold(k);
  const text = label ?? (k ? t(k) : '');
  if (!k) return <div className="lc-sec" data-wrap={wrap}>{text ? <p className="lc-label">{text}</p> : null}{children}</div>;
  return (
    <div className="lc-sec" data-wrap={wrap} data-fold={k}>
      <button type="button" className="lc-label lc-fold" aria-expanded={!folded} data-act="fold" onClick={toggle}>
        <span>{text}</span><Icon name="chevron" size={12} />
      </button>
      <div className="lc-sec-b" hidden={folded}>{children}</div>
    </div>
  );
}

const ABOUT_PREF = 'atlas-map-about';
/**
 * Where the data comes from, what it covers and how it is drawn, folded behind "About the data" so the key stays short;
 * it ends with a link to the full list of sources and licences.
 */
function About({ notes }: { notes: (string | false | null | undefined)[] }) {
  const { t } = useT();
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(ABOUT_PREF) === '1'; } catch { return false; } });
  const list = notes.filter((x): x is string => !!x);
  if (!list.length) return null;
  const onToggle = (e: SyntheticEvent<HTMLDetailsElement>) => {
    const v = e.currentTarget.open;
    if (v === open) return;
    setOpen(v);
    try { localStorage.setItem(ABOUT_PREF, v ? '1' : '0'); } catch { /* storage unavailable: lasts this visit */ }
  };
  return (
    <details className="lc-about" open={open} onToggle={onToggle}>
      <summary data-act="about"><Icon name="info" size={14} /><span>{t('map.lc.about')}</span><Icon name="chevron" size={12} /></summary>
      <div className="lc-about-b">
        {list.map((x, i) => <p key={i} className="lc-note">{x}</p>)}
        <button type="button" className="lc-link" data-act="sources" onClick={() => atlas.openView('sources')}>{t('map.lc.sources')}</button>
      </div>
    </details>
  );
}
const Chips = ({ label, children }: { label: string; children: ReactNode }) => <div className="chips" role="group" aria-label={label}>{children}</div>;
/** A key entry that highlights its states on the map when clicked (a second click clears it). */
interface KeyPick { key: string; active: boolean; onClick: () => void }
export function KeyRow({ lead, label, n, pick }: { lead: ReactNode; label: string; n?: number; pick?: KeyPick }) {
  const { fmt, t } = useT();
  const body = <>{lead}<span className="k-l">{label}</span>{n != null && <span className="n">{fmt.num(n)}</span>}</>;
  if (!pick) return <li>{body}</li>;
  return <li><button type="button" className="lc-pick" data-pick={pick.key} aria-pressed={pick.active} title={t('map.lc.pickHint')} onClick={pick.onClick}>{body}</button></li>;
}
export const Keys = ({ children }: { children: ReactNode }) => <ul className="lc-keys">{children}</ul>;
export const Note = ({ text }: { text: string }) => (text ? <p className="lc-note">{text}</p> : null);
/** A one-line note with the rest behind "More". */
function MoreNote({ text, more }: { text: string; more: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <p className="lc-note">
      {text}{open ? <> {more}</> : null}{' '}
      <button type="button" className="lc-link lc-more" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'map.lc.less' : 'map.lc.more')}</button>
    </p>
  );
}
/** The states a picked key entry highlights, with a way to clear it. */
function PickNote({ n, onClear }: { n: number; onClear: () => void }) {
  const { t } = useT();
  return (
    <p className="lc-note lc-picked" role="status">
      {t('map.lc.picked', { n })}{' '}
      <button type="button" className="lc-link lc-more" data-act="unpick" onClick={onClear}>{t('map.lc.pickClear')}</button>
    </p>
  );
}
const Caveat = ({ text }: { text: string }) => (text ? <p className="caveat lc-caveat"><Icon name="info" size={15} /><span>{text}</span></p> : null);

/** The Ethnic lens showing GeoEPR (the trial): what is drawn for the year, what is coded without an area, and the terms. */
function GeoEprCard() {
  const { t, pick: L, fmt } = useT();
  const year = useAtlas((s) => s.year), yearFilter = useAtlas((s) => s.yearFilter);
  const { G, failed } = useGeoEpr();
  if (!G) {
    return failed
      ? <div data-k="ep-state" data-state="failed"><Note text={t('ep.failed')} /><button type="button" className="btn ghost" data-act="ep-retry" onClick={fetchGeoEpr}>{t('ep.retry')}</button></div>
      : <div data-k="ep-state" data-state="loading"><Note text={t('ep.loading')} /></div>;
  }
  const [first, last] = G.meta.range, y = eprYear(G, yearFilter ? year : last);
  const all = eprAt(G, y), n = (ty: EprType) => all.filter((e) => e.type === ty).length;
  const noArea = all.filter((e) => !e.feature || !EPR_DRAWN.includes(e.type)).length;
  return (
    <div data-k="ep-state" data-state="ready" data-year={y}>
      <Sec k="ep.lg.year" label={t('ep.lg.year', { y })}>
        <Keys>{EPR_DRAWN.map((ty) => <KeyRow key={ty} lead={<Sw bg={catVar(EPR_SLOT[ty] ?? 0)} />} label={L(EPR_TYPE_LABEL[ty])} n={all.filter((e) => e.type === ty && e.feature).length} />)}</Keys>
      </Sec>
      {yearFilter && year > last ? <p className="lc-note lc-picked" role="status" data-k="ep-apart">{t('ep.lg.last', { y: last })}</p> : null}
      {yearFilter && year < first ? <p className="lc-note lc-picked" role="status" data-k="ep-apart">{t('ep.lg.first', { y: first, a: year })}</p> : null}
      {!yearFilter ? <Note text={t('ep.lg.last', { y: last })} /> : null}
      <Note text={t('ep.lg.noArea', { n: fmt.num(noArea), s: fmt.num(n('statewide')), u: fmt.num(n('urban')), d: fmt.num(n('dispersed')), m: fmt.num(n('migrant')) })} />
      <Caveat text={t('ep.lg.trial')} />
      <About notes={[t('ep.lg.shape'), t('ep.lg.names'), t('ep.lg.licence', { l: G.meta.source.license })]} />
      <p className="lc-note" data-k="ep-source">
        <a href={G.meta.source.url} target="_blank" rel="noopener">{G.meta.source.name}</a>{' · '}{G.meta.source.publisher}{' · '}
        <a href={G.meta.source.licenseUrl} target="_blank" rel="noopener">{G.meta.source.license}</a>
      </p>
    </div>
  );
}

/**
 * The Defense spending lens: each state's class in the measure picked, for its latest published figure
 * (curated/military.json). The figures are the latest ones whatever year the timeline is on, and the card says so.
 */
function DefenseCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const m = S.filters.milMeasure, br = MIL_BREAKS[m], counts = milCounts(DB, m), mil = DB.military;
  const lab = (v: number) => (m === 'usd' ? fmt.gdp(v / 1e6) : fmt.pct(v));
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: lab(br[0]!) }) : i === br.length ? t('map.ml.over', { v: lab(br[i - 1]!) }) : t('map.ml.range', { a: lab(br[i - 1]!), b: lab(br[i]!) }));
  const top = [...DB.countries.values()].filter((c) => milValue(c, m) != null).sort((a, b) => milValue(b, m)! - milValue(a, m)!).slice(0, HUBS_SHOWN);
  const max = top.length ? milValue(top[0], m)! : 1;
  return (
    <div data-k="ml-state">
      <Sec k="map.ml.measure">
        <Chips label={t('map.ml.measure')}>
          {(['usd', 'gdp'] as const).map((x) => <Chip key={x} act="set" k="milMeasure" val={x} pressed={m === x} label={t('map.ml.m.' + x)} onClick={() => atlas.setFilter('milMeasure', x)} />)}
        </Chips>
      </Sec>
      <Sec k="map.ml.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={milFill(P, i, m)} cls="sw-land" />} label={range(i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.ml.noneKey')} />
        </Keys>
      </Sec>
      <Sec k={'map.ml.top.' + m}>
        <ol className="lc-hubs lc-hubs-wide">
          {top.map((c) => {
            const v = milValue(c, m)!, sel = S.selection?.kind === 'country' && S.selection.id === c.iso3;
            return (
              <li key={c.iso3}>
                <button type="button" className="lc-hub" data-country={c.iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', c.iso3)}>
                  <span className="lc-hub-n">{Lk(c, 'name') || c.iso3}</span>
                  <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(v / max) * 100}%` }}><i style={{ flexGrow: 1, background: milFill(P, milClass(v, m), m) }} /></span></span>
                  <span className="num lc-hub-v">{m === 'usd' ? fmt.gdp(v / 1e6) : fmt.pct(v, 1)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </Sec>
      <MoreNote text={t('map.ml.note', { y: mil.world.y, w: fmt.gdp(mil.world.usd / 1e6) })} more={L(mil.note)} />
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="ml-today">{t('map.ml.today')}</p> : null}
      <p className="lc-note" data-k="ml-source"><a className="lc-link" href={m === 'usd' ? mil.url : mil.urlGdp} target="_blank" rel="noreferrer">{L(mil.source)}</a></p>
    </div>
  );
}

/**
 * Military sites as mapped in OpenStreetMap: the classes with their counts (each a switch), the size key, the sites
 * lying in a selected state, and, first and always, what the data is not: a verified list of bases, a record of who
 * operates a site, or an even picture of the world.
 */
function MilsitesCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = useMilsites();
  if (!M) {
    return failed
      ? <div data-k="ms-state" data-state="failed"><Note text={t('map.ms.failed')} /><button type="button" className="btn ghost" data-act="ms-retry" onClick={fetchMilsites}>{t('map.ms.retry')}</button></div>
      : <div data-k="ms-state" data-state="loading"><Note text={t('map.ms.loading')} /></div>;
  }
  const on = S.filters.milsiteClasses, shown = visibleMilsites(M, on), n = M.meta.counts;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const inState = picked ? (M.byState.get(picked) ?? []).filter((s) => on.has(s.cls)) : [];
  return (
    <div data-k="ms-state" data-state="ready" data-release={M.meta.release}>
      <Caveat text={t('map.ms.scope')} />
      <Sec k="map.ms.classes">
        <Chips label={t('map.ms.classes')}>
          {MIL_CLASSES.map((c) => (
            <Chip key={c} act="toggle" k="milsiteClasses" val={c} pressed={on.has(c)} label={L(MIL_CLASS_LABEL[c])} n={M.sites.filter((s) => s.cls === c).length}
              lead={<Picto id={MIL_PICTO[c]} color={milsiteColor(P, c)} size={16} />} onClick={() => atlas.toggleInSet('milsiteClasses', c)} />
          ))}
        </Chips>
        <Keys>
          <KeyRow lead={<span className="sizes" aria-hidden="true"><Picto id="milOther" color="var(--fg-2)" size={2 * MILSITE_RP[0] + 2} /><Picto id="milOther" color="var(--fg-2)" size={2 * MILSITE_RP[MILSITE_RP.length - 1]! + 2} /></span>} label={t('map.ms.size', { a: fmt.num(MIL_AREA[1]), b: fmt.num(MIL_AREA[MIL_AREA.length - 1]!) })} />
          <KeyRow lead={<span className="sizes" aria-hidden="true"><MilSquare color="var(--fg-2)" r={MILSITE_R[1]} /><Picto id="milOther" color="var(--fg-2)" size={16} /></span>} label={t('map.ms.zoom')} />
        </Keys>
      </Sec>
      <p className="lc-note" data-k="ms-count">{t('map.ms.count', { n: fmt.num(shown.length), all: fmt.num(M.sites.length) })}</p>
      {picked ? <p className="lc-note lc-picked" role="status" data-k="ms-in">{t(inState.length ? 'map.ms.in' : 'map.ms.in0', { n: fmt.num(inState.length), name: Lk(DB.countries.get(picked), 'name') || picked })}</p> : null}
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="ms-today">{t('map.ms.today', { r: M.meta.release })}</p> : null}
      <About notes={[t('map.ms.what', { u: fmt.num(n.unnamedLeftOut), s: fmt.num(n.underOneHectareLeftOut) }), t('map.ms.state', { n: fmt.num(n.noState) }), t('map.ms.names'), t('map.ms.licence')]} />
      <p className="lc-note" data-k="ms-source">
        <a className="lc-link" href={M.meta.source.osmUrl} target="_blank" rel="noreferrer">{M.meta.source.credit}</a>{' · '}
        <a className="lc-link" href={M.meta.source.licenseUrl} target="_blank" rel="noreferrer">{M.meta.source.license}</a>{' · '}
        <a className="lc-link" href={M.meta.source.attributionUrl} target="_blank" rel="noreferrer">{t('map.ms.release', { r: M.meta.release })}</a>
      </p>
    </div>
  );
}

/**
 * Armed conflicts over territory inside states (UCDP), for the year the data shows: the states by the year's highest
 * intensity level, the places where events were recorded, and the year's conflicts, each opening its file. The card
 * says what the dataset's category is and is not, and what the points leave out.
 */
function TerritoryCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt, lang } }: Ctx) {
  const { U, failed } = useUcdp();
  if (!U) {
    return failed
      ? <div data-k="tr-state" data-state="failed"><Note text={t('map.tr.failed')} /><button type="button" className="btn ghost" data-act="tr-retry" onClick={fetchUcdp}>{t('map.tr.retry')}</button></div>
      : <div data-k="tr-state" data-state="loading"><Note text={t('map.tr.loading')} /></div>;
  }
  const [first, last] = U.meta.range, [p0] = U.meta.pointsRange, y = ucdpYear(U, S), active = ucdpActive(U, y);
  const level = new Map<string, number>();
  for (const c of active) level.set(c.iso, Math.max(level.get(c.iso) ?? 0, c.byYear.get(y)![1]));
  const states = (lvl: number) => [...level.values()].filter((v) => v === lvl).length;
  const ev = active.map((c) => ucdpEvents(U, c.id, y)), drawn = ev.reduce((n, e) => n + e.drawn, 0), coarse = ev.reduce((n, e) => n + e.coarse, 0);
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  return (
    <div data-k="tr-state" data-state="ready" data-year={y}>
      <Sec k="map.tr.key" label={t('map.tr.key', { y })}>
        <Keys>
          {[2, 1].map((lvl) => <KeyRow key={lvl} lead={<Sw bg={ucdpFill(P, lvl)} cls="sw-land" />} label={L(UCDP_INTENSITY[lvl]!)} n={states(lvl)} />)}
          {y >= p0 ? <KeyRow lead={<span className="sizes" aria-hidden="true"><PlantDot color={ucdpPointColor(P)} r={UCDP_R[0]} /><PlantDot color={ucdpPointColor(P)} r={UCDP_R[UCDP_R.length - 1]!} /></span>} label={t('map.tr.size', { a: fmt.num(UCDP_SIZE[0]), b: fmt.num(UCDP_SIZE[UCDP_SIZE.length - 1]!) })} /> : null}
        </Keys>
      </Sec>
      {!S.yearFilter ? <Note text={t('map.tr.last', { y: last })} /> : null}
      {S.yearFilter && S.year > last ? <p className="lc-note lc-picked" role="status" data-k="tr-apart">{t('map.tr.after', { y: last })}</p> : null}
      {S.yearFilter && S.year < first ? <p className="lc-note lc-picked" role="status" data-k="tr-apart">{t('map.tr.before', { y: first })}</p> : null}
      {y < p0 ? <p className="lc-note lc-picked" role="status" data-k="tr-early">{t('map.tr.early', { y: p0 })}</p>
        : <p className="lc-note" data-k="tr-events">{t('map.tr.events', { n: fmt.num(drawn), y })}{coarse ? ' ' + t('map.tr.coarse', { n: fmt.num(coarse) }) : ''}</p>}
      <Sec k="map.tr.list" label={t('map.tr.list', { y, n: fmt.num(active.length) })}>
        {active.length ? (
          <ul className="lc-terr" data-k="tr-list">
            {active.map((c) => {
              const sel = S.selection?.kind === 'ucdp' && S.selection.id === c.id, lvl = c.byYear.get(y)![1];
              return (
                <li key={c.id}>
                  <button type="button" className="lc-terr-row" data-ucdp={c.id} data-level={lvl} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'ucdp', c.id)}>
                    <Sw bg={ucdpFill(P, lvl)} cls="sw-land" />
                    <span className="lc-terr-n">{ucdpTerr(U, c, lang)}<span className="lc-terr-s">{name(c.iso)}{' · '}<bdi dir="ltr" lang="en">{ucdpSide(c, y)}</bdi></span></span>
                    <span className="lc-terr-l">{L(UCDP_INTENSITY_SHORT[lvl]!)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <Note text={t('map.tr.none', { y })} />}
      </Sec>
      <Caveat text={t('map.tr.scope')} />
      <About notes={[t('map.tr.def'), t('map.tr.state'), t('map.tr.points'), t('map.tr.names'), t('map.tr.licence', { l: U.meta.source.license })]} />
      <p className="lc-note" data-k="tr-source">
        <a className="lc-link" href={U.meta.source.url} target="_blank" rel="noreferrer">{t('map.tr.source', { v: U.meta.source.version })}</a>{' · '}
        <a className="lc-link" href={U.meta.source.licenseUrl} target="_blank" rel="noreferrer">{U.meta.source.license}</a>
      </p>
    </div>
  );
}

/** How many companies the Defense industries card lists before "show all". */
export const ARMS_SHOWN = 10;
/**
 * The Defense industries lens: the states SIPRI's Top 100 arms companies are headquartered in, coloured by the sum of
 * those companies' arms revenues (a sum worked out here and labelled so), and the list itself as SIPRI publishes it for
 * one year (curated/arms.json, loaded on demand). With a state selected the list is that state's companies.
 */
function ArmsCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const { A, failed } = useArms();
  const [all, setAll] = useState(false);
  if (!A) {
    return failed
      ? <div data-k="ar-state" data-state="failed"><Note text={t('map.ar.failed')} /><button type="button" className="btn ghost" data-act="ar-retry" onClick={fetchArms}>{t('map.ar.retry')}</button></div>
      : <div data-k="ar-state" data-state="loading"><Note text={t('map.ar.loading')} /></div>;
  }
  const y = A.meta.year, counts = armsCounts(A), br = ARMS_BREAKS;
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: fmt.gdp(br[0]) }) : i === br.length ? t('map.ml.over', { v: fmt.gdp(br[i - 1]!) }) : t('map.ml.range', { a: fmt.gdp(br[i - 1]!), b: fmt.gdp(br[i]!) }));
  const max = A.states[0]?.arms ?? 1;
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' ? A.byState.get(S.selection.id) ?? null : null;
  const pickedNone = S.selection?.kind === 'country' && !picked && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const list = picked ? picked.companies : A.companies, shown = picked || all ? list : list.slice(0, ARMS_SHOWN);
  const letters = [...new Set(shown.flatMap((c) => c.notes ?? []))].filter((n) => A.meta.notes[n]).sort();
  const where = (c: ArmsCompany) => (c.iso ? name(c.iso) : L(A.meta.multi));
  return (
    <div data-k="ar-state" data-state="ready" data-year={y}>
      <Sec k="map.ar.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={armsFill(P, i)} cls="sw-land" />} label={range(i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.ar.noneKey')} />
        </Keys>
      </Sec>
      <Sec k="map.ar.states">
        <ol className="lc-hubs lc-hubs-wide" data-k="ar-states">
          {A.states.map((s) => {
            const sel = picked?.iso === s.iso;
            return (
              <li key={s.iso}>
                <button type="button" className="lc-hub" data-country={s.iso} aria-pressed={sel} title={t('map.ar.nCompanies', { n: fmt.num(s.companies.length) })} onClick={() => atlas.select(sel ? null : 'country', s.iso)}>
                  <span className="lc-hub-n">{name(s.iso)}</span>
                  <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(s.arms / max) * 100}%` }}><i style={{ flexGrow: 1, background: armsFill(P, armsClass(s.arms)) }} /></span></span>
                  <span className="num lc-hub-v">{fmt.gdp(s.arms)}</span>
                </button>
              </li>
            );
          })}
        </ol>
        {A.multi.length ? <p className="lc-note" data-k="ar-multi">{t('map.ar.multi', { n: fmt.num(A.multi.length), v: fmt.gdp(A.multi.reduce((n, c) => n + c.arms, 0)), list: A.multi.map((c) => c.name).join(t('map.sep')) })}</p> : null}
        <Note text={t('map.ar.computed')} />
      </Sec>
      <Sec k="map.ar.companies" label={picked ? t('map.ar.companiesOf', { name: name(picked.iso) }) : t('map.ar.companies', { y })}>
        {pickedNone ? <p className="lc-note lc-picked" role="status" data-k="ar-none">{t('map.ar.noneOf', { name: name(pickedNone), y })}</p> : null}
        <ol className="lc-arms" data-k="ar-companies">
          {shown.map((c) => (
            <li key={c.rank} data-rank={c.rank}>
              <span className="num lc-arms-r">{fmt.num(c.rank)}</span>
              <span className="lc-arms-n"><bdi dir="ltr">{c.name}</bdi>{c.notes?.length ? <sup title={c.notes.map((n) => L(A.meta.notes[n])).join(' ')}>{c.notes.join(' ')}</sup> : null}{picked ? null : <span className="lc-arms-s">{where(c)}</span>}</span>
              <span className="num lc-arms-v">{fmt.gdp(c.arms)}</span>
            </li>
          ))}
        </ol>
        {!picked && list.length > ARMS_SHOWN ? <button type="button" className="lc-link lc-more" data-act="ar-all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('map.ar.fewer') : t('map.ar.all', { n: fmt.num(list.length) })}</button> : null}
        {letters.length ? <ul className="lc-arms-notes" data-k="ar-notes">{letters.map((n) => <li key={n}><sup>{n}</sup> {L(A.meta.notes[n])}</li>)}</ul> : null}
      </Sec>
      <MoreNote text={t('map.ar.note', { y, w: fmt.gdp(A.total) })} more={L(A.meta.note)} />
      <Caveat text={t('map.ar.hq')} />
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="ar-today">{t('map.ar.today', { y })}</p> : null}
      <About notes={[t('map.ar.about'), t('map.ar.terms')]} />
      <p className="lc-note" data-k="ar-source">
        <a className="lc-link" href={A.meta.url} target="_blank" rel="noreferrer">{L(A.meta.source)}</a>{' · '}
        <a className="lc-link" href={A.meta.termsUrl} target="_blank" rel="noreferrer">{t('map.ar.termsLink')}</a>
      </p>
    </div>
  );
}

/** Sequential ramp, low → high along the reading direction. */
function Ramp({ lo, hi, label, P }: { lo: string; hi: string; label?: string; P: Palette }) {
  const { lang } = useT();
  const stops = [0, 0.25, 0.5, 0.75, 1].map((v) => `${seqFill(P, v)} ${v * 100}%`).join(', ');
  const side = lang === 'ar' ? 'to left' : 'to right';
  return (
    <div className="lc-ramp" role={label ? 'img' : undefined} aria-label={label ? `${label}: ${lo} – ${hi}` : undefined}>
      <span className="ramp" style={{ background: `linear-gradient(${side}, ${stops})` }} />
      <span className="ramp-ends"><span><Num v={lo} /></span><span><Num v={hi} /></span></span>
    </div>
  );
}

/** Diverging ramp: pole a → grey midpoint → pole b along the reading direction, its middle named. */
function DivRamp({ lo, mid, hi, label, P }: { lo: string; mid: string; hi: string; label: string; P: Palette }) {
  const { lang } = useT();
  const stops = [0, 0.25, 0.5, 0.75, 1].map((v) => `${P.div(v)} ${v * 100}%`).join(', ');
  const side = lang === 'ar' ? 'to left' : 'to right';
  return (
    <div className="lc-ramp" role="img" aria-label={`${label}: ${lo} – ${mid} – ${hi}`}>
      <span className="ramp" style={{ background: `linear-gradient(${side}, ${stops})` }} />
      <span className="ramp-ends"><span>{lo}</span><span>{mid}</span><span>{hi}</span></span>
    </div>
  );
}

/** A classed map's key: each class's swatch, its bounds and the number of states in it, low to high in reading order. */
function ClassKey({ fills, bounds, counts, label, pick, unit = '%' }: { fills: string[]; bounds: number[]; counts: number[]; label: string; pick?: (i: number) => KeyPick | undefined; unit?: string }) {
  const { fmt } = useT();
  const last = counts.length - 1;
  const text = (i: number) => (i === 0 ? `<${bounds[1]}` : i === last ? `${bounds[i]}+` : `${bounds[i]}–${bounds[i + 1]}`);
  return (
    <div className="lc-classes" style={{ gridTemplateColumns: `repeat(${counts.length}, minmax(0, 1fr))` }} role={pick ? 'group' : 'img'}
      aria-label={pick ? label : `${label}: ${counts.map((n, i) => `${text(i)}${unit}: ${n}`).join(', ')}`}>
      {counts.map((n, i) => (
        <ClassCell key={i} pick={pick?.(i)} aria={`${text(i)}${unit}: ${n}`}>
          <span className="sw sw-land" style={{ background: fills[i] }} />
          <span className="lc-class-b num">{text(i)}</span>
          <span className="lc-class-n num">{fmt.num(n)}</span>
        </ClassCell>
      ))}
    </div>
  );
}
/** One class of a class key: a button that highlights its states where it can be picked. */
function ClassCell({ pick, aria, style, children }: { pick?: KeyPick; aria: string; style?: CSSProperties; children: ReactNode }) {
  const { t } = useT();
  if (!pick) return <span className="lc-class" style={style}>{children}</span>;
  return <button type="button" className="lc-class lc-pick" data-pick={pick.key} aria-pressed={pick.active} aria-label={aria} title={t('map.lc.pickHint')} style={style} onClick={pick.onClick}>{children}</button>;
}

/** A diverging classed map's key: the bounds above the joins of the swatches, the number of states under each, and
 *  what each end means; the classes run in reading order. */
function DivClassKey({ fills, ticks, counts, ends, label, pick }: { fills: string[]; ticks: string[]; counts: number[]; ends: [string, string]; label: string; pick?: (i: number) => KeyPick | undefined }) {
  const { fmt } = useT();
  // two grid columns a class, so that each bound sits over the join of its two classes
  const at = (col: number, row: number): CSSProperties => ({ gridColumn: `${col} / span 2`, gridRow: row });
  const bound = (i: number) => (i === 0 ? `< ${ticks[0]}` : i === fills.length - 1 ? `> ${ticks.at(-1)}` : `${ticks[i - 1]} – ${ticks[i]}`);
  return (
    <div className="lc-divkey" role={pick ? 'group' : 'img'} aria-label={pick ? label : `${label}: ${ends[0]} – ${ends[1]}; ${ticks.join(' · ')}`}>
      <div className="lc-divkey-grid" style={{ gridTemplateColumns: `repeat(${fills.length * 2}, minmax(0, 1fr))` }}>
        {ticks.map((x, i) => <span key={i} className="lc-divkey-tick num" aria-hidden="true" style={at(2 * i + 2, 1)}>{x}</span>)}
        {fills.map((bg, i) => (
          <ClassCell key={i} pick={pick?.(i)} aria={`${bound(i)}: ${counts[i]}`} style={at(2 * i + 1, 2)}>
            <span className="sw sw-land" style={{ background: bg }} />
            <span className="lc-class-n num">{fmt.num(counts[i])}</span>
          </ClassCell>
        ))}
      </div>
      <span className="ramp-ends lc-class-ends"><span>{ends[0]}</span><span>{ends[1]}</span></span>
    </div>
  );
}

/** The followers' circles: three sizes as on the map, nested on one baseline, each with its number beside its top. */
function FollowersKey({ max, color, label }: { max: number; color: string; label: string }) {
  const { fmt } = useT();
  const nice = (v: number) => { const k = 10 ** Math.floor(Math.log10(v)); const m = v / k; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * k; };
  const vals = [...new Set([nice(max), nice(max / 6), nice(max / 50)])].filter((v) => v >= 1);
  const S = 2 * FOLLOWERS_R + 2, base = S - 1;
  // each number beside its circle's top, kept a line apart
  const tops: number[] = [];
  for (const v of vals) tops.push(Math.max(tops.length ? tops[tops.length - 1]! + 14 : 0, base - 2 * followersRadius(v, max) - 7));
  return (
    <div className="lc-fol" role="img" aria-label={`${label}: ${vals.map((v) => fmt.compact(v)).join(', ')}`}>
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} aria-hidden="true">
        {vals.map((v) => { const r = followersRadius(v, max); return <circle key={v} cx={S / 2} cy={base - r} r={r} fill={color} fillOpacity={0.38} stroke={color} strokeWidth={1.1} />; })}
      </svg>
      <span className="lc-fol-l" style={{ height: S }}>
        {vals.map((v, i) => <span key={v} style={{ top: tops[i] }}><Num v={fmt.compact(v)} /></span>)}
      </span>
    </div>
  );
}

/** A bloc picked on the powers card: its members' swatch, how many of the ties drawn run among its members and how many
 *  to states outside it, and the switch that draws the outside ones too. Compared with a second bloc: the states of the
 *  first only, of both (named) and of the second only, and the same counts for the two together. */
function BlocTies({ DB, S, P, id, id2 }: { DB: DB; S: Timed; P: Palette; id: string; id2: string | null }) {
  const { t, fmt, pick: L, pickKey: Lk } = useT();
  const b = DB.relations.blocById.get(id), b2 = id2 ? DB.relations.blocById.get(id2) : undefined;
  if (!b) return null;
  const members = b2 ? [...new Set([...b.members, ...b2.members])] : b.members;
  const { inner, outer } = blocTies(filteredEdges(DB, S), members);
  const out = S.filters.relBlocOut;
  let keys: ReactNode = <Keys><KeyRow lead={<Sw bg={seqFill(P, BLOC_T)} cls="sw-land" />} label={t('map.pw.member')} n={b.members.length} /></Keys>;
  if (b2) {
    const { onlyA, both, onlyB } = blocPair(b.members, b2.members), [ca, cb] = pairFills(P);
    const names = both.map((iso) => Lk(DB.countries.get(iso), 'name') || iso);
    const SHOWN = 8;
    const list = names.length > SHOWN ? `${names.slice(0, SHOWN - 2).join(t('map.sep'))} ${t('map.pw.sharedMore', { n: fmt.num(names.length - SHOWN + 2) })}` : names.join(t('map.sep'));
    keys = <>
      <Keys>
        <KeyRow lead={<Sw bg={ca} cls="sw-land" />} label={t('map.pw.only', { name: L(b) })} n={onlyA.length} />
        <KeyRow lead={<Sw bg={ca} stripe={cb} cls="sw-land sw-stripes" />} label={t('map.pw.both')} n={both.length} />
        <KeyRow lead={<Sw bg={cb} cls="sw-land" />} label={t('map.pw.only', { name: L(b2) })} n={onlyB.length} />
      </Keys>
      {both.length ? <p className="lc-note lc-shared">{t('map.pw.shared', { list })}</p> : null}
    </>;
  }
  const [k, k0, kOut, kIn] = b2 ? ['map.pw.pairTies', 'map.pw.pairTies0', 'map.pw.pairOut', 'map.pw.pairIn'] : ['map.pw.blocTies', 'map.pw.blocTies0', 'map.pw.blocOut', 'map.pw.blocIn'];
  return <>
    {keys}
    <p className="lc-shown" role="status">{inner.length ? t(k, { n: fmt.num(inner.length), m: fmt.num(outer.length) }) : t(k0, { m: fmt.num(outer.length) })}</p>
    {outer.length ? <p className="lc-frame">
      <button type="button" className="lc-link" data-act="blocOut" aria-pressed={out} onClick={() => atlas.setFilter('relBlocOut', !out)}>{t(out ? kIn : kOut)}</button>
    </p> : null}
  </>;
}

/** The most connected states among the ties drawn: each a button that shows its ties alone, with a bar splitting them
 *  by type (in the types' colours, in their fixed order) and their number. */
function Hubs({ DB, S }: { DB: DB; S: TimedSel }) {
  const { t, fmt, pick: L, pickKey: Lk } = useT();
  const rows = hubs(DB, S).slice(0, HUBS_SHOWN);
  if (!rows.length) return null;
  const max = rows[0]!.n, sel = S.selection?.kind === 'country' ? S.selection.id : null;
  return (
    <Sec k="map.pw.hubs">
      <ol className="lc-hubs">{rows.map((h) => {
        const parts = DB.relations.edgeTypes.filter((ty) => h.byType.get(ty.id)).map((ty) => ({ id: ty.id, n: h.byType.get(ty.id)!, name: L(bi(ty)) }));
        const label = parts.map((p) => `${p.name} ${fmt.num(p.n)}`).join(t('map.sep'));
        return (
          <li key={h.iso}>
            <button type="button" className="lc-hub" data-country={h.iso} aria-pressed={sel === h.iso} title={label} onClick={() => atlas.select(sel === h.iso ? null : 'country', h.iso)}>
              <span className="lc-hub-n">{Lk(DB.countries.get(h.iso), 'name') || h.iso}</span>
              <span className="lc-hub-track"><span className="lc-hub-bar" role="img" aria-label={label} style={{ inlineSize: `${(h.n / max) * 100}%` }}>
                {parts.map((p) => <i key={p.id} data-type={p.id} style={{ flexGrow: p.n, background: edgeVar(p.id) }} />)}
              </span></span>
              <span className="num lc-hub-v">{fmt.num(h.n)}</span>
            </button>
          </li>
        );
      })}</ol>
      <Note text={t('map.pw.hubsNote')} />
    </Sec>
  );
}

/** A ranked list of states, each a button to its file. */
function TopStates({ k, rows, note, lead }: { k: string; rows: { iso: string; text: string; sub?: string }[]; note: string; lead?: ReactNode }) {
  const { pickKey: Lk } = useT();
  const DB = useDb();
  if (!rows.length) return null;
  return (
    <Sec k={k}>
      {lead}
      <ol className="bd-changes lc-top">{rows.map(({ iso, text, sub }) => (
        <li key={iso}><button type="button" className="bd-change iv-row" data-country={iso} onClick={() => atlas.select('country', iso, { fly: true })}>
          <span>{Lk(DB.countries.get(iso), 'name')}{sub ? <span className="lc-top-sub">{sub}</span> : null}</span><span className="num lc-top-v">{text}</span>
        </button></li>
      ))}</ol>
      <Note text={note} />
    </Sec>
  );
}

/** The ten largest changes of one religion either way: in points of share, or in followers where Pew counts them. */
function ChangeTop({ DB, fam }: { DB: DB; fam: string }) {
  const { t, lang } = useT();
  const [by, setBy] = useState<'share' | 'count'>('share');
  const rows = [...DB.countries.values()].flatMap((c) => {
    const r = c.religion;
    if (!r) return [];
    if (by === 'share') { const ch = religionChange(r, fam); return ch ? [{ iso: c.iso3, d: ch.d, text: fmtSigned(ch.d, lang) }] : []; }
    const n = r.changeN?.[fam];
    return n && n[0] !== null && n[1] !== null ? [{ iso: c.iso3, d: n[1] - n[0], text: fmtSignedCompact(n[1] - n[0], lang) }] : [];
  }).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 10);
  return (
    <TopStates k="map.rl.changeTop" rows={rows} note={t(by === 'share' ? 'map.rl.changeTopNote' : 'map.rl.changeTopNoteN')}
      lead={<div className="lc-topby" role="group" aria-label={t('map.rl.changeTopBy')}>
        {(['share', 'count'] as const).map((x) => (
          <button key={x} type="button" className="chip" data-act={`changeTop-${x}`} aria-pressed={by === x} onClick={() => setBy(x)}>{t(x === 'share' ? 'map.rl.byPoints' : 'map.rl.byCount')}</button>
        ))}
      </div>} />
  );
}

/** The ten states where a share-map choice is highest, written as the tooltip writes it. */
function shareTop(DB: DB, id: string, fmt: ReturnType<typeof useT>['fmt'], lang: AtlasState['lang']) {
  return [...DB.countries.values()].flatMap((c) => {
    const r = c.religion, v = r ? shareOf(r, id) : null;
    if (!r || v === null || v <= 0) return [];
    const k = r.community[id], g = k && !k.upTo && k.lo !== k.hi ? [k.lo, k.hi] : r.ranges[id];
    return [{ iso: c.iso3, v, text: g ? fmtPctRange(g[0]!, g[1]!, lang) : fmt.pct(v, shareDigits(v)) }];
  }).sort((a, b) => b.v - a.v).slice(0, 10);
}

/** The world's religious make-up as one bar, worked out from the states' shares and populations; each religion is a
 *  button that draws its share map, and the one drawn stands out in the bar. */
function WorldMix({ DB, S, P }: { DB: DB; S: LegendState; P: Palette }) {
  const { t, pick: L, fmt } = useT();
  const mix = useMemo(() => worldMix(DB.countries.values()), [DB]);
  const [byRegion, setByRegion] = useState(false);
  if (!mix.n) return null;
  const f = S.filters, on = f.religionMode === 'share' ? shareId(f.religionTradition) : '';
  const name = (id: string) => L(RELIGION_FAMILIES.find((x) => x.id === id)) || id;
  const pick = (id: string) => { atlas.setFilter('religionMode', 'share'); atlas.setFilter('religionTradition', id); };
  const pct = (v: number) => fmt.pct(v, shareDigits(v));
  return (
    <Sec k="map.rl.world">
      <div className="lc-topby" role="group" aria-label={t('map.rl.mixBy')}>
        <button type="button" className="chip" data-act="mix-world" aria-pressed={!byRegion} onClick={() => setByRegion(false)}>{t('map.rl.mixWorld')}</button>
        <button type="button" className="chip" data-act="mix-regions" aria-pressed={byRegion} onClick={() => setByRegion(true)}>{t('map.rl.mixRegions')}</button>
      </div>
      {byRegion ? <RegionMix DB={DB} P={P} order={mix.rows.map((r) => r.id)} /> : <>
      <div className="lc-mix" role="img" aria-label={`${t('map.rl.worldBar')}: ${mix.rows.map((r) => `${name(r.id)} ${pct(r.share)}`).join(', ')}`}
        data-on={on && mix.rows.some((r) => r.id === on) ? '' : undefined}>
        {mix.rows.filter((r) => r.share >= 0.3).map((r) => (
          <span key={r.id} className="lc-mix-seg" data-religion={r.id} data-pressed={on === r.id} title={`${name(r.id)} ${pct(r.share)}`}
            style={{ flexGrow: r.share, background: P.family[r.id] }} onClick={() => pick(r.id)} />
        ))}
      </div>
      <ul className="lc-mix-key">{mix.rows.map((r) => (
        <li key={r.id}><button type="button" data-religion={r.id} aria-pressed={on === r.id} title={t('map.rl.worldPick', { name: name(r.id) })} onClick={() => pick(r.id)}>
          <span className="sw" style={{ background: P.family[r.id] }} /><span className="k-l">{name(r.id)}</span><span className="num">{pct(r.share)}</span>
        </button></li>
      ))}</ul>
      <Note text={t('map.rl.worldNote', { n: fmt.num(mix.n), years: `\u2066${mix.years}\u2069` })} />
      </>}
    </Sec>
  );
}

/** The World Bank's seven regions, each as the world bar is worked out, the most populous first; a row flies to its states. */
function RegionMix({ DB, P, order }: { DB: DB; P: Palette; order: string[] }) {
  const { t, pick: L, fmt } = useT();
  const regions = useMemo(() => regionMix(DB.countries.values()), [DB]);
  const name = (id: string) => L(RELIGION_FAMILIES.find((x) => x.id === id)) || id;
  const pct = (v: number) => fmt.pct(v, shareDigits(v));
  return <>
    <ul className="lc-regions">{regions.map((g) => {
      const top = g.rows[0]!;
      const label = `${L(g.region)}: ${g.rows.filter((r) => r.share >= 0.05).map((r) => `${name(r.id)} ${pct(r.share)}`).join(', ')}`;
      return (
        <li key={g.region.id}>
          <button type="button" className="lc-region" data-region={g.region.id} aria-label={t('map.rl.regionGo', { name: label })} onClick={() => emit('flyto', { iso3: g.isos })}>
            <span className="lc-region-h"><span className="k-l">{L(g.region)}</span><span className="num">{fmt.compact(g.pop)}</span></span>
            {/* the segments in the world bar's order in every row, so that the rows compare */}
            <span className="lc-mix lc-mix-sm" aria-hidden="true">{[...g.rows].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).filter((r) => r.share >= 0.5).map((r) => (
              <span key={r.id} className="lc-mix-seg" data-religion={r.id} title={`${name(r.id)} ${pct(r.share)}`} style={{ flexGrow: r.share, background: P.family[r.id] }} />
            ))}</span>
            <span className="lc-region-top"><i className="sw" style={{ background: P.family[top.id] }} />{name(top.id)} <span className="num">{pct(top.share)}</span>
              {g.rows[1] ? <> · <i className="sw" style={{ background: P.family[g.rows[1].id] }} />{name(g.rows[1].id)} <span className="num">{pct(g.rows[1].share)}</span></> : null}</span>
          </button>
        </li>
      );
    })}</ul>
    <Note text={t('map.rl.regionNote')} />
  </>;
}

const TOP_CONFLICTS = 5;
/** The religion lens's conflicts with a religious dimension: a chip to draw them, and while drawn, the list of them. */
function ReligiousConflicts({ DB, S }: { DB: DB; S: LegendState }) {
  const { t, pick: L } = useT();
  const on = S.filters.religionConflicts;
  const [all, setAll] = useState(false);
  const list = religiousConflicts(DB).sort((a, b) => b.rank - a.rank); // the most severe first
  const shown = all ? list : list.slice(0, TOP_CONFLICTS);
  return (
    <Sec k="map.rl.conflicts">
      <Chips label={t('map.rl.conflicts')}>
        <Chip act="layer" k="religionConflicts" pressed={on} label={t('map.rl.conflicts')} n={list.length}
          lead={<Glyph shape="ring" color="var(--fg)" size={12} />} onClick={() => atlas.setFilter('religionConflicts', !on)} />
      </Chips>
      {on ? <Keys>
        <KeyRow lead={<Glyph shape="ring" color="var(--fg)" size={12} />} label={t('map.rl.cfNow')} n={list.filter((c) => c.religion!.current).length} />
        <KeyRow lead={<Glyph shape="dashed" color="var(--fg)" size={12} />} label={t('map.rl.cfPast')} n={list.filter((c) => !c.religion!.current).length} />
      </Keys> : null}
      {on ? <ul className="bd-changes lc-cf">{shown.map((c) => (
        <li key={c.id}><button type="button" className="bd-change iv-row" data-conflict={c.id} onClick={() => atlas.select('conflict', c.id, { fly: true })}>
          <Glyph shape={c.religion!.current ? 'ring' : 'dashed'} color="var(--fg)" size={12} />
          <span className="lc-cf-b">{L(c.name)}
            <span className="lc-tags">{c.religion!.kinds.map((k) => {
              const kind = RELIGION_CONFLICT_KINDS[k as keyof typeof RELIGION_CONFLICT_KINDS];
              return <span key={k} className="lc-tag" title={L(kind)}>{L(kind.short)}</span>;
            })}</span>
          </span>
        </button></li>
      ))}</ul> : null}
      {on && list.length > TOP_CONFLICTS ? (
        <button type="button" className="lc-link lc-showall" data-act="cfAll" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('map.rl.cfFewer') : t('map.rl.cfAll', { n: list.length })}
        </button>
      ) : null}
      {on ? <Note text={t('map.rl.conflictsNote')} /> : null}
    </Sec>
  );
}

// ---- per-lens card bodies
type LegendState = Pick<AtlasState, 'filters' | 'selection' | 'year' | 'yearFilter' | 'layers'>;
interface Ctx { DB: DB; S: LegendState; P: Palette; T: ReturnType<typeof useT> }

const setOverviewMode = (v: AtlasState['filters']['overviewMode']) => atlas.setFilter('overviewMode', v);

/** The nuclear lens's fuel-cycle, weapons and test sites: a chip to show them, and while shown, their kinds and states. */
function NuclearSitesKey({ DB, S, P }: { DB: DB; S: LegendState; P: Palette }) {
  const { t, pick: L } = useT();
  const sites = DB.nuclear.sites ?? [], on = S.filters.nuclearSites;
  const types = (Object.keys(NUCLEAR_SITE_TYPE) as (keyof typeof NUCLEAR_SITE_TYPE)[]).filter((ty) => sites.some((x) => x.type === ty));
  // one row per marker colour: in service, not yet running, struck or destroyed, closed or idle
  const groups = ([['active', L(NUCLEAR_SITE_STATUS.active), ['active']], ['building', L(NUCLEAR_SITE_STATUS.building), ['building']],
    ['struck', t('map.nc.struck'), ['struck', 'destroyed']], ['closed', t('map.nc.idle'), ['closed', 'dormant']]] as const)
    .map(([c, label, of]) => ({ c, label, n: sites.filter((x) => (of as readonly string[]).includes(x.status)).length })).filter((g) => g.n);
  return (
    <Sec k="map.nc.sites">
      <Chips label={t('map.nc.sites')}>
        <Chip act="layer" k="nuclearSites" pressed={on} label={t('map.nc.sitesShow')} n={sites.length}
          lead={<Glyph shape="hex" color={nsiteColor(P, 'active')} size={12} />} onClick={() => atlas.setFilter('nuclearSites', !on)} />
      </Chips>
      {on ? <Keys>
        {types.map((ty) => <KeyRow key={ty} lead={<Glyph shape={NUCLEAR_SITE_TYPE[ty].shape} color="var(--fg-2)" />} label={L(NUCLEAR_SITE_TYPE[ty])} n={sites.filter((x) => x.type === ty).length} />)}
        {groups.map((g) => <KeyRow key={g.c} lead={<Glyph shape="disc" color={nsiteColor(P, g.c)} />} label={g.label} n={g.n} />)}
      </Keys> : null}
    </Sec>
  );
}

/** The conflicts layer in an infrastructure lens: its chip for the Show group (its key is with the layers' keys). */
function ConflictsChip({ DB, S }: { DB: DB; S: LegendState }) {
  const { t } = useT();
  const on = S.layers.conflicts;
  return (
    <Chip act="layer" k="conflicts" pressed={on} label={t('map.lyr.conflicts')} n={activeConflicts(DB, S).length}
      lead={<Glyph shape="pulse" color={sevVar('war')} size={12} />} onClick={() => atlas.setLayer('conflicts', !on)} />
  );
}
const setReligionMode = (v: AtlasState['filters']['religionMode']) => atlas.setFilter('religionMode', v);
const setNuclearMode = (v: AtlasState['filters']['nuclearMode']) => atlas.setFilter('nuclearMode', v);

const BODY: Record<(typeof LENSES)[number]['id'], (c: Ctx) => ReactNode> = {
  overview({ DB, S, P, T: { t, pick: L, fmt } }) {
    const m = S.filters.overviewMode;
    const modes = (['continent', 'income', 'population', 'gdp'] as const).map((id) => (
      <Chip key={id} act="set" k="overviewMode" val={id} pressed={m === id} label={t('map.ov.' + id)} onClick={() => setOverviewMode(id)} />
    ));
    let key: ReactNode;
    const all = [...DB.countries.values()];
    if (m === 'continent') {
      key = <Keys>{CONTINENTS.map((c) => <KeyRow key={c.id} lead={<Sw bg={d3.interpolateLab(P.land, P.cat[c.slot]!)(0.3)} cls="sw-land" />} label={L(c)} n={all.filter((x) => x.continent === c.id).length} />)}</Keys>;
    } else if (m === 'income') {
      key = <Keys>{INCOME.map((s) => <KeyRow key={s.n} lead={<Sw bg={seqFill(P, s.t)} cls="sw-land" />} label={L(s)} n={all.filter((x) => parseInt(x.income ?? '', 10) === s.n).length} />)}</Keys>;
    } else {
      const [a, b] = m === 'population' ? POP_RANGE : GDP_RANGE;
      const f = m === 'population' ? fmt.compact : (v: number) => `$${fmt.compact(v)}`;
      key = <><Ramp lo={f(a)} hi={f(b)} label={t('map.ov.' + m)} P={P} /><Keys><KeyRow lead={<Sw bg={P.landMuted} cls="sw-land" />} label={t('map.ov.noData')} /></Keys></>;
    }
    return (
      <>
        <Sec k="map.lc.colorBy"><Chips label={t('map.lc.colorBy')}>{modes}</Chips></Sec>
        <Sec>{key}<Keys><KeyRow lead={<span className="dot-accent" aria-hidden="true" />} label={t('map.ov.profile')} /></Keys></Sec>
        <About notes={[DB.live ? t('map.ov.noteLive', { d: fmt.date(DB.live.retrieved) }) : t('map.ov.note')]} />
      </>
    );
  },

  conflicts({ DB, S, P, T: { t, pick: L, fmt } }) {
    const pool = DB.conflicts.filter((c) => !(S.yearFilter && c.startYear && c.startYear > S.year));
    const items = SEVERITY.map((s) => (
      <Chip key={s.id} act="toggle" k="severity" val={s.id} pressed={S.filters.severity.has(s.id)} label={L(s)}
        n={pool.filter((c) => c.severity === s.id).length} lead={<Glyph shape={s.shape} color={sevVar(s.id)} />}
        onClick={() => atlas.toggleInSet('severity', s.id)} />
    ));
    const counts = new Map<string, number>();
    for (const c of visibleConflicts(DB, S)) for (const iso of c.countries || []) counts.set(iso, (counts.get(iso) || 0) + 1);
    const max = Math.max(1, ...counts.values());
    const selC = S.selection?.kind === 'conflict' && DB.conflictById.has(S.selection.id);
    return (
      <>
        <Sec k="map.cf.sev" wrap="2"><Chips label={t('map.cf.sev')}>{items}</Chips></Sec>
        <Sec k="map.cf.ramp"><Ramp lo="1" hi={fmt.num(max)} label={t('map.cf.ramp')} P={P} /></Sec>
        {selC && <Note text={t('map.cf.powers')} />}
        {S.yearFilter ? <Note text={t('map.cf.yearOn', { y: S.year })} /> : null}
        <About notes={[t('map.cf.asOf', { d: fmt.date(DB.conflictsAsOf) })]} />
      </>
    );
  },

  religion({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt, lang } }) {
    const f = S.filters;
    const modes = (['majority', 'share', 'sect', 'diversity', 'second', 'change', 'communities', 'disagree'] as const).map((id) => (
      <Chip key={id} act="set" k="religionMode" val={id} pressed={f.religionMode === id} label={t('map.rl.' + id)} onClick={() => setReligionMode(id)} />
    ));
    const sid = shareId(f.religionTradition), community = isCommunity(sid);
    // a key entry clicked: its states stay in colour on the map, the rest dim; a second click clears it
    const picked = pickedKey(f), view = religionView(f);
    const pick = (k: string, n = 0): KeyPick | undefined => (n > 0 ? { key: k, active: picked === k, onClick: () => atlas.setFilter('religionPick', picked === k ? '' : `${view}|${k}`) } : undefined);
    const pickedN = picked ? [...DB.countries.values()].filter((c) => c.religion && religionKeys(c.religion, f).includes(picked)).length : 0;
    let key: ReactNode, rows: ReactNode = null;
    if (f.religionMode === 'majority') {
      const br = f.religionBranches, views = (['', 'islam', 'christianity'] as const).map((id) => (
        <Chip key={id || 'all'} act="set" k="religionBranches" val={id} pressed={br === id} label={t(id ? 'map.rl.branchesOf' : 'map.rl.religions', { name: L(RELIGION_FAMILIES.find((x) => x.id === id)) })}
          onClick={() => atlas.setFilter('religionBranches', id)} />
      ));
      const states = [...DB.countries.values()].map((c) => c.religion).filter((r): r is NonNullable<typeof r> => !!r);
      let keys: ReactNode;
      if (!br) {
        const n = new Map<string, number>();
        for (const r of states) if (r.majorityFamily) n.set(r.majorityFamily, (n.get(r.majorityFamily) || 0) + 1);
        keys = RELIGION_FAMILIES.filter((x) => n.has(x.id)).sort((a, b) => n.get(b.id)! - n.get(a.id)!)
          .map((x) => <KeyRow key={x.id} lead={<Sw bg={landTint(P, P.family[x.id]!)} cls="sw-land" />} label={L(x)} n={n.get(x.id)} pick={pick(`fam:${x.id}`, n.get(x.id))} />);
      } else {
        const fam = RELIGION_FAMILIES.find((x) => x.id === br)!, n = new Map<string, number>();
        let other = 0;
        for (const r of states) {
          const b = r.majorityFamily === br ? largestBranch(r, br) : null;
          const k = !b ? '' : b.tied ? 'tied' : b.id;
          if (k) n.set(k, (n.get(k) || 0) + 1); else other++;
        }
        // the swatch for overlapping branches shows the pair most states have
        const pairs = new Map<string, number>();
        for (const r of states) { const tied = r.majorityFamily === br ? largestBranch(r, br)?.tied : undefined; if (tied) pairs.set(tied.join(' '), (pairs.get(tied.join(' ')) || 0) + 1); }
        const pair = [...pairs].sort((a, b) => b[1] - a[1])[0]?.[0].split(' ') as [string, string] | undefined;
        keys = <>
          {fam.members.slice(1).filter((m) => n.has(m)).sort((a, b) => n.get(b)! - n.get(a)!)
            .map((m) => <KeyRow key={m} lead={<Sw bg={landTint(P, traditionColor(m))} cls="sw-land" />} label={L(DB.religion.traditionById.get(m))} n={n.get(m)} pick={pick(`br:${m}`, n.get(m))} />)}
          {n.has(fam.members[0]!) ? <KeyRow lead={<Sw bg={landTint(P, P.family[br]!)} cls="sw-land sw-dots" />} label={t('map.rl.branchNone', { name: L(fam) })} n={n.get(fam.members[0]!)} pick={pick(`br:${fam.members[0]}`, n.get(fam.members[0]!))} /> : null}
          {pair ? <KeyRow lead={<Sw bg={landTint(P, traditionColor(pair[0]))} stripe={landTint(P, traditionColor(pair[1]))} cls="sw-land sw-stripes" />} label={t('map.rl.branchTied')} n={n.get('tied')} pick={pick('br:tied', n.get('tied'))} /> : null}
          <KeyRow lead={<Sw bg={P.landMuted} cls="sw-land" />} label={t('map.rl.branchOff', { name: L(fam) })} n={other} pick={pick('br:off', other)} />
        </>;
      }
      key = <>
        <Chips label={t('map.rl.view')}>{views}</Chips>
        <Keys>{keys}</Keys>
      </>;
    } else if (f.religionMode === 'share') {
      const counts = Array.from({ length: SHARE_BREAKS.length + 1 }, () => 0);
      const byCount = f.religionMeasure === 'count', fol = byCount ? followers(DB, sid) : [];
      for (const c of DB.countries.values()) { const v = c.religion ? shareOf(c.religion, sid) : null; if (v !== null) counts[shareClass(v)]!++; }
      key = (
        <>
          <label className="lc-field">
            <span className="lc-label">{t('map.rl.trad')}</span>
            <select className="lc-select" data-act="trad" value={sid} onChange={(e) => atlas.setFilter('religionTradition', e.target.value)}>
              {RELIGION_FAMILIES.map((fam) => (fam.members.length > 1
                // a family with branches: its total, then each branch
                ? <optgroup key={fam.id} label={L(fam)}>
                  <option value={fam.id}>{t('map.rl.famAll', { name: L(fam) })}</option>
                  {SHARE_OPTIONS.filter((o) => o.branch && o.family === fam.id).map((o) => <option key={o.id} value={o.id}>{L(DB.religion.traditionById.get(o.id))}</option>)}
                </optgroup>
                : <option key={fam.id} value={fam.id}>{L(fam)}</option>))}
              <optgroup label={t('map.rl.communities')}>
                {SHARE_OPTIONS.filter((o) => o.community).map((o) => <option key={o.id} value={o.id}>{L(DB.religion.traditionById.get(o.id))}</option>)}
              </optgroup>
            </select>
          </label>
          <Chips label={t('map.rl.measure')}>
            {(['pct', 'count'] as const).map((id) => (
              <Chip key={id} act="set" k="religionMeasure" val={id} pressed={(f.religionMeasure ?? 'pct') === id} label={t('map.rl.' + id)} onClick={() => atlas.setFilter('religionMeasure', id)} />
            ))}
          </Chips>
          {byCount
            ? <><FollowersKey max={fol[0]?.n ?? 1} color={shareColor(P, sid)} label={t('map.rl.countKey', { name: shareName(DB, sid, L) })} />
              <Note text={t('map.rl.countNote', { name: shareName(DB, sid, L) })} /></>
            : <ClassKey fills={counts.map((_, i) => shareFill(P, shareColor(P, sid), i))} bounds={[0, ...SHARE_BREAKS, 100]} counts={counts} label={shareName(DB, sid, L)} pick={(i) => pick(`c:${i}`, counts[i])} />}
        </>
      );
      if (community) {
        const n = Object.values(DB.religion.countries).filter((r) => r.community[sid]).length;
        const upTo = Object.values(DB.religion.countries).some((r) => r.community[sid]?.upTo);
        rows = <>
          <KeyRow lead={<Sw bg={P.landMuted} cls="sw-land" />} label={t('map.rl.noFigure')} />
          {upTo ? <KeyRow lead={<Sw bg={shareFill(P, shareColor(P, sid), 3)} cls="sw-land sw-overhatch" />} label={t('map.rl.upTo')} /> : null}
          <li className="lc-note">{t('map.rl.figuresIn', { n })}</li>
        </>;
      }
    } else if (f.religionMode === 'sect') {
      key = <>
        <DivRamp lo={t('map.rl.allSunni')} mid={t('map.rl.even')} hi={t('map.rl.allShia')} label={t('map.rl.sectLabel')} P={P} />
        <MoreNote text={t('map.rl.sectNote')} more={t('map.rl.sectMore')} />
        {/* the view frames its states on entry: the way back to the whole world, and to the frame again */}
        <p className="lc-frame">
          <button type="button" className="lc-link" data-act="frameSect" onClick={() => frameSect(DB)}>{t('map.rl.frameSect', { n: sectStates(DB).length })}</button>
          <button type="button" className="lc-link" data-act="frameWorld" onClick={() => emit('flyto', { home: true })}>{t('map.rl.frameWorld')}</button>
        </p>
      </>;
      rows = <>
        <KeyRow lead={<Sw bg="" cls="sw-hatch sw-nodata sw-hatch-quiet" />} label={t('map.rl.sectNone')} />
        <KeyRow lead={<Sw bg={P.landMuted} cls="sw-land" />} label={t('map.rl.sectOther')} />
      </>;
    } else if (f.religionMode === 'second') {
      // which religion comes second, and how large it is: the religions by the states where each is second (each at its
      // strongest step), then the three steps of strength in a neutral ink
      const n = new Map<string, number>(), counts = Array.from({ length: SECOND_BREAKS.length + 1 }, () => 0);
      let none = 0;
      for (const c of DB.countries.values()) {
        if (!c.religion) continue;
        const s2 = secondReligion(c.religion);
        if (!s2) { none++; continue; }
        n.set(s2.id, (n.get(s2.id) || 0) + 1);
        counts[secondClass(s2.share)]!++;
      }
      key = <>
        <Keys>{RELIGION_FAMILIES.filter((x) => n.has(x.id)).sort((a, b) => n.get(b.id)! - n.get(a.id)!)
          .map((x) => <KeyRow key={x.id} lead={<Sw bg={secondFill(P, P.family[x.id]!, SECOND_BREAKS.length)} cls="sw-land" />} label={L(x)} n={n.get(x.id)} pick={pick(`fam:${x.id}`, n.get(x.id))} />)}</Keys>
        <p className="lc-label">{t('map.rl.secondShare')}</p>
        <ClassKey fills={counts.map((_, i) => secondFill(P, P.fg2, i))} bounds={[0, ...SECOND_BREAKS, 100]} counts={counts} label={t('map.rl.secondShare')} pick={(i) => pick(`c:${i}`, counts[i])} />
        <Note text={t('map.rl.secondNote')} />
      </>;
      rows = none ? <KeyRow lead={<Sw bg={P.landMuted} cls="sw-land" />} label={t('map.rl.secondNone')} n={none} pick={pick('none', none)} /> : null;
    } else if (f.religionMode === 'communities') {
      // the eight together: each its colour and the states with a figure for it, then every figure, largest first
      const figs = communityFigures(DB), n = new Map<string, number>();
      for (const x of figs) n.set(x.id, (n.get(x.id) || 0) + 1);
      const cname = (id: string) => L(DB.religion.traditionById.get(id)) || id;
      const share = (x: (typeof figs)[number]) => { const k = DB.countries.get(x.iso)!.religion!.community[x.id]!; return x.upTo ? `\u2066≤${fmt.pct(k.hi, k.hi < 10 ? 1 : 0)}\u2069` : k.lo === k.hi ? fmt.pct(k.hi, k.hi < 10 ? 1 : 0) : fmtPctRange(k.lo, k.hi, lang); };
      key = <>
        <p className="lc-label">{t('map.rl.communitiesKey')}</p>
        <Keys>{COMMUNITY_IDS.filter((id) => n.has(id)).map((id) => (
          <KeyRow key={id} lead={<Sw bg={communityColor(P, id)} cls="sw-dot" />} label={cname(id)} n={n.get(id)} pick={pick(`cm:${id}`, n.get(id))} />
        ))}</Keys>
        <ol className="bd-changes lc-top lc-cm">{figs.map((x) => (
          <li key={`${x.id}-${x.iso}`}><button type="button" className="bd-change iv-row" data-country={x.iso} data-community={x.id} onClick={() => atlas.select('country', x.iso, { fly: true })}>
            <span><i className="sw sw-dot" style={{ background: communityColor(P, x.id) }} />{cname(x.id)} · {Lk(DB.countries.get(x.iso), 'name')}</span><span className="num lc-top-v">{share(x)}</span>
          </button></li>
        ))}</ol>
        <Note text={t('map.rl.communitiesNote')} />
      </>;
    } else if (f.religionMode === 'disagree') {
      // the widest range a state's shares span, in classes of points; then the states with one figure for each
      const counts = Array.from({ length: SPREAD_BREAKS.length + 1 }, () => 0);
      let none = 0;
      for (const c of DB.countries.values()) {
        if (!c.religion) continue;
        const s = religionSpread(c.religion)[0];
        if (s) counts[spreadClass(s.w)]!++; else none++;
      }
      key = <>
        <p className="lc-label">{t('map.rl.spreadLabel')}</p>
        <ClassKey fills={counts.map((_, i) => spreadFill(P, i))} bounds={[0, ...SPREAD_BREAKS]} counts={counts} label={t('map.rl.spreadLabel')} pick={(i) => pick(`c:${i}`, counts[i])} unit={t('map.rl.pts')} />
        <span className="ramp-ends lc-class-ends"><span>{t('map.rl.spreadLo')}</span><span>{t('map.rl.spreadHi')}</span></span>
      </>;
      rows = <KeyRow lead={<Sw bg={P.landMuted} cls="sw-land" />} label={t('map.rl.spreadNone')} n={none} pick={pick('none', none)} />;
    } else if (f.religionMode === 'change') {
      // one religion's change in share between Pew's two years: the religion (its family), then the classes each way
      const fam = familyOfShare(sid), span = DB.religion.change, counts = Array.from({ length: CHANGE_BREAKS.length * 2 + 1 }, () => 0);
      for (const c of DB.countries.values()) { const ch = c.religion ? religionChange(c.religion, fam) : null; if (ch) counts[changeClass(ch.d) + CHANGE_BREAKS.length]!++; }
      const bounds = [...CHANGE_BREAKS].reverse().map((b) => -b).concat(CHANGE_BREAKS);
      // the religion's followers in the world in both years, as Pew counts them
      const world = span?.world?.[fam];
      key = <>
        <label className="lc-field">
          <span className="lc-label">{t('map.rl.changeOf')}</span>
          <select className="lc-select" data-act="changeFam" value={fam} onChange={(e) => atlas.setFilter('religionTradition', e.target.value)}>
            {RELIGION_FAMILIES.map((x) => <option key={x.id} value={x.id}>{L(x)}</option>)}
          </select>
        </label>
        <p className="lc-label">{t('map.rl.changeKey', { y0: span?.from ?? '', y1: span?.to ?? '' })}</p>
        <DivClassKey fills={counts.map((_, i) => changeFill(P, i - CHANGE_BREAKS.length))} ticks={bounds.map((b) => fmtSigned(b, lang))} counts={counts}
          ends={[t('map.rl.fell'), t('map.rl.grew')]} label={t('map.rl.changeKey', { y0: span?.from ?? '', y1: span?.to ?? '' })}
          pick={(i) => pick(`c:${i - CHANGE_BREAKS.length}`, counts[i])} />
        {world ? <p className="lc-world-chg" data-fam={fam}>{t('map.rl.changeWorld', {
          a: fmtCompact(world[0], lang, 2), b: fmtCompact(world[1], lang, 2), y0: span!.from, y1: span!.to,
          d: `\u2066${world[1] >= world[0] ? '+' : '\u2212'}${fmt.pct(Math.abs(Math.round(((world[1] - world[0]) / world[0]) * 100)))}\u2069`,
        })}</p> : null}
        <MoreNote text={t('map.rl.changeNote')} more={L(span?.note)} />
      </>;
    } else {
      const counts = Array.from({ length: DIVERSITY_BREAKS.length + 1 }, () => 0);
      for (const c of DB.countries.values()) if (c.religion) counts[diversityClass(c.religion.diversity)]!++;
      key = <>
        <p className="lc-label">{t('map.rl.divLabel')}</p>
        <ClassKey fills={counts.map((_, i) => diversityFill(P, i))} bounds={[0, ...DIVERSITY_BREAKS, 100]} counts={counts} label={t('map.rl.divLabel')} pick={(i) => pick(`c:${i}`, counts[i])} />
        <span className="ramp-ends lc-class-ends"><span>{t('map.rl.uniform')}</span><span>{t('map.rl.diverse')}</span></span>
      </>;
    }
    const hatched = f.religionMode === 'share' && SHARE_OPTIONS.some((o) => o.branch && o.id === sid) ? 'map.rl.noSplit' : 'map.rl.noData';
    return (
      <>
        <WorldMix DB={DB} S={S} P={P} />
        <Sec k="map.lc.colorBy"><Chips label={t('map.lc.colorBy')}>{modes}</Chips></Sec>
        <Sec>
          {key}
          {picked && pickedN ? <PickNote n={pickedN} onClear={() => atlas.setFilter('religionPick', '')} /> : null}
          <Keys>
            {rows}
            {f.religionMode === 'sect' || community ? null : <KeyRow lead={<Sw bg="" cls="sw-hatch sw-nodata" />} label={t(hatched)} />}
            <KeyRow lead={<Sw bg="" cls="sw-dotted" />} label={t('map.rl.contested')} />
          </Keys>
        </Sec>
        {f.religionMode === 'share' ? (f.religionMeasure === 'count'
          ? <TopStates k="map.rl.topCount" rows={followers(DB, sid).slice(0, 10).map((x) => ({ iso: x.iso, text: fmt.compact(x.n) }))} note={t('map.rl.topCountNote')} />
          : <TopStates k="map.rl.top" rows={shareTop(DB, sid, fmt, lang)} note={t('map.rl.topNote')} />) : null}
        {f.religionMode === 'change' ? <ChangeTop DB={DB} fam={familyOfShare(sid)} /> : null}
        {f.religionMode === 'disagree' ? <TopStates k="map.rl.spreadTop" note={t('map.rl.spreadNote')}
          rows={[...DB.countries.values()].flatMap((c) => { const s = c.religion && religionSpread(c.religion)[0]; return s ? [{ iso: c.iso3, s }] : []; })
            .sort((a, b) => b.s.w - a.s.w).slice(0, 10)
            .map(({ iso, s }) => ({ iso, text: fmtPctRange(s.lo, s.hi, lang), sub: L(RELIGION_FAMILIES.find((x) => x.id === s.id)) || L(DB.religion.traditionById.get(s.id)) }))} /> : null}
        {f.religionMode === 'diversity' ? <TopStates k="map.rl.divTop" note={t('map.rl.divNote')}
          rows={[...DB.countries.values()].flatMap((c) => (c.religion ? [{ iso: c.iso3, d: c.religion.diversity }] : [])).sort((a, b) => b.d - a.d).slice(0, 10)
            .map(({ iso, d }) => ({ iso, text: fmt.pct(d * 100) }))} /> : null}
        <ReligiousConflicts DB={DB} S={S} />
        <p className="lc-table">
          <button type="button" className="lc-link" data-act="relTable" onClick={() => atlas.openView('religion')}>
            <Icon name="list" size={15} /><span>{t('map.rl.table')}</span>
          </button>
        </p>
        <About notes={[L(DB.religion.coverageNote)]} />
      </>
    );
  },

  ethnic({ DB, S, T: { t, pick: L, pickKey: Lk } }) {
    const f = S.filters.ethnicFamily, src = S.filters.ethnicSource;
    // the source of the extents: the atlas's own indicative ones, or the GeoEPR trial
    const source = (
      <Sec k="ep.source"><Chips label={t('ep.source')}>
        {(['atlas', 'geoepr'] as const).map((id) => (
          <Chip key={id} act="set" k="ethnicSource" val={id} pressed={src === id} label={t(`ep.src.${id}`)} onClick={() => atlas.setFilter('ethnicSource', id)} />
        ))}
      </Chips></Sec>
    );
    if (src === 'geoepr') return <>{source}<GeoEprCard /></>;
    const n = new Map<string, number>();
    for (const g of DB.ethnic.groups.values()) { const k = ethnicClass(g.family); n.set(k, (n.get(k) || 0) + 1); }
    const items = [<Chip key="" act="set" k="ethnicFamily" val="" pressed={!f} label={t('map.all')} n={DB.ethnic.groups.size} onClick={() => atlas.setFilter('ethnicFamily', null)} />]
      .concat(ETHNIC_CLASSES.filter((c) => n.has(c.id)).map((c) => (
        <Chip key={c.id} act="set" k="ethnicFamily" val={c.id} pressed={f === c.id || (!!f && c.members.includes(f))} label={L(c)} n={n.get(c.id)}
          lead={<Sw bg={catVar(c.slot)} />} onClick={() => atlas.setFilter('ethnicFamily', c.id)} />
      )));
    const meta = DB.ethnic.meta && typeof DB.ethnic.meta === 'object' ? DB.ethnic.meta : null;
    return (
      <>
        {source}
        <Sec k="map.et.family"><Chips label={t('map.et.family')}>{items}</Chips></Sec>
        <Caveat text={Lk(meta, 'warning')} />
      </>
    );
  },

  disputed({ DB, S, T: { t, pick: L, pickKey: Lk, fmt, lang } }) {
    // a point of view: the areas coloured by how that state (or the UN, the World Bank) shows them on its map
    const F = DB.raw.disputedPov, pov = S.filters.disputePov;
    const povs = F ? F.povs.map((p) => ({ code: p.code, name: povName(DB, p.code, lang), body: !p.iso3 }))
      .sort((a, b) => Number(a.body) - Number(b.body) || a.name.localeCompare(b.name, lang)) : [];
    const who = pov ? povName(DB, pov, lang) : '';
    const shown = visibleDisputed(DB, S), cls = (c: PovClass | null) => shown.filter((d) => povClass(DB, d, pov ?? '') === c).length;
    const POV_VAR: Record<PovClass, string> = { own: 'var(--accent)', other: 'var(--cat-1)', holder: 'var(--fg-3)', separate: 'var(--cat-7)' };
    const view = F ? (
      <Sec k="map.dp.view" label={t('map.dp.view')}>
        <label className="lc-field">
          <span className="lc-label">{t('map.dp.viewAs')}</span>
          <select className="lc-select" data-act="pov" value={pov ?? ''} onChange={(e) => atlas.setFilter('disputePov', e.target.value || null)}>
            <option value="">{t('map.dp.viewHeld')}</option>
            {povs.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
        </label>
        {pov ? <>
          <Keys>
            {POV_CLASSES.map((c) => <KeyRow key={c} lead={<span className="sw sw-hatch-c" style={{ color: POV_VAR[c] }} aria-hidden="true" />} label={t('map.dp.pov.' + c, { who })} n={cls(c)} />)}
            {cls(null) ? <KeyRow lead={<span className="sw sw-hatch-c" style={{ color: 'var(--fg-3)', opacity: 0.5 }} aria-hidden="true" />} label={t('map.dp.pov.none')} n={cls(null)} /> : null}
          </Keys>
          <Note text={t('map.dp.povNote', { d: fmt.date(F.source.retrieved) })} />
        </> : null}
      </Sec>
    ) : null;
    // the states of dispute, each a chip that shows or hides its areas, in its colour
    const states = (Object.keys(DISPUTE_STATUS) as DisputeStatus[]).map((st) => ({ st, n: DB.disputed.filter((d) => statusOf(d) === st).length })).filter((x) => x.n);
    const tone = (st: DisputeStatus) => { const v = DISPUTE_STATUS[st].tone; return v ? sevVar(v) : 'var(--fg-3)'; };
    // a selected state: the areas it holds and those it claims without holding them, as the map outlines them
    const iso = S.selection?.kind === 'country' ? S.selection.id : null, c = iso ? DB.countries.get(iso) : undefined;
    return (
      <>
        {view}
        {pov ? null : <Sec k="map.dp.status" label={t('map.dp.status')}>
          <Chips label={t('map.dp.status')}>{states.map(({ st, n }) => (
            <Chip key={st} act="toggle" k="disputeStatus" val={st} pressed={S.filters.disputeStatus.has(st)} label={L(DISPUTE_STATUS[st])} n={n}
              lead={<span className="sw sw-hatch-c" style={{ color: tone(st) }} aria-hidden="true" />} onClick={() => atlas.toggleInSet('disputeStatus', st)} />
          ))}</Chips>
          <Keys><KeyRow lead={<Sw bg="" cls="sw-hatch sw-round" />} label={t('map.dp.point')} /></Keys>
        </Sec>}
        {c ? (
          <Sec k="map.dp.of" label={Lk(c, 'name')}>
            <Keys>
              <KeyRow lead={<LineGlyph color="var(--sel)" />} label={t('map.dp.held')} n={c.disputed.length} />
              <KeyRow lead={<LineGlyph color="var(--sel)" dash="4 3" />} label={t('map.dp.claimed')} n={c.claims.length} />
            </Keys>
          </Sec>
        ) : <Note text={t('map.dp.pick')} />}
        <About notes={[t('map.dp.note', { n: fmt.num(DB.disputed.length) }), DB.raw.disputedRec?.asOf ? t('map.dp.rec', { d: fmt.date(DB.raw.disputedRec.asOf) }) : '']} />
      </>
    );
  },

  nuclear({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }) {
    const m = S.filters.nuclearMode;
    const modes = (['military', 'civil', 'zones', 'treaties'] as const).map((id) => (
      <Chip key={id} act="set" k="nuclearMode" val={id} pressed={m === id} label={t('map.nc.' + id)} onClick={() => setNuclearMode(id)} />
    ));
    const all = [...DB.countries.values()];
    let key: ReactNode, note: string, hint = '', heads: ReactNode = null, undated = 0;
    if (m === 'military') {
      key = <Keys>{(Object.keys(NUCLEAR_STATUS) as (keyof typeof NUCLEAR_STATUS)[]).map((id) => (
        <KeyRow key={id} lead={<Sw bg={nuclearFill(P, id)} cls={`sw-land${'unconfirmed' in NUCLEAR_STATUS[id] ? ' sw-overhatch' : ''}`} />} label={L(NUCLEAR_STATUS[id])}
          n={all.filter((c) => c.nuclear.weapons === id).length} />
      ))}</Keys>;
      const W = DB.nuclear.warheads, total = Object.values(W.values).reduce((a, b) => a + b, 0), max = Math.max(1, ...Object.values(W.values));
      // the arsenals, largest first, each with a circle scaled as on the map (at a third of its size)
      heads = (
        <Sec k="map.nc.heads" label={t('map.nc.heads', { y: W.year })}>
          <Keys>{Object.entries(W.values).sort((a, b) => b[1] - a[1]).map(([iso, n]) => (
            <KeyRow key={iso} lead={<span className="nc-head" aria-hidden="true"><span style={{ width: 2 * Math.max(1.5, warheadRadius(n, max) / 3), height: 2 * Math.max(1.5, warheadRadius(n, max) / 3) }} /></span>}
              label={Lk(DB.countries.get(iso), 'name') || iso} n={n} />
          ))}</Keys>
          <p className="lc-note">{t('map.nc.headsKey')}</p>
        </Sec>
      );
      hint = t('map.nc.hatch');
      note = [t('map.nc.warheads', { n: fmt.num(total), y: W.year }), L(DB.nuclear.note)].join(' ');
      // with the timeline on: FAS's year instead, the states then armed and their stockpiles on one scale for all years
      const H = W.history, yr = armsByYear(DB, S) ? stockpilesIn(DB, S.year) : null;
      if (H && yr) {
        // the card's circles no larger than today's largest there (a third of WARHEAD_R)
        const peak = stockpilePeak(DB), kr = (n: number) => 2 * Math.max(1.5, (historyRadius(n, peak) * WARHEAD_R) / HISTORY_R / 3);
        key = <Keys><KeyRow lead={<Sw bg={nuclearFill(P, 'non-npt')} cls="sw-land" />} label={t('map.nc.armedYear', { y: yr.year })} n={yr.values.length} /></Keys>;
        heads = (
          <Sec k="map.nc.heads" label={t('map.nc.stockYear', { y: yr.year })}>
            <Keys>{yr.values.map(([iso, n]) => (
              <KeyRow key={iso} lead={<span className="nc-head" aria-hidden="true"><span style={{ width: kr(n), height: kr(n) }} /></span>}
                label={Lk(DB.countries.get(iso), 'name') || iso} n={n} />
            ))}</Keys>
            <p className="lc-note">{[yr.world ? t('map.nc.worldYear', { n: fmt.num(yr.world), y: yr.year }) : '', t('map.nc.headsKeyTl')].filter(Boolean).join(' ')}</p>
          </Sec>
        );
        hint = '';
        note = [`${H.title} — ${H.authors}, ${H.publisher}${H.via ? ` (${t('map.nc.via', { v: H.via })})` : ''}.`, L(H.metric) + '.', L(H.note), H.sources.join(' · ')].join(' ');
      }
    } else if (m === 'civil') {
      key = <Keys>{(Object.keys(NUCLEAR_CIVIL) as (keyof typeof NUCLEAR_CIVIL)[]).map((id) => (
        <KeyRow key={id} lead={<Sw bg={nuclearCivilFill(P, id)} cls={`sw-land${id === 'phased-out' ? ' sw-overhatch' : ''}`} />} label={L(NUCLEAR_CIVIL[id])}
          n={all.filter((c) => c.nuclear.civil === id).length} />
      ))}</Keys>;
      const plants = DB.nuclear.plants;
      // with the timeline on: the states that ran reactors that year and the plants then in service
      if (S.yearFilter) {
        const shown = visibleNuclear(DB, S);
        key = <Keys>
          <KeyRow lead={<Sw bg={nuclearCivilFill(P, 'operating')} cls="sw-land" />} label={t('map.nc.ranYear', { y: S.year })} n={new Set(shown.map((x) => x.p.iso3)).size} />
          <KeyRow lead={<PlantDot color={plantColor(P, 'operating')} r={3.5} />} label={t('map.nc.plantsYear', { y: S.year })} n={shown.length} />
        </Keys>;
      }
      key = <>{key}<Keys>{(S.yearFilter ? [] : Object.keys(NUCLEAR_UNIT) as (keyof typeof NUCLEAR_UNIT)[]).map((id) => (
        <KeyRow key={id} lead={<PlantDot color={plantColor(P, id)} r={3.5} ring={id === 'building' || id === 'shutdown'} />} label={t('map.nc.plant', { s: L(NUCLEAR_UNIT[id]) })}
          n={plants.filter((p) => p.status === id).length} />
      ))}
        <KeyRow lead={<span className="sizes" aria-hidden="true"><PlantDot color="var(--fg-2)" r={POWER_R[0]} /><PlantDot color="var(--fg-2)" r={POWER_R[4]} /></span>} label={t('map.nc.size')} />
        <KeyRow lead={<Picto id="atom" color={plantColor(P, 'operating')} size={15} />} label={t('map.nc.picto')} />
      </Keys></>;
      undated = plants.reduce((a, p) => a + p.units.filter((u) => u.status !== 'building' && u.from == null).length, 0);
      note = t('map.nc.civilNote', { d: fmt.date(DB.nuclear.plantSource.base.date) });
    } else if (m === 'treaties' && DB.nuclear.treaties) {
      // the treaty chosen, its statuses with how many states hold each, and (CTBT) the Annex 2 states still out
      const T = DB.nuclear.treaties, tr = S.filters.nuclearTreaty, vals = Object.values(T[tr]);
      const pick = (['npt', 'ctbt', 'tpnw'] as const).map((id) => (
        <Chip key={id} act="set" k="nuclearTreaty" val={id} pressed={tr === id} label={L(NUCLEAR_TREATIES[id].short)} onClick={() => atlas.setFilter('nuclearTreaty', id)} />
      ));
      key = <>
        <Chips label={t('map.nc.treaty')}>{pick}</Chips>
        <Keys>{Object.keys(TREATY_STATUS[tr]).map((st) => (
          <KeyRow key={st} lead={<Sw bg={treatyFill(P, tr, st)} cls={`sw-land${TREATY_STATUS[tr][st]!.hatch ? ' sw-overhatch' : ''}`} />} label={L(TREATY_STATUS[tr][st])}
            n={vals.filter((v) => v[0] === st).length} />
        ))}
          {tr === 'tpnw' ? <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.nc.none')} /> : null}
        </Keys>
      </>;
      hint = [t('map.nc.opened', { name: L(NUCLEAR_TREATIES[tr]), y: NUCLEAR_TREATIES[tr].year }), tr === 'ctbt' ? t('map.nc.annex2') : ''].filter(Boolean).join(' ');
      note = [L(T.note), T.sources.join(' · ')].filter(Boolean).join(' ');
    } else {
      key = <Keys>{DB.nuclear.zones.map((z) => (
        <KeyRow key={z.id} lead={<Sw bg={nuclearZoneFill(P, z.id)} cls="sw-land" />} label={`${L(z)} · ${L(z.treaty)} (${z.year})`} n={z.members.length} />
      ))}</Keys>;
      note = L(DB.nuclear.zonesNote);
    }
    return (
      <>
        <Sec k="map.lc.colorBy"><Chips label={t('map.lc.colorBy')}>{modes}</Chips></Sec>
        <Sec>{key}</Sec>
        {heads}
        {(m === 'military' || m === 'civil') && !S.yearFilter && DB.nuclear.sites?.length ? <NuclearSitesKey DB={DB} S={S} P={P} /> : null}
        <Sec k="pw.show"><Chips label={t('pw.show')}><ConflictsChip DB={DB} S={S} /></Chips></Sec>
        <Note text={hint} />
        {m === 'civil' ? <TimelineNote S={S} undated={undated} caveat={t('map.nc.tl.caveat')} />
          : m === 'military' && DB.nuclear.warheads.history ? <TimelineNote S={S} undated={0} from={DB.nuclear.warheads.history.from} keys="map.nc.tla" caveat={armsCaveat(DB, S, t)} />
            : S.yearFilter ? <Note text={t('map.nc.noYear', { y: m === 'military' ? DB.nuclear.warheads.year : new Date().getFullYear() })} /> : null}
        <About notes={[note]} />
      </>
    );
  },

  borders({ S, P, T: { t, lang } }) {
    const B = getBorders();
    const y = S.filters.bordersYear;
    if (!B) return <Note text={t('bd.loading')} />;
    const units = unitsAt(B, y);
    // ruling powers present this year: their own territory first, then their dependencies
    const by = new Map<string, { n: number; sample: (typeof units)[number] }>();
    let other = 0, otherDep = 0, otherSample: (typeof units)[number] | undefined, otherDepSample: (typeof units)[number] | undefined;
    for (const u of units) {
      const key = String(u.ruler);
      if (B.meta.rulers[key]) {
        const e = by.get(key) ?? { n: 0, sample: u };
        e.n++;
        if (u.gw === u.ruler) e.sample = u;
        by.set(key, e);
      } else if (u.status === 'independent') { other++; otherSample ??= u; } else { otherDep++; otherDepSample ??= u; }
    }
    const rows = [...by].sort((a, b) => b[1].n - a[1].n).map(([key, e]) => {
      const home = units.find((u) => u.gw === Number(key) && u.status === 'independent') ?? e.sample;
      const [ar, en] = B.meta.rulers[key]!;
      return <KeyRow key={key} lead={<Sw bg={borderFill(P, B, home)} cls="sw-land" />} label={lang === 'ar' ? ar : en} n={e.n} />;
    });
    if (otherSample) rows.push(<KeyRow key="other" lead={<Sw bg={borderFill(P, B, otherSample)} cls="sw-land" />} label={t('bd.lg.other')} n={other} />);
    if (otherDepSample) rows.push(<KeyRow key="otherDep" lead={<Sw bg={borderFill(P, B, otherDepSample)} cls="sw-land" />} label={t('bd.lg.otherDep')} n={otherDep} />);
    const changes = B.changes.get(y) ?? [];
    // the atlas's year and the borders' year part only where one of the two has no data
    const apart = !S.yearFilter || S.year === y ? '' : S.year > y ? t('bd.lg.after', { last: y, y: S.year }) : t('bd.lg.before', { first: SHARED_FIRST, b: y, y: S.year });
    return (
      <>
        <Sec k="bd.lg.year" label={t('bd.lg.year', { y })}><Keys>{rows}</Keys></Sec>
        {apart ? <p className="lc-note lc-picked" role="status" data-k="bd-apart">{apart}</p> : null}
        <Note text={t('bd.lg.shade')} />
        <Sec k="bd.lg.changes" label={t('bd.lg.changes', { y })}>
          {changes.length
            ? <ul className="bd-changes">{changes.slice(0, 12).map((c, i) => (
              <li key={`${c.unit.id}:${c.kind}:${i}`}><button type="button" className="bd-change" onClick={() => atlas.select('border', c.unit.id, { fly: true })}>
                <span className="bd-date num">{c.date.slice(5).split('-').reverse().join('/')}</span>{' '}{changeLine(B, c, lang, t)}
              </button></li>
            ))}{changes.length > 12 ? <li className="bd-more">{t('bd.more', { n: changes.length - 12 })}</li> : null}</ul>
            : <p className="lc-note">{t('bd.lg.none')}</p>}
        </Sec>
        <About notes={[t('bd.lg.note')]} />
      </>
    );
  },

  pipelines: (c) => <PipelinesCard {...c} />,
  industry: (c) => <PowerCard {...c} />,
  defense: (c) => <DefenseCard {...c} />,
  arms: (c) => <ArmsCard {...c} />,
  territory: (c) => <TerritoryCard {...c} />,
  milsites: (c) => <MilsitesCard {...c} />,
  ports: (c) => <PortsCard {...c} />,
  blocs: (c) => <BlocsCard {...c} />,
  displacement: (c) => <DisplacementCard {...c} />,
  violence: (c) => <ViolenceCard {...c} />,

  powers({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }) {
    const f = S.filters;
    const modes = (['network', 'align'] as const).map((m) => (
      <Chip key={m} act="set" k="powersMode" val={m} pressed={f.powersMode === m} label={t('map.pw.m.' + m)} onClick={() => atlas.setFilter('powersMode', m)} />
    ));
    // military spending is a lens of its own now: its place among the views opens that lens
    modes.push(
      <button key="spend" className="chip" type="button" data-act="lens" data-key="lens" data-val="defense" onClick={() => atlas.set({ lens: 'defense', view: null })}>
        <Icon name="shield" size={13} /><span>{t('map.pw.m.spend')}</span><Icon name="chevron" size={11} />
      </button>,
    );
    const networkBtn = (
      <div className="lc-actions">
        <button className="btn" type="button" data-act="network" onClick={() => atlas.openView('network')}><Icon name="network" size={16} /><span>{t('map.pw.network')}</span></button>
      </div>
    );
    if (f.powersMode === 'align') {
      const al = alignment(DB), n = new Map<string, number>();
      for (const a of al.values()) n.set(a.cls, (n.get(a.cls) || 0) + 1);
      const names = (isos: string[]) => isos.map((iso) => Lk(DB.countries.get(iso), 'name') || iso).join(t('map.sep'));
      const partners = (lead: string[]) => [...new Set(lead.flatMap((iso) => al.get(iso)?.treaties ?? []))].filter((iso) => !lead.includes(iso));
      return (
        <>
          <Sec label={t('map.pw.mode')}><Chips label={t('map.pw.mode')}>{modes}</Chips></Sec>
          <Sec k="map.pw.m.align">
            <Keys>
              {ALIGN_CLASSES.map((c) => { const [bg, stripe] = alignFill(P, c); return <KeyRow key={c} lead={<Sw bg={bg} stripe={stripe ?? undefined} cls={stripe ? 'sw-land sw-stripes' : 'sw-land'} />} label={t('map.al.' + c)} n={n.get(c) || 0} />; })}
              <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.al.noneKey')} />
            </Keys>
            <MoreNote text={t('map.al.method')} more={t('map.al.methodMore', { us: names(partners(['USA'])), rc: names(partners(['RUS', 'CHN'])) })} />
            {S.yearFilter ? <Note text={t('map.al.today')} /> : null}
          </Sec>
          {networkBtn}
        </>
      );
    }
    // with the timeline on: the blocs founded by its year, and the picked ones only if they were
    const [blocA, blocB] = shownBlocs(DB, S), bloc = blocA?.id ?? null, cmp = blocB?.id ?? null;
    const offered = blocsBy(DB, S), later = Math.max(0, DB.relations.blocs.length - offered.length);
    const onBloc = (val: string) => {
      const s = atlas.get();
      if (s.selection?.kind === 'bloc') atlas.select(s.selection.id === val ? null : 'bloc', val);
      else atlas.setFilter('bloc', s.filters.bloc === val ? null : val);
      // the bloc compared goes with the one it was compared to
      const now = atlas.get(), a = activeBloc(now);
      if (now.filters.bloc2 && (!a || a === now.filters.bloc2)) atlas.setFilter('bloc2', null);
    };
    const blocs = offered.map((b) => <Chip key={b.id} act="bloc" val={b.id} pressed={bloc === b.id} label={L(b)} n={b.members.length} onClick={() => onBloc(b.id)} />);
    const mine = new Set(blocA?.members);
    const others = offered.filter((b) => b.id !== bloc).map((b) => (
      <Chip key={b.id} act="bloc2" val={b.id} pressed={cmp === b.id} label={L(b)} n={b.members.filter((iso) => mine.has(iso)).length}
        onClick={() => atlas.setFilter('bloc2', atlas.get().filters.bloc2 === b.id ? null : b.id)} />
    ));
    const byType = new Map<string, number>(), byKind = new Map<string, number>();
    const inTime = tiesInTime(DB, S);
    for (const e of inTime) { byType.set(e.type, (byType.get(e.type) || 0) + 1); byKind.set(e.kind, (byKind.get(e.kind) || 0) + 1); }
    const types = DB.relations.edgeTypes.map((ty) => (
      <Chip key={ty.id} act="toggle" k="relTypes" val={ty.id} pressed={f.relTypes.has(ty.id)} label={L(bi(ty))} n={byType.get(ty.id) || 0}
        lead={<LineGlyph color={edgeVar(ty.id)} width={2.4} />} onClick={() => atlas.toggleInSet('relTypes', ty.id)} />
    ));
    // the weakest tie drawn: every tie, or the stronger ones only (the number of ties at each step beside it)
    const weights = REL_WEIGHTS.map((w) => (
      <Chip key={w} act="set" k="relWeight" val={String(w)} pressed={(f.relWeight ?? 2) === w} label={w === 2 ? t('map.pw.wAll') : w === 5 ? '5' : `\u2066${w}+\u2069`}
        n={inTime.filter((e) => Number(e.weight ?? 2) >= w).length} onClick={() => atlas.setFilter('relWeight', w)} />
    ));
    const kinds = (['treaty', 'assessed'] as const).map((k) => (
      <Chip key={k} act="toggle" k="relKinds" val={k} pressed={f.relKinds.has(k)} label={t('map.pw.' + k)} n={byKind.get(k) || 0}
        lead={<LineGlyph color="var(--fg-2)" dash={k === 'assessed' ? '4 3' : ''} />} onClick={() => atlas.toggleInSet('relKinds', k)} />
    ));
    return (
      <>
        <Sec label={t('map.pw.mode')}><Chips label={t('map.pw.mode')}>{modes}</Chips></Sec>
        {/* the timeline: the ties of today that had begun by its year; those with no start date are left out */}
        <Sec><TimelineNote S={S} undated={0} from={firstTieYear(DB)} keys="map.pw.tl"
          caveat={[undatedTies(DB, S) ? t('map.pw.tl.undated', { n: fmt.num(undatedTies(DB, S)) }) : '', t('map.pw.tl.caveat')].filter(Boolean).join(' ')} /></Sec>
        <Sec k="map.pw.bloc">
          <Chips label={t('map.pw.bloc')}>{blocs}</Chips>
          {later ? <p className="lc-note">{t('map.pw.tl.later', { n: fmt.num(later), y: S.year })}</p> : null}
          {bloc ? <BlocTies DB={DB} S={S} P={P} id={bloc} id2={cmp} /> : null}
          {bloc && S.yearFilter ? <p className="lc-note">{t('map.pw.tl.members')}</p> : null}
        </Sec>
        {/* a bloc picked: the others, each with the members it shares with it, to compare one with it */}
        {bloc ? <Sec k="map.pw.compare">
          <Chips label={t('map.pw.compare')}>{others}</Chips>
          <p className="lc-note">{t('map.pw.compareNote', { name: L(DB.relations.blocById.get(bloc)) })}</p>
        </Sec> : null}
        <Sec k="map.pw.weight">
          <Chips label={t('map.pw.weight')}>{weights}</Chips>
          {/* with a bloc picked, its own line above says what the map draws */}
          {bloc ? null : <p className="lc-shown" role="status">{t('map.pw.shown', { n: fmt.num(drawnTies(DB, S).edges.length), all: fmt.num((S.yearFilter ? DB.relations.allEdges : DB.relations.edges).length) })}</p>}
        </Sec>
        <Sec k="map.pw.types"><Chips label={t('map.pw.types')}>{types}</Chips></Sec>
        <Hubs DB={DB} S={S} />
        <Sec k="map.pw.kinds">
          <Chips label={t('map.pw.kinds')}>{kinds}</Chips>
          <Keys>
            <KeyRow lead={<LineGlyph color="var(--fg-2)" dash="1.2 3" width={2} round />} label={t('map.pw.contested')} />
            <KeyRow lead={<span className="weights" aria-hidden="true"><LineGlyph color="var(--fg-2)" width={0.9} /><LineGlyph color="var(--fg-2)" width={3} /></span>} label={t('map.pw.width')} />
            <KeyRow lead={<ArrowGlyph color="var(--fg-2)" />} label={t('map.pw.arrow')} />
          </Keys>
        </Sec>
        <Note text={t('map.pw.hint')} />
        {networkBtn}
      </>
    );
  },

  resources({ DB, S, P, T: { t, pick: L } }) {
    const cls = S.filters.resourceClass;
    const n = new Map<string, number>();
    for (const s of DB.resources.sites) { const k = DB.resources.classOf[s.type] ?? ''; n.set(k, (n.get(k) || 0) + 1); }
    const items = [<Chip key="" act="set" k="resourceClass" val="" pressed={!cls} label={t('map.all')} n={DB.resources.sites.length} onClick={() => atlas.setFilter('resourceClass', null)} />]
      .concat(RESOURCE_CLASSES.map((c) => (
        <Chip key={c.id} act="set" k="resourceClass" val={c.id} pressed={cls === c.id} label={L(c)} n={n.get(c.id) || 0}
          lead={<Glyph shape={RES_SHAPE[c.id] ?? 'disc'} color={resClassVar(c.id)} />} onClick={() => atlas.setFilter('resourceClass', c.id)} />
      )));
    // one key row per pictogram group shown under the class filter, in a fixed order
    const counts = new Map<string, number>();
    for (const s of DB.resources.sites) {
      const sp = SITE_PICTO[s.type];
      if (sp && (!cls || DB.resources.classOf[s.type] === cls)) counts.set(sp.group, (counts.get(sp.group) || 0) + 1);
    }
    const rows = PICTO_GROUPS.filter((g) => counts.has(g.id)).map((g) => {
      const sp = Object.values(SITE_PICTO).find((x) => x.group === g.id)!;
      const color = sp.fuel === 'oil' ? 'var(--cat-4)' : sp.fuel === 'gas' ? 'var(--cat-1)' : sp.color!;
      return <KeyRow key={g.id} lead={<Picto id={sp.picto} color={color} size={17} />} label={L(g.label)} n={counts.get(g.id)} />;
    });
    const icons = rows.length ? <><ul className="lc-keys lc-picto">{rows}</ul><Note text={t('map.rs.groups')} /></> : null;
    return (
      <>
        <Sec k="map.rs.class"><Chips label={t('map.rs.class')}>{items}</Chips></Sec>
        {icons ? <Sec>{icons}</Sec> : null}
        <Sec k="map.rs.ramp"><Ramp lo={t('map.rs.low')} hi={t('map.rs.first')} label={t('map.rs.ramp')} P={P} /></Sec>
        <About notes={[L(DB.resources.coverageNote)]} />
      </>
    );
  },

  chokepoints(c) {
    const { DB, P, T: { t, pick: L } } = c;
    const n = new Map<unknown, number>();
    for (const p of DB.chokepoints) n.set(p.status, (n.get(p.status) || 0) + 1);
    const rows = Object.entries(CHOKE_STATUS).map(([id, s]) => (
      <KeyRow key={id} lead={<><Glyph shape="choke" color={`var(--${s.tone})`} /><span className={`st-ic tone-${s.tone}`}><Icon name={STATUS_ICON[s.tone] ?? 'alert'} size={13} /></span></>}
        label={L(s)} n={n.get(id) || 0} />
    ));
    return (
      <>
        <Sec k="map.ck.status"><Keys>{rows}</Keys></Sec>
        <Sec>
          <Keys>
            <KeyRow lead={<span className="sizes" aria-hidden="true"><Glyph shape="choke" color="var(--fg-3)" size={10} /><Glyph shape="choke" color="var(--fg-3)" size={18} /></span>} label={t('map.ck.size')} />
            <KeyRow lead={<Glyph shape="choke" color="var(--fg-3)" size={9} />} label={t('map.ck.na')} />
            <KeyRow lead={<Sw bg={seqFill(P, CHOKE_T)} cls="sw-land" />} label={t('map.ck.border')} />
          </Keys>
        </Sec>
        <ChokeTransits {...c} />
        <About notes={[L(DB.chokeNote)]} />
      </>
    );
  },

  history({ DB, S, P, T: { t, pick: L, fmt } }) {
    const [a, b] = decadeWindow(S);
    const evs = windowEvents(DB, S);
    const per = new Map<string, number>();
    for (const e of evs) for (const iso of e.countries || []) per.set(iso, (per.get(iso) || 0) + 1);
    const max = Math.max(1, ...per.values());
    return (
      <>
        <Sec><p className="lc-stat"><span>{t('map.hs.window', { a, b })}</span><span>{t('map.hs.count', { n: fmt.num(evs.length) })}</span></p></Sec>
        <Sec k="map.hs.ramp">
          <Ramp lo="1" hi={fmt.num(max)} label={t('map.hs.ramp')} P={P} />
          <Keys><KeyRow lead={<Glyph shape="pin" color="var(--fg-2)" />} label={t('map.hs.event')} /></Keys>
        </Sec>
        <Note text={t('map.hs.hint')} />
        <About notes={[L(DB.timeline.boundaryLimitation)]} />
      </>
    );
  },
};

/** The pipelines card: a component of its own, since it loads the data on first use. */
function PipelinesCard({ DB, S, P, T: { t, pick: L, fmt, lang } }: Ctx) {
  const { E, failed } = useEnergy();
  if (!E) return <Note text={failed ? t('pp.failed') : t('pp.loading')} />;
  const f = S.filters;
  const shown = visiblePipes(E, S), lng = visibleLng(E, S), fields = visibleFields(E, S);
  const allFields = visibleFields(E, { ...S, filters: { ...f, pipeFields: true } });
  const fieldsOf = (fuel: string) => fields.filter((x) => x.fuel === fuel).length;
  // counts under the other filter, so each chip says what turning it on would add
  const sourced = (p: (typeof E.pipes)[number]) => (!f.pipeStrategic || E.noteOf.has(p.system)) && inYear(S, p.year);
  const byStatus = E.pipes.filter((p) => !isHalted(p) && f.pipeFuels.has(p.fuel) && sourced(p));
  const byFuel = E.pipes.filter((p) => (isHalted(p) ? f.pipeHalted : f.pipeStatus === 'all' || p.status === f.pipeStatus) && sourced(p));
  const halted = E.pipes.filter((p) => isHalted(p) && f.pipeFuels.has(p.fuel) && sourced(p));
  const undated = E.pipes.filter((p) => !p.year && f.pipeFuels.has(p.fuel)).length + (f.pipeFields ? E.fields.filter((x) => !x.start).length : 0);
  const fuels = FUELS.map((id) => (
    <Chip key={id} act="toggle" k="pipeFuels" val={id} pressed={f.pipeFuels.has(id)} label={L(FUEL_LABEL[id])} n={byFuel.filter((p) => p.fuel === id).length}
      lead={<TubeGlyph color={fuelVar(id)} />} onClick={() => atlas.toggleInSet('pipeFuels', id)} />
  ));
  const statuses = (['all', ...PIPE_STATUS] as const).map((id) => (
    <Chip key={id} act="set" k="pipeStatus" val={id} pressed={f.pipeStatus === id} label={id === 'all' ? t('pp.all') : L(STATUS_LABEL[id])}
      n={id === 'all' ? byStatus.length : byStatus.filter((p) => p.status === id).length}
      lead={id === 'all' ? undefined : <LineGlyph color="var(--fg-2)" width={2} dash={id === 'construction' ? PIPE_DASH.join(' ') : ''} />}
      onClick={() => atlas.setFilter('pipeStatus', id)} />
  ));
  const km = shown.reduce((a, p) => a + (p.km ?? 0), 0);
  const haltedVar = 'color-mix(in srgb, var(--cat-1) 35%, var(--fg-3))';
  const weights = [4, 3, 2, 1, 0].map((cls) => (
    <KeyRow key={cls} lead={<LineGlyph color="var(--fg-2)" width={PIPE_W[cls]! * 1.3} round />} label={t('pp.w' + cls)} n={shown.filter((p) => capacityClass(p.boe) === cls).length} />
  ));
  // one row per sourced system, opening its largest segment (a halted one turns its layer on)
  const notes = E.meta.notes.map((n) => {
    const segs = n.pipelines.flatMap((name) => E.bySystem.get(name) ?? []);
    const top = segs.reduce<(typeof segs)[number] | undefined>((a, b) => (!a || (b.km ?? 0) > (a.km ?? 0) ? b : a), undefined);
    if (!top) return null;
    return (
      <li key={n.pipelines[0]}><button type="button" className="bd-change pp-note" onClick={() => {
        atlas.set({ lens: 'pipelines' });
        if (isHalted(top) && !atlas.get().filters.pipeHalted) atlas.setFilter('pipeHalted', true);
        atlas.select('pipeline', top.id, { fly: true });
      }}>
        <svg className="glyph line" width="18" height="10" viewBox="0 0 18 10" aria-hidden="true">
          <line x1="2" y1="5" x2="16" y2="5" style={{ stroke: fuelVar(top.fuel), strokeWidth: 3, strokeLinecap: 'round', strokeDasharray: isHalted(top) ? '0.1 4.5' : undefined }} />
        </svg>
        <span>{systemName(E, top.system, lang)}</span>
      </button></li>
    );
  });
  return (
    <>
      <Sec k="pp.fuel"><Chips label={t('pp.fuel')}>{fuels}</Chips></Sec>
      <Sec k="pp.status"><Chips label={t('pp.status')}>{statuses}</Chips></Sec>
      <Sec k="pp.show">
        <Chips label={t('pp.show')}>
          <Chip act="layer" k="pipeLng" pressed={f.pipeLng} label={t('pp.lng')} n={lng.length || undefined} lead={<Glyph shape="triangle" color={lngColor(P)} size={12} />}
            onClick={() => atlas.setFilter('pipeLng', !f.pipeLng)} />
          <Chip act="layer" k="pipeFields" pressed={f.pipeFields} label={t('pp.fields')} n={allFields.length || undefined}
            lead={<Picto id="barrel" color="var(--cat-4)" size={14} />} onClick={() => atlas.setFilter('pipeFields', !f.pipeFields)} />
          <Chip act="layer" k="pipeHalted" pressed={f.pipeHalted} label={t('pp.halted')} n={halted.length}
            lead={<LineGlyph color={haltedVar} width={2.4} dash={PIPE_DOTS.join(' ')} round />} onClick={() => atlas.setFilter('pipeHalted', !f.pipeHalted)} />
          <Chip act="layer" k="pipeStrategic" pressed={f.pipeStrategic} label={t('pp.strategic')} n={E.meta.notes.length}
            onClick={() => atlas.setFilter('pipeStrategic', !f.pipeStrategic)} />
          <ConflictsChip DB={DB} S={S} />
        </Chips>
      </Sec>
      <Sec k="pp.weight">
        <Keys>{weights}</Keys>
        <Keys>
          <KeyRow lead={<LineGlyph color="var(--fg-2)" width={2} dash={PIPE_DASH.join(' ')} />} label={t('pp.dashed')} />
          {f.pipeHalted ? <KeyRow lead={<LineGlyph color={haltedVar} width={2.4} dash={PIPE_DOTS.join(' ')} round />} label={t('pp.dotted')} n={shown.filter(isHalted).length} /> : null}
          <KeyRow lead={<TubeGlyph color="var(--cat-4)" glow />} label={t('pp.cased')} />
          <KeyRow lead={<TubeGlyph color="var(--cat-1)" />} label={t('pp.tube')} />
          {fields.length ? <>
            <KeyRow lead={<FieldDot colors={['var(--cat-4)']} />} label={t('pp.fieldOil')} n={fieldsOf('oil')} />
            <KeyRow lead={<FieldDot colors={['var(--cat-1)']} />} label={t('pp.fieldGas')} n={fieldsOf('gas')} />
            <KeyRow lead={<FieldDot colors={['var(--cat-4)', 'var(--cat-1)']} />} label={t('pp.fieldBoth')} n={fieldsOf('oilgas')} />
            <KeyRow lead={<span className="sizes" aria-hidden="true"><FieldDot colors={['var(--fg-3)']} r={2} /><FieldDot colors={['var(--fg-3)']} r={5} /></span>} label={t('pp.fieldSize')} />
            <KeyRow lead={<span className="sizes" aria-hidden="true"><Picto id="barrel" color="var(--cat-4)" size={15} /><Picto id="flame" color="var(--cat-1)" size={15} /></span>} label={t('pp.fieldPicto')} />
          </> : null}
          {f.pipeLng && f.pipeFuels.has('gas') ? <>
            <KeyRow lead={<Glyph shape="triangle" color={lngColor(P)} />} label={t('pp.lngExport')} n={lng.filter((x) => x.type === 'export' && x.status === 'operating').length} />
            <KeyRow lead={<Glyph shape="square" color={lngColor(P)} />} label={t('pp.lngImport')} n={lng.filter((x) => x.type === 'import' && x.status === 'operating').length} />
            <KeyRow lead={<Glyph shape="dashed" color={lngColor(P)} />} label={t('pp.lngBuilding')} n={lng.filter((x) => x.status === 'construction').length} />
          </> : null}
        </Keys>
        <p className="lc-note">{t('pp.total', { n: fmt.num(shown.length), km: fmt.num(Math.round(km / 1000) * 1000) })}</p>
      </Sec>
      <Sec k="pp.notes"><ul className="bd-changes">{notes}</ul></Sec>
      <TimelineNote S={S} undated={undated} caveat={t('pp.tl.caveat')} />
      <About notes={[t('pp.note'), fields.length > 0 && t('pp.fieldsNote'), f.pipeHalted && t('pp.haltedNote')]} />
    </>
  );
}

/**
 * The timeline in an infrastructure lens: off, a button that plays the build-out from 1950; on, the year the map shows,
 * what has no known year, and what the data cannot show of the past.
 */
/** The military timeline's caveat: what the circles count, and that years after the series show its last year. */
function armsCaveat(DB: DB, S: LegendState, t: (k: string, v?: Record<string, string | number>) => string) {
  const H = DB.nuclear.warheads.history;
  if (!H) return '';
  const last = H.from + H.world.length - 1;
  return [t('map.nc.tl.arms'), S.year > last ? t('map.nc.tl.last', { y: last }) : ''].filter(Boolean).join(' ');
}

/**
 * The timeline's play chip while it is off, and while on, the year shown with its caveats. `keys` is the prefix of the
 * play, playTip and on strings: `map.tl` for what was built by a year, others for a timeline that counts something else.
 */
function TimelineNote({ S, undated, caveat, from = 1950, keys = 'map.tl' }: { S: LegendState; undated: number; caveat: string; from?: number; keys?: string }) {
  const { t, fmt } = useT();
  if (!S.yearFilter) {
    return (
      <div className="chips">
        <button type="button" className="chip tl-play" data-tip={esc(t(`${keys}.playTip`, { y: from }))} onClick={() => atlas.set({ yearFilter: true, year: from, playing: true })}>
          <Icon name="play" size={13} />{t(`${keys}.play`, { y: from })}
        </button>
      </div>
    );
  }
  return <Note text={[t(`${keys}.on`, { y: S.year }), undated ? t('map.tl.undated', { n: fmt.num(undated) }) : '', caveat].filter(Boolean).join(' ')} />;
}

/** The Power & industry card: plant types, status, the mothballed layer, and the size key. */
function PowerCard(c: Ctx) {
  const { S, T: { t } } = c;
  const mode = S.filters.industryMode;
  const modes = (['power', 'industry'] as const).map((id) => (
    <Chip key={id} act="set" k="industryMode" val={id} pressed={mode === id} label={t('in.' + id)}
      lead={<Icon name={id === 'power' ? 'bolt' : 'factory'} size={14} />} onClick={() => atlas.setFilter('industryMode', id)} />
  ));
  return (
    <>
      <Sec k="in.mode"><Chips label={t('in.mode')}>{modes}</Chips></Sec>
      {mode === 'power' ? <PowerPlants {...c} /> : <IndustrySites {...c} />}
    </>
  );
}

/** Mines and heavy industry: layer chips, status, the mothballed layer and the size note. */
function IndustrySites({ DB, S, T: { t, pick: L, fmt } }: Ctx) {
  const { X, failed } = useIndustry();
  if (!X) return <Note text={failed ? t('in.failed') : t('in.loading')} />;
  const f = S.filters;
  const shown = visibleFacilities(X, S);
  const dated = X.sites.filter((x) => inYear(S, x.y));
  const active = dated.filter((x) => x.st !== 'mothballed');
  const byLayer = active.filter((x) => f.powerStatus === 'all' || x.st === f.powerStatus);
  const byStatus = active.filter((x) => f.industryLayers.has(x.l));
  const halted = dated.filter((x) => x.st === 'mothballed' && f.industryLayers.has(x.l));
  const undated = X.sites.filter((x) => !x.y && f.industryLayers.has(x.l)).length;
  const layers = INDUSTRY_LAYERS.map((id) => (
    <Chip key={id} act="toggle" k="industryLayers" val={id} pressed={f.industryLayers.has(id)} label={L(LAYER_LABEL[id])} n={byLayer.filter((x) => x.l === id).length}
      lead={<Picto id={LAYER[id].picto} color={layerVar(id)} size={15} />} onClick={() => atlas.toggleInSet('industryLayers', id)} />
  ));
  const statuses = (['all', 'operating', 'construction'] as const).map((id) => (
    <Chip key={id} act="set" k="powerStatus" val={id} pressed={f.powerStatus === id} label={id === 'all' ? t('pw.all') : L(INDUSTRY_STATUS_LABEL[id])}
      n={id === 'all' ? byStatus.length : byStatus.filter((x) => x.st === id).length}
      lead={id === 'all' ? undefined : <PlantDot color="var(--fg-2)" r={3.5} ring={id === 'construction'} />}
      onClick={() => atlas.setFilter('powerStatus', id)} />
  ));
  return (
    <>
      <Sec k="in.layers"><Chips label={t('in.layers')}>{layers}</Chips></Sec>
      <Sec k="pw.status"><Chips label={t('pw.status')}>{statuses}</Chips></Sec>
      <Sec k="pw.show">
        <Chips label={t('pw.show')}>
          <Chip act="layer" k="powerHalted" pressed={f.powerHalted} label={t('in.halted')} n={halted.length}
            lead={<PlantDot color="var(--fg-3)" r={3.5} />} onClick={() => atlas.setFilter('powerHalted', !f.powerHalted)} />
          <ConflictsChip DB={DB} S={S} />
        </Chips>
      </Sec>
      <Sec k="pw.size">
        <Keys>
          <KeyRow lead={<span className="sizes" aria-hidden="true"><PlantDot color="var(--fg-2)" r={POWER_R[0]} /><PlantDot color="var(--fg-2)" r={POWER_R[4]} /></span>} label={t('in.size')} />
          <KeyRow lead={<PlantDot color="var(--fg-2)" r={3.5} ring />} label={t('pw.ring')} />
          <KeyRow lead={<span className="sizes" aria-hidden="true"><Picto id="beam" color={layerVar('st')} size={15} /><Picto id="silo" color={layerVar('ce')} size={15} /></span>} label={t('in.picto')} />
        </Keys>
        <p className="lc-note">{t('in.total', { n: fmt.num(shown.length) })}</p>
      </Sec>
      <TimelineNote S={S} undated={undated} caveat={t('in.tl.caveat')} />
      <About notes={[t('in.note'), t('in.colorNote')]} />
    </>
  );
}

/** Power plants: type chips, status, the mothballed layer, and the size key. */
function PowerPlants({ DB, S, P, T: { t, pick: L, fmt } }: Ctx) {
  const { W, failed } = usePower();
  useIndustry();
  if (!W) return <Note text={failed ? t('pw.failed') : t('pw.loading')} />;
  const f = S.filters;
  const shown = visiblePlants(W, S);
  // counts under the other filter (and the timeline's year), so each chip says what turning it on would add
  const dated = W.plants.filter((p) => inYear(S, p.start, p.end));
  const status = (p: (typeof dated)[number]) => (p.status === 'retired' ? 'operating' : p.status);
  const active = dated.filter((p) => p.status !== 'mothballed');
  const byStatus = active.filter((p) => f.powerTypes.has(p.type));
  const byType = active.filter((p) => f.powerStatus === 'all' || status(p) === f.powerStatus);
  const halted = dated.filter((p) => p.status === 'mothballed' && f.powerTypes.has(p.type));
  const types = POWER_TYPES.map((id) => (
    <Chip key={id} act="toggle" k="powerTypes" val={id} pressed={f.powerTypes.has(id)} label={L(POWER_LABEL[id])} n={byType.filter((p) => p.type === id).length}
      lead={<Picto id={POWER_PICTO[id]} color={powerVar(id)} size={15} />} onClick={() => atlas.toggleInSet('powerTypes', id)} />
  ));
  const statuses = (['all', 'operating', 'construction'] as const).map((id) => (
    <Chip key={id} act="set" k="powerStatus" val={id} pressed={f.powerStatus === id} label={id === 'all' ? t('pw.all') : L(POWER_STATUS_LABEL[id])}
      n={id === 'all' ? byStatus.length : byStatus.filter((p) => status(p) === id).length}
      lead={id === 'all' ? undefined : <PlantDot color="var(--fg-2)" r={3.5} ring={id === 'construction'} />}
      onClick={() => atlas.setFilter('powerStatus', id)} />
  ));
  const undated = W.plants.filter((p) => !p.start && p.status !== 'retired' && f.powerTypes.has(p.type)).length;
  const sizes = [4, 3, 2, 1, 0].map((cls) => (
    <KeyRow key={cls} lead={<PlantDot color="var(--fg-2)" r={POWER_R[cls]} />} label={t('pw.s' + cls)} n={shown.filter((p) => powerClass(p.mw) === cls).length} />
  ));
  const gw = shown.reduce((a, p) => a + (p.status === 'operating' ? p.mw : 0), 0) / 1000;
  const steel = powerHalted(P, 'coal');
  const sm = f.powerSummary;
  const summary = (['total', 'renew', 'coal', 'con', 'off'] as const).map((id) => (
    <Chip key={id} act="set" k="powerSummary" val={id} pressed={sm === id} label={t('pw.sum.' + id)} onClick={() => atlas.setFilter('powerSummary', id)} />
  ));
  return (
    <>
      <Sec k="pw.sum">
        <Chips label={t('pw.sum')}>{summary}</Chips>
        {sm !== 'off' ? <Ramp lo={SUMMARY_ENDS[sm][0]} hi={SUMMARY_ENDS[sm][1]} label={t('pw.sum.unit.' + sm)} P={P} /> : null}
        {sm !== 'off' ? <p className="lc-note">{t('pw.sum.unit.' + sm)}</p> : null}
      </Sec>
      <Sec k="pw.types"><Chips label={t('pw.types')}>{types}</Chips></Sec>
      <Sec k="pw.status"><Chips label={t('pw.status')}>{statuses}</Chips></Sec>
      <Sec k="pw.show">
        <Chips label={t('pw.show')}>
          <Chip act="layer" k="powerHalted" pressed={f.powerHalted} label={t('pw.halted')} n={halted.length}
            lead={<PlantDot color={steel} r={3.5} />} onClick={() => atlas.setFilter('powerHalted', !f.powerHalted)} />
          <ConflictsChip DB={DB} S={S} />
        </Chips>
      </Sec>
      <Sec k="pw.size">
        <Keys>{sizes}</Keys>
        <Keys>
          <KeyRow lead={<PlantDot color="var(--fg-2)" r={3.5} ring />} label={t('pw.ring')} />
          <KeyRow lead={<span className="sizes" aria-hidden="true"><Picto id="sun" color={powerVar('solar')} size={15} /><Picto id="atom" color={powerVar('nuclear')} size={15} /></span>} label={t('pw.picto')} />
        </Keys>
        <p className="lc-note">{t('pw.total', { n: fmt.num(shown.length), gw: fmt.num(Math.round(gw)) })}</p>
      </Sec>
      <TimelineNote S={S} undated={undated} caveat={t('pw.tl.caveat')} />
      <About notes={[t('pw.note'), sm !== 'off' && (S.yearFilter ? t('pw.sum.noteYear') : t('pw.sum.note')), t('pw.colorNote')]} />
    </>
  );
}

// ---- theme as the page shows it
// The swatches read resolved colours from pal(), so the card re-renders when <html data-theme> or the OS scheme
// changes, not on the store's theme key: the store changes first and the attribute follows a moment later.
const darkQuery = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);
function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const mq = darkQuery();
  mq?.addEventListener?.('change', cb);
  return () => { mo.disconnect(); mq?.removeEventListener?.('change', cb); };
}
const themeSnapshot = () => `${document.documentElement.dataset.theme ?? 'system'}|${darkQuery()?.matches ? 'dark' : 'light'}`;

// ---- lens card
/**
 * The ports of the World Port Index: the source's harbor size classes with their counts (each a switch), a choice of
 * cargo facility that narrows the map to the ports the source says have it, the ports listed under a selected state,
 * and what the index is not: a measure of traffic or trade, or a complete answer on every port.
 */
function PortsCard(c: Ctx) {
  const view = c.S.filters.portView, t = c.T.t;
  return <>
    <Sec k="map.shp.view">
      <Chips label={t('map.shp.view')}>
        {(['index', 'traffic', 'containers'] as const).map((v) => (
          <Chip key={v} act="set" k="portView" val={v} pressed={view === v} label={t('map.shp.v.' + v)} lead={<Icon name={v === 'index' ? 'anchor' : v === 'traffic' ? 'route' : 'container'} size={14} />} onClick={() => atlas.setFilter('portView', v)} />
        ))}
      </Chips>
    </Sec>
    {view === 'traffic' ? <TrafficCard {...c} /> : view === 'containers' ? <ContainersCard {...c} /> : <IndexCard {...c} />}
  </>;
}

/** Ship traffic by IMF PortWatch: the caveat first (estimates from ship signals, not official statistics), the ship
 *  category, the size key, the busiest ports, and the source's required credit. */
function TrafficCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = useTraffic();
  if (!M) {
    return failed
      ? <div data-k="tr-state" data-state="failed"><Note text={t('map.shp.failed')} /><button type="button" className="btn ghost" data-act="tr-retry" onClick={fetchTraffic}>{t('map.pt.retry')}</button></div>
      : <div data-k="tr-state" data-state="loading"><Note text={t('map.shp.loading')} /></div>;
  }
  const ship = (PW_SHIPS as readonly string[]).includes(S.filters.portShip) ? S.filters.portShip as (typeof PW_SHIPS)[number] : 'total';
  const shown = visibleTraffic(M, ship), src = M.meta.source, top = shown.slice(0, 10), max = top[0] ? pwCalls(top[0], ship) : 1;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const inState = picked ? (M.byState.get(picked) ?? []).filter((p) => pwCalls(p, ship) > 0) : [];
  const sel = S.selection?.kind === 'pwport' ? S.selection.id : null;
  return (
    <div data-k="tr-state" data-state="ready" data-retrieved={M.meta.retrieved}>
      <Caveat text={t('map.shp.scope', { period: src.period })} />
      <Sec k="map.shp.ships">
        <Chips label={t('map.shp.ships')}>
          {PW_SHIPS.map((s) => (
            <Chip key={s} act="set" k="portShip" val={s} pressed={ship === s} label={L(PW_SHIP_LABEL[s])} n={M.ports.filter((p) => p.calls[s] > 0).length} lead={<Sw bg={shipColor(P, s)} cls="sw-dot" />} onClick={() => atlas.setFilter('portShip', s)} />
          ))}
        </Chips>
      </Sec>
      <Sec k="map.shp.size">
        <Keys>
          {PW_BREAKS.map((b, i) => (
            <KeyRow key={b} lead={<PortGlyph color={shipColor(P, ship)} r={TRAFFIC_R[i]!} mark={trafficMark(i)} />}
              label={i === PW_BREAKS.length - 1 ? t('map.shp.band.top', { a: fmt.num(b) }) : t('map.shp.band', { a: fmt.num(b), b: fmt.num(PW_BREAKS[i + 1]! - 1) })}
              n={shown.filter((p) => pwClass(pwCalls(p, ship)) === i).length} />
          ))}
        </Keys>
      </Sec>
      <Note text={t('map.shp.symbol')} />
      <p className="lc-note" data-k="tr-count">{t('map.shp.count', { n: fmt.num(shown.length), all: fmt.num(M.ports.length) })}</p>
      {top.length ? <Sec k="map.shp.top">
        <ol className="lc-hubs" data-k="tr-top">{top.map((p) => (
          <li key={p.id}>
            <button type="button" className="lc-hub" data-pwport={p.id} aria-pressed={sel === p.id} onClick={() => atlas.select(sel === p.id ? null : 'pwport', p.id)}>
              <span className="lc-hub-n"><span dir="ltr">{p.name}</span>{' · '}{DB.countries.has(p.iso3) ? Lk(DB.countries.get(p.iso3), 'name') : p.land}</span>
              <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(pwCalls(p, ship) / max) * 100}%` }}><i style={{ flexGrow: 1, background: trafficColor(P, pwClass(pwCalls(p, ship)), ship) }} /></span></span>
              <span className="num lc-hub-v">{fmt.num(pwCalls(p, ship))}</span>
            </button>
          </li>
        ))}</ol>
        <Note text={t('map.shp.topNote')} />
      </Sec> : null}
      {picked ? <p className="lc-note lc-picked" role="status" data-k="tr-in">{t(inState.length ? 'map.shp.in' : 'map.shp.in0', { n: fmt.num(inState.length), v: fmt.num(inState.reduce((a, p) => a + pwCalls(p, ship), 0)), name: Lk(DB.countries.get(picked), 'name') || picked })}</p> : null}
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="tr-today">{t('map.shp.today', { period: src.period })}</p> : null}
      <About notes={[t('map.shp.what'), t('map.shp.calls', { period: src.period }), t('map.shp.state'), t('map.shp.match', { a: fmt.num(M.meta.counts.matchedByLocode), b: fmt.num(M.meta.counts.matchedByPosition), c: fmt.num(M.meta.counts.unmatched) }), t('map.pt.names'), t('map.shp.update')]} />
      <p className="lc-note" data-k="tr-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.termsUrl} target="_blank" rel="noreferrer">{t('map.shp.licence')}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}

/**
 * Container traffic by state (World Bank, from UNCTAD): what the figure is first (a state's ports together, never one
 * port; transshipment counted twice), the classes with their counts, the largest states, the year each figure is for,
 * and the licence.
 */
function ContainersCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = useContainers();
  if (!M) {
    return failed
      ? <div data-k="ct-state" data-state="failed"><Note text={t('map.ctn.failed')} /><button type="button" className="btn ghost" data-act="ct-retry" onClick={fetchContainers}>{t('map.pt.retry')}</button></div>
      : <div data-k="ct-state" data-state="loading"><Note text={t('map.ctn.loading')} /></div>;
  }
  const y = ctYear(S), n = M.meta.counts, src = M.meta.source;
  const ranked = ctRanked(M, y).filter((x) => DB.countries.has(x.s.iso3)), top = ranked.slice(0, HUBS_SHOWN), max = top[0]?.f.teu ?? 1;
  const counts = Array.from({ length: CT_BREAKS.length + 1 }, (_, i) => ranked.filter((x) => ctClass(x.f.teu) === i).length);
  const lab = (v: number) => fmt.compact(v);
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: lab(CT_BREAKS[0]) }) : i === CT_BREAKS.length ? t('map.ml.over', { v: lab(CT_BREAKS[i - 1]!) }) : t('map.ml.range', { a: lab(CT_BREAKS[i - 1]!), b: lab(CT_BREAKS[i]!) }));
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? ctFigure(M.byIso.get(picked), y) : null;
  const older = y == null ? ranked.filter((x) => x.f.year < n.lastYear).length : 0;
  return (
    <div data-k="ct-state" data-state="ready" data-retrieved={M.meta.retrieved}>
      <Caveat text={t('map.ctn.scope')} />
      <Sec k="map.ctn.key">
        <Keys>
          {counts.map((c, i) => <KeyRow key={i} lead={<Sw bg={containerFill(P, i)} cls="sw-land" />} label={range(i)} n={c} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.ctn.noneKey')} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="ct-year">
        {y == null ? t('map.ctn.latest', { n: fmt.num(ranked.length), y: n.lastYear, older: fmt.num(older) }) : y < n.firstYear || y > n.lastYear ? t('map.ctn.outside', { y, a: n.firstYear, b: n.lastYear }) : t('map.ctn.year', { n: fmt.num(ranked.length), y })}
      </p>
      {top.length ? <Sec k="map.ctn.top">
        <ol className="lc-hubs lc-hubs-wide" data-k="ct-top">{top.map(({ s, f }) => {
          const sel = picked === s.iso3;
          return (
            <li key={s.iso3}>
              <button type="button" className="lc-hub" data-country={s.iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', s.iso3)}>
                <span className="lc-hub-n">{Lk(DB.countries.get(s.iso3), 'name') || s.name}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(f.teu / max) * 100}%` }}><i style={{ flexGrow: 1, background: containerFill(P, ctClass(f.teu)) }} /></span></span>
                <span className="num lc-hub-v">{fmt.compact(f.teu)}{y == null && f.year !== n.lastYear ? ` (${f.year})` : ''}</span>
              </button>
            </li>
          );
        })}</ol>
        <Note text={t('map.ctn.topNote')} />
      </Sec> : null}
      {picked ? <p className="lc-note lc-picked" role="status" data-k="ct-in">{mine ? t('map.ctn.in', { name: Lk(DB.countries.get(picked), 'name') || picked, v: fmt.num(Math.round(mine.teu)), y: mine.year }) : t('map.ctn.in0', { name: Lk(DB.countries.get(picked), 'name') || picked })}</p> : null}
      <About notes={[t('map.ctn.what'), t('map.ctn.def'), t('map.ctn.limits'), t('map.ctn.gaps', { a: n.firstYear, b: n.lastYear }), t('map.ctn.update')]} />
      <p className="lc-note" data-k="ct-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}

/**
 * Forced displacement (UNHCR), in the count picked, for the timeline's year or the newest: what UNHCR counts and what it
 * does not first, the count (fled, hosted, internally displaced), the classes with their counts, the largest states, a
 * selected state's figure with its five largest routes, UNRWA's Palestine refugees apart, and the licence.
 */
/** The tone of a step away from the baseline: a fall is the warning, a rise is shown plainly (traffic moved there). */
const TR_TONE: Record<TrStep, string> = { farBelow: 'var(--critical)', below: 'var(--warn)', same: 'var(--fg-3)', above: 'var(--fg-2)', farAbove: 'var(--fg-2)' };

/**
 * The chokepoints' ship transits (PortWatch), under the status key: each chokepoint's ships a day over the newest week,
 * against its average over the baseline years, the largest fall first. Loads with the lens; a failure offers a retry.
 */
function ChokeTransits({ DB, S, T: { t, pick: L, fmt, lang } }: Ctx) {
  const { M, failed } = useTransits();
  if (!M) {
    return failed
      ? <div data-k="ck-tr" data-state="failed"><Note text={t('map.ck.trFailed')} /><button type="button" className="btn ghost" data-act="ck-tr-retry" onClick={fetchTransits}>{t('map.pt.retry')}</button></div>
      : <div data-k="ck-tr" data-state="loading"><Note text={t('map.ck.trLoading')} /></div>;
  }
  const rows = DB.chokepoints.flatMap((p) => { const x = M.byId.get(p.id), ch = trChange(x); return x && ch != null ? [{ p, x, ch }] : []; }).sort((a, b) => a.ch - b.ch);
  const max = Math.max(1, ...rows.map((r) => Math.max(r.x.week[0], r.x.base[0])));
  const picked = S.selection?.kind === 'choke' ? S.selection.id : null;
  const pct = (v: number) => fmtSigned(v * 100, lang, 0) + (lang === 'ar' ? '٪' : '%');
  const src = M.meta.source;
  return (
    <div data-k="ck-tr" data-state="ready" data-newest={M.meta.counts.newestDay}>
      <Sec k="map.ck.trHead">
        <p className="lc-note">{t('map.ck.trWeek', { d: fmt.date(M.meta.counts.newestDay), a: M.base[0], b: M.base[1] })}</p>
        <ol className="lc-hubs lc-hubs-wide" data-k="ck-tr-list">{rows.map(({ p, x, ch }) => {
          const sel = picked === p.id;
          return (
            <li key={p.id}>
              <button type="button" className="lc-hub" data-choke={p.id} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'choke', p.id)}
                data-tip={t('map.ck.trRow', { v: fmt.num(x.week[0], 1), base: fmt.num(x.base[0], 1) })}>
                <span className="lc-hub-n">{L(p)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(x.week[0] / max) * 100}%` }}><i style={{ flexGrow: 1, background: TR_TONE[trStep(ch)] }} /></span></span>
                <span className="num lc-hub-v">{pct(ch)}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec>
      <Note text={t('map.ck.trNote')} />
      <p className="lc-note"><a href={src.url} target="_blank" rel="noopener">{src.credit}</a></p>
    </div>
  );
}

function DisplacementCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = useDisplacement();
  if (!M) {
    return failed
      ? <div data-k="dp-state" data-state="failed"><Note text={t('map.dp.failed')} /><button type="button" className="btn ghost" data-act="dp-retry" onClick={fetchDisplacement}>{t('map.pt.retry')}</button></div>
      : <div data-k="dp-state" data-state="loading"><Note text={t('map.dp.loading')} /></div>;
  }
  const m = S.filters.dispMeasure as DispMeasure, y = dispYear(S), n = M.meta.counts, src = M.meta.source;
  const last = M.years[M.years.length - 1]!, yl = (yy: number) => dispYearLabel(M, yy, t);
  const outside = y != null && !M.years.includes(y);
  const ranked = outside ? [] : dispRanked(M, m, y).filter((x) => DB.countries.has(x.s.iso3)), top = ranked.slice(0, HUBS_SHOWN), max = top[0]?.f.v ?? 1;
  const counts = Array.from({ length: DISP_BREAKS.length + 1 }, (_, i) => ranked.filter((x) => dispClass(x.f.v) === i).length);
  const lab = (v: number) => fmt.compact(v);
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: lab(DISP_BREAKS[0]) }) : i === DISP_BREAKS.length ? t('map.ml.over', { v: lab(DISP_BREAKS[i - 1]!) }) : t('map.ml.range', { a: lab(DISP_BREAKS[i - 1]!), b: lab(DISP_BREAKS[i]!) }));
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || M.byIso.get(iso)?.name || iso;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked && !outside ? dispFigure(M, M.byIso.get(picked), m, y) : null;
  const routes = picked && m !== 'idps' && (y == null || y === M.routes.year) ? (m === 'fled' ? M.routes.out : M.routes.in)[picked] ?? [] : [];
  const u = picked ? unrwaFigure(M, picked, m, y) : null;
  return (
    <div data-k="dp-state" data-state="ready" data-retrieved={M.meta.retrieved}>
      <Caveat text={t('map.dp.scope')} />
      <Sec k="map.dp.measure">
        <Chips label={t('map.dp.measure')}>
          {DISP_MEASURES.map((x) => <Chip key={x} act="set" k="dispMeasure" val={x} pressed={m === x} label={t('map.dp.m.' + x)} onClick={() => atlas.setFilter('dispMeasure', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.dp.def.' + m)} />
      <Sec k="map.dp.key">
        <Keys>
          {counts.map((c, i) => <KeyRow key={i} lead={<Sw bg={dispFill(P, i)} cls="sw-land" />} label={range(i)} n={c} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.dp.noneKey')} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="dp-year">
        {outside ? t('map.dp.outside', { y: y!, a: M.years[0]!, b: yl(last) }) : t(y == null ? 'map.dp.latest' : 'map.dp.year', { n: fmt.num(ranked.length), y: yl(y ?? last) })}
      </p>
      {top.length ? <Sec k={'map.dp.top.' + m}>
        <ol className="lc-hubs lc-hubs-wide" data-k="dp-top">{top.map(({ s, f }) => {
          const sel = picked === s.iso3;
          return (
            <li key={s.iso3}>
              <button type="button" className="lc-hub" data-country={s.iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', s.iso3)}>
                <span className="lc-hub-n">{name(s.iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(f.v / max) * 100}%` }}><i style={{ flexGrow: 1, background: dispFill(P, dispClass(f.v)) }} /></span></span>
                <span className="num lc-hub-v">{fmt.compact(f.v)}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec> : null}
      {picked ? <div role="status" data-k="dp-in">
        <p className="lc-note lc-picked">{mine && mine.v > 0 ? t('map.dp.in.' + m, { name: name(picked), v: fmt.num(mine.v), y: yl(mine.year) }) : t('map.dp.in0.' + m, { name: name(picked), y: yl(y ?? last) })}</p>
        {routes.length && mine && mine.v > 0 ? <>
          <p className="lc-note">{t('map.dp.routesHead.' + m, { y: yl(M.routes.year) })}</p>
          <ol className="lc-src" data-k="dp-routes">{routes.map(([iso, v]) => <li key={iso}>{name(iso)}: <span className="num">{fmt.num(v)}</span></li>)}</ol>
        </> : null}
        {u ? <p className="lc-note">{t('map.dp.unrwaIn.' + m, { v: fmt.num(u.v), y: yl(u.year) })}</p> : null}
      </div> : null}
      <About notes={[t('map.dp.what'), t('map.dp.unrwa'), t('map.dp.limits'), t('map.dp.gaps', { a: n.firstYear, b: yl(last) }), M.midYear != null ? t('map.dp.midNote', { y: M.midYear }) : null, t('map.dp.update')]} />
      <p className="lc-note" data-k="dp-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}

/**
 * Organized violence (UCDP), for the timeline's year or the last final year: what UCDP counts first, the type of
 * violence, the classes with their counts and the circles' sizes, the world's sums for the year, the states with the
 * most deaths, a selected state's figures, then how the figures are made, and the source with its citations.
 */
function ViolenceCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed, C, cellsFailed } = useViolence();
  if (!M) {
    return failed
      ? <div data-k="vi-state" data-state="failed"><Note text={t('map.vi.failed')} /><button type="button" className="btn ghost" data-act="vi-retry" onClick={fetchViolenceAll}>{t('map.pt.retry')}</button></div>
      : <div data-k="vi-state" data-state="loading"><Note text={t('map.vi.loading')} /></div>;
  }
  const ty = S.filters.violType as ViolType, y = violYear(M, S), src = M.meta.source, n = M.meta.counts, prov = M.meta.provisional;
  const last = M.years[M.years.length - 1]!, yl = (yy: number) => violYearLabel(M, yy, t);
  const outside = !M.years.includes(y);
  const ranked = outside ? [] : violRanked(M, ty, y).filter((x) => DB.countries.has(x.iso3)), top = ranked.slice(0, HUBS_SHOWN);
  const max = top[0] ? deathsOf(top[0].f, ty) : 1;
  const counts = Array.from({ length: VIOL_BREAKS.length + 1 }, (_, i) => ranked.filter((x) => violClass(deathsOf(x.f, ty)) === i).length);
  const lab = (v: number) => fmt.num(v);
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: lab(VIOL_BREAKS[0]) }) : i === VIOL_BREAKS.length ? t('map.ml.over', { v: lab(VIOL_BREAKS[i - 1]!) }) : t('map.ml.range', { a: lab(VIOL_BREAKS[i - 1]!), b: lab(VIOL_BREAKS[i]!) }));
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked && !outside ? violFigure(M, picked, y) : null;
  const w = outside ? null : violWorld(M, y);
  const col = violPointColor(P);
  return (
    <div data-k="vi-state" data-state="ready" data-retrieved={M.meta.retrieved} data-year={y}>
      <Caveat text={t('map.vi.scope')} />
      <Sec k="map.vi.type">
        <Chips label={t('map.vi.type')}>
          {VIOL_TYPES.map((x) => <Chip key={x} act="set" k="violType" val={x} pressed={ty === x} label={t('map.vi.t.' + x)} onClick={() => atlas.setFilter('violType', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.vi.def.' + ty)} />
      <Sec k="map.vi.key">
        <Keys>
          {counts.map((c, i) => <KeyRow key={i} lead={<Sw bg={violFill(P, i)} cls="sw-land" />} label={range(i)} n={c} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.vi.noneKey')} />
          {C ? <KeyRow lead={<span className="sizes" aria-hidden="true"><PortGlyph color={col} r={VIOL_R[1]} mark="bubble" /><PortGlyph color={col} r={VIOL_R[VIOL_R.length - 1]!} mark="bubbleCore" /></span>} label={t('map.vi.size', { a: fmt.num(CELL_BREAKS[0]), b: fmt.num(CELL_BREAKS[CELL_BREAKS.length - 1]!) })} /> : null}
        </Keys>
      </Sec>
      {!C ? (cellsFailed
        ? <p className="lc-note" data-k="vi-cells" data-state="failed">{t('map.vi.cellsFailed')} <button type="button" className="btn ghost" data-act="vi-cells-retry" onClick={fetchViolenceAll}>{t('map.pt.retry')}</button></p>
        : <p className="lc-note" data-k="vi-cells" data-state="loading">{t('map.vi.cellsLoading')}</p>) : null}
      <p className="lc-note lc-picked" role="status" data-k="vi-year">
        {outside ? t('map.vi.outside', { y, a: M.years[0]!, b: yl(last) }) : t(S.yearFilter ? 'map.vi.year' : 'map.vi.latest', { n: fmt.num(ranked.length), y: yl(y) })}
      </p>
      {prov && y === prov.year ? <p className="lc-note lc-picked" data-k="vi-prov">{t('map.vi.provNote', { y: prov.year, m: fmt.date(prov.through) })}</p> : null}
      {!S.yearFilter && prov ? <Note text={t('map.vi.provHint', { y: prov.year })} /> : null}
      {w ? <p className="lc-note" data-k="vi-world">{t('map.vi.world.' + (ty === 'all' && !hasRange(w) ? 'allNoRange' : ty), { v: fmt.num(deathsOf(w, ty)), n: fmt.num(w.events), y: yl(y), lo: fmt.num(w.low), hi: fmt.num(w.high) })}</p> : null}
      {top.length ? <Sec k={'map.vi.top'}>
        <ol className="lc-hubs lc-hubs-wide" data-k="vi-top">{top.map(({ iso3, f }) => {
          const sel = picked === iso3, v = deathsOf(f, ty);
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(v / max) * 100}%` }}><i style={{ flexGrow: 1, background: violFill(P, violClass(v)) }} /></span></span>
                <span className="num lc-hub-v">{fmt.compact(v)}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec> : null}
      {picked && mine ? <div role="status" data-k="vi-in">
        <p className="lc-note lc-picked">{mine.events ? t(hasRange(mine) ? 'map.vi.in' : 'map.vi.inNoRange', { name: name(picked), v: fmt.num(mine.deaths), lo: fmt.num(mine.low), hi: fmt.num(mine.high), n: fmt.num(mine.events), y: yl(y) }) : t('map.vi.in0', { name: name(picked), y: yl(y) })}</p>
        {mine.events ? <p className="lc-note">{t('map.vi.inTypes', { sb: fmt.num(mine.sb), ns: fmt.num(mine.ns), os: fmt.num(mine.os), civ: fmt.num(mine.civ) })}</p> : null}
      </div> : null}
      <About notes={[t('map.vi.what'), t('map.vi.types'), t('map.vi.state'), t('map.vi.points', { n: fmt.num(n.eventsCoarse) }), t('map.vi.vsTerritory'), prov ? t('map.vi.provAbout', { y: prov.year }) : null, t('map.vi.update')]} />
      <p className="lc-note" data-k="vi-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{t('map.vi.source', { v: src.gedVersion })}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
      <ol className="lc-src" data-k="vi-cite">{src.citations.map((c) => <li key={c}><bdi dir="ltr" lang="en">{c}</bdi></li>)}</ol>
    </div>
  );
}

/**
 * International blocs, today or in the timeline's year: what membership is and is not first, the category, the key
 * (blocs per state, or with a bloc picked its members by status), the blocs of the category with their member counts
 * (each a button that picks it), the picked bloc's dates, note and sources, and the blocs of a selected state.
 */
function BlocsCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  // a count class's label: one count, a range, or the top class and more
  const classLabel = (c: BlocCat, i: number) => {
    const f = CLASS_FLOORS[c], lo = f[i]!, hi = (f[i + 1] ?? 0) - 1;
    if (i === COUNT_CLASSES - 1) return t('map.bl.nMore', { n: lo });
    return hi > lo ? t('map.bl.nRange', { a: lo, b: hi }) : t('map.bl.n', { n: lo });
  };
  const { M, failed } = useMemberships();
  if (!M) {
    return failed
      ? <div data-k="bl-state" data-state="failed"><Note text={t('map.bl.failed')} /><button type="button" className="btn ghost" data-act="bl-retry" onClick={fetchMemberships}>{t('map.pt.retry')}</button></div>
      : <div data-k="bl-state" data-state="loading"><Note text={t('map.bl.loading')} /></div>;
  }
  const y = blocYear(S), f = S.filters;
  const cats = BLOC_CATS.filter((c) => M.blocs.some((b) => b.category === c));
  const cat: BlocCat = cats.includes(f.blocCat) ? f.blocCat : cats[0] ?? 'military';
  const shown = blocsIn(M, cat, y).map((b) => ({ b, m: membersIn(b, y) })).sort((a, c) => c.m.members.size - a.m.members.size || L(a.b).localeCompare(L(c.b)));
  const pickedBloc = f.blocPick ? M.byId.get(f.blocPick) : undefined;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  // a range of years reads left to right in both languages
  const span = (b: MBloc): ReactNode => (b.validTo ? <bdi dir="ltr">{t('map.bl.span', { a: yearOf(b.since) ?? '', b: yearOf(b.validTo) ?? '' })}</bdi> : t('map.bl.since', { a: yearOf(b.since) ?? '' }));
  const pick = (id: string | null) => atlas.setFilter('blocPick', id);
  let key: ReactNode;
  if (pickedBloc) {
    const { members, undated } = membersIn(pickedBloc, y);
    const held = [...members.values()].filter((s) => s.status === 'member').length, other = members.size - held;
    const lapsed = y == null && pickedBloc.validTo;
    // a bloc shown from outside (the ICC): every state by its standing, those outside first
    const outside = pickedBloc.view === 'outside' ? outsideStandings(DB, pickedBloc, y) : null;
    const byStanding = (st: string) => [...(outside ?? [])].filter(([iso, v]) => v === st && DB.countries.has(iso)).length;
    key = (
      <Sec k="map.bl.members" label={t(outside ? 'map.bl.outside' : 'map.bl.members', { name: L(pickedBloc) })}>
        {lapsed ? <p className="lc-note lc-picked" role="status" data-k="bl-gone">{t('map.bl.gone', { y: yearOf(pickedBloc.validTo) ?? '' })}</p> : null}
        {outside ? <>
          <Keys>
            {STANDINGS.map((st) => <KeyRow key={st} lead={<Sw bg={standingFill(P, st)} cls={`sw-land${BLOC_STANDING[st].hatch ? ' sw-overhatch' : ''}`} />} label={L(STANDING_LABEL[st])} n={byStanding(st)} />)}
          </Keys>
          <Note text={t('map.bl.outsideNote')} />
        </> : <Keys>
          <KeyRow lead={<Sw bg={blocMemberFill(P, true)} cls="sw-land" />} label={L(SPELL_LABEL.member)} n={held} />
          {other ? <KeyRow lead={<Sw bg={blocMemberFill(P, false)} cls="sw-land sw-overhatch" />} label={t('map.bl.held0')} n={other} /> : null}
        </Keys>}
        <p className="lc-note" data-k="bl-dates">{span(pickedBloc)}</p>
        {pickedBloc.note ? <Note text={L(pickedBloc.note)} /> : null}
        {undated ? <p className="lc-note" data-k="bl-undated">{t('map.bl.undated', { n: fmt.num(undated) })}</p> : null}
        <ul className="lc-src" data-k="bl-sources">{pickedBloc.evidence.map((e) => (
          <li key={e.url}><a className="lc-link" href={e.url} target="_blank" rel="noreferrer">{e.publisher}</a></li>
        ))}</ul>
        <button type="button" className="btn ghost" data-act="bl-clear" onClick={() => pick(null)}>{t('map.bl.clear')}</button>
      </Sec>
    );
  } else {
    const counts = countByState(M, cat, y), byClass = Array.from({ length: COUNT_CLASSES }, (_, i) => [...counts].filter(([iso, n]) => DB.countries.has(iso) && countClass(n, cat) === i).length);
    key = (
      <Sec k="map.bl.key">
        <Keys>
          {byClass.map((n, i) => <KeyRow key={i} lead={<Sw bg={blocCountFill(P, i)} cls="sw-land" />} label={classLabel(cat, i)} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.bl.none')} />
        </Keys>
      </Sec>
    );
  }
  const mine = picked ? blocsOfState(M, cat, picked, y) : [];
  return (
    <div data-k="bl-state" data-state="ready">
      <Caveat text={t('map.bl.scope')} />
      {cats.length > 1 ? <Sec k="map.bl.cat">
        <Chips label={t('map.bl.cat')}>
          {cats.map((c) => <Chip key={c} act="set" k="blocCat" val={c} pressed={cat === c} label={L(BLOC_CAT_LABEL[c])} n={blocsIn(M, c, y).length} onClick={() => { atlas.setFilter('blocCat', c); pick(null); }} />)}
        </Chips>
      </Sec> : <p className="lc-note" data-k="bl-cat">{L(BLOC_CAT_LABEL[cat])}</p>}
      {key}
      <p className="lc-note lc-picked" role="status" data-k="bl-year">{y == null ? t('map.bl.today', { n: fmt.num(shown.length) }) : t('map.bl.year', { n: fmt.num(shown.length), y })}</p>
      <Sec k="map.bl.list">
        <ol className="lc-hubs lc-blocs" data-k="bl-list">{shown.map(({ b, m }) => {
          const on = pickedBloc?.id === b.id;
          return (
            <li key={b.id}>
              <button type="button" className="lc-hub" data-bloc={b.id} aria-pressed={on} onClick={() => pick(on ? null : b.id)}>
                <span className="lc-hub-n">{L(b)}<span className="lc-hub-sub">{span(b)}</span></span>
                <span className="num lc-hub-v">{fmt.num(m.members.size)}</span>
              </button>
            </li>
          );
        })}</ol>
        <Note text={t('map.bl.listNote')} />
      </Sec>
      {picked ? <p className="lc-note lc-picked" role="status" data-k="bl-in">{mine.length ? t('map.bl.in', { name: name(picked), n: fmt.num(mine.length), list: mine.map((x) => L(x.bloc)).join(t('map.sep')) }) : t('map.bl.in0', { name: name(picked) })}</p> : null}
      <About notes={[t('map.bl.what'), t('map.bl.dates'), t('map.bl.heirs'), t('map.bl.update')]} />
    </div>
  );
}

function IndexCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
  const { M, failed } = usePorts();
  if (!M) {
    return failed
      ? <div data-k="pt-state" data-state="failed"><Note text={t('map.pt.failed')} /><button type="button" className="btn ghost" data-act="pt-retry" onClick={fetchPorts}>{t('map.pt.retry')}</button></div>
      : <div data-k="pt-state" data-state="loading"><Note text={t('map.pt.loading')} /></div>;
  }
  const on = S.filters.portSizes, f = S.filters.portFacility, shown = visiblePorts(M, on, f), n = M.meta.counts;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const inState = picked ? (M.byState.get(picked) ?? []).filter((p) => portShown(p, on, f)) : [];
  return (
    <div data-k="pt-state" data-state="ready" data-retrieved={M.meta.retrieved}>
      <Caveat text={t('map.pt.scope')} />
      <Sec k="map.pt.sizes">
        <Chips label={t('map.pt.sizes')}>
          {PORT_SIZES.map((z) => (
            <Chip key={z} act="toggle" k="portSizes" val={z} pressed={on.has(z)} label={L(PORT_SIZE_LABEL[z])} n={M.ports.filter((p) => p.size === z).length}
              lead={<PortGlyph color={portColor(P, z)} r={Math.max(1.8, PORT_R[z] - 0.4)} mark={PORT_MARK[z]} />} onClick={() => atlas.toggleInSet('portSizes', z)} />
          ))}
        </Chips>
      </Sec>
      <Sec k="map.pt.cargo">
        <Chips label={t('map.pt.cargo')}>
          <Chip act="set" k="portFacility" val="" pressed={!f} label={t('map.all')} n={M.ports.length} onClick={() => atlas.setFilter('portFacility', null)} />
          {PORT_CARGO.map((c) => (
            <Chip key={c} act="set" k="portFacility" val={c} pressed={f === c} label={L(PORT_FLAG_LABEL[c])} n={M.ports.filter((p) => p.flags[c] === true).length}
              onClick={() => atlas.setFilter('portFacility', c)} />
          ))}
        </Chips>
        {f ? <p className="lc-note lc-picked" role="status" data-k="pt-stated">{t('map.pt.stated', { f: L(PORT_FLAG_LABEL[f as (typeof PORT_CARGO)[number]]), n: fmt.num(portsStated(M, f as (typeof PORT_CARGO)[number])), all: fmt.num(M.ports.length) })}</p> : null}
      </Sec>
      <p className="lc-note" data-k="pt-count">{t('map.pt.count', { n: fmt.num(shown.length), all: fmt.num(M.ports.length) })}</p>
      {picked ? <p className="lc-note lc-picked" role="status" data-k="pt-in">{t(inState.length ? 'map.pt.in' : 'map.pt.in0', { n: fmt.num(inState.length), name: Lk(DB.countries.get(picked), 'name') || picked })}</p> : null}
      {S.yearFilter ? <p className="lc-note lc-picked" role="status" data-k="pt-today">{t('map.pt.today', { d: M.meta.retrieved })}</p> : null}
      <About notes={[t('map.pt.what'), t('map.pt.size'), t('map.pt.unknown'), t('map.pt.state', { n: fmt.num(n.noState) }), t('map.pt.names'), t('map.pt.update')]} />
      <p className="lc-note" data-k="pt-source">
        <a className="lc-link" href={M.meta.source.url} target="_blank" rel="noreferrer">{M.meta.source.credit}</a>{' · '}{t('map.pt.licence')}{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}

const PREF = 'atlas-map-legend';
/** Lenses whose records sit on the map as points, markers or lines: their card offers the "In view" list. */
/** What a collapsed sheet's header shows on a phone in place of the card: a strip of the map's colours, with either the
 *  ends of its scale or the first few colours named. */
interface Mini { strip: string[]; weights?: number[]; ends?: string[]; items?: { color: string; label: string }[] }
const MINI: Partial<Record<(typeof LENSES)[number]['id'], (c: Ctx) => Mini | null>> = {
  ports({ S, P, T: { t, pick: L } }) {
    if (S.filters.portView === 'traffic') return { strip: PW_BREAKS.map((_, i) => trafficColor(P, i, S.filters.portShip)), ends: [t('map.shp.few'), t('map.shp.many')] };
    if (S.filters.portView === 'containers') return { strip: Array.from({ length: CT_BREAKS.length + 1 }, (_, i) => containerFill(P, i)), ends: [t('map.ml.lo'), t('map.ctn.mini'), t('map.ml.hi')] };
    const top = ['large', 'medium', 'small'] as const;
    return { strip: top.map((z) => portColor(P, z)), items: top.map((z) => ({ color: portColor(P, z), label: L(PORT_SIZE_LABEL[z]) })) };
  },
  milsites({ P, T: { pick: L } }) {
    const top = ['base', 'airfield', 'naval'] as const;
    return { strip: MIL_CLASSES.map((c) => milsiteColor(P, c)), items: top.map((c) => ({ color: milsiteColor(P, c), label: L(MIL_CLASS_LABEL[c]) })) };
  },
  territory({ P, T: { pick: L } }) {
    return { strip: [ucdpFill(P, 1), ucdpFill(P, 2), ucdpPointColor(P)], items: [{ color: ucdpFill(P, 1), label: L(UCDP_INTENSITY_SHORT[1]!) }, { color: ucdpFill(P, 2), label: L(UCDP_INTENSITY_SHORT[2]!) }] };
  },
  violence({ P, T: { t } }) {
    return { strip: [...Array.from({ length: VIOL_BREAKS.length + 1 }, (_, i) => violFill(P, i)), violPointColor(P)], ends: [t('map.ml.lo'), t('map.vi.mini'), t('map.ml.hi')] };
  },
  arms({ P, T: { t } }) {
    return { strip: Array.from({ length: ARMS_BREAKS.length + 1 }, (_, i) => armsFill(P, i)), ends: [t('map.ml.lo'), t('map.ar.mini'), t('map.ml.hi')] };
  },
  defense({ S, P, T: { t } }) {
    const m = S.filters.milMeasure;
    return { strip: Array.from({ length: MIL_BREAKS[m].length + 1 }, (_, i) => milFill(P, i, m)), ends: [t('map.ml.lo'), t('map.ml.m.' + m), t('map.ml.hi')] };
  },
  powers({ DB, S, P, T: { t, pick: L } }) {
    const f = S.filters;
    if (f.powersMode === 'align') return { strip: (['us', 'usDesig', 'sco', 'ruCn'] as const).map((c) => alignFill(P, c)[0]), ends: [t('map.al.usShort'), t('map.al.rcShort')] };
    // the network: the three most numerous types among the ties drawn
    const n = new Map<string, number>();
    for (const e of drawnTies(DB, S).edges) n.set(e.type, (n.get(e.type) || 0) + 1);
    const items = [...n].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => ({ color: edgeVar(id), label: L(bi(DB.relations.edgeTypeById.get(id))) }));
    return items.length ? { strip: items.map((x) => x.color), items } : null;
  },
  religion({ DB, S, P, T: { t, pick: L } }) {
    const f = S.filters;
    if (f.religionMode === 'share' && f.religionMeasure === 'count') {
      const sid = shareId(f.religionTradition), c = shareColor(P, sid);
      return { strip: [c], items: [{ color: c, label: t('map.rl.countKey', { name: shareName(DB, sid, L) }) }] };
    }
    if (f.religionMode === 'share') {
      const sid = shareId(f.religionTradition), c = shareColor(P, sid);
      return { strip: Array.from({ length: SHARE_BREAKS.length + 1 }, (_, i) => shareFill(P, c, i)), ends: [`\u2066<${SHARE_BREAKS[0]}%\u2069`, shareName(DB, sid, L), `\u2066${SHARE_BREAKS.at(-1)}%+\u2069`] };
    }
    if (f.religionMode === 'sect') return { strip: Array.from({ length: 9 }, (_, i) => P.div(i / 8)), ends: [t('map.rl.allSunni'), t('map.rl.even'), t('map.rl.allShia')] };
    if (f.religionMode === 'second') {
      const n = new Map<string, number>();
      for (const c of DB.countries.values()) { const s2 = c.religion ? secondReligion(c.religion) : null; if (s2) n.set(s2.id, (n.get(s2.id) || 0) + 1); }
      const items = [...n].sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([id]) => ({ color: secondFill(P, P.family[id]!, SECOND_BREAKS.length), label: L(RELIGION_FAMILIES.find((x) => x.id === id)) }));
      return { strip: items.map((x) => x.color), items };
    }
    if (f.religionMode === 'diversity') return { strip: Array.from({ length: DIVERSITY_BREAKS.length + 1 }, (_, i) => diversityFill(P, i)), ends: [t('map.rl.uniform'), t('map.rl.diverse')] };
    if (f.religionMode === 'disagree') return { strip: Array.from({ length: SPREAD_BREAKS.length + 1 }, (_, i) => spreadFill(P, i)), ends: [t('map.rl.spreadLo'), t('map.rl.spreadHi')] };
    if (f.religionMode === 'communities') {
      const ids = [...new Set(communityFigures(DB).map((x) => x.id))];
      return { strip: ids.map((id) => communityColor(P, id)), items: ids.slice(0, 3).map((id) => ({ color: communityColor(P, id), label: L(DB.religion.traditionById.get(id)) })) };
    }
    if (f.religionMode === 'change') {
      const n = CHANGE_BREAKS.length, fam = familyOfShare(shareId(f.religionTradition));
      return { strip: Array.from({ length: 2 * n + 1 }, (_, i) => changeFill(P, i - n)), ends: [t('map.rl.fell'), L(RELIGION_FAMILIES.find((x) => x.id === fam)), t('map.rl.grew')] };
    }
    const br = f.religionBranches;
    if (br) {
      const fam = RELIGION_FAMILIES.find((x) => x.id === br)!;
      const items = fam.members.slice(1).map((m) => ({ color: landTint(P, traditionColor(m)), label: L(DB.religion.traditionById.get(m)) }));
      return { strip: items.map((x) => x.color), items };
    }
    // the religions: the world's make-up in the map's colours, the three largest named
    const mix = worldMix(DB.countries.values()), color = (id: string) => landTint(P, P.family[id] || P.cat[0]!);
    return {
      strip: mix.rows.map((r) => color(r.id)), weights: mix.rows.map((r) => r.share),
      items: mix.rows.slice(0, 3).map((r) => ({ color: color(r.id), label: L(RELIGION_FAMILIES.find((x) => x.id === r.id)) })),
    };
  },
};
function MiniKey({ mini }: { mini: Mini }) {
  return (
    <span className="lc-mini">
      <span className="lc-mini-strip" aria-hidden="true">{mini.strip.map((c, i) => <i key={i} style={{ background: c, flexGrow: mini.weights?.[i] ?? 1 }} />)}</span>
      {mini.ends ? <span className="lc-mini-ends">{mini.ends.map((x, i) => <span key={i}>{x}</span>)}</span> : null}
      {mini.items ? <span className="lc-mini-items">{mini.items.map((x) => <span key={x.label}><i style={{ background: x.color }} />{x.label}</span>)}</span> : null}
    </span>
  );
}

const IN_VIEW_LENSES = new Set<string>(['milsites', 'ports', 'industry', 'pipelines', 'conflicts', 'nuclear', 'resources', 'chokepoints', 'disputed']);

function initialCollapsed(): boolean {
  try {
    const v = localStorage.getItem(PREF);
    if (v === '0' || v === '1') return v === '1';
  } catch {
    // storage unavailable: fall back to the screen-size default
  }
  return typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;
}

// keep wheel/drag on the card from reaching the map and the document-level listeners
const stop = (e: SyntheticEvent) => e.stopPropagation();

// ---- the card as a bottom sheet on narrow screens: drag the header up or down, it settles at half or full height
const NARROW = '(max-width: 760px)';
const narrowQuery = () => (typeof matchMedia === 'function' ? matchMedia(NARROW) : null);
function subscribeNarrow(cb: () => void) {
  const mq = narrowQuery();
  mq?.addEventListener?.('change', cb);
  return () => { mq?.removeEventListener?.('change', cb); };
}
const narrowSnapshot = () => !!narrowQuery()?.matches;
interface Drag { y: number; h: number; head: number; max: number; moved: boolean }

export function Legend() {
  const DB = useDb();
  const T = useT();
  const lensId = useAtlas((s) => s.lens);
  const filters = useAtlas((s) => s.filters);
  const selection = useAtlas((s) => s.selection);
  const year = useAtlas((s) => s.year);
  const yearFilter = useAtlas((s) => s.yearFilter);
  const layers = useAtlas((s) => s.layers);
  useSyncExternalStore(subscribeTheme, themeSnapshot, () => 'system|light');
  const narrow = useSyncExternalStore(subscribeNarrow, narrowSnapshot, () => false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [tab, setTab] = useState<'key' | 'list'>('key');
  const [sheet, setSheet] = useState<'half' | 'full'>('half');
  const card = useRef<HTMLElement>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);

  const lens = LENSES.find((l) => l.id === lensId) ?? LENSES[0];
  // the layers' keys read the state as the scene does
  const whole = { ...atlas.get(), lens: lens.id, filters, selection, year, yearFilter, layers, lang: T.lang };
  const extra = activeOverlays(whole).length;
  let body: ReactNode = null, mini: Mini | null = null;
  try {
    const ctx: Ctx = { DB, S: { filters, selection, year, yearFilter, layers }, P: pal(), T };
    body = BODY[lens.id](ctx);
    // a phone's closed sheet keeps a small key in its header
    if (narrow && collapsed) mini = MINI[lens.id]?.(ctx) ?? null;
  } catch (err) {
    console.error('[atlas] lens card failed', err);
  }

  const collapse = (v: boolean) => {
    try { localStorage.setItem(PREF, v ? '1' : '0'); } catch { /* storage unavailable: the choice lasts this visit */ }
    setCollapsed(v);
  };
  const toggle = () => {
    // a drag ends in a click on the header: it has already set the size
    if (dragged.current) { dragged.current = false; return; }
    if (collapsed) setSheet('half');
    collapse(!collapsed);
  };
  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    dragged.current = false;
    const el = card.current;
    if (!narrow || !el || e.button > 0) return;
    const host = el.offsetParent as HTMLElement | null;
    drag.current = {
      y: e.clientY, h: el.getBoundingClientRect().height, head: e.currentTarget.offsetHeight,
      max: (host?.clientHeight ?? window.innerHeight) - 16, moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current, el = card.current;
    if (!d || !el) return;
    const dy = d.y - e.clientY;
    if (!d.moved && Math.abs(dy) < 6) return;
    if (!d.moved) { d.moved = true; if (collapsed) setCollapsed(false); el.classList.add('dragging'); }
    el.style.height = `${Math.max(d.head, Math.min(d.max, d.h + dy))}px`;
  };
  const onUp = () => {
    const d = drag.current, el = card.current;
    drag.current = null;
    if (!d?.moved || !el) return;
    dragged.current = true;
    const h = el.getBoundingClientRect().height;
    el.style.height = '';
    el.classList.remove('dragging');
    if (h < d.head + 48) { collapse(true); return; }
    setSheet(h > d.max * 0.72 ? 'full' : 'half');
    collapse(false);
  };

  const cls = ['lcard', collapsed ? 'collapsed' : narrow ? `sheet-${sheet}` : ''].filter(Boolean).join(' ');
  return (
    <section id="legend" ref={card} className={cls} data-lens={lens.id} aria-label={`${T.t('map.lc.key')}: ${T.pick(lens)}`}
      onPointerDown={stop} onWheel={stop} onDoubleClick={stop}>
      <button className="lc-head" type="button" aria-expanded={!collapsed} aria-controls="lc-body" onClick={toggle}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {narrow ? <span className="lc-grip" aria-hidden="true" title={T.t('map.lc.grip')} /> : null}
        <span className="lc-ico"><Icon name={lens.icon} size={18} /></span>
        <span className="lc-tt"><span className="lc-title">{T.pick(lens)}</span>{mini ? <MiniKey mini={mini} /> : <span className="lc-sub">{T.pick(lens.sub)}</span>}</span>
        <span className="lc-end">
          {/* how many lens layers share the map with the lens (their keys are in the card) */}
          {extra ? <span className="lc-plus" data-layers-n={extra} title={T.t('map.ly.title')}><Icon name="layers" size={12} /><span className="num">{T.fmt.num(extra)}</span></span> : null}
          <span className="lc-chev"><Icon name="chevron" size={16} /></span>
        </span>
      </button>
      <div className="lc-body scroll" id="lc-body" hidden={collapsed}>
        {lens.id === 'industry' || lens.id === 'pipelines' ? <OwnerChip /> : null}
        {IN_VIEW_LENSES.has(lens.id) ? (
          <div className="chips iv-tabs" role="group" aria-label={T.t('map.iv.tabs')}>
            <button type="button" className="chip" aria-pressed={tab === 'key'} data-act="iv" data-val="key" onClick={() => setTab('key')}>{T.t('map.iv.key')}</button>
            <button type="button" className="chip" aria-pressed={tab === 'list'} data-act="iv" data-val="list" onClick={() => setTab('list')}>
              <Icon name="list" size={13} />{T.t('map.iv.list')}
            </button>
          </div>
        ) : null}
        {/* the key stays mounted while the list shows: its hooks load the lens data */}
        <div className="lc-key" hidden={IN_VIEW_LENSES.has(lens.id) && tab === 'list'}>
          {body}
          {/* every lens layer on the map has its key here, under the lens's own */}
          <LayerKeys DB={DB} S={whole} P={pal()} />
        </div>
        {IN_VIEW_LENSES.has(lens.id) && tab === 'list' ? <InViewList /> : null}
      </div>
    </section>
  );
}
