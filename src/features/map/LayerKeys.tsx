// The keys of the lens layers drawn over the active lens: one per layer on the map, in the lens card under the lens's
// own key. A layer never draws without its key: while its data loads, when it failed to load and when it has nothing
// to draw, the key says so in place of the rows. The rows use the lens's own vocabulary (features/map/Legend.tsx).
//
// A standing line says what sharing a map means: an overlap in space, not that one layer accounts for another.

import { useMemo, useState, type ReactNode } from 'react';
import { atlas, type AtlasState } from '../../app/store';
import { useT } from '../../app/useT';
import { CHOKE_STATUS, LENSES, NUCLEAR_SITE_STATUS, NUCLEAR_SITE_TYPE, NUCLEAR_UNIT, RESOURCE_CLASSES, SEVERITY } from '../../config';
import { getBorders, unitsAt } from '../../data/borders';
import { FUELS, FUEL_LABEL, getEnergy } from '../../data/energy';
import { INDUSTRY_LAYERS, LAYER, LAYER_LABEL, getIndustry } from '../../data/industry';
import { POWER_LABEL, POWER_PICTO, POWER_TYPES, getPower } from '../../data/power';
import type { DB } from '../../data/types';
import { MIL_CLASSES, MIL_CLASS_LABEL, MIL_PICTO, getMilsites, visibleMilsites } from '../../data/milsites';
import { PORT_FLAG_LABEL, PORT_SIZES, PORT_SIZE_LABEL, getPorts, visiblePorts, type PortFlag } from '../../data/ports';
import { PW_BREAKS, getTraffic, pwCalls, pwClass, visibleTraffic } from '../../data/portwatch';
import { getUcdp, ucdpActive, ucdpPoints, ucdpYear } from '../../data/ucdp';
import { CELL_BREAKS, getViolCells, getViolence, violCells, violYear, type ViolType } from '../../data/violence';
import { Icon } from '../../ui/Icon';
import { Picto } from '../../ui/Picto';
import { PICTO_GROUPS, SITE_PICTO } from '../../ui/pictograms';
import { catVar, edgeVar, resClassVar, sevVar, type Palette } from '../../ui/palette';
import {
  ACTIVE_SEVERITY, ETHNIC_CLASSES, PIPE_DASH, RES_SHAPE, activeConflicts, bi, decadeWindow, drawnTies, ethnicClass, ethnicVisible, fuelVar, layerVar, lngColor,
  nsiteColor, overlayCounts, ucdpPointColor, milsiteColor, portColor, PORT_R, PORT_MARK, TRAFFIC_R, trafficMark, shipColor, plantColor, powerVar, visibleFacilities, visibleFields, visibleLng, visibleNsites, visibleNuclear, visiblePipes, visiblePlants, windowEvents,
  violPointColor, violYearLabel, VIOL_R,
} from './engine/scene';
import { FieldDot, Glyph, KeyRow, Keys, LineGlyph, Note, PlantDot, PortGlyph } from './Legend';
import { activeOverlays, overlayData, retryOverlay, type Overlay, type OverlayId } from './overlays';
import '../pipelines/strings';
import '../power/strings';
import './strings';

interface KeyCtx { DB: DB; S: AtlasState; P: Palette; T: ReturnType<typeof useT> }
/** A layer's key: its rows, and a line under them where the layer needs one. */
interface LayerKey { rows: ReactNode; note?: string }

const hatch = <span className="sw sw-hatch" aria-hidden="true" />;

/** One key per layer, in the lens's own words and marks; only what is on the map gets a row. */
const KEY: Record<OverlayId, (c: KeyCtx) => LayerKey> = {
  disputed({ DB, T: { t } }) {
    return { rows: <KeyRow lead={hatch} label={t('map.ly.k.disputed')} n={DB.disputed.filter((d) => d.feature.geometry.type !== 'Point').length} />, note: t('map.ly.n.disputed') };
  },

  ethnic({ DB, S, T: { pick: L, pickKey: Lk } }) {
    const n = new Map<string, number>();
    for (const g of DB.ethnic.groups.values()) if (ethnicVisible(g.family, S.filters.ethnicFamily)) { const k = ethnicClass(g.family); n.set(k, (n.get(k) || 0) + 1); }
    const meta = DB.ethnic.meta && typeof DB.ethnic.meta === 'object' ? DB.ethnic.meta : null;
    return {
      rows: ETHNIC_CLASSES.filter((c) => n.has(c.id)).map((c) => <KeyRow key={c.id} lead={<LineGlyph color={catVar(c.slot)} width={2.2} />} label={L(c)} n={n.get(c.id)} />),
      // the extents are indicative: the lens's own warning goes wherever they are drawn
      note: Lk(meta, 'warning'),
    };
  },

  borders({ S, T: { t } }) {
    const B = getBorders(), units = B ? unitsAt(B, S.filters.bordersYear) : [];
    const dashed = units.filter((u) => u.status === 'occupied' || !u.defined).length;
    return {
      rows: <>
        <KeyRow lead={<LineGlyph color="var(--fg)" width={1.6} />} label={t('map.ly.k.borders', { y: S.filters.bordersYear })} n={units.length - dashed} />
        {dashed ? <KeyRow lead={<LineGlyph color="var(--fg)" width={1.6} dash="3 2" />} label={t('map.ly.k.bordersDashed')} n={dashed} /> : null}
      </>,
      note: t('map.ly.n.borders'),
    };
  },

  pipelines({ S, P, T: { t, pick: L } }) {
    const E = getEnergy();
    if (!E) return { rows: null };
    const pipes = visiblePipes(E, S), fields = visibleFields(E, S), lng = visibleLng(E, S);
    const building = pipes.filter((p) => p.status === 'construction').length;
    const fieldsOf = (fuel: string) => fields.filter((x) => x.fuel === fuel).length;
    return {
      rows: <>
        {FUELS.filter((id) => pipes.some((p) => p.fuel === id)).map((id) => (
          <KeyRow key={id} lead={<LineGlyph color={fuelVar(id)} width={2.6} round />} label={t('map.ly.k.pipe', { fuel: L(FUEL_LABEL[id]) })} n={pipes.filter((p) => p.fuel === id).length} />
        ))}
        {building ? <KeyRow lead={<LineGlyph color="var(--fg-2)" width={2} dash={PIPE_DASH.join(' ')} />} label={t('pp.dashed')} n={building} /> : null}
        {fieldsOf('oil') ? <KeyRow lead={<FieldDot colors={['var(--cat-4)']} />} label={t('pp.fieldOil')} n={fieldsOf('oil')} /> : null}
        {fieldsOf('gas') ? <KeyRow lead={<FieldDot colors={['var(--cat-1)']} />} label={t('pp.fieldGas')} n={fieldsOf('gas')} /> : null}
        {fieldsOf('oilgas') ? <KeyRow lead={<FieldDot colors={['var(--cat-4)', 'var(--cat-1)']} />} label={t('pp.fieldBoth')} n={fieldsOf('oilgas')} /> : null}
        {lng.length ? <KeyRow lead={<span className="sizes" aria-hidden="true"><Glyph shape="triangle" color={lngColor(P)} size={12} /><Glyph shape="square" color={lngColor(P)} size={12} /></span>} label={t('map.ly.k.lng')} n={lng.length} /> : null}
      </>,
    };
  },

  ports({ S, P, T: { t, pick: L } }) {
    if (S.filters.portView === 'traffic') {
      const W = getTraffic();
      if (!W) return { rows: null };
      const ship = S.filters.portShip, shown = visibleTraffic(W, ship);
      return {
        rows: PW_BREAKS.map((b, i) => ({ b, i, n: shown.filter((x) => pwClass(pwCalls(x, ship)) === i).length })).filter((x) => x.n)
          .map(({ b, i, n }) => <KeyRow key={b} lead={<PortGlyph color={shipColor(P, ship)} r={Math.min(5, TRAFFIC_R[i]!)} mark={trafficMark(i)} />} label={i === PW_BREAKS.length - 1 ? t('map.shp.band.top', { a: b }) : t('map.shp.band', { a: b, b: PW_BREAKS[i + 1]! - 1 })} n={n} />),
        note: t('map.ly.n.traffic'),
      };
    }
    const M = getPorts();
    if (!M) return { rows: null };
    const f = S.filters.portFacility, shown = visiblePorts(M, S.filters.portSizes, f);
    return {
      rows: PORT_SIZES.filter((z) => shown.some((p) => p.size === z)).map((z) => <KeyRow key={z} lead={<PortGlyph color={portColor(P, z)} r={Math.max(1.8, PORT_R[z] - 0.4)} mark={PORT_MARK[z]} />} label={L(PORT_SIZE_LABEL[z])} n={shown.filter((p) => p.size === z).length} />),
      note: f ? t('map.ly.n.portsOnly', { f: L(PORT_FLAG_LABEL[f as PortFlag]) }) : t('map.ly.n.ports'),
    };
  },

  milsites({ S, P, T: { t, pick: L } }) {
    const M = getMilsites();
    if (!M) return { rows: null };
    const shown = visibleMilsites(M, S.filters.milsiteClasses);
    return {
      rows: MIL_CLASSES.filter((c) => shown.some((s) => s.cls === c)).map((c) => <KeyRow key={c} lead={<Picto id={MIL_PICTO[c]} color={milsiteColor(P, c)} size={16} />} label={L(MIL_CLASS_LABEL[c])} n={shown.filter((s) => s.cls === c).length} />),
      note: t('map.ly.n.milsites'),
    };
  },

  territory({ S, P, T: { t } }) {
    const U = getUcdp();
    if (!U) return { rows: null };
    const y = ucdpYear(U, S), n = ucdpActive(U, y).filter((c) => ucdpPoints(U, c.id, y).length).length;
    return { rows: <KeyRow lead={<PlantDot color={ucdpPointColor(P)} r={3.5} />} label={t('map.ly.k.territory', { y })} n={n} />, note: t(y < U.meta.pointsRange[0] ? 'map.ly.n.territoryEarly' : 'map.ly.n.territory') };
  },

  violence({ S, P, T: { t, fmt } }) {
    const M = getViolence(), C = getViolCells();
    if (!M || !C) return { rows: null };
    const y = violYear(M, S), cells = violCells(M, C, y, S.filters.violType as ViolType), col = violPointColor(P);
    return {
      rows: <KeyRow lead={<span className="sizes" aria-hidden="true"><PortGlyph color={col} r={VIOL_R[1]} mark="bubble" /><PortGlyph color={col} r={VIOL_R[VIOL_R.length - 1]!} mark="bubbleCore" /></span>} label={t('map.ly.k.violence', { y: violYearLabel(M, y, t), a: fmt.num(CELL_BREAKS[0]), b: fmt.num(CELL_BREAKS[CELL_BREAKS.length - 1]!) })} n={cells.length} />,
      note: t(M.years.includes(y) ? 'map.ly.n.violence' : 'map.ly.n.violenceOut', { a: M.years[0]!, b: M.years[M.years.length - 1]! }),
    };
  },

  industry({ S, T: { t, pick: L } }) {
    if (S.filters.industryMode === 'power') {
      const W = getPower(), plants = W ? visiblePlants(W, S) : [];
      const building = plants.filter((p) => p.status === 'construction').length;
      return {
        rows: <>
          {POWER_TYPES.filter((ty) => plants.some((p) => p.type === ty)).map((ty) => (
            <KeyRow key={ty} lead={<Picto id={POWER_PICTO[ty]} color={powerVar(ty)} size={15} />} label={L(POWER_LABEL[ty])} n={plants.filter((p) => p.type === ty).length} />
          ))}
          {building ? <KeyRow lead={<PlantDot color="var(--fg-2)" ring />} label={t('pw.ring')} n={building} /> : null}
        </>,
        note: t('map.ly.n.industry'),
      };
    }
    const X = getIndustry(), sites = X ? visibleFacilities(X, S) : [];
    return {
      rows: INDUSTRY_LAYERS.filter((l) => sites.some((x) => x.l === l)).map((l) => (
        <KeyRow key={l} lead={<Picto id={LAYER[l].picto} color={layerVar(l)} size={15} />} label={L(LAYER_LABEL[l])} n={sites.filter((x) => x.l === l).length} />
      )),
      note: t('map.ly.n.industry'),
    };
  },

  nuclear({ DB, S, P, T: { t, pick: L } }) {
    const plants = visibleNuclear(DB, S);
    const sites = visibleNsites(DB, { ...S, filters: { ...S.filters, nuclearMode: 'civil', nuclearSites: true } });
    const units = (Object.keys(NUCLEAR_UNIT) as (keyof typeof NUCLEAR_UNIT)[]).filter((st) => plants.some((x) => x.status === st));
    const types = (Object.keys(NUCLEAR_SITE_TYPE) as (keyof typeof NUCLEAR_SITE_TYPE)[]).filter((ty) => sites.some((x) => x.type === ty));
    const groups = ([['active', L(NUCLEAR_SITE_STATUS.active), ['active']], ['building', L(NUCLEAR_SITE_STATUS.building), ['building']],
      ['struck', t('map.nc.struck'), ['struck', 'destroyed']], ['closed', t('map.nc.idle'), ['closed', 'dormant']]] as const)
      .map(([c, label, of]) => ({ c, label, n: sites.filter((x) => (of as readonly string[]).includes(x.status)).length })).filter((g) => g.n);
    return {
      rows: <>
        {units.map((st) => (
          <KeyRow key={st} lead={<PlantDot color={plantColor(P, st)} ring={st === 'building' || st === 'shutdown'} />}
            label={t('map.ly.k.reactor', { status: L(NUCLEAR_UNIT[st]) })} n={plants.filter((x) => x.status === st).length} />
        ))}
        {types.map((ty) => <KeyRow key={ty} lead={<Glyph shape={NUCLEAR_SITE_TYPE[ty].shape} color="var(--fg-2)" />} label={L(NUCLEAR_SITE_TYPE[ty])} n={sites.filter((x) => x.type === ty).length} />)}
        {groups.map((g) => <KeyRow key={g.c} lead={<Glyph shape="disc" color={nsiteColor(P, g.c)} />} label={t('map.ly.k.siteState', { state: g.label })} n={g.n} />)}
      </>,
      // the sites' states are today's: with the map on a year they are not drawn, and the key says why
      note: S.yearFilter && (DB.nuclear.sites?.length ?? 0) ? t('map.ly.n.nuclearYear') : undefined,
    };
  },

  resources({ DB, S, T: { pick: L } }) {
    const cls = S.filters.resourceClass;
    const picto = new Map<string, number>(), plain = new Map<string, number>();
    for (const s of DB.resources.sites) {
      const k = DB.resources.classOf[s.type] ?? '';
      if (cls && k !== cls) continue;
      const sp = SITE_PICTO[s.type];
      if (sp) picto.set(sp.group, (picto.get(sp.group) || 0) + 1);
      else plain.set(k, (plain.get(k) || 0) + 1);
    }
    return {
      rows: <>
        {PICTO_GROUPS.filter((g) => picto.has(g.id)).map((g) => {
          const sp = Object.values(SITE_PICTO).find((x) => x.group === g.id)!;
          const color = sp.fuel === 'oil' ? 'var(--cat-4)' : sp.fuel === 'gas' ? 'var(--cat-1)' : sp.color!;
          return <KeyRow key={g.id} lead={<Picto id={sp.picto} color={color} size={17} />} label={L(g.label)} n={picto.get(g.id)} />;
        })}
        {RESOURCE_CLASSES.filter((c) => plain.has(c.id)).map((c) => <KeyRow key={c.id} lead={<Glyph shape={RES_SHAPE[c.id] ?? 'disc'} color={resClassVar(c.id)} />} label={L(c)} n={plain.get(c.id)} />)}
      </>,
    };
  },

  chokepoints({ DB, T: { t, pick: L } }) {
    const n = new Map<unknown, number>();
    for (const p of DB.chokepoints) n.set(p.status, (n.get(p.status) || 0) + 1);
    return {
      rows: <>
        {Object.entries(CHOKE_STATUS).filter(([id]) => n.has(id)).map(([id, s]) => <KeyRow key={id} lead={<Glyph shape="choke" color={`var(--${s.tone})`} />} label={t('map.ly.k.choke', { status: L(s) })} n={n.get(id)} />)}
        <KeyRow lead={<span className="sizes" aria-hidden="true"><Glyph shape="choke" color="var(--fg-3)" size={10} /><Glyph shape="choke" color="var(--fg-3)" size={18} /></span>} label={t('map.ck.size')} />
      </>,
    };
  },

  events({ DB, S, T: { t } }) {
    const [a, b] = decadeWindow(S);
    return { rows: <KeyRow lead={<Glyph shape="pin" color="var(--fg-2)" />} label={t('map.hs.event')} n={windowEvents(DB, S).length} />, note: t('map.hs.window', { a, b }) };
  },

  conflicts({ DB, S, T: { t, pick: L } }) {
    const list = activeConflicts(DB, S);
    return {
      rows: ACTIVE_SEVERITY.filter((id) => list.some((c) => c.severity === id)).map((id) => {
        const s = SEVERITY.find((x) => x.id === id)!;
        return <KeyRow key={id} lead={<Glyph shape={s.shape} color={sevVar(id)} />} label={L(s)} n={list.filter((c) => c.severity === id).length} />;
      }),
      // in the infrastructure lenses a conflict opens onto the power capacity of its states: the card says so there
      note: t(S.lens === 'industry' || S.lens === 'pipelines' ? 'map.lc.conflictsKey' : 'map.ly.n.conflicts'),
    };
  },

  arcs({ DB, S, T: { t, pick: L } }) {
    const { edges } = drawnTies(DB, { ...S, filters: { ...S.filters, powersMode: 'network' } });
    const n = new Map<string, number>();
    for (const e of edges) n.set(e.type, (n.get(e.type) || 0) + 1);
    const assessed = edges.filter((e) => e.kind === 'assessed' && !e.contested).length, contested = edges.filter((e) => e.contested).length;
    return {
      rows: <>
        {[...n].sort((x, y) => y[1] - x[1]).map(([id, k]) => <KeyRow key={id} lead={<LineGlyph color={edgeVar(id)} width={2.4} />} label={L(bi(DB.relations.edgeTypeById.get(id))) || id} n={k} />)}
        {/* documented and assessed ties stay apart here as in the lens */}
        <KeyRow lead={<LineGlyph color="var(--fg-2)" width={2} />} label={t('map.kind.treaty')} n={edges.length - assessed - contested} />
        {assessed ? <KeyRow lead={<LineGlyph color="var(--fg-2)" width={2} dash="6 4" />} label={t('map.kind.assessed')} n={assessed} /> : null}
        {contested ? <KeyRow lead={<LineGlyph color="var(--fg-2)" width={2} dash="1.2 3" round />} label={t('map.pw.contested')} n={contested} /> : null}
      </>,
    };
  },
};

/** A layer's name, as the layers panel and the keys give it. */
export const layerName = (t: (k: string) => string, id: OverlayId) => t('map.lyr.' + id);

function LayerKeyCard({ o, c, n }: { o: Overlay; c: KeyCtx; n: number }) {
  const { t, fmt } = c.T;
  const [open, setOpen] = useState(true);
  const data = overlayData(o, c.S), name = layerName(t, o.id), lens = LENSES.find((l) => l.id === o.lens);
  // what the layer says when it has no rows to show: never an empty key that reads as "nothing there"
  const empty = data === 'ready' && n === 0;
  const state = data !== 'ready' ? data : empty ? 'empty' : 'ready';
  let body: ReactNode;
  if (data === 'loading') body = <p className="lc-note ly-state" role="status">{t('map.ly.loading')}</p>;
  else if (data === 'failed') {
    body = (
      <p className="lc-note ly-state" role="status">{t('map.ly.failed')}{' '}
        <button type="button" className="lc-link" data-act="layer-retry" onClick={() => retryOverlay(o, c.S)}>{t('map.ly.retry')}</button>
      </p>
    );
  } else {
    let key: LayerKey = { rows: null };
    try { key = KEY[o.id](c); } catch (err) { console.error(`[atlas] layer key ${o.id} failed`, err); }
    body = (
      <>
        {empty ? <p className="lc-note ly-state" role="status">{t(o.dated && c.S.yearFilter ? 'map.ly.emptyYear' : 'map.ly.empty', { y: c.S.year })}</p> : <Keys>{key.rows}</Keys>}
        {o.dated && c.S.yearFilter && !empty ? <Note text={t('map.ly.year', { y: o.id === 'borders' ? c.S.filters.bordersYear : c.S.year })} /> : null}
        <Note text={key.note ?? ''} />
        {o.interactive ? null : <Note text={t('map.ly.readOnly')} />}
      </>
    );
  }
  return (
    <div className="lc-layer" data-layer-key={o.id} data-state={state}>
      <div className="ly-head">
        <button type="button" className="ly-fold" aria-expanded={open} data-act="layer-fold" onClick={() => setOpen(!open)}>
          {lens ? <Icon name={lens.icon} size={14} /> : null}
          <span className="ly-name">{name}</span>
          {data === 'ready' ? <span className="n">{fmt.num(n)}</span> : null}
          <Icon name="chevron" size={12} />
        </button>
        <button type="button" className="ly-off" data-act="layer-off" data-layer={o.id} aria-label={t('map.ly.off', { name })} title={t('map.ly.off', { name })}
          onClick={() => atlas.setLayer(o.id, false)}><Icon name="close" size={13} /></button>
      </div>
      <div className="ly-body" hidden={!open}>{body}</div>
    </div>
  );
}

/** The keys of every lens layer on the map; nothing when the lens is alone. */
export function LayerKeys({ DB, S, P }: { DB: DB; S: AtlasState; P: Palette }) {
  const T = useT();
  const active = activeOverlays(S);
  const on = active.map((o) => o.id).join(',');
  // the counts are the scene's own: what the layers draw as the state stands
  const counts = useMemo(
    () => (on ? overlayCounts(DB, S, P) : new Map<OverlayId, number>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the scene reads these parts of S only
    [DB, P, on, S.lens, S.filters, S.selection, S.year, S.yearFilter, S.layers],
  );
  if (!active.length) return null;
  const c: KeyCtx = { DB, S, P, T };
  return (
    <section className="lc-layers" data-layers={on} aria-label={T.t('map.ly.title')}>
      <p className="lc-label ly-title"><Icon name="layers" size={13} /><span>{T.t('map.ly.title')}</span><span className="n">{T.fmt.num(active.length)}</span></p>
      {active.map((o) => <LayerKeyCard key={o.id} o={o} c={c} n={counts.get(o.id) ?? 0} />)}
      <p className="lc-note ly-overlap">{T.t('map.ly.overlap')}</p>
    </section>
  );
}
