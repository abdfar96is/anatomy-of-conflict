// Country dossier: summary, religion, peoples, conflicts, relations, actors, resources and history tabs.

import { blocsOf, conflictsInTime, eventsInTime, linksInTime, tiesOf } from '../../../data/time';
import { Fragment, useState, type ReactNode } from 'react';
import { atlas } from '../../../app/store';
import { armsFailed, getArms } from '../../../data/arms';
import { fetchArms } from '../../arms/useArms';
import { BLOC_CAT_LABEL, SPELL_LABEL, STANDING_LABEL, getMemberships, membershipsFailed, recordOf, type MBloc, type Spell } from '../../../data/memberships';
import { fetchMemberships } from '../../blocs/useMemberships';
import { NUCLEAR_CIVIL, NUCLEAR_NPT, NUCLEAR_STATUS, NUCLEAR_TREATIES, RELIGION_CONFLICT_KINDS, RELIGION_FAMILIES, TREATY_STATUS, type TreatyId } from '../../../config';
import { containersFailed, ctFigure, getContainers, loadContainers } from '../../../data/containers';
import { WGI_DIMS, getGovernance, governanceFailed, loadGovernance, wgiRank } from '../../../data/governance';
import { getViolence, hasRange, isProvisional, loadViolence, violFigure, violSeries, violenceFailed } from '../../../data/violence';
import '../../violence/strings';
import { tollSec } from './toll';
import { mineralName, controlText, controlsOf, fmtShare, getMinerals, loadMinerals, mineralsFailed, mineralsOf } from '../../../data/minerals';
import { foodFailed, foodFigure, getFood, loadFood } from '../../../data/food';
import { aidFailed, aidFigure, getAid, loadAid } from '../../../data/aid';
import { getPeace, loadPeace, peaceFailed } from '../../../data/peace';
import { getPetro, loadPetro, petroFailed } from '../../../data/petro';
import { fmtGas, fmtOil, fmtPetroChange, fmtPetroShare, petroFigure, petroRank } from '../../petro/model';
import { PEACE_TYPE_KEY, peaceFigure, peaceRank } from '../../peace/model';
import { getDisasters, loadDisasters, disastersFailed } from '../../../data/disasters';
import { disLine, disOf, disYears } from '../../disasters/model';
import { SAN_LISTS, getSanctions, loadSanctions, sanFigure, sanctionsFailed } from '../../../data/sanctions';
import { DISP_MEASURES, displacementFailed, dispFigure, getDisplacement, loadDisplacement, unrwaFigure } from '../../../data/displacement';
import { BarList, Donut, Histogram, Pips, Spark, StackBar } from '../../../ui/charts';
import { landBordersOf } from '../../../data/landBorders';
import { placeAt, placeOf } from '../place';
import { getTrends, rankOf, TREND_KEYS, trendChange, trendOf, type TrendKey, type Trends } from '../../../data/trends';
import { TrendButton, TrendChart, useTrendOpen } from '../TrendChart';
import { POWER_LABEL, POWER_TYPES, fmtMW, powerCountries } from '../../../data/power';
import { FAMILY_OF, largestBranch, largestReligion, shareDigits } from '../../../data/religion';
import { powerVar } from '../../map/engine/scene';
import '../../power/strings';
import { esc } from '../../../ui/dom';
import { Icon } from '../../../ui/Icon';
import { edgeVar, familyColor, traditionColor } from '../../../ui/palette';
import { fmtSigned, fmtSignedCompact, type Bi } from '../../../i18n/format';
import type { CommunityEstimate, Country, CountryReligion, ReligionShare, WarheadHistory } from '../../../data/types';
import { extPowers, pickList, type ConflictX, type EdgeX, type EventX, type IntelX, type Panel, type Provenance, type ResEntryX } from '../model';
import { hostOf, type Kit } from '../parts';
import { linkRow } from './graph';

const byRank = (a: ConflictX, b: ConflictX) => b.rank - a.rank;

export function countryPanel(id: string, k: Kit): Panel | null {
  const c = k.db.countries.get(id);
  if (!c) return null;
  const { t, fmt } = k;
  const worst = c.conflicts.map((x) => k.db.conflictById.get(x) as ConflictX | undefined).filter((x) => !!x).sort(byRank)[0];
  const big = c.religion ? largestReligion(c.religion) : null;
  return {
    head: {
      region: k.ne(c.subregion),
      title: k.pickKey(c, 'name'),
      plate: [k.altSpan(c), <span className="data">{c.iso3}</span>, k.coord([c.lon, c.lat])],
      badges: [
        worst && <span className="pill dz-pill" data-tip={esc(t('dz.b.worstTip'))}>{k.sevGlyph(worst.severity, 12)}{t('dz.b.worst', { s: k.sevName(worst.severity) })}</span>,
        big && <span className="pill dz-pill">{k.sw(familyColor(big.id))}{k.pick(RELIGION_FAMILIES.find((f) => f.id === big.id))}{' '}<span className="data">{fmt.pct(big.share, big.digits)}</span></span>,
        c.type && c.type !== 'Sovereign country' && <span className="pill">{k.ne(c.type)}</span>,
        k.unverifiedPill('country', c.iso3),
      ],
    },
    tabs: [
      { id: 'summary', label: t('dz.t.summary'), render: () => summary(c, k) },
      { id: 'religion', label: t('dz.t.religion'), count: c.religion ? null : 0, render: () => religion(c, k) },
      { id: 'peoples', label: t('dz.t.peoples'), count: c.groups.length, render: () => peoples(c, k) },
      { id: 'conflicts', label: t('dz.t.conflicts'), count: conflictsInTime([...new Set([...c.conflicts, ...c.external])].map((x) => k.db.conflictById.get(x)).filter((x) => !!x), k.clock).shown.length, render: () => conflicts(c, k) },
      { id: 'relations', label: t('dz.t.relations'), count: k.clock.on ? tiesOf(k.db, c.iso3, k.clock).shown.length : c.edges.length + c.pastEdges.length, render: () => relations(c, k) },
      { id: 'actors', label: t('dz.t.actors'), count: actorsIn(c, k).length, render: () => actors(c, k) },
      { id: 'resources', label: t('dz.t.resources'), count: c.resources.length + c.sites.length + c.chokepoints.length, render: () => resources(c, k) },
      { id: 'history', label: t('dz.t.history'), count: eventsInTime(c.events.map((x) => k.db.eventById.get(x)).filter((x) => !!x), k.clock).shown.length, render: () => history(c, k) },
    ],
  };
}

/** The enlarged chart of whichever of this state's three trend lines was pressed, under the figures. */
function TrendOpen({ c, k, T, titles, say }: { c: Country; k: Kit; T: Trends; titles: Record<TrendKey, string>; say: Record<TrendKey, (v: number) => string> }) {
  const open = useTrendOpen();
  const [iso, key] = (open ?? '').split(':') as [string, TrendKey | undefined];
  if (iso !== c.iso3 || !key || !TREND_KEYS.includes(key)) return null;
  const others = Object.keys(T.series[key] ?? {}).map((id): [string, string] => [id, k.pickKey(k.db.countries.get(id), 'name') || id]).sort((a, b) => a[1].localeCompare(b[1], k.lang));
  return <TrendChart T={T} tkey={key} iso3={c.iso3} name={k.pickKey(c, 'name')} title={titles[key]} others={others} say={say[key]} t={k.t} note={key === 'pop' ? undefined : k.t('dz.tr.cur')} />;
}

function summary(c: Country, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const intel = c.intel as IntelX | null;
  const money = (v: number) => k.numUnit(t('dz.u.usd', { v: fmt.num(v) }));
  // the three figures the World Bank has a year-by-year series for: the state's place among the atlas's states on the
  // figure shown, and the series as a small line once its file (data/trends.ts) is here
  const T = getTrends(), all = [...db.countries.values()];
  const short: Record<TrendKey, (v: number) => string> = { pop: (v) => fmt.compact(v), gdp: (v) => fmt.gdp(v / 1e6), gdpPc: (v) => t('dz.u.usd', { v: fmt.num(v) }) };
  // where the figure sits among every state's, lined up from smallest to largest: the state, the world's median, its continent's
  const strip = (id: string, mine: number | null | undefined, rows: { v: number | null | undefined; region?: string | null }[], say: (v: number) => string) => {
    const p = placeOf(rows, mine, c.continent);
    if (!p) return null;
    const cont = k.ne(c.continent);
    const said = t('dz.pl.above', { p: fmt.pct(Math.floor((p.sorted.filter((x) => x < p.v).length / p.n) * 100)) }) + ' ' + t('dz.pl.tip', { w: say(p.world) }) + (p.region != null ? ' ' + t('dz.pl.tipRegion', { r: cont, v: say(p.region) }) : '');
    const at = (v: number) => ({ left: `${(placeAt(p, v) * 100).toFixed(1)}%` });
    return (
      <dd className="dz-place" data-k={'place-' + id} role="img" aria-label={said} data-tip={esc(said)} tabIndex={0}>
        <i className="dz-place-w" style={at(p.world)} />
        {p.region != null ? <i className="dz-place-r" style={at(p.region)} /> : null}
        <i className="dz-place-me" style={at(p.v)} />
      </dd>
    );
  };
  const more = (key: TrendKey) => {
    const r = rankOf(all, key, c.iso3), pts = trendOf(T, key, c.iso3);
    const a = pts?.[0], b = pts?.[pts.length - 1];
    const ch = pts ? trendChange(pts) * 100 : 0;
    const said = a && b ? t('dz.tr.tip', { a: a.y, va: short[key](a.v), b: b.y, vb: short[key](b.v), ch: fmtSigned(ch, k.lang, Math.abs(ch) < 10 ? 1 : 0) }) + (key === 'pop' ? '' : ' ' + t('dz.tr.cur')) : '';
    return {
      beside: pts ? <TrendButton id={`${c.iso3}:${key}`} k={key} label={`${said} ${t('dz.tc.open')}`}><Spark pts={pts.map((p) => [p.y, p.v])} label={said} /></TrendButton> : null,
      after: <>
        {key === 'gdp' ? null : strip(key, c.stats[key]?.v, all.map((x) => ({ v: x.stats[key]?.v, region: x.continent })), short[key])}
        {r ? <dd className="dz-rank" data-k={'rank-' + key} data-tip={esc(t('dz.tr.rankTip', { of: fmt.num(r.of) }))} tabIndex={0}>{t('dz.tr.rank', { n: fmt.num(r.n), of: fmt.num(r.of) })}</dd> : null}
      </>,
    };
  };
  const head = k.facts([
    k.stat(t('dz.f.pop'), 'pop', c, (v) => k.numUnit(fmt.compact(v)), more('pop')),
    k.stat(t('dz.f.gdp'), 'gdp', c, (v) => k.numUnit(fmt.gdp(v / 1e6)), more('gdp')),
    k.stat(t('dz.f.gdppc'), 'gdpPc', c, money, more('gdpPc')),
    k.fact(t('dz.f.area'), <><span className="data">{fmt.num(c.areaKm2)}</span>{' '}<span className="dz-unit">{t('dz.u.km2')}</span></>, { tipText: t('dz.f.areaTip'),
      after: strip('area', c.areaKm2, all.map((x) => ({ v: x.areaKm2, region: x.continent })), (v) => `${fmt.num(v)} ${t('dz.u.km2')}`) }),
    k.fact(t('dz.f.density'), c.density ? <><span className="data">{fmt.num(c.density, c.density < 10 ? 1 : 0)}</span>{' '}<span className="dz-unit">{t('dz.u.perKm2')}</span></> : '—', {
      after: strip('density', c.density, all.map((x) => ({ v: x.density, region: x.continent })), (v) => `${fmt.num(v, v < 10 ? 1 : 0)} ${t('dz.u.perKm2')}`) }),
    k.fact(t('dz.f.income'), k.ne(c.income), { text: true }),
    k.fact(t('dz.f.economy'), k.ne(c.economy), { text: true }),
    k.fact(t('dz.f.type'), k.ne(c.type), { text: true }),
    k.fact(t('dz.f.region'), `${k.ne(c.continent)} · ${k.ne(c.subregion)}`, { text: true, wide: true }),
    intel?.system && k.fact(t('dz.f.system'), L(intel.system), { text: true, wide: true }),
    intel?.langs && k.fact(t('dz.f.langs'), k.listJoin(pickList(k, intel.langs)), { text: true, wide: true }),
  ]);

  // what the strips' three marks are, said once under the figures
  const placeKey = (
    <p key="pk" className="dz-place-key" data-k="place-key" data-tip={esc(t('dz.pl.key.tip'))} tabIndex={0}>
      <span><i className="dz-place-me" />{t('dz.pl.key.me')}</span><span><i className="dz-place-w" />{t('dz.pl.key.w')}</span><span><i className="dz-place-r" />{t('dz.pl.key.r')}</span>
    </p>
  );

  const edges = tiesOf(db, c.iso3, k.clock).shown;
  const nAll = edges.filter((e) => e.type === 'alliance').length, nRiv = edges.filter((e) => e.type === 'rivalry').length;
  // with the year on: the blocs in force then, dissolved pacts included; membership dates are not recorded
  const blocs = k.clock.on ? blocsOf(db, c.iso3, k.clock).shown.map((b) => b.id) : c.blocs.filter((b) => db.relations.blocById.has(b));
  const cfIn = (ids: string[]) => conflictsInTime(ids.map((x) => db.conflictById.get(x)).filter((x) => !!x), k.clock).shown.length;
  const nParty = cfIn(c.conflicts), nExt = cfIn(c.external);
  const cell = (ic: string, v: ReactNode, label: string, goto: string, anchor: string, zero: boolean) => (
    <button type="button" className={`dz-x${zero ? ' is-zero' : ''}`} data-act="goto" data-goto={goto} data-anchor={anchor || undefined} onClick={() => k.goto(goto, anchor || null)}>
      <span className="dz-x-v"><Icon name={ic} size={15} /><span className="data">{v}</span></span><span className="dz-x-l">{label}</span>
    </button>
  );
  const exposure = (
    <div className="dz-x-grid">
      {cell('flame', fmt.num(nParty), t('dz.x.conflicts'), 'conflicts', '', !nParty)}
      {cell('target', fmt.num(nExt), t('dz.x.external'), 'conflicts', 'external', !nExt)}
      {cell('network', <>{fmt.num(nAll)}<span className="dz-x-sep">·</span>{fmt.num(nRiv)}</>, t('dz.x.ties'), 'relations', '', !(nAll + nRiv))}
      {cell('layers', fmt.num(blocs.length), t('dz.x.blocs'), 'summary', 'blocs', !blocs.length)}
      {cell('anchor', fmt.num(c.chokepoints.length), t('dz.x.chokes'), 'resources', 'chokes', !c.chokepoints.length)}
      {cell('gem', fmt.num(c.resources.length), t('dz.x.res'), 'resources', 'entries', !c.resources.length)}
    </div>
  );

  const blocChips = blocs.length
    ? <div className="chips dz-chips">{blocs.map((id) => { const b = db.relations.blocById.get(id)!; return k.kchip('bloc', id, b.pending?.includes(c.iso3) ? `${L(b)} · ${t('dz.b.pendingTag')}` : L(b), { isos: b.members }); })}</div>
    : k.noneIn(t('dz.s.noBlocs'));
  // GDP per person of the state and of the states it shares a land border with (data/landBorders.ts), largest first:
  // a bar each on one axis from zero. A state with no land border (an island) is set against the states near it
  // instead. A state without the figure is left out and named under the bars.
  const borders = landBordersOf(db, c.iso3).filter((id) => db.countries.has(id)).sort((x, y) => k.nameC(x).localeCompare(k.nameC(y), k.lang));
  const beside = (borders.length ? borders : c.neighbors).map((id) => db.countries.get(id)).filter((x) => !!x);
  const pcRows = [c, ...beside].filter((x) => x.stats.gdpPc).sort((x, y) => y.stats.gdpPc!.v - x.stats.gdpPc!.v);
  const pcMissing = beside.filter((x) => !x.stats.gdpPc);
  const pcBars = c.stats.gdpPc && pcRows.length > 1 ? (
    <div key="pc" className="dz-near-pc" data-k="near-gdppc" data-by={borders.length ? 'border' : 'near'}>
      <h4 className="dz-near-h">{t(borders.length ? 'dz.s.borderPc' : 'dz.s.nearPc')}</h4>
      <BarList swatch={false} rows={pcRows.map((x) => ({
        label: x === c ? <b>{k.pickKey(x, 'name')}</b> : k.pickKey(x, 'name'), value: x.stats.gdpPc!.v,
        color: x === c ? 'var(--accent)' : 'var(--chart-bar)', valueLabel: short.gdpPc(x.stats.gdpPc!.v),
        tip: esc(`${k.pickKey(x, 'name')}: ${short.gdpPc(x.stats.gdpPc!.v)} (${x.stats.gdpPc!.y ?? ''})`),
        rowProps: x === c ? { 'aria-current': 'true' } : k.barRowProps(x.iso3),
      }))} />
      {pcMissing.length ? k.note(t('dz.s.nearPcMissing', { s: k.listJoin(pcMissing.map((x) => k.pickKey(x, 'name'))) })) : null}
    </div>
  ) : null;
  const land = borders.length ? [k.cchips(borders), pcBars, k.note(t('dz.s.bordersNote'))] : null;
  const neigh = c.neighbors.length ? [k.cchips(c.neighbors), borders.length ? null : pcBars, k.note(t('dz.s.neighborsNote'))] : null;
  const disputedNE = c.disputed.map((id) => db.disputedById.get(id)).filter((d) => !!d);
  const claimsOf = c.claims.map((id) => db.disputedById.get(id)).filter((d) => !!d);

  let intelPart;
  if (intel) {
    const seps = (intel.separatists ?? []).map(L), disp = (intel.disputes ?? []).map(L);
    intelPart = <>
      {k.sec(t('dz.s.separatists'), seps.length ? k.bullets(seps) : k.note(t('dz.s.noneRecorded')))}
      {k.sec(t('dz.s.disputes'), disp.length ? k.bullets(disp) : k.note(t('dz.s.noneRecorded')))}
      {k.evidence(intel)}
    </>;
  } else {
    intelPart = k.sec(null, k.empty(t('dz.noIntel')));
  }

  return <>
    {k.sec(null, [head, placeKey, T ? <TrendOpen key="tc" c={c} k={k} T={T} titles={{ pop: t('dz.f.pop'), gdp: t('dz.f.gdp'), gdpPc: t('dz.f.gdppc') }} say={short} /> : null, k.note(db.live ? t('dz.f.note', { d: fmt.date(db.live.retrieved) }) : t('dz.f.noteBase'))], { cls: 'first' })}
    {tollSec('countries', c.iso3, k)}
    {humanitarian(c, k)}
    {violenceSec(c, k)}
    {displacementSec(c, k)}
    {foodSec(c, k)}
    {aidSec(c, k)}
    {governanceSec(c, k)}
    {sanctionsSec(c, k)}
    {peaceSec(c, k)}
    {disastersSec(c, k)}
    {defense(c, k)}
    {armsSec(c, k)}
    {containersSec(c, k)}
    {mineralsSec(c, k)}
    {petroSec(c, k)}
    {nuclear(c, k)}
    {k.sec(t('dz.x.title'), exposure)}
    {k.sec(t('dz.s.blocs'), [blocChips, k.clock.on && blocs.length ? k.note(t('dz.tm.members')) : null], { id: 'blocs', count: blocs.length })}
    {blocDates(c, k)}
    {intelPart}
    {disputedNE.length ? k.sec(t('dz.s.neDisputed'), <div className="chips dz-chips">{disputedNE.map((d) => k.kchip('disputed', d.id, k.pickKey(d, 'name'), { lead: <Icon name="hatch" size={13} /> }))}</div>) : null}
    {claimsOf.length ? k.sec(t('dz.s.claims'), <div className="chips dz-chips">{claimsOf.map((d) => k.kchip('disputed', d.id, k.pickKey(d, 'name'), { lead: <Icon name="hatch" size={13} /> }))}</div>) : null}
    {k.sec(t('dz.s.borders'), land, { count: borders.length })}
    {k.sec(t('dz.s.neighbors'), neigh)}
  </>;
}

/** Open the Blocs lens on one bloc. */
const openBloc = (b: MBloc) => { atlas.set({ lens: 'blocs', view: null }); atlas.setFilter('blocCat', b.category); atlas.setFilter('blocPick', b.id); };

/**
 * Every international bloc the state is in (blocs/memberships.json), today or in the timeline's year, by category,
 * each with its dates and any status other than member; then those it left. The file is not part of the first load:
 * until it arrives (here, or by opening the Blocs lens) the section shows a button. Each row opens the lens on the bloc.
 */
function blocDates(c: Country, k: Kit) {
  const { t, pick: L, fmt } = k;
  const M = getMemberships();
  if (!M) {
    return k.sec(t('dz.bm.title'), [
      k.note(t(membershipsFailed() ? 'dz.bm.failed' : 'dz.bm.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="bm-load" onClick={fetchMemberships}><Icon name="layers" size={16} /><span>{t('dz.bm.load')}</span></button>,
    ], { id: 'bloc-dates' });
  }
  const y = k.clock.on ? k.clock.year : null;
  const rec = recordOf(M, c.iso3, y);
  // among the blocs left, a last spell that was a notice of withdrawal is the withdrawal itself: it took effect
  const label = (spell: Spell, left: boolean) => (left && spell.status === 'withdrawing' ? STANDING_LABEL.withdrew : spell.status !== 'member' ? SPELL_LABEL[spell.status] : null);
  const row = (left: boolean) => ({ bloc, spell }: { bloc: MBloc; spell: Spell }) => {
    const s = label(spell, left);
    return (
      <button key={bloc.id} type="button" className="dz-row" data-act="bm-open" data-bloc={bloc.id} onClick={() => openBloc(bloc)}>
        <span className="dz-row-g" />
        <span className="dz-row-t">{L(bloc)}</span>
        <span className="dz-row-m">{k.period(spell.from, spell.to) ?? <span className="dz-date">{t('dz.bm.undated')}</span>}</span>
        {s ? <span className="dz-row-s">{L(s)}</span> : null}
      </button>
    );
  };
  const n = rec.reduce((a, r) => a + r.now.length, 0);
  return k.sec(t('dz.bm.title'), [
    ...(rec.length ? rec.map((r) => (
      <div key={r.cat} className="dz-bm" data-cat={r.cat}>
        <h4 className="dz-bm-h">{L(BLOC_CAT_LABEL[r.cat])}{r.now.length ? <span className="n">{fmt.num(r.now.length)}</span> : null}</h4>
        {k.rows(r.now.map(row(false)))}
        {r.left.length ? <><p className="dz-note dz-bm-left">{t('dz.bm.left')}</p>{k.rows(r.left.map(row(true)))}</> : null}
      </div>
    )) : [k.noneIn(t('dz.bm.none'))]),
    k.note(y == null ? t('dz.bm.note') : t('dz.bm.year', { y })),
  ], { id: 'bloc-dates', count: n });
}

/** UCDP has no location for Palestine: battle deaths in Gaza are recorded under Israel (seen in the data). */
export const BATTLE_UNDER_ISRAEL = new Set(['ISR', 'PSE']);

/** Refugees, internal displacement and battle deaths from the open-data refresh, each with its year and source. */
function humanitarian(c: Country, k: Kit) {
  const { t, fmt, db } = k;
  if (!db.live) return k.sec(t('dz.hu.title'), k.note(t('dz.hu.pending')), { id: 'humanitarian' });
  const n = (v: number) => k.numUnit(fmt.compact(v));
  const none = (y: number | string) => t('dz.hu.noneTip', { y });
  const refTip = t('dz.hu.refTip');
  // the World Bank's series has no row for Palestine (the Gaza dead sit under Israel): once the UCDP events are loaded,
  // the empty figure shows the atlas's own count of the same kind of deaths (state-based) for the series' latest year
  const M = getViolence(), by = db.live.indicators.battleDeaths.latestYear;
  const f = M && by && !c.stats.battleDeaths && c.iso3 === 'PSE' ? violFigure(M, c.iso3, by) : null;
  const own = f && f.sb > 0 ? f : null;
  return k.sec(t('dz.hu.title'), [
    k.facts([
      k.stat(t('dz.hu.refOrigin'), 'refOrigin', c, n, { noneTip: none, tipText: refTip }),
      k.stat(t('dz.hu.refAsylum'), 'refAsylum', c, n, { noneTip: none, tipText: refTip }),
      k.stat(t('dz.hu.idps'), 'idps', c, n, { noneTip: none }),
      own ? k.fact(t('dz.hu.battleDeaths'), n(own.sb), { year: own.year, source: { label: t('dz.hu.bdOwnSrc'), url: M!.meta.source.url, tip: M!.meta.source.credit } })
        : k.stat(t('dz.hu.battleDeaths'), 'battleDeaths', c, n, { noneTip: (y) => (c.iso3 === 'PSE' ? t('dz.hu.bdPse') : t('dz.hu.noneBattle', { y })) }),
    ]),
    k.figureNotes(c, { refOrigin: t('dz.hu.refOrigin'), refAsylum: t('dz.hu.refAsylum'), idps: t('dz.hu.idps'), battleDeaths: t('dz.hu.battleDeaths') }),
    BATTLE_UNDER_ISRAEL.has(c.iso3) ? k.caveat(t(own ? 'dz.hu.bdOwn' : 'dz.hu.bdPse')) : null,
    k.note(t('dz.hu.note')),
  ], { id: 'humanitarian' });
}

/**
 * Organized violence (violence/violence.json): UCDP's events in the state summed here, for the timeline's year while the
 * file follows one, else the last final year: deaths (best estimate, with the low and high), events, the three types and
 * the civilians, and the deaths of every year as columns. The file is not part of the first load: until the reader asks
 * for it (here, or by opening the Organized violence lens) it shows a button and no figure.
 */
function violenceSec(c: Country, k: Kit) {
  const { t, fmt } = k;
  const M = getViolence();
  if (!M) {
    return k.sec(t('dz.vi.title'), [
      k.note(t(violenceFailed() ? 'dz.vi.failed' : 'dz.vi.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="violence-load" onClick={() => { loadViolence().catch(() => {}); }}><Icon name="target" size={16} /><span>{t('dz.vi.load')}</span></button>,
    ], { id: 'violence' });
  }
  const src = M.meta.source, y = k.clock.on && M.years.includes(k.clock.year) ? k.clock.year : M.meta.finalLast;
  const yl = (yy: number) => (isProvisional(M, yy) ? t('map.vi.prov', { y: yy }) : String(yy));
  const f = violFigure(M, c.iso3, y)!, series = violSeries(M, c.iso3, 'all'), any = series.some((v) => v > 0);
  const fact = (key: string, v: number, extra?: string) => k.fact(t('dz.vi.m.' + key), <span className="data" data-k={'vi-' + key}>{fmt.num(v)}{extra ?? ''}</span>, { year: yl(y), source: { label: 'UCDP', url: src.url, tip: src.credit } });
  return k.sec(t('dz.vi.title'), [
    f.events ? k.facts([
      fact('deaths', f.deaths, hasRange(f) ? ' ' + t('dz.vi.range', { lo: fmt.num(f.low), hi: fmt.num(f.high) }) : ''),
      fact('events', f.events), fact('sb', f.sb), fact('ns', f.ns), fact('os', f.os), fact('civ', f.civ),
    ]) : k.note(t('dz.vi.none', { y: yl(y) })),
    any ? <Histogram key="h" bins={M.years.map((yy, j) => ({ x: yy, value: series[j]!, label: `${yl(yy)}: ${fmt.num(series[j]!)}` }))} h={52} highlight={y} label={t('dz.vi.series', { a: M.years[0]!, b: yl(M.years[M.years.length - 1]!) })} /> : null,
    any ? k.note(t('dz.vi.seriesNote', { a: M.years[0]! })) : k.note(t('dz.vi.never', { a: M.years[0]! })),
    isProvisional(M, y) && M.meta.provisional ? k.note(t('map.vi.provNote', { y, m: fmt.date(M.meta.provisional.through) })) : null,
    k.note(t('dz.vi.vsAbove')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    <button key="map" type="button" className="btn dz-wide-btn" data-act="violence-map" onClick={() => { atlas.set({ lens: 'violence', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.vi.map')}</span>
    </button>,
  ], { id: 'violence' });
}

/**
 * Forced displacement (displacement/displacement.json): UNHCR's three counts for the state (people who fled it, people
 * it hosts, its internally displaced), for the timeline's year while the file follows one, else the newest, with the
 * five largest routes each way and UNRWA's Palestine refugees apart. The file is not part of the first load: until the
 * reader asks for it (here, or by opening the Displacement lens) it shows a button and no figure.
 */
function displacementSec(c: Country, k: Kit) {
  const { t, fmt, db } = k;
  const M = getDisplacement();
  const onMap = (m: string) => (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="displacement-map" onClick={() => { atlas.setFilter('dispMeasure', m as never); atlas.set({ lens: 'displacement', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.dp.map')}</span>
    </button>
  );
  if (!M) {
    return k.sec(t('dz.dp.title'), [
      k.note(t(displacementFailed() ? 'dz.dp.failed' : 'dz.dp.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="displacement-load" onClick={() => { loadDisplacement().catch(() => {}); }}><Icon name="people" size={16} /><span>{t('dz.dp.load')}</span></button>,
    ], { id: 'displacement' });
  }
  const s = M.byIso.get(c.iso3), src = M.meta.source, last = M.years[M.years.length - 1]!;
  const asked = k.clock.on && M.years.includes(k.clock.year) ? k.clock.year : null;
  const yl = (y: number) => (M.midYear === y ? t('dz.dp.mid', { y }) : String(y));
  const figs = DISP_MEASURES.map((m) => [m, dispFigure(M, s, m, asked)] as const);
  const top = figs.reduce((a, b) => ((b[1]?.v ?? 0) > (a[1]?.v ?? 0) ? b : a));
  const name = (iso: string) => k.pickKey(db.countries.get(iso), 'name') || M.byIso.get(iso)?.name || iso;
  const routes = (dir: 'out' | 'in') => (asked == null || asked === M.routes.year ? M.routes[dir][c.iso3] ?? [] : []);
  const list = (dir: 'out' | 'in') => {
    const r = routes(dir);
    return r.length ? [k.note(t('dz.dp.routes.' + dir, { y: yl(M.routes.year) })), k.bullets(r.map(([iso, v]) => `${name(iso)}: ${fmt.num(v)}`))] : [];
  };
  const unrwa = (['fled', 'hosted'] as const).map((m) => unrwaFigure(M, c.iso3, m, asked)).find((x) => x);
  return k.sec(t('dz.dp.title'), [
    k.facts(figs.map(([m, f]) => k.fact(t('dz.dp.m.' + m), <span className="data" data-k={'dp-' + m}>{f ? fmt.num(f.v) : t('dz.dp.none')}</span>, { year: yl(f?.year ?? asked ?? last), source: { label: t('dz.dp.srcShort'), url: src.url, tip: src.credit } }))),
    unrwa ? k.note(t(c.iso3 === 'PSE' ? 'dz.dp.unrwaPse' : 'dz.dp.unrwaHost', { v: fmt.num(unrwa.v), y: yl(unrwa.year) })) : null,
    ...list('out'), ...list('in'),
    M.midYear != null && (asked ?? last) === M.midYear ? k.note(t('dz.dp.midNote', { y: M.midYear })) : null,
    k.note(t('dz.dp.vsAbove')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    onMap(top[1]?.v ? top[0] : 'fled'),
  ], { id: 'displacement' });
}

/** A 0–100 track with the source's range around a score drawn on it, and the score as a tick. */
function WgiBar({ score, lo, hi }: { score: number; lo: number; hi: number }) {
  return (
    <svg className="dz-wgi" viewBox="0 0 100 10" width="96" height="10" preserveAspectRatio="none" aria-hidden="true" style={{ marginInlineStart: 8, verticalAlign: 'middle' }}>
      <rect x="0" y="4" width="100" height="2" rx="1" fill="var(--chart-axis)" />
      <rect x={lo} y="2" width={Math.max(1, hi - lo)} height="6" rx="1.5" fill="var(--chart-bar)" />
      <rect x={Math.min(99, Math.max(0, score - 0.75))} y="0" width="1.5" height="10" fill="var(--accent)" />
    </svg>
  );
}

/**
 * Governance (governance/wgi.json): the World Bank's six Worldwide Governance Indicators for the state, each a score
 * from 0 to 100 with the source's range around it, for the newest year the source gives (it does not follow the
 * timeline). The order among the economies is worked out here and labelled so. The file is not part of the first
 * load: until the reader asks for it the section shows a button and no figure.
 */
/**
 * Acute food insecurity (food/food.json): the IPC's latest analysis for the state, read for today: the people in phase
 * 3 or worse, their share of the people analysed (worked out here), the five phases, and every period of the analysis.
 * It does not follow the timeline. Not part of the first load: a button until the reader asks.
 */
function foodSec(c: Country, k: Kit) {
  const { t, fmt } = k;
  const M = getFood();
  if (!M) {
    return k.sec(t('dz.fd.title'), [
      k.note(t(foodFailed() ? 'dz.fd.failed' : 'dz.fd.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="food-load" onClick={() => { loadFood().catch(() => {}); }}><Icon name="pie" size={16} /><span>{t('dz.fd.load')}</span></button>,
    ], { id: 'food' });
  }
  const s = M.states[c.iso3], f = foodFigure(M, c.iso3), src = M.meta.source;
  const onMap = (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="food-map" onClick={() => { atlas.set({ lens: 'food', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.fd.map')}</span>
    </button>
  );
  if (!s || !f) return k.sec(t('dz.fd.title'), [k.empty(t('dz.fd.none')), onMap], { id: 'food' });
  const span = (p: { from: string; to: string }) => t('map.fd.span', { a: fmt.date(p.from), b: fmt.date(p.to) });
  const srcFact = { label: t('dz.fd.srcShort'), url: src.url, tip: `${src.credit} · ${src.license}` };
  const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
  return k.sec(t('dz.fd.title'), [
    k.caveat(t('dz.fd.what')),
    k.facts([
      k.fact(t('dz.fd.people'), <span className="data" data-k="fd-people">{fmt.num(f.people)}</span>, { year: s.a, source: srcFact }),
      k.fact(t('dz.fd.share'), <span className="data" data-k="fd-share">{fmt.pct(f.share, 0)}</span>, { tipText: t('dz.fd.shareTip') }),
      k.fact(t('dz.fd.analysed'), <span className="data" data-k="fd-analysed">{fmt.num(f.analysed)}</span>),
    ]),
    k.note(t(f.age === 'now' ? 'dz.fd.readNow' : f.age === 'ended' ? 'dz.fd.readEnded' : 'dz.fd.readOld', { k: t('map.fd.k.' + f.period.k) })),
    k.bullets(f.period.n.map((n, i) => `${t('map.fd.ph.' + (i + 1))}: ${fmt.num(n)}`)),
    f.coverage != null && f.coverage < 90 ? k.note(t('map.fd.partial', { p: fmt.pct(f.coverage, 0) })) : null,
    s.p.length > 1 ? k.note(t('dz.fd.periods', { a: s.a })) : null,
    s.p.length > 1 ? k.bullets(s.p.map((p) => t('dz.fd.period', { k: t('map.fd.k.' + p.k), span: span(p), n: fmt.num(p.c), p: fmt.pct(sum(p.n) ? (p.c / sum(p.n)) * 100 : 0, 0) }))) : null,
    k.note(t('map.fd.phase5')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    onMap,
  ], { id: 'food' });
}

/**
 * Humanitarian funding (aid/aid.json): the state's UN-coordinated response plans in the year shown: requirements,
 * funding, the funded share and the gap (both worked out here), the people in need and targeted, and the years before.
 * It does not follow the timeline. Not part of the first load: a button until the reader asks.
 */
function aidSec(c: Country, k: Kit) {
  const { t, fmt } = k;
  const M = getAid();
  if (!M) {
    return k.sec(t('dz.hf.title'), [
      k.note(t(aidFailed() ? 'dz.hf.failed' : 'dz.hf.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="aid-load" onClick={() => { loadAid().catch(() => {}); }}><Icon name="plus" size={16} /><span>{t('dz.hf.load')}</span></button>,
    ], { id: 'aid' });
  }
  const s = M.states[c.iso3], f = aidFigure(M, c.iso3), src = M.meta.source, y = M.year, ny = M.needYear ?? y;
  const onMap = (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="aid-map" onClick={() => { atlas.set({ lens: 'aid', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.hf.map')}</span>
    </button>
  );
  if (!s) return k.sec(t('dz.hf.title'), [k.empty(t('dz.hf.none')), onMap], { id: 'aid' });
  const usd = (v: number) => t('map.hf.usd', { v: fmt.compact(v) });
  const srcFact = { label: t('dz.hf.srcShort'), url: src.url, tip: `${src.credit} · ${src.license}` };
  return k.sec(t('dz.hf.title'), [
    k.caveat(t('dz.hf.what')),
    f?.req != null ? k.facts([
      k.fact(t('dz.hf.req', { y }), <span className="data" data-k="hf-req">{usd(f.req)}</span>, { year: y, source: srcFact }),
      k.fact(t('dz.hf.fund'), <span className="data" data-k="hf-fund">{usd(f.fund)}</span>),
      k.fact(t('dz.hf.funded'), <span className="data" data-k="hf-funded">{fmt.pct(f.funded!, 0)}</span>, { tipText: t('dz.hf.fundedTip') }),
      k.fact(t('dz.hf.gap'), <span className="data" data-k="hf-gap">{usd(f.gap!)}</span>, { tipText: t('dz.hf.gapTip') }),
    ]) : k.note(t('dz.hf.noPlan', { y })),
    f?.req != null && f.plans > 1 ? k.note(t('map.hf.plans', { n: fmt.num(f.plans) })) : null,
    f?.need != null ? k.facts([
      k.fact(t('dz.hf.need', { y: ny }), <span className="data" data-k="hf-need">{fmt.num(f.need)}</span>, { year: ny, source: { ...srcFact, url: src.needsUrl } }),
      k.fact(t('dz.hf.targeted'), <span className="data" data-k="hf-targeted">{fmt.num(f.targeted ?? 0)}</span>),
    ]) : null,
    f?.need != null && f.pop ? k.note(t('dz.hf.needShare', { p: fmt.pct((f.need / f.pop) * 100, 0) })) : null,
    s.y.length > (f?.req != null ? 1 : 0) ? k.note(t('dz.hf.years')) : null,
    s.y.length > (f?.req != null ? 1 : 0) ? k.bullets([...s.y].reverse().map((r) => t('dz.hf.yearRow', { y: r[0], fund: usd(r[2]), req: usd(r[1]), p: fmt.pct((r[2] / r[1]) * 100, 0) }))) : null,
    k.note(t('map.hf.left')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    onMap,
  ], { id: 'aid' });
}

/**
 * Natural disasters (disasters/disasters.json): the events GDACS rated Orange or Red and lists as affecting the state,
 * in the last twelve months (each in a line), by kind since the file's first year, and a bar per year. It does not
 * follow the timeline. Not part of the first load: a button until the reader asks.
 */
function disastersSec(c: Country, k: Kit) {
  const { t, fmt, lang } = k;
  const M = getDisasters();
  if (!M) {
    return k.sec(t('dz.dx.title'), [
      k.note(t(disastersFailed() ? 'dz.dx.failed' : 'dz.dx.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="disasters-load" onClick={() => { loadDisasters().catch(() => {}); }}><Icon name="alert" size={16} /><span>{t('dz.dx.load')}</span></button>,
    ], { id: 'disasters' });
  }
  const src = M.meta.source, d = fmt.date(M.since), mine = disOf(M, c.iso3, 'all'), rows = M.states[c.iso3];
  const onMap = (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="disasters-map" onClick={() => { atlas.set({ lens: 'disasters', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.dx.map')}</span>
    </button>
  );
  if (!rows && !mine.length) return k.sec(t('dz.dx.title'), [k.empty(t('dz.dx.none', { a: M.first })), onMap], { id: 'disasters' });
  const srcFact = { label: t('dz.dx.srcShort'), url: src.url, tip: `${src.credit} · ${src.license}` };
  const years = disYears(M, c.iso3, 'all'), all = years.reduce((a, r) => a + r[1], 0), last = years[years.length - 1]![0];
  const kinds = M.types.flatMap((ty) => { const n = disYears(M, c.iso3, ty as 'EQ').reduce((a, r) => a + r[1], 0); return n ? [t('dz.dx.kindRow', { k: t('map.dx.t.' + ty), n: fmt.num(n) })] : []; });
  return k.sec(t('dz.dx.title'), [
    k.caveat(t('dz.dx.what')),
    k.facts([
      k.fact(t('dz.dx.count', { d }), <span className="data" data-k="dx-count">{fmt.num(mine.length)}</span>, { source: srcFact }),
      k.fact(t('dz.dx.red'), <span className="data" data-k="dx-red">{fmt.num(mine.filter((e) => e[1] === 2).length)}</span>),
      k.fact(t('dz.dx.since', { a: M.first }), <span className="data" data-k="dx-all">{fmt.num(all)}</span>),
    ]),
    mine.length ? k.note(t('dz.dx.list')) : k.note(t('dz.dx.none12', { d })),
    mine.length ? k.bullets(mine.map((e) => disLine(M, e, lang))) : null,
    kinds.length ? k.note(t('dz.dx.kinds', { a: M.first })) : null,
    kinds.length ? k.bullets(kinds) : null,
    years.length > 1 ? <Histogram key="h" bins={years.map(([y, n]) => ({ x: y, value: n, label: t('dz.dx.yearTip', { y, n: fmt.num(n) }) }))} h={52} highlight={last} label={t('dz.dx.series', { a: years[0]![0], b: last })} /> : null,
    years.length > 1 ? k.note(t('dz.dx.series', { a: years[0]![0], b: last })) : null,
    k.note(t('dz.dx.seriesNote')),
    k.note(t('map.dx.left')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    onMap,
  ], { id: 'disasters' });
}

/**
 * Contribution to UN missions (peace/peace.json): the uniformed personnel the state has in UN missions in the file's
 * latest month, military and police, the women among them (share worked out here), its rank among contributors, the
 * types, the missions, and its year-end figures since the file's first year. It does not follow the timeline. Not part
 * of the first load: a button until the reader asks.
 */
function peaceSec(c: Country, k: Kit) {
  const { t, fmt } = k;
  const M = getPeace();
  if (!M) {
    return k.sec(t('dz.pk.title'), [
      k.note(t(peaceFailed() ? 'dz.pk.failed' : 'dz.pk.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="peace-load" onClick={() => { loadPeace().catch(() => {}); }}><Icon name="flag" size={16} /><span>{t('dz.pk.load')}</span></button>,
    ], { id: 'peace' });
  }
  const s = M.states[c.iso3], f = peaceFigure(M, c.iso3), src = M.meta.source, d = fmt.date(M.month), y = Number(M.month.slice(0, 4));
  const onMap = (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="peace-map" onClick={() => { atlas.set({ lens: 'peace', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.pk.map')}</span>
    </button>
  );
  if (!s || !f) return k.sec(t('dz.pk.title'), [k.empty(t('dz.pk.none', { a: M.first })), onMap], { id: 'peace' });
  const srcFact = { label: t('dz.pk.srcShort'), url: src.url, tip: `${src.credit} · ${src.license}` };
  const by = new Map(s.y), years = M.world.map((r) => r[0]), peak = s.y.reduce((a, b) => (b[1] > a[1] ? b : a), s.y[0]!);
  return k.sec(t('dz.pk.title'), [
    k.caveat(t('dz.pk.what')),
    f.total ? k.facts([
      k.fact(t('dz.pk.total', { d }), <span className="data" data-k="pk-total">{fmt.num(f.total)}</span>, { year: y, source: srcFact }),
      k.fact(t('dz.pk.military'), <span className="data" data-k="pk-military">{fmt.num(f.military)}</span>),
      k.fact(t('dz.pk.police'), <span className="data" data-k="pk-police">{fmt.num(f.police)}</span>),
      k.fact(t('dz.pk.women'), <span className="data" data-k="pk-women">{t('dz.pk.womenV', { n: fmt.num(f.womenN), p: fmt.pct(f.women ?? 0, 1) })}</span>, { tipText: t('dz.pk.womenTip') }),
      k.fact(t('dz.pk.rank'), <span className="data" data-k="pk-rank">{t('dz.pk.rankV', { r: fmt.num(peaceRank(M, c.iso3) ?? 0), n: fmt.num(M.meta.counts.contributing) })}</span>),
    ]) : k.note(t('dz.pk.past', { d })),
    f.total ? k.note(t('dz.pk.types')) : null,
    f.total ? k.bullets(M.types.flatMap((ty, i) => (s.n[i] ? [t('dz.pk.typeRow', { k: t('map.pk.t.' + PEACE_TYPE_KEY[ty]), n: fmt.num(s.n[i]!) })] : []))) : null,
    s.m.length ? k.note(t('dz.pk.in')) : null,
    s.m.length ? k.bullets(s.m.map(([id, n]) => t('dz.pk.missionRow', { id: `\u2068${id}\u2069`, n: fmt.num(n) }))) : null,
    years.length > 1 ? <Histogram key="h" bins={years.map((yy) => ({ x: yy, value: by.get(yy) ?? 0, label: t('dz.pk.yearTip', { y: yy, n: fmt.num(by.get(yy) ?? 0) }) }))} h={52} highlight={y} label={t('dz.pk.series', { a: years[0]!, b: years[years.length - 1]! })} /> : null,
    years.length > 1 ? k.note(t('dz.pk.series', { a: years[0]!, b: years[years.length - 1]! })) : null,
    peak && peak[1] > f.total ? k.note(t('dz.pk.peak', { n: fmt.num(peak[1]), y: peak[0] })) : null,
    k.note(t('map.pk.left')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    onMap,
  ], { id: 'peace' });
}

/**
 * Sanctions lists (sanctions/sanctions.json): how many listings on each of the three lists (OFAC, EU, UK) are linked to
 * the state by nationality or address, each with the list's own date and licence, never added together. Today's lists
 * only: the timeline does not move them. Not part of the first load: a button until the reader asks.
 */
function sanctionsSec(c: Country, k: Kit) {
  const { t, fmt } = k;
  const M = getSanctions();
  if (!M) {
    return k.sec(t('dz.sn.title'), [
      k.note(t(sanctionsFailed() ? 'dz.sn.failed' : 'dz.sn.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="sanctions-load" onClick={() => { loadSanctions().catch(() => {}); }}><Icon name="lock" size={16} /><span>{t('dz.sn.load')}</span></button>,
    ], { id: 'sanctions' });
  }
  const figs = SAN_LISTS.map((l) => [l, sanFigure(M, c.iso3, l)] as const);
  const top = figs.reduce((a, b) => ((b[1]?.n ?? 0) > (a[1]?.n ?? 0) ? b : a));
  return k.sec(t('dz.sn.title'), [
    k.facts(figs.map(([l, f]) => {
      const src = M.meta.sources[l];
      return k.fact(t('dz.sn.l.' + l), <span className="data" data-k={'sn-' + l}>{f ? fmt.num(f.n) : t('dz.sn.none')}</span>, { year: fmt.date(M.meta.lists[l].date), source: { label: t('dz.sn.src.' + l), url: src.url, tip: `${src.credit} · ${src.license}` } });
    })),
    k.note(t('dz.sn.what')),
    k.clock.on ? k.note(t('dz.sn.today')) : null,
    <button key="map" type="button" className="btn dz-wide-btn" data-act="sanctions-map" onClick={() => { atlas.setFilter('sanList', top[1]?.n ? top[0] : 'ofac'); atlas.set({ lens: 'sanctions', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.sn.map')}</span>
    </button>,
  ], { id: 'sanctions' });
}

function governanceSec(c: Country, k: Kit) {
  const { t, fmt } = k;
  const M = getGovernance();
  if (!M) {
    return k.sec(t('dz.gv.title'), [
      k.note(t(governanceFailed() ? 'dz.gv.failed' : 'dz.gv.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="governance-load" onClick={() => { loadGovernance().catch(() => {}); }}><Icon name="shield" size={16} /><span>{t('dz.gv.load')}</span></button>,
    ], { id: 'governance' });
  }
  const s = M.byIso.get(c.iso3), src = M.meta.source;
  if (!s || !Object.keys(s.scores).length) return k.sec(t('dz.gv.title'), k.empty(t('dz.gv.none')), { id: 'governance' });
  const srcFact = { label: t('dz.gv.srcShort'), url: src.url, tip: src.credit };
  return k.sec(t('dz.gv.title'), [
    k.caveat(t('dz.gv.scope')),
    k.facts(WGI_DIMS.flatMap((d) => {
      const x = s.scores[d];
      if (!x) return [];
      const r = wgiRank(M, c.iso3, d)!;
      return [k.fact(t('dz.gv.d.' + d), <span className="data" data-k={'gv-' + d}>
        {fmt.num(x.score, 0)}<span className="dz-yr">{t('dz.gv.range', { lo: fmt.num(x.lo, 0), hi: fmt.num(x.hi, 0) })}</span>
        <WgiBar score={x.score} lo={x.lo} hi={x.hi} />
        <span className="dz-yr" data-k={'gv-rank-' + d}>{t('dz.gv.rank', { n: fmt.num(r.above + 1), of: fmt.num(r.of) })}</span>
      </span>, { year: x.year, wide: true, source: srcFact, tipText: t('dz.gv.tip.' + d) })];
    })),
    k.clock.on && k.clock.year !== M.year ? k.note(t('dz.gv.noClock', { y: M.year })) : null,
    k.note(t('dz.gv.read')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
  ], { id: 'governance' });
}

/**
 * Oil and gas production (petro/petro.json): the state's crude oil in EIA's latest month (its share of the world, the
 * change on the same month a year earlier, its rank), the latest full year, its natural gas in the latest year, and a
 * bar per year since the file's first year for each; then its gas exports in the latest year and its crude oil exports
 * in the last year EIA has (an old one, said so). Shares, changes and ranks are worked out here. It does not follow
 * the timeline. Not part of the first load: a button until the reader asks. A state that is not in the file gets no
 * section once the data is in.
 */
function petroSec(c: Country, k: Kit) {
  const { t, fmt, lang } = k;
  const M = getPetro();
  if (!M) {
    return k.sec(t('dz.og.title'), [
      k.note(t(petroFailed() ? 'dz.og.failed' : 'dz.og.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="petro-load" onClick={() => { loadPetro().catch(() => {}); }}><Icon name="derrick" size={16} /><span>{t('dz.og.load')}</span></button>,
    ], { id: 'petro' });
  }
  const s = M.states[c.iso3], f = petroFigure(M, c.iso3);
  if (!s || !f) return null;
  const src = M.meta.source, d = fmt.date(M.month), d0 = fmt.date(`${Number(M.month.slice(0, 4)) - 1}${M.month.slice(4)}`), y = M.gasYear;
  const srcFact = { label: t('dz.og.srcShort'), url: src.url, tip: `${src.credit} · ${src.license}` };
  const years = (row: (number | null)[]) => row.map((v, i) => [M.first + i, v ?? 0] as [number, number]);
  const oilYears = years(s.o), gasYears = years(s.g), oilxYears = years(s.x), gasxYears = years(s.e), yx = M.expYear;
  const peak = (rows: [number, number][]) => rows.reduce((a, b) => (b[1] > a[1] ? b : a), rows[0]!);
  const oilPeak = peak(oilYears), gasPeak = peak(gasYears);
  const bars = (rows: [number, number][], hi: number, label: string, write: (v: number) => string) => (rows.some((r) => r[1])
    ? [<Histogram key={label} bins={rows.map(([x, v]) => ({ x, value: v, label: t('dz.og.tipRow', { x, v: write(v) }) }))} h={52} highlight={hi} label={label} />, k.note(label)]
    : []);
  return k.sec(t('dz.og.title'), [
    k.caveat(t('dz.og.what')),
    f.oil ? k.facts([
      k.fact(t('dz.og.oil', { d }), <span className="data" data-k="og-oil">{fmtOil(f.oil, lang)}</span>, { year: Number(M.month.slice(0, 4)), source: srcFact }),
      k.fact(t('dz.og.oilShare'), <span className="data" data-k="og-oil-share">{fmtPetroShare(f.oilShare ?? 0, lang)}</span>, { tipText: t('dz.og.shareTip') }),
      f.oilChange != null ? k.fact(t('dz.og.oilChange', { d0 }), <span className="data" data-k="og-oil-change">{fmtPetroChange(f.oilChange, lang)}</span>) : null,
      k.fact(t('dz.og.oilRank'), <span className="data" data-k="og-oil-rank">{t('dz.og.rankV', { r: fmt.num(petroRank(M, c.iso3, 'oil') ?? 0), n: fmt.num(M.meta.counts.oil) })}</span>),
      f.oilYear ? k.fact(t('dz.og.oilYear', { y: M.year }), <span className="data" data-k="og-oil-year">{fmtOil(f.oilYear, lang)}</span>) : null,
    ]) : k.note(t('dz.og.noOil', { d })),
    ...bars(oilYears, M.year, t('dz.og.oilSeries', { a: M.first, b: M.year }), (v) => fmtOil(v, lang)),
    oilPeak[1] > (f.oilYear ?? 0) ? k.note(t('dz.og.peakOil', { a: M.first, v: fmtOil(oilPeak[1], lang), y: oilPeak[0] })) : null,
    f.gas ? k.facts([
      k.fact(t('dz.og.gas', { y }), <span className="data" data-k="og-gas">{fmtGas(f.gas, lang)}</span>, { year: y, source: srcFact }),
      k.fact(t('dz.og.gasShare'), <span className="data" data-k="og-gas-share">{fmtPetroShare(f.gasShare ?? 0, lang)}</span>, { tipText: t('dz.og.shareTip') }),
      f.gasChange != null ? k.fact(t('dz.og.gasChange', { y0: y - 1 }), <span className="data" data-k="og-gas-change">{fmtPetroChange(f.gasChange, lang)}</span>) : null,
      k.fact(t('dz.og.gasRank'), <span className="data" data-k="og-gas-rank">{t('dz.og.rankV', { r: fmt.num(petroRank(M, c.iso3, 'gas') ?? 0), n: fmt.num(M.meta.counts.gas) })}</span>),
    ]) : k.note(t('dz.og.noGas', { y })),
    ...bars(gasYears, y, t('dz.og.gasSeries', { a: M.first, b: y }), (v) => fmtGas(v, lang)),
    gasPeak[1] > (f.gas ?? 0) ? k.note(t('dz.og.peakGas', { a: M.first, v: fmtGas(gasPeak[1], lang), y: gasPeak[0] })) : null,
    f.gasx ? k.facts([
      k.fact(t('dz.og.gasx', { y }), <span className="data" data-k="og-gasx">{fmtGas(f.gasx, lang)}</span>, { year: y, source: srcFact }),
      k.fact(t('dz.og.gasxShare'), <span className="data" data-k="og-gasx-share">{fmtPetroShare(f.gasxShare ?? 0, lang)}</span>, { tipText: t('dz.og.shareTip') }),
      f.gasxChange != null ? k.fact(t('dz.og.gasxChange', { y0: y - 1 }), <span className="data" data-k="og-gasx-change">{fmtPetroChange(f.gasxChange, lang)}</span>) : null,
      k.fact(t('dz.og.gasxRank'), <span className="data" data-k="og-gasx-rank">{t('dz.og.rankV', { r: fmt.num(petroRank(M, c.iso3, 'gasx') ?? 0), n: fmt.num(M.meta.counts.gasExp) })}</span>),
    ]) : null,
    ...bars(gasxYears, y, t('dz.og.gasxSeries', { a: M.first, b: y }), (v) => fmtGas(v, lang)),
    f.oilx ? k.caveat(t('dz.og.oilxOld', { y: yx })) : null,
    f.oilx ? k.facts([
      k.fact(t('dz.og.oilx', { y: yx }), <span className="data" data-k="og-oilx">{fmtOil(f.oilx, lang)}</span>, { year: yx, source: srcFact }),
      k.fact(t('dz.og.oilxShare'), <span className="data" data-k="og-oilx-share">{fmtPetroShare(f.oilxShare ?? 0, lang)}</span>, { tipText: t('dz.og.shareTip') }),
      k.fact(t('dz.og.oilxRank'), <span className="data" data-k="og-oilx-rank">{t('dz.og.rankV', { r: fmt.num(petroRank(M, c.iso3, 'oilx') ?? 0), n: fmt.num(M.meta.counts.oilExp) })}</span>),
    ]) : null,
    ...(f.oilx ? bars(oilxYears, yx, t('dz.og.oilxSeries', { a: M.first, b: yx }), (v) => fmtOil(v, lang)) : []),
    f.gasx || f.oilx ? k.note(t('dz.og.exports')) : null,
    k.note(t('map.og.left')),
    k.note(t('map.og.est')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{t('map.og.asOf', { credit: src.credit, d: fmt.date(M.meta.sourceUpdated.slice(0, 7)) })}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    <button key="map" type="button" className="btn dz-wide-btn" data-act="petro-map" onClick={() => { atlas.set({ lens: 'petro', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.og.map')}</span>
    </button>,
  ], { id: 'petro' });
}

/**
 * Critical minerals (minerals/minerals.json): the state's share of world mine production in each mineral of the lens
 * where it has one, with its rank among producers, the minerals where it has reserves but no production, and the export
 * controls USGS lists for it. Not part of the first load: until the reader asks for it (here, or by opening the lens)
 * it shows a button and no figure. A state with nothing in USGS's tables gets no section once the data is in.
 */
function mineralsSec(c: Country, k: Kit) {
  const { t, lang } = k;
  const M = getMinerals();
  if (!M) {
    return k.sec(t('dz.mn.title'), [
      k.note(t(mineralsFailed() ? 'dz.mn.failed' : 'dz.mn.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="minerals-load" onClick={() => { loadMinerals().catch(() => {}); }}><Icon name="pick" size={16} /><span>{t('dz.mn.load')}</span></button>,
    ], { id: 'minerals' });
  }
  const prod = mineralsOf(M, c.iso3, 'prod');
  const resOnly = mineralsOf(M, c.iso3, 'res').filter((x) => !prod.some((p) => p.m.id === x.m.id));
  const ctl = controlsOf(M, c.iso3);
  if (!prod.length && !resOnly.length && !ctl.length) return null;
  const src = M.meta.source, label = (id: string) => mineralName(id, lang);
  const top = prod[0]?.m.id ?? resOnly[0]?.m.id ?? 'lithium';
  return k.sec(t('dz.mn.title'), [
    prod.length ? k.note(t('dz.mn.prodHead', { y: M.years[1] })) : null,
    prod.length ? <ul className="dz-list" key="prod" data-k="mn-prod">{prod.map(({ m, f, rank }) => (
      <li key={m.id}>{t('dz.mn.row', { m: label(m.id), p: fmtShare(f.share!, lang), r: rank })}</li>
    ))}</ul> : null,
    resOnly.length ? k.note(t('dz.mn.resOnly', { list: resOnly.map((x) => `${label(x.m.id)} (${fmtShare(x.f.share!, lang)})`).join(t('map.sep')) })) : null,
    ...ctl.map((x) => { const w = controlText(M, x, lang); return k.note(t('dz.mn.ctl', { type: w.type, text: w.text })); }),
    k.note(t('dz.mn.limits')),
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    <button key="map" type="button" className="btn dz-wide-btn" data-act="minerals-map" onClick={() => { atlas.setFilter('mineral', top); atlas.setFilter('minMeasure', prod.length ? 'prod' : 'res'); atlas.set({ lens: 'minerals', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.mn.map')}</span>
    </button>,
  ], { id: 'minerals' });
}

/**
 * Container port traffic (ports/containers.json): the World Bank's figure for the state, from UNCTAD, for the
 * timeline's year while the file follows one, else the latest, with the years the source gives. One figure for all of
 * the state's ports together, never one port's; the section says so first. The file is not part of the first load:
 * until the reader asks for it (here, or by opening the Ports lens on container traffic) it shows a button and no figure.
 */
function containersSec(c: Country, k: Kit) {
  const { t, fmt } = k;
  const M = getContainers();
  const onMap = (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="containers-map" onClick={() => { atlas.setFilter('portView', 'containers'); atlas.set({ lens: 'ports', view: null }); }}>
      <Icon name="globe" size={16} /><span>{t('dz.ctn.map')}</span>
    </button>
  );
  if (!M) {
    return k.sec(t('dz.ctn.title'), [
      k.note(t(containersFailed() ? 'dz.ctn.failed' : 'dz.ctn.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="containers-load" onClick={() => { loadContainers().catch(() => {}); }}><Icon name="container" size={16} /><span>{t('dz.ctn.load')}</span></button>,
    ], { id: 'containers' });
  }
  const s = M.byIso.get(c.iso3), src = M.meta.source, n = M.meta.counts;
  if (!s) return k.sec(t('dz.ctn.title'), [k.empty(t('dz.ctn.none', { a: n.firstYear, b: n.lastYear })), onMap], { id: 'containers' });
  const asked = k.clock.on ? k.clock.year : null, f = ctFigure(s, asked) ?? ctFigure(s, null)!;
  const years = M.years.filter((y) => y >= s.series[0]!.year), by = new Map(s.series.map((x) => [x.year, x.teu]));
  return k.sec(t('dz.ctn.title'), [
    k.caveat(t('dz.ctn.scope')),
    k.facts([
      k.fact(t('dz.ctn.teu'), <span className="data" data-k="ctn-teu">{fmt.num(Math.round(f.teu))}</span>, { year: f.year, wide: true, source: { label: t('dz.ctn.srcShort'), url: src.url, tip: src.credit }, tipText: t('dz.ctn.teuTip') }),
    ]),
    asked != null && f.year !== asked ? k.note(t('dz.ctn.noYear', { y: asked, last: f.year })) : null,
    years.length > 1 ? <Histogram key="h" bins={years.map((y) => ({ x: y, value: by.get(y) ?? 0, label: by.has(y) ? `${y}: ${fmt.num(Math.round(by.get(y)!))}` : t('dz.ctn.gap', { y }) }))} h={52} highlight={f.year} label={t('dz.ctn.series', { a: years[0]!, b: years[years.length - 1]! })} /> : null,
    years.length > 1 ? <p key="hx" className="dz-note" data-k="ctn-span">{t('dz.ctn.span', { a: years[0]!, b: years[years.length - 1]!, n: fmt.num(s.series.length) })}</p> : null,
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
    onMap,
  ], { id: 'containers' });
}

/**
 * Arms companies (curated/arms.json): the state's companies on SIPRI's Top 100 for the list's year, as SIPRI publishes
 * them, with two figures worked out here and labelled so (how many, and the sum of their arms revenues). The list is
 * not part of the first load: until the reader asks for it (here, or by opening the Defense industries lens) the
 * section shows a button and no figure.
 */
function armsSec(c: Country, k: Kit) {
  const { t, pick: L, fmt } = k;
  const A = getArms();
  const onMap = (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="arms-map" onClick={() => atlas.set({ lens: 'arms', view: null })}>
      <Icon name="globe" size={16} /><span>{t('dz.ar.map')}</span>
    </button>
  );
  if (!A) {
    return k.sec(t('dz.ar.title'), [
      k.note(t(armsFailed() ? 'dz.ar.failed' : 'dz.ar.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="arms-load" onClick={fetchArms}><Icon name="factory" size={16} /><span>{t('dz.ar.load')}</span></button>,
    ], { id: 'arms' });
  }
  const s = A.byState.get(c.iso3), y = A.meta.year, src = { label: 'SIPRI', url: A.meta.url, tip: L(A.meta.source) };
  if (!s) return k.sec(t('dz.ar.title'), [k.empty(t('dz.ar.none', { y })), onMap], { id: 'arms' });
  const letters = [...new Set(s.companies.flatMap((x) => x.notes ?? []))].filter((n) => A.meta.notes[n]).sort();
  return k.sec(t('dz.ar.title'), [
    k.facts([
      k.fact(t('dz.ar.n'), <><span className="data">{fmt.num(s.companies.length)}</span>{' '}<span className="dz-unit">{t('dz.ar.of', { n: fmt.num(A.companies.length) })}</span></>, { year: y, tipText: t('dz.ar.nTip') }),
      k.fact(t('dz.ar.sum'), k.numUnit(fmt.gdp(s.arms)), { year: y, tipText: t('dz.ar.sumTip') }),
    ]),
    <ol key="list" className="dz-arms" data-k="dz-arms">
      {s.companies.map((x) => (
        <li key={x.rank}>
          <span className="num dz-arms-r">{t('dz.ar.rank', { n: fmt.num(x.rank) })}</span>
          <span className="dz-arms-n"><bdi dir="ltr">{x.name}</bdi>{x.notes?.length ? <sup>{x.notes.join(' ')}</sup> : null}</span>
          <span className="num dz-arms-v">{fmt.gdp(x.arms)}</span>
        </li>
      ))}
    </ol>,
    ...letters.map((n) => k.note(`${n}: ${L(A.meta.notes[n])}`)),
    k.note(t('dz.ar.note', { y })),
    k.clock.on && k.clock.year !== y ? k.note(t('dz.ar.today', { y })) : null,
    <p key="src" className="dz-note" data-k="dz-arms-src"><a href={src.url} target="_blank" rel="noreferrer">{src.tip}</a></p>,
    onMap,
  ], { id: 'arms' });
}

/** Where a state's latest military spending stands among the states SIPRI publishes a figure for (1 is the largest). */
export function milRank(db: Kit['db'], iso: string): { rank: number; of: number } | null {
  const list = [...db.countries.values()].filter((x) => x.military).sort((a, b) => b.military!.usd - a.military!.usd);
  const i = list.findIndex((x) => x.iso3 === iso);
  return i < 0 ? null : { rank: i + 1, of: list.length };
}

/**
 * Defense spending (curated/military.json): SIPRI's latest figure for the state, its share of GDP, and two figures worked
 * out here and labelled so: its place among the states with a figure, and its share of SIPRI's world total (only when
 * both are for the same year). A state SIPRI publishes nothing for says so and shows no number.
 */
function defense(c: Country, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const mil = db.military, m = c.military;
  const src = (gdp = false) => ({ label: 'SIPRI', url: gdp ? mil.urlGdp : mil.url, tip: L(mil.source) });
  const onMap = (
    <button key="map" type="button" className="btn dz-wide-btn" data-act="defense-map" onClick={() => atlas.set({ lens: 'defense', view: null })}>
      <Icon name="globe" size={16} /><span>{t('dz.df.map')}</span>
    </button>
  );
  if (!m) return k.sec(t('dz.df.title'), [k.empty(t('dz.df.none')), mil.note ? k.note(L(mil.note)) : null, onMap], { id: 'defense' });
  const r = milRank(db, c.iso3);
  return k.sec(t('dz.df.title'), [
    k.facts([
      k.fact(t('dz.df.usd'), k.numUnit(fmt.gdp(m.usd / 1e6)), { year: m.y, source: src(), tipText: t('dz.df.usdTip') }),
      m.gdp != null ? k.fact(t('dz.df.gdp'), <span className="data">{fmt.pct(m.gdp, 1)}</span>, { year: m.y, source: src(true) }) : null,
      r ? k.fact(t('dz.df.rank'), <><span className="data">{fmt.num(r.rank)}</span>{' '}<span className="dz-unit">{t('dz.df.rankOf', { n: fmt.num(r.of) })}</span></>, { tipText: t('dz.df.rankTip') }) : null,
      m.y === mil.world.y ? k.fact(t('dz.df.share'), <span className="data">{fmt.pct((100 * m.usd) / mil.world.usd, (100 * m.usd) / mil.world.usd < 1 ? 2 : 1)}</span>, { year: m.y, tipText: t('dz.df.shareTip', { w: fmt.gdp(mil.world.usd / 1e6), y: mil.world.y }) }) : null,
    ]),
    k.note(t('dz.df.note')),
    k.clock.on && k.clock.year !== m.y ? k.note(t('dz.df.today', { y: m.y })) : null,
    onMap,
  ], { id: 'defense' });
}

/** Nuclear profile (curated/nuclear.json): status, SIPRI warhead estimate, NPT, civil use, weapon-free zone, sources. */
function nuclear(c: Country, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const n = c.nuclear;
  const zones = n.zones.map((id) => db.nuclear.zoneById.get(id)).filter((z) => !!z);
  const sites = (db.nuclear.sites ?? []).filter((x) => x.iso3 === c.iso3);
  const plants = n.plants.map((id) => db.plantById.get(id)).filter((p) => !!p).sort((a, b) => (b.mw.operating + b.mw.suspended) - (a.mw.operating + a.mw.suspended));
  const T = db.nuclear.treaties;
  const inTreaties = !!T && (['npt', 'ctbt', 'tpnw'] as const).some((tr) => T[tr][c.iso3]);
  if (!n.weapons && !n.civil && !n.warheads && !zones.length && !n.plants.length && !sites.length && (!n.npt || n.npt === 'party') && !inTreaties) return null;
  const w = db.nuclear.warheads, fl = db.nuclear.fleet;
  // a treaty's status and its year (of ratification, signature or withdrawal), from the parties lists
  const treaty = (tr: TreatyId, i: number) => {
    const v = T?.[tr][c.iso3];
    return k.fact(L(NUCLEAR_TREATIES[tr]), v ? `${L(TREATY_STATUS[tr][v[0]])}${v[1] ? ` (${v[1]})` : ''}` : t('dz.nc.notParty'), {
      text: true, wide: true, source: T ? { label: T.publisher, url: T.sources[i]!, tip: L(T.note) } : undefined,
    });
  };
  const host = n.host ? db.countries.get(n.host) : undefined;
  const facts = k.facts([
    k.fact(t('dz.nc.status'), n.weapons ? L(NUCLEAR_STATUS[n.weapons]) : t('dz.nc.noWeapons'), { text: true, wide: true }),
    n.warheads ? k.fact(t('dz.nc.warheads'), <span className="data">{fmt.num(n.warheads)}</span>, {
      year: w.year, tipText: L(w.metric), source: { label: w.publisher, url: w.sources[0], tip: L(w.metric) },
    }) : null,
    host ? k.fact(t('dz.nc.host'), k.cchip(host.iso3), { text: true }) : null,
    T?.npt[c.iso3] ? treaty('npt', 0) : k.fact(t('dz.nc.npt'), n.npt ? L(NUCLEAR_NPT[n.npt]) : '—', { text: true }),
    T ? treaty('ctbt', 1) : null,
    T ? treaty('tpnw', 2) : null,
    k.fact(t('dz.nc.civil'), n.civil ? L(NUCLEAR_CIVIL[n.civil]) : t('dz.nc.noCivil'), { text: true }),
    ...(n.fleet && (n.fleet.reactors || n.fleet.building) ? [
      k.fact(t('dz.nc.fleet'), <span className="data">{fmt.num(n.fleet.reactors)}</span>, { year: fl.year, tipText: L(fl.note), source: { label: fl.publisher, url: fl.sources[0], tip: L(fl.note) } }),
      n.fleet.mwe ? k.fact(t('dz.nc.fleetMw'), <><span className="data">{fmt.num(n.fleet.mwe)}</span>{' '}<span className="dz-unit">{t('dz.pl.mw')}</span></>, { year: fl.year, source: { label: fl.publisher, url: fl.sources[0] } }) : null,
      k.fact(t('dz.nc.fleetBuilding'), <span className="data">{fmt.num(n.fleet.building)}</span>, { year: fl.year, source: { label: fl.publisher, url: fl.sources[0] } }),
    ] : []),
    zones.length ? k.fact(t('dz.nc.zone'), k.listJoin(zones.map((z) => `${L(z.treaty)} (${z.year})`)), { text: true, wide: true }) : null,
  ]);
  const record = db.raw.nuclear.countries[c.iso3];
  const zoneSources = [...new Set(zones.flatMap((z) => z.sources))];
  return k.sec(t('dz.nc.title'), [
    facts,
    w.history ? arms(c.iso3, w.history, k) : null,
    n.note ? k.prose(L(n.note), { cls: 'sm', clamp: false }) : null,
    plants.length ? <div className="chips dz-chips" key="pl" aria-label={t('dz.nc.plants')}>{plants.map((p) => k.kchip('plant', p.id, L(p), { lead: <Icon name="atom" size={13} />, isos: [p.iso3] }))}</div> : null,
    sites.length ? <div className="chips dz-chips" key="ns" aria-label={t('dz.nc.sites')}>{sites.map((x) => k.kchip('nsite', x.id, L(x), { lead: <Icon name="atom" size={13} />, isos: [x.iso3] }))}</div> : null,
    record?.sources?.length ? k.provenance(record) : zoneSources.length ? k.provenance({ sources: zoneSources }) : null,
  ], { id: 'nuclear' });
}

/** FAS's yearly military stockpile for a state, from its first armed year: a column a year, the peak picked out. */
function arms(iso: string, H: WarheadHistory, k: Kit) {
  const { t, pick: L, fmt } = k;
  const v = H.values[iso], start = v ? v.findIndex((x) => x > 0) : -1;
  if (!v || start < 0) return null;
  const year = (i: number) => H.from + i, end = v.length - 1;
  const peak = v.reduce((b, x, i) => (x > v[b]! ? i : b), 0);
  const bins = v.slice(start).map((n, i) => ({ x: year(start + i), value: n, label: esc(`${year(start + i)}: ${fmt.num(n)}`) }));
  return (
    <div className="dz-arms" key="arms">
      <p className="dz-arms-h">{t('dz.nc.stockH', { a: year(start), b: year(end) })}</p>
      <p className="dz-arms-m">{t('dz.nc.stockPeak', { n: fmt.num(v[peak]!), y: year(peak) })}{v[end] !== v[peak] ? ` · ${t('dz.nc.stockNow', { n: fmt.num(v[end]!), y: year(end) })}` : ''}</p>
      <div className="dz-arms-c" dir="ltr">
        <Histogram bins={bins} h={52} highlight={year(peak)} label={t('dz.nc.stockH', { a: year(start), b: year(end) })} />
        <div className="dz-arms-ax"><span className="data">{year(start)}</span><span className="data">{year(end)}</span></div>
      </div>
      {k.note(`${L(H.metric)}. ${L(H.note)}`)}
      {k.provenance({ sources: H.sources })}
    </div>
  );
}

/** A source link's name: a Wikipedia page's title, or the publisher. */
export function srcLabel(u: string) {
  const wiki = u.match(/wikipedia\.org\/wiki\/(.+)$/);
  if (wiki) return `${decodeURIComponent(wiki[1]!).replace(/_/g, ' ')} (Wikipedia)`;
  if (u.includes('pewresearch.org')) return 'Pew Research Center';
  if (u.includes('ourworldindata.org')) return 'Our World in Data';
  return hostOf(u);
}

function religion(c: Country, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const r = c.religion;
  if (!r) return <>{k.sec(null, k.empty(t('dz.rel.none')), { cls: 'first' })}{k.sec(t('dz.rel.method'), k.prose(L(db.religion.methodNote)))}</>;
  const base = db.religion.baseline;
  // the estimates are compared to a tenth of a point
  const shareText = (s: ReligionShare | undefined) => (s === undefined ? '—' : Array.isArray(s) ? fmt.pctRange(s[0], s[1], 1) : fmt.pct(s, 1));
  const parts = r.sorted.map(([tid, p]) => ({ label: k.tradName(tid), value: p, color: traditionColor(tid) }));
  const sum = parts.reduce((s, p) => s + p.value, 0);
  // the largest religion and, for one with branches, its largest branch: as the majority map draws them
  const big = largestReligion(r), fam = RELIGION_FAMILIES.find((f) => f.id === big?.id);
  const famName = L(fam), br = fam && fam.members.length > 1 ? largestBranch(r, fam.id) : null;
  const side = k.facts([
    big ? k.fact(t('dz.rel.largest'), <>{k.sw(familyColor(big.id))}{famName}</>, { text: true, wide: true }) : null,
    br ? k.fact(t('dz.rel.largestBranch'), br.tied ? <span className="dz-rel-tie">{t('dz.rel.tied', { a: k.tradName(br.tied[0]), b: k.tradName(br.tied[1]) })}</span>
      : br.id === fam!.members[0] ? <span className="dz-rel-tie">{t('dz.rel.branchNone')}</span>
        : <>{k.sw(traditionColor(br.id))}{k.tradName(br.id)}</>, { text: true, wide: true }) : null,
    k.fact(t('dz.rel.diversity'), <span className="data">{fmt.pct(r.diversity * 100)}</span>, { tipText: t('dz.rel.diversityTip'), wide: true }),
    base ? k.fact(t('dz.rel.source'), base.publisher, { year: r.year, text: true, wide: true, source: { label: t('dz.rel.pewMethod'), url: base.sources[0] } }) : null,
  ]);
  const bars = r.sorted.map(([tid, p]) => {
    const label = k.tradName(tid), range = r.ranges[tid];
    const v = range ? fmt.pctRange(range[0], range[1]) : fmt.pct(p, shareDigits(p));
    return { label, value: p, color: traditionColor(tid), valueLabel: range ? v : undefined, range, tip: `<b>${esc(label)}</b> ${esc(v)}` };
  });
  const unsplit = r.groups.muslim !== undefined || r.groups.christian !== undefined || Object.keys(r.ranges).length > 0;
  // other estimates of a contested total, beside Pew's, with the range they span
  let estimates: ReactNode = null;
  if (r.estimates?.length) {
    const fams = [...new Set(r.estimates.flatMap((e) => Object.keys(e.groups)))];
    const famName = (f: string) => L(RELIGION_FAMILIES.find((x) => x.id === f));
    const pew = (f: string) => r.families.find(([x]) => x === f)?.[1];
    estimates = k.sec(t('dz.rel.estimates'), [
      <div className="dz-hum-wrap" key="t">
        <table className="dz-hum dz-rel-est">
          <thead><tr><th scope="col">{t('dz.rel.estBy')}</th>{fams.map((f) => <th key={f} scope="col">{famName(f)}</th>)}</tr></thead>
          <tbody>
            {base ? <tr><th scope="row">{base.publisher}{' '}<span className="dz-yr data">{r.year}</span></th>{fams.map((f) => <td key={f} className="data">{shareText(pew(f))}</td>)}</tr> : null}
            {r.estimates.map((e, i) => (
              <tr key={i}>
                <th scope="row"><a href={e.source} target="_blank" rel="noopener" data-tip={esc(srcLabel(e.source))}>{L(e.by)}<Icon name="external" size={11} /></a>{' '}<span className="dz-yr data">{e.year}</span></th>
                {fams.map((f) => <td key={f} className="data">{shareText(e.groups[f])}</td>)}
              </tr>
            ))}
            <tr className="dz-rel-range"><th scope="row">{t('dz.rel.range')}</th>{fams.map((f) => <td key={f} className="data">{shareText(r.ranges[f])}</td>)}</tr>
          </tbody>
        </table>
      </div>,
      k.note(t('dz.rel.estNote')),
    ], { count: r.estimates.length });
  }
  return <>
    {k.sec(null, <div className="dz-donut">
      <Donut parts={parts} size={128} thickness={15} total={Math.max(100, sum)} label={t('dz.rel.title')} center={big ? fmt.pct(big.share, big.digits) : ''} sub={famName} />
      <div className="dz-donut-side">{side}</div>
    </div>, { cls: 'first' })}
    {r.contested ? k.sec(null, k.caveat(t('dz.rel.contested'))) : null}
    {k.sec(t('dz.rel.shares'), [
      <BarList key="b" rows={bars} unit="%" max={100} />,
      unsplit ? k.note(t('dz.rel.unsplit')) : null,
      r.denScale ? k.note(t('dz.rel.denScale', { f: fmt.num(r.denScale, 2) })) : null,
    ], { count: parts.length })}
    {r.sect ? k.sec(t('dz.rel.split'), [k.prose(L(r.sect)), k.note(r.sect.basis === 'citizens'
      ? t('dz.rel.splitCitizens', { p: fmt.pct(r.sect.citizens ?? 0, 1), y: r.sect.citizensYear ?? '' })
      : t(r.sect.basis === 'muslims' ? 'dz.rel.splitMuslims' : 'dz.rel.splitPop'))]) : null}
    {religionChangeSec(c, k)}
    {communities(c, k)}
    {estimates}
    {religiousConflicts(c, k)}
    {r.note ? k.sec(t('dz.rel.note'), k.prose(L(r.note as Bi))) : null}
    {k.sec(t('dz.rel.sources'), <p className="dz-pv">
      {r.lastChecked ? <span className="dz-pv-m">{t('dz.pv.verified', { d: fmt.date(r.lastChecked) })}</span> : null}
      <span className="dz-pv-s">{(r.sources ?? []).map((u, i) => (
        <Fragment key={u}>{i ? ' · ' : ''}<a href={u} target="_blank" rel="noopener">{srcLabel(u)}<Icon name="external" size={11} /></a></Fragment>
      ))}</span>
    </p>)}
    {k.sec(t('dz.rel.method'), k.prose(L(db.religion.methodNote)))}
  </>;
}

/** Pew's 2010 and 2020 figures for each religion side by side, as shares (with the change in points) or as followers
 *  (with the change in number and in percent): both years from one dataset. */
function religionChangeSec(c: Country, k: Kit) {
  const { t, db } = k;
  const r = c.religion, meta = db.religion.change;
  if (!r?.change || !meta) return null;
  return k.sec(t('dz.rel.change', { y0: meta.from, y1: meta.to }), <ReligionChange r={r} k={k} />);
}

function ReligionChange({ r, k }: { r: CountryReligion; k: Kit }) {
  const { t, pick: L, fmt, db, lang } = k;
  const meta = db.religion.change!, ch = r.change!, nn = r.changeN;
  const [counts, setCounts] = useState(false);
  const byCounts = counts && !!nn;
  // a religion under a twentieth of a point in both years, or under Pew's 10,000 in both, is left out
  const rows = RELIGION_FAMILIES.map((f) => ({ f, v: ch[f.id] ?? ([0, 0] as [number, number]), n: nn?.[f.id] }))
    .filter(({ v, n }) => (byCounts ? !!n : Math.max(v[0], v[1]) >= 0.05))
    .sort((a, b) => (byCounts ? (b.n![1] ?? 0) - (a.n![1] ?? 0) : 0) || b.v[1] - a.v[1]);
  const share = (v: number) => fmt.pct(v, 1); // to a tenth, as the change is
  // the sign, the figure and the percent sign isolated together, so that an Arabic line keeps them in order
  const signedPct = (p: number) => { const v = Math.round(p); return v ? `\u2066${v > 0 ? '+' : '\u2212'}${fmt.pct(Math.abs(v))}\u2069` : fmt.pct(0); };
  const people = (n: number | null) => (n === null ? <span className="dz-rel-few">{t('dz.rel.under10k')}</span> : fmt.compact(n));
  const cells = ({ v, n }: (typeof rows)[number]) => {
    if (!byCounts) {
      const d = Math.round((v[1] - v[0]) * 10) / 10;
      return [share(v[0]), share(v[1]), fmtSigned(d, lang, 1, true)];
    }
    const [a, b] = n!;
    const d = a !== null && b !== null ? b - a : null;
    return [people(a), people(b), d === null ? '—' : <>{fmtSignedCompact(d, lang)}{a ? <span className="dz-rel-pc">{signedPct((d / a) * 100)}</span> : null}</>];
  };
  return <>
    {nn ? (
      <div className="dz-rel-chgsw" role="group" aria-label={t('dz.rel.changeBy')}>
        <button type="button" className="chip" aria-pressed={!byCounts} onClick={() => setCounts(false)}>{t('dz.rel.byShare')}</button>
        <button type="button" className="chip" aria-pressed={byCounts} onClick={() => setCounts(true)}>{t('dz.rel.byCount')}</button>
      </div>
    ) : null}
    <div className="dz-hum-wrap">
      <table className="dz-hum dz-rel-chg" data-by={byCounts ? 'count' : 'share'}>
        <thead><tr>
          <th scope="col">{t('dz.rel.religion')}</th>
          <th scope="col" className="data">{meta.from}</th><th scope="col" className="data">{meta.to}</th>
          <th scope="col">{t(byCounts ? 'dz.rel.changeN' : 'dz.rel.changePts')}</th>
        </tr></thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.f.id} data-fam={x.f.id}>
              <th scope="row">{k.sw(familyColor(x.f.id))}{L(x.f)}</th>
              {cells(x).map((v, i) => <td key={i} className={i === 2 ? 'data dz-rel-d' : 'data'}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {k.note(L(byCounts ? meta.countsNote : meta.note))}
  </>;
}

/** The communities with their own figures here: each estimate as its source gives it, who gave it, and the span. */
function communities(c: Country, k: Kit) {
  const { t, pick: L, fmt } = k;
  const r = c.religion!;
  const ids = Object.keys(r.communities ?? {});
  if (!ids.length) return null;
  const pct = (s: ReligionShare) => (Array.isArray(s) ? fmt.pctRange(s[0], s[1], 1) : fmt.pct(s, s < 1 ? 2 : 1));
  const given = (e: CommunityEstimate) => {
    // a range of counts reads left to right inside Arabic text
    if (e.count !== undefined) return t('dz.rel.people', { n: Array.isArray(e.count) ? `\u2066${fmt.num(e.count[0])}–${fmt.num(e.count[1])}\u2069` : fmt.num(e.count) });
    if (e.of) return t('dz.rel.ofMuslims', { v: pct(e.of.share) });
    return '';
  };
  const above: string[] = [];
  const rows = ids.flatMap((cid) => {
    const ests = r.communities![cid]!, span = r.community[cid]!;
    const name = k.tradName(cid);
    if (span.above !== undefined) above.push(t('dz.rel.above', { name, fam: L(RELIGION_FAMILIES.find((f) => f.id === FAMILY_OF[cid])), v: fmt.pct(span.above, 1) }));
    return ests.map((e, i) => (
      <tr key={`${cid}:${i}`}>
        {i === 0 ? <th scope="rowgroup" rowSpan={ests.length}>{k.sw(traditionColor(cid))}{name}
          {ests.length > 1 && !span.upTo ? <span className="dz-rel-span">{fmt.pctRange(span.lo, span.hi, 1)}</span> : null}</th> : null}
        <td className="data">{e.max ? t('dz.rel.upTo', { v: pct(e.share) }) : pct(e.share)}</td>
        <td>{[given(e), e.note ? L(e.note) : ''].filter(Boolean).join(k.lang === 'ar' ? '؛ ' : '; ')}</td>
        <td><a href={e.source} target="_blank" rel="noopener" data-tip={esc(srcLabel(e.source))}>{L(e.by)}<Icon name="external" size={11} /></a>{e.year ? <>{' '}<span className="dz-yr data">{e.year}</span></> : null}</td>
      </tr>
    ));
  });
  return k.sec(t('dz.rel.communities'), [
    <div className="dz-hum-wrap" key="t">
      <table className="dz-hum dz-rel-est dz-rel-com">
        <thead><tr><th scope="col">{t('dz.rel.community')}</th><th scope="col">{t('dz.rel.ofPop')}</th><th scope="col">{t('dz.rel.given')}</th><th scope="col">{t('dz.rel.estBy')}</th></tr></thead>
        <tbody>{rows}</tbody>
      </table>
    </div>,
    ...above.map((x, i) => <Fragment key={`a${i}`}>{k.caveat(x)}</Fragment>),
    k.note(t('dz.rel.comNote')),
  ], { count: ids.length });
}

/** The conflicts this state is a party to whose files record a religious dimension. */
function religiousConflicts(c: Country, k: Kit) {
  const { t, pick: L, db } = k;
  const list = c.conflicts.map((id) => db.conflictById.get(id) as ConflictX | undefined).filter((x): x is ConflictX => !!x?.religion).sort(byRank);
  if (!list.length) return null;
  return k.sec(t('dz.rel.conflicts'), k.rows(list.map((cf) => k.conflictRow(cf, {
    sub: <><span className="dz-sevlab">{k.sevName(cf.severity)}</span><span className="dz-one">{cf.religion!.kinds.map((x) => L(RELIGION_CONFLICT_KINDS[x as keyof typeof RELIGION_CONFLICT_KINDS])).join(' · ')}</span></>,
  }))), { count: list.length });
}

function peoples(c: Country, k: Kit) {
  const { t, fmt, db } = k;
  const gs = c.groups.map((id) => db.ethnic.groups.get(id)).filter((g) => !!g);
  const warn = k.caveat(k.pickKey(db.ethnic.meta as object | null, 'warning'));
  if (!gs.length) return <>{k.sec(null, k.empty(t('dz.p.none', { n: fmt.num(db.stats.groups) })), { cls: 'first' })}{k.sec(null, warn)}</>;
  return <>{k.sec(t('dz.p.title'), k.rows(gs.map(k.groupRow)), { count: gs.length, cls: 'first' })}{k.sec(null, warn)}</>;
}

function conflicts(c: Country, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const get = (id: string) => db.conflictById.get(id) as ConflictX | undefined;
  const partyT = conflictsInTime(c.conflicts.map(get).filter((x) => !!x), k.clock), extT = conflictsInTime([...new Set(c.external)].map(get).filter((x) => !!x), k.clock);
  const party = partyT.shown.sort(byRank), ext = extT.shown.sort(byRank);
  const extRows = ext.map((cf) => {
    const ep = extPowers(cf).find((e) => e.iso3 === c.iso3);
    return k.conflictRow(cf, {
      meta: ep?.kind ? k.kindPill(ep.kind) : null,
      sub: <><span className="dz-sevlab">{k.sevName(cf.severity)}</span>{ep ? L(ep.role) : ''}</>,
    });
  });
  return <>
    {k.sec(t('dz.c.party'), [party.length ? k.rows(party.map((cf) => k.conflictRow(cf))) : partyT.outside ? k.noneIn('') : k.empty(t('dz.c.noParty', { n: fmt.num(db.conflicts.length) })), k.timeNote(partyT, 'dz.tm.later')], { count: party.length, cls: 'first' })}
    {k.sec(t('dz.c.external'), [ext.length ? k.rows(extRows) : extT.outside ? k.noneIn('') : k.empty(t('dz.c.noExternal')), k.timeNote(extT, 'dz.tm.later')], { count: ext.length, id: 'external' })}
  </>;
}

function relations(c: Country, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const iso = c.iso3;
  // with the year on: one list, the ties in force that year (ended ones among them, each with its period)
  const inTime = tiesOf(db, iso, k.clock), on = k.clock.on;
  const edges = inTime.shown as EdgeX[];
  const past = on ? [] : c.pastEdges.map((id) => db.edgeById.get(id) as EdgeX | undefined).filter((e) => !!e).sort((a, b) => String(a.since).localeCompare(String(b.since)));
  const asOf = on ? [k.note(t('dz.tm.ties', { y: k.clock.year })), k.timeNote(inTime)] : [];
  const pastSec = past.length ? k.sec(t('dz.r.past'), [k.note(t('dz.r.pastNote')), k.rows(past.map((e) => {
    const partner = e.a === iso ? e.b : e.a;
    return (
      <div key={e.id} className="dz-rel" data-hl={partner}>
        <div className="dz-rel-h">{k.cchip(partner)}<span className="dz-b-ty">{k.sw(edgeVar(e.type))}{L(db.relations.edgeTypeById.get(e.type) as Partial<Bi>)}</span>{k.kindPill(e.kind)}{k.period(e.since, e.validTo)}</div>
        {k.prose(L(e), { clamp: false, cls: 'sm' })}
        {e.evidence?.some((x) => x.quote) ? k.cite(e) : k.provenance(e)}
      </div>
    );
  }))], { id: 'past', count: past.length }) : null;
  if (on && !edges.length) return k.sec(null, [k.noneIn(''), ...asOf.slice(1), k.networkBtn()], { cls: 'first' });
  if (!edges.length && past.length) return <>{k.sec(null, [k.note(t('dz.r.hint')), k.networkBtn()], { cls: 'first dz-tight' })}{pastSec}</>;
  if (!edges.length) return k.sec(null, [k.empty(t('dz.r.none', { n: fmt.num(db.relations.edges.length) })), k.networkBtn()], { cls: 'first' });
  const seen = new Set<string>();
  const groups = db.relations.edgeTypes.map((et) => {
    const list = edges.filter((e) => e.type === et.id).sort((a, b) => (b.weight || 0) - (a.weight || 0));
    if (!list.length) return null;
    const items = list.map((e) => {
      const partner = e.a === iso ? e.b : e.a;
      const bil = !seen.has(partner) ? db.bilateralFor(iso, partner) as Bi | null : null;
      seen.add(partner);
      const weight = t('dz.r.weight', { n: e.weight ?? 0 });
      return (
        <div key={e.id} className="dz-rel" data-hl={partner}>
          <div className="dz-rel-h">{k.cchip(partner)}{k.kindPill(e.kind)}{on ? k.period(e.since, e.validTo) : null}
            {e.contested ? <span className="pill warn" data-tip={esc(t('dz.r.contestedTip'))}><Icon name="alert" size={12} />{t('dz.r.contested')}</span> : null}
            {e.weight ? <span className="dz-weight" data-tip={esc(weight)}><Pips n={e.weight} of={5} color={edgeVar(e.type)} /><span className="vh">{weight}</span></span> : null}
            {k.confidencePill(e.confidence)}
          </div>
          {k.prose(L(e), { clamp: false, cls: 'sm' })}
          {e.evidence?.some((x) => x.quote) ? k.cite(e) : k.provenance(e)}
          {e.sinceEvidence?.length ? <>{k.note(t('dz.r.sinceEv', { d: fmt.date(e.since!) }) + (e.sinceBasis ? ' ' + L(e.sinceBasis) : ''))}{k.cite({ evidence: e.sinceEvidence })}</> : null}
          {bil ? <div className="dz-bi"><p className="dz-bi-h">{t('dz.r.bilateral')}</p>{k.prose(L(bil), { cls: 'sm' })}{k.provenance(bil as Provenance)}</div> : null}
        </div>
      );
    });
    return <Fragment key={et.id}>{k.sec(L(et as Partial<Bi>), k.rows(items), { count: list.length, lead: k.sw(edgeVar(et.id)) })}</Fragment>;
  });
  return <>{k.sec(null, [...asOf, k.note(t('dz.r.hint')), k.networkBtn()], { cls: 'first dz-tight' })}{groups}{pastSec}</>;
}

const actorsIn = (c: Country, k: Kit) => k.db.graph.actors.filter((a) => a.countries.includes(c.iso3));

/**
 * Actors: the non-state actors and organisations the atlas records in this state (actors.json `countries`), by type,
 * and the backing, arming and fighting links that name the state itself, each with its basis and evidence.
 */
function actors(c: Country, k: Kit) {
  const { t, pick: L, db } = k;
  const list = actorsIn(c, k);
  const pool = db.graph.linksFor(`state:${c.iso3}`), linksT = linksInTime(pool, k.clock), links = linksT.shown;
  if (!list.length && !pool.length) return k.sec(null, k.empty(t('dz.ca.none', { n: k.fmt.num(db.graph.actors.length) })), { cls: 'first' });
  const types = [...db.graph.actorTypes.keys()].filter((ty) => list.some((a) => a.type === ty));
  return <>
    {k.sec(t('dz.ca.here'), list.length ? [
      ...types.map((ty) => (
        <div key={ty} className="dz-ca-g" data-type={ty}>
          <p className="dz-ca-h">{L(db.graph.actorTypes.get(ty))}</p>
          <div className="chips dz-chips">{list.filter((a) => a.type === ty).map((a) => k.kchip('actor', a.id, L(a), { isos: a.countries }))}</div>
        </div>
      )),
      k.note(t(k.clock.on ? 'dz.ca.hereNoteYear' : 'dz.ca.hereNote')),
    ] : k.empty(t('dz.ca.here0')), { id: 'here', count: list.length, cls: 'first' })}
    {k.sec(t('dz.ca.links'), links.length ? [k.rows(links.map((l) => linkRow(l, k))), k.timeNote(linksT), k.note(t('dz.kg.linksNote'))]
      : pool.length ? [k.noneIn(''), k.timeNote(linksT)] : k.empty(t('dz.ca.links0')), { id: 'links', count: links.length })}
  </>;
}

/** Electricity: the state's capacity in operation by type (GEM's integrated power tracker, loaded on first use). */
function electricity(c: Country, k: Kit) {
  const { t, pick: L, fmt } = k;
  const pc = powerCountries()?.[c.iso3];
  const op = pc?.op ?? {};
  const total = POWER_TYPES.reduce((a, ty) => a + (op[ty] ?? 0), 0);
  if (!total) return null;
  const con = POWER_TYPES.reduce((a, ty) => a + (pc?.con?.[ty] ?? 0), 0);
  const gw = (mw: number) => fmt.num(mw / 1000, mw < 10000 ? 1 : 0);
  // the share sits in the label (the text face), the GW in the value column (numbers only, for the number face)
  const rows = POWER_TYPES.filter((ty) => op[ty]).sort((a, b) => op[b]! - op[a]!).map((ty) => {
    const share = (100 * op[ty]!) / total;
    return {
      name: L(POWER_LABEL[ty]), value: share, color: powerVar(ty),
      label: <>{L(POWER_LABEL[ty])}{' '}<span className="dz-alt">{fmt.pct(share, share < 1 ? 1 : 0)}</span></>,
      valueLabel: fmt.num(op[ty]! / 1000, op[ty]! < 10000 ? 1 : 0),
      tip: `<b>${esc(L(POWER_LABEL[ty]))}</b> ${esc(fmtMW(op[ty]!, k.lang))}`,
    };
  });
  return k.sec(t('pw.dz.mixTitle'), [
    <StackBar key="s" parts={rows.map((r) => ({ label: r.name, value: r.value, color: r.color }))} total={100} label={t('pw.dz.mixTitle')} />,
    <BarList key="b" rows={rows} max={100} unit="%" />,
    k.note(`${t('pw.dz.mixUnit')} ${con ? t('pw.dz.mixTotal', { v: gw(total), c: gw(con) }) : t('pw.dz.mixTotal0', { v: gw(total) })}`),
    k.note(t('pw.dz.mixNote')),
  ], { id: 'electricity' });
}

function resources(c: Country, k: Kit) {
  const { t, pick: L, db } = k;
  const entries = [...c.resources as ResEntryX[]].sort((a, b) => (a.rank || 99) - (b.rank || 99));
  const sites = c.sites.map((id) => db.siteById.get(id)).filter((s) => !!s);
  const chokes = c.chokepoints.map((id) => db.chokeById.get(id)).filter((p) => !!p);
  const power = electricity(c, k);
  if (!entries.length && !sites.length && !chokes.length) return power ? <>{k.sec(null, k.empty(t('dz.res.none')), { cls: 'first' })}{power}</> : k.sec(null, k.empty(t('dz.res.none')), { cls: 'first' });
  return <>
    {k.sec(t('dz.res.entries'), entries.length ? k.rows(entries.map((e, i) => k.resourceEntry(e, i))) : k.empty(t('dz.res.none')), { id: 'entries', count: entries.length, cls: 'first' })}
    {sites.length ? k.sec(t('dz.res.sites'), k.rows(sites.map(k.siteRow)), { count: sites.length }) : null}
    {chokes.length ? k.sec(t('dz.res.chokes'), k.rows(chokes.map(k.chokeRow)), { id: 'chokes', count: chokes.length }) : null}
    {power}
    {entries.length ? k.sec(null, k.note(L(db.resources.note))) : null}
  </>;
}

function history(c: Country, k: Kit) {
  const { t, fmt, db } = k;
  const evT = eventsInTime(c.events.map((id) => db.eventById.get(id) as EventX | undefined).filter((e) => !!e), k.clock), evs = evT.shown;
  if (!evs.length && evT.outside) return k.sec(null, [k.noneIn(''), k.timeNote(evT, 'dz.tm.after')], { cls: 'first' });
  if (!evs.length) {
    const [from, to] = db.timeline.range as [number, number];
    return k.sec(null, k.empty(t('dz.h.none', { n: fmt.num(db.timeline.events.length), from, to })), { cls: 'first' });
  }
  return k.sec(t('dz.h.title'), [k.eventList(evs), k.timeNote(evT, 'dz.tm.after')], { count: evs.length, cls: 'first' });
}
