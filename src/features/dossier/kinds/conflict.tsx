// Conflict dossier: status, parties, roots, energy and related tabs.

import { driversInTime, eventsInTime, linksInTime, partiesInTime } from '../../../data/time';
import { Fragment, type ReactNode } from 'react';
import { atlas } from '../../../app/store';
import { DIMENSIONS, RELIGION_CONFLICT_KINDS } from '../../../config';
import { POWER_LABEL, POWER_PICTO, POWER_TYPES, powerCountries, type PowerType } from '../../../data/power';
import type { LiveKey } from '../../../data/types';
import { esc } from '../../../ui/dom';
import { Icon } from '../../../ui/Icon';
import { Picto } from '../../../ui/Picto';
import { StackBar } from '../../../ui/charts';
import { familyColor, traditionColor } from '../../../ui/palette';
import { isCommunity, shareDigits } from '../../../data/religion';
import { powerVar } from '../../map/engine/scene';
import '../../power/strings';
import { extPowers, pickList, type ChokeX, type ConflictX, type EventX, type Panel, type ResEntryX } from '../model';
import type { Kit } from '../parts';
import { BATTLE_UNDER_ISRAEL, srcLabel } from './country';
import { driverRow, linkRow } from './graph';

const DIMS: Record<string, { ar: string; en: string }> = DIMENSIONS;

function relatedOf(cf: ConflictX, k: Kit) {
  const { db } = k;
  const eventsT = eventsInTime((cf.events ?? []).map((id) => db.eventById.get(id) as EventX | undefined).filter((e) => !!e), k.clock);
  return {
    events: eventsT.shown, eventsT,
    chokes: (cf.chokepoints ?? []).map((id) => db.chokeById.get(id) as ChokeX | undefined).filter((p) => !!p),
    res: (db.resources.entries as ResEntryX[]).filter((e) => (e.conflictIds ?? []).includes(cf.id)),
    disputed: (cf.disputed ?? []).map((id) => db.disputedById.get(id)).filter((d) => !!d),
    refs: cf.sourceRefs ?? [],
  };
}
type Related = ReturnType<typeof relatedOf>;

export function conflictPanel(id: string, k: Kit): Panel | null {
  const cf = k.db.conflictById.get(id) as ConflictX | undefined;
  if (!cf) return null;
  const { t, pick: L, fmt, db } = k;
  const plate = [k.altSpan(cf)];
  if (cf.started) plate.push(<span>{t('dz.cf.started')}{' '}<bdi className="dz-when">{fmt.date(cf.started)}</bdi></span>);
  if (cf.currentPhaseStarted) plate.push(<span>{t('dz.cf.phase')}{' '}<bdi className="dz-when">{fmt.date(cf.currentPhaseStarted)}</bdi></span>);
  const rel = relatedOf(cf, k);
  return {
    head: {
      region: L(cf.regionName), title: L(cf.name), plate,
      badges: [k.sevPill(cf.severity), k.confPill(cf)],
      // The as-of stamp stays prominent: current-status fields are not independently verified by this edition.
      extra: (
        <div className="dz-asof-row">
          <p className="dz-asof"><Icon name="clock" size={14} /><span>{t('dz.cf.asOf', { d: fmt.date(cf.statusAsOf || db.conflictsAsOf) })}</span></p>
          {k.unverifiedPill('conflict', cf.id)}
        </div>
      ),
    },
    tabs: [
      { id: 'status', label: t('dz.cf.t.status'), render: () => <>{notYet(cf, k)}{status(cf, k)}</> },
      { id: 'parties', label: t('dz.cf.t.parties'), count: pickList(k, cf.parties).length, render: () => parties(cf, k) },
      { id: 'roots', label: t('dz.cf.t.roots'), render: () => roots(cf, k) },
      // the structured, sourced reading of the same ground; shown once the file has drivers
      ...(db.graph.driversOf(cf.id).length ? [{ id: 'drivers', label: t('dz.cf.t.drivers'), count: driversInTime(db.graph.driversOf(cf.id), k.clock).shown.length, render: () => drivers(cf, k) }] : []),
      { id: 'energy', label: t('dz.cf.t.energy'), render: () => energy(cf, k) },
      { id: 'related', label: t('dz.cf.t.related'), count: rel.events.length + rel.chokes.length + rel.res.length + rel.disputed.length + rel.refs.length, render: () => related(rel, k) },
    ],
  };
}

/** With the year on and set before the conflict's recorded start: say so, since the file below describes today. */
function notYet(cf: ConflictX, k: Kit) {
  if (!k.clock.on || !cf.startYear || cf.startYear <= k.clock.year) return null;
  return k.sec(null, k.caveat(k.t('dz.tm.notYet', { y: k.clock.year, d: k.fmt.date(cf.started ?? String(cf.startYear)) })), { id: 'time', cls: 'first' });
}

function status(cf: ConflictX, k: Kit) {
  const { t, pick: L, fmt } = k;
  const recent = [...(cf.recent ?? [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const list = recent.length
    ? (
      <ol className="dz-tl dz-tl-static" role="list">
        {recent.map((r, i) => (
          <li key={`${r.date}:${i}`}><div className="dz-tl-item">
            <span className="dz-date">{fmt.date(r.date)}</span>
            <p className="dz-prose sm">{L(r)}</p>
            {r.source ? <span className="dz-src">{t('dz.sourceOf', { s: r.source })}</span> : null}
          </div></li>
        ))}
      </ol>
    )
    : k.empty(t('dz.cf.noRecent'));
  return <>
    {k.sec(t('dz.cf.now'), k.prose(L(cf.status)), { cls: 'first' })}
    {human(cf, k)}
    {k.sec(t('dz.cf.recent'), list, { count: recent.length || null })}
  </>;
}

const HUMAN_COLS: [LiveKey, string][] = [['refOrigin', 'dz.cf.hRef'], ['idps', 'dz.cf.hIdp'], ['battleDeaths', 'dz.cf.hBd']];

/** Refugees from, internally displaced and battle deaths for each state involved, from the open-data refresh. */
function human(cf: ConflictX, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const live = db.live;
  const isos = [...new Set(cf.countries)].filter((iso) => db.countries.has(iso));
  if (!live || !isos.length) return null;
  const cell = (iso: string, key: LiveKey) => {
    const s = db.countries.get(iso)!.stats[key];
    return (
      <td key={key}>
        <span className="dz-hum-v">{s ? k.numUnit(fmt.compact(s.v)) : <span className="dz-none">—</span>}</span>
        <span className="dz-hum-y data">{s?.y ?? live.indicators[key].latestYear ?? ''}</span>
      </td>
    );
  };
  const srcs = HUMAN_COLS.map(([key]) => live.indicators[key]);
  return k.sec(t('dz.cf.human'), [
    <div className="dz-hum-wrap" key="t">
      <table className="dz-hum">
        <thead><tr><th scope="col">{t('dz.cf.hCountry')}</th>{HUMAN_COLS.map(([key, label]) => <th key={key} scope="col">{t(label)}</th>)}</tr></thead>
        <tbody>{isos.map((iso) => <tr key={iso} data-hl={iso}><th scope="row">{k.cchip(iso)}</th>{HUMAN_COLS.map(([key]) => cell(iso, key))}</tr>)}</tbody>
      </table>
    </div>,
    <p className="dz-pv" key="s"><span className="dz-pv-s">{t('dz.pv.sources')}{' '}{srcs.map((ind, i) => (
      <Fragment key={ind.code}>{i ? ' · ' : ''}<a href={ind.url} target="_blank" rel="noopener" data-tip={esc(t('dz.src.liveTip', { code: ind.code, o: ind.sourceOrganization || L(ind.origin), d: fmt.date(live.retrieved) }))}>{t('dz.src.live', { o: L(ind.origin) })}<Icon name="external" size={11} /></a></Fragment>
    ))}</span></p>,
    isos.some((iso) => BATTLE_UNDER_ISRAEL.has(iso)) ? k.caveat(t('dz.hu.bdPse')) : null,
    k.note(t('dz.cf.humNote')),
  ], { id: 'human' });
}

function parties(cf: ConflictX, k: Kit) {
  const { t, pick: L } = k;
  const ps = pickList(k, cf.parties);
  const eps = extPowers(cf);
  const epRows = eps.map((e) => (
    <div key={e.iso3} className="dz-ep" data-hl={e.iso3}>
      <div className="dz-rel-h">{k.cchip(e.iso3)}{e.kind ? k.kindPill(e.kind) : null}</div>
      {k.prose(L(e.role), { clamp: false, cls: 'sm' })}
    </div>
  ));
  return <>
    {k.sec(t('dz.cf.parties'), ps.length ? <ol className="dz-parties" role="list">{ps.map((p, i) => <li key={i}>{p}</li>)}</ol> : k.empty(t('dz.none')), { count: ps.length, cls: 'first' })}
    {k.sec(t('dz.cf.externals'), eps.length ? k.rows(epRows) : k.empty(t('dz.cf.noExternals')), { count: eps.length })}
    {k.sec(t('dz.cf.countries'), k.cchips(cf.countries))}
    {graphParties(cf, k)}
  </>;
}

/** The parties as entities, and who backs or fights whom, each link with its evidence. */
function graphParties(cf: ConflictX, k: Kit) {
  const { t, db } = k;
  const pool = db.graph.linksOf(cf.id), linksT = linksInTime(pool, k.clock), links = linksT.shown;
  // the parties have no dates of their own: with the year on, the ones a dated link in force then names
  const all = cf.actors ?? [], refsT = partiesInTime(all, pool, k.clock), refs = refsT.shown;
  if (!all.length && !pool.length) return null;
  return <>
    {all.length ? k.sec(t('dz.kg.actors'), [
      refs.length ? <div key="c" className="chips dz-chips">{refs.map(k.refChip)}</div> : k.noneIn(''),
      k.clock.on ? k.note(t('dz.tm.parties', { y: k.clock.year, n: k.fmt.num(refsT.undated) })) : k.note(t('dz.kg.actorsNote')),
    ], { id: 'actors', count: refs.length }) : null}
    {pool.length ? k.sec(t('dz.kg.links'), [links.length ? k.rows(links.map((l) => linkRow(l, k))) : k.noneIn(''), k.timeNote(linksT), k.note(t('dz.kg.linksNote'))], { id: 'links', count: links.length }) : null}
  </>;
}

/** Why here: the structured drivers by category, each a separate claim with its basis, period, entities and evidence. */
function drivers(cf: ConflictX, k: Kit) {
  const { t, pick: L, db } = k;
  const inTime = driversInTime(db.graph.driversOf(cf.id), k.clock), all = inTime.shown;
  return <>
    {k.sec(null, [k.note(t('dz.kg.driversNote')), k.clock.on ? k.note(t('dz.tm.drivers')) : null, k.timeNote(inTime)], { cls: 'first' })}
    {db.graph.driverCats.map((c) => {
      const list = all.filter((d) => d.category === c.id);
      return k.sec(L(c), list.length ? k.rows(list.map((d) => driverRow(d, k))) : k.noneIn(t('dz.kg.drivers0')), { id: `drv-${c.id}`, count: list.length || null });
    })}
  </>;
}

/** The religious dimension: how religion enters it, the traditions named (each opens its panel), what the sources say. */
function religion(cf: ConflictX, k: Kit) {
  const { t, pick: L } = k;
  const r = cf.religion!;
  const kinds = r.kinds.map((x) => <span key={x} className="pill">{L(RELIGION_CONFLICT_KINDS[x as keyof typeof RELIGION_CONFLICT_KINDS])}</span>);
  const trads = r.traditions.map((id) => {
    const fam = k.db.religion.families.find((f) => f.id === id);
    // a family opens the panel of its first entry
    const open = fam ? fam.members[0]! : id;
    return <button key={id} type="button" className="pill dz-pill" onClick={() => atlas.select('religion', open, { fly: false })}>
      {k.sw(traditionColor(open))}{fam ? L(fam) : k.tradName(id)}
    </button>;
  });
  return k.sec(t('dz.cf.religion'), [
    <div key="k" className="chips dz-chips">{kinds}{r.current ? null : <span className="pill">{t('dz.cf.relPast')}</span>}</div>,
    <div key="t" className="chips dz-chips dz-rel-trads">{trads}</div>,
    k.prose(L(r.note)),
    // the pages by name: they are what the note was read from
    <p key="pv" className="dz-pv">
      {r.lastChecked ? <span className="dz-pv-m">{t('dz.pv.verified', { d: k.fmt.date(r.lastChecked) })}</span> : null}
      <span className="dz-pv-s">{t('dz.pv.sources')}{' '}{(r.sources ?? []).map((u, i) => (
        <Fragment key={u}>{i ? ' · ' : ''}<a href={u} target="_blank" rel="noopener">{srcLabel(u)}<Icon name="external" size={11} /></a></Fragment>
      ))}</span>
    </p>,
  ]);
}

/** The religious make-up of each state involved: Pew's religions as one bar, then the share of each tradition the
 *  conflict names (a range where the sources disagree, an upper bound as one, a dash where no source splits it). */
function religionMix(cf: ConflictX, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const isos = [...new Set(cf.countries)].filter((iso) => db.countries.has(iso));
  const withR = isos.filter((iso) => db.countries.get(iso)!.religion), without = isos.filter((iso) => !db.countries.get(iso)!.religion);
  if (!withR.length) return null;
  const ids = cf.religion!.traditions;
  const fam = (id: string) => db.religion.families.find((f) => f.id === id);
  const name = (id: string) => (fam(id) ? L(fam(id)) : k.tradName(id));
  const color = (id: string) => (fam(id) ? familyColor(id) : traditionColor(id));
  const pct = (v: number) => fmt.pct(v, shareDigits(v));
  const cell = (iso: string, id: string) => {
    const r = db.countries.get(iso)!.religion!;
    const nm = k.nameC(iso), none = (tip: string) => <span className="dz-none" data-tip={esc(tip)}>—</span>;
    if (isCommunity(id)) {
      const c = r.community[id];
      if (!c) return none(t('dz.cf.relNoFigure', { name: name(id), c: nm }));
      return c.upTo ? <span data-tip={esc(t('dz.cf.relUpTo'))}>{`\u2066≤${fmt.pct(c.hi, c.hi < 10 ? 1 : 0)}\u2069`}</span> : c.lo === c.hi ? pct(c.hi) : fmt.pctRange(c.lo, c.hi);
    }
    const g = r.ranges[id];
    if (g) return fmt.pctRange(g[0], g[1]);
    if (fam(id)) return pct(r.families.find(([f]) => f === id)?.[1] ?? 0);
    const v = r.groups[id];
    if (v !== undefined) return pct(v);
    // a branch with no figure: unknown where its religion's followers are not split, else none
    const base = db.religion.families.find((f) => f.members.includes(id))?.members[0];
    return base && base !== id && (r.groups[base] ?? 0) > 0 ? none(t('dz.cf.relNoSplit', { name: name(id), c: nm })) : pct(0);
  };
  const year = db.countries.get(withR[0]!)!.religion!.year ?? '';
  return k.sec(t('dz.cf.relMix'), [
    <div className="dz-hum-wrap" key="t">
      <table className="dz-hum dz-cf-relmix">
        <thead><tr>
          <th scope="col">{t('dz.cf.hCountry')}</th>
          <th scope="col">{t('dz.cf.relMixBar', { y: year })}</th>
          {ids.map((id) => <th key={id} scope="col">{k.sw(color(id))}{name(id)}</th>)}
        </tr></thead>
        <tbody>{withR.map((iso) => {
          const r = db.countries.get(iso)!.religion!;
          const parts = r.sorted.map(([tid, p]) => {
            const g = r.ranges[tid];
            return { label: k.tradName(tid), value: p, color: traditionColor(tid), text: g ? fmt.pctRange(g[0], g[1]) : pct(p), range: !!g };
          });
          return <tr key={iso} data-hl={iso}>
            <th scope="row">{k.cchip(iso)}</th>
            <td className="dz-cf-relbar"><StackBar parts={parts} total={100} height={10} label={`${t('dz.cf.relMixBar', { y: r.year ?? '' })}: ${k.nameC(iso)}`} /></td>
            {ids.map((id) => <td key={id} className="data">{cell(iso, id)}</td>)}
          </tr>;
        })}</tbody>
      </table>
    </div>,
    without.length ? k.note(t('dz.cf.relMixNone', { list: k.listJoin(without.map(k.nameC)) })) : null,
    k.note(t('dz.cf.relMixNote', { y: year })),
  ], { id: 'relmix', count: withR.length });
}

function roots(cf: ConflictX, k: Kit) {
  const { t, pick: L } = k;
  const dims = (cf.dimensions ?? []).map((d) => <span key={d} className="pill">{L(DIMS[d]) || d}</span>);
  const ethno = L(cf.ethnoReligious);
  return <>
    {k.sec(t('dz.cf.dims'), [dims.length ? <div className="chips dz-chips">{dims}</div> : null, k.prose(L(cf.dimensionNote))], { cls: 'first' })}
    {k.sec(t('dz.cf.ethno'), ethno ? k.prose(ethno) : k.empty(L(cf.ethnoReligiousNote) || t('dz.cf.noEthno')))}
    {cf.religion ? religion(cf, k) : null}
    {cf.religion ? religionMix(cf, k) : null}
    {k.sec(t('dz.cf.history'), k.prose(L(cf.history)))}
    {k.sec(t('dz.cf.causes'), k.prose(L(cf.politicalCauses)))}
    {k.sec(t('dz.cf.claims'), k.prose(L(cf.territorialClaims)))}
    {k.sec(t('dz.cf.interests'), k.prose(L(cf.strategicInterests)))}
  </>;
}

function related(rel: Related, k: Kit) {
  const { t } = k;
  if (!rel.events.length && !rel.eventsT.outside && !rel.chokes.length && !rel.res.length && !rel.disputed.length && !rel.refs.length) return k.sec(null, k.empty(t('dz.cf.noRelated')), { cls: 'first' });
  return <>
    {rel.disputed.length ? k.sec(t('dz.cf.disputed'), <div className="chips dz-chips">{rel.disputed.map((d) => k.kchip('disputed', d.id, k.pickKey(d, 'name'), { lead: <Icon name="hatch" size={13} /> }))}</div>, { count: rel.disputed.length, cls: 'first' }) : null}
    {k.sec(t('dz.cf.events'), [k.eventList(rel.events), k.timeNote(rel.eventsT, 'dz.tm.after')], { count: rel.events.length, cls: rel.disputed.length ? undefined : 'first' })}
    {k.sec(t('dz.cf.chokes'), k.rows(rel.chokes.map(k.chokeRow)), { count: rel.chokes.length })}
    {k.sec(t('dz.cf.resources'), k.rows(rel.res.map((e, i) => k.resourceEntry(e, i, { country: true }))), { count: rel.res.length })}
    {k.sec(t('dz.cf.sources'), rel.refs.length ? <ul className="dz-refs" role="list">{rel.refs.map(k.refItem)}</ul> : null, { count: rel.refs.length })}
  </>;
}

/** Show the conflict among a lens's infrastructure: the conflicts layer on, the conflict selected, the map on it. */
function showWith(cf: ConflictX, lens: 'industry' | 'pipelines') {
  atlas.set({ lens, layers: { ...atlas.get().layers, conflicts: true } });
  if (lens === 'industry') atlas.setFilter('industryMode', 'power');
  else atlas.setFilter('pipeFields', true);
  atlas.select('conflict', cf.id);
}

/**
 * Energy: the power capacity of each state involved (GEM's per-state totals, loaded on first use), and the way onto
 * the infrastructure lenses with the conflicts drawn over them.
 */
function energy(cf: ConflictX, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const pc = powerCountries();
  // nuclear plants the curated file ties to this conflict (in the line of fire, struck, occupied)
  const nuclear = db.nuclear.plants.filter((p) => p.conflictIds?.includes(cf.id));
  // and the fuel-cycle, weapons and test sites it ties to it (struck, mostly)
  const nsites = (db.nuclear.sites ?? []).filter((x) => x.conflictIds?.includes(cf.id));
  const isos = [...new Set(cf.countries)].filter((iso) => db.countries.has(iso));
  const gw = (mw: number) => (mw ? fmt.num(mw / 1000, mw < 10000 ? 1 : 0) : '—');
  const sum = (o: Partial<Record<PowerType, number>>) => POWER_TYPES.reduce((a, ty) => a + (o[ty] ?? 0), 0);
  let table: ReactNode;
  if (!pc) table = k.note(t('pw.cf.loading'));
  else {
    const rows = isos.map((iso) => {
      const op = pc[iso]?.op ?? {}, con = pc[iso]?.con ?? {};
      const top = POWER_TYPES.filter((ty) => op[ty]).sort((a, b) => op[b]! - op[a]!)[0];
      return { iso, op: sum(op), con: sum(con), top };
    });
    table = !rows.some((r) => r.op || r.con) ? k.empty(t('pw.cf.none')) : (
      <div className="dz-hum-wrap">
        <table className="dz-hum dz-pwr">
          <thead><tr>
            <th scope="col">{t('pw.cf.state')}</th><th scope="col">{t('pw.cf.op')}</th><th scope="col">{t('pw.cf.con')}</th><th scope="col">{t('pw.cf.main')}</th>
          </tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.iso} data-hl={r.iso}>
              <th scope="row">{k.cchip(r.iso)}</th>
              <td><span className="dz-hum-v data">{gw(r.op)}</span></td>
              <td><span className="dz-hum-v data">{gw(r.con)}</span></td>
              <td>{r.top ? <span className="dz-pwr-top"><Picto id={POWER_PICTO[r.top]} color={powerVar(r.top)} size={14} />{L(POWER_LABEL[r.top])}</span> : <span className="dz-none">—</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    );
  }
  const btn = (lens: 'industry' | 'pipelines', icon: string, label: string) => (
    <button key={lens} type="button" className="btn dz-wide-btn" data-act={`cf-${lens}`} onClick={() => showWith(cf, lens)}><Icon name={icon} size={16} /><span>{label}</span></button>
  );
  return <>
    {k.sec(t('pw.cf.title'), [table, pc ? k.note(`${t('pw.cf.unit')} ${t('pw.cf.note')}`) : null], { id: 'power', cls: 'first' })}
    {nuclear.length ? k.sec(t('pw.cf.nuclear'), <div className="chips dz-chips">{nuclear.map((p) => k.kchip('plant', p.id, L(p), { isos: [p.iso3] }))}</div>, { count: nuclear.length }) : null}
    {nsites.length ? k.sec(t('pw.cf.nsites'), <div className="chips dz-chips">{nsites.map((x) => k.kchip('nsite', x.id, L(x), { lead: <Icon name="atom" size={13} />, isos: [x.iso3] }))}</div>, { count: nsites.length }) : null}
    {k.sec(t('pw.cf.map'), [btn('industry', 'bolt', t('pw.cf.plants')), btn('pipelines', 'derrick', t('pw.cf.pipes'))])}
  </>;
}
