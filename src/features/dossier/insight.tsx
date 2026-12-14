// Two reading panels every place shares, as tabs of the dossier: "Across lenses" (what the other lenses record at the
// same place) and "Why here?" (the sourced drivers in the data's four categories, and the sourced links between
// timeline events), with one evidence drawer for both.
//
// The line between them is rule 5. "Across lenses" says only that records share a place: its wording never relates
// one record to another. A causal statement appears only in "Why here?", and only as the text of a sourced record,
// with its basis (documented, or an analytical assessment) beside it and its sources one click away.

import { getViolence } from '../../data/violence';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { atlas, useAtlas } from '../../app/store';
import { LENSES } from '../../config';
import { getEnergy } from '../../data/energy';
import { getIndustry } from '../../data/industry';
import { getUcdp } from '../../data/ucdp';
import { getMilsites } from '../../data/milsites';
import { getPorts } from '../../data/ports';
import { getPower } from '../../data/power';
import type { Bi } from '../../i18n/format';
import type { Driver, Edge, EventLink, Evidence } from '../../data/types';
import { WHY_KINDS, driversFor, whyHere } from '../../data/why';
import { driversInTime } from '../../data/time';
import { Icon } from '../../ui/Icon';
import { OVERLAY_BY_ID, canOverlay, overlayData, retryOverlay } from '../map/overlays';
import { CROSS_KINDS, crossLens, sectionCount, type CrossItem, type CrossSection, type Sel } from './crosslens';
import type { TabDef } from './model';
import type { Kit } from './parts';

export const INSIGHT_TABS = ['cross', 'why'] as const;
export type InsightTab = (typeof INSIGHT_TABS)[number];
export const isInsight = (id: string): id is InsightTab => (INSIGHT_TABS as readonly string[]).includes(id);

/** What the evidence drawer holds: one claim, its basis, and the evidence it rests on. */
interface EvItem {
  key: string; title: string; text: string; basis: ReactNode;
  /** What "assessed" means for this kind of claim, when it is one: an assessment is never shown as a documented fact. */
  note?: string | null;
  claim: { evidence?: Evidence[]; verified?: boolean; lastChecked?: string | null };
}

/** The evidence drawer: one open item at a time; closing returns focus to the button that opened it. */
function useDrawer() {
  const [item, setItem] = useState<EvItem | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = (it: EvItem, from: HTMLElement | null) => {
    if (item?.key === it.key) { setItem(null); return; }
    opener.current = from;
    setItem(it);
  };
  const close = () => { setItem(null); if (opener.current?.isConnected) opener.current.focus({ preventScroll: true }); };
  return { item, open, close };
}
type Drawer = ReturnType<typeof useDrawer>;

/** The button on an item that opens its evidence: the number of sources, one click from the item. */
function EvButton({ it, drawer, k }: { it: EvItem; drawer: Drawer; k: Kit }) {
  const n = it.claim.evidence?.length ?? 0, on = drawer.item?.key === it.key;
  return (
    <button type="button" className="btn ghost dz-ev-btn" data-act="evidence" aria-expanded={on} aria-controls={on ? 'dz-evd' : undefined}
      onClick={(e) => drawer.open(it, e.currentTarget)}>
      <Icon name="book" size={14} /><span>{k.t('dz.evd.open', { n: k.fmt.num(n) })}</span>
    </button>
  );
}

function EvidenceDrawer({ drawer, k }: { drawer: Drawer; k: Kit }) {
  const it = drawer.item;
  const closeRef = useRef<HTMLButtonElement>(null);
  const key = it?.key;
  useEffect(() => { if (key) closeRef.current?.focus({ preventScroll: true }); }, [key]);
  if (!it) return null;
  return (
    <section id="dz-evd" className="dz-evd" role="dialog" aria-label={k.t('dz.evd.title')}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); drawer.close(); } }}>
      <header className="dz-evd-h">
        <h3><Icon name="book" size={15} /><span>{k.t('dz.evd.title')}</span></h3>
        <button ref={closeRef} type="button" className="btn ghost icon" data-act="evd-close" aria-label={k.t('dz.evd.close')} onClick={drawer.close}><Icon name="close" size={16} /></button>
      </header>
      <div className="dz-evd-b scroll">
        <p className="dz-evd-what">{it.title}</p>
        {k.prose(it.text, { clamp: false, cls: 'sm' })}
        <div className="dz-rel-h">{it.basis}</div>
        {k.note(it.note)}
        {k.cite(it.claim)}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Across lenses

/** How many records of one group a section lists before the reader asks for the rest. */
export const CROSS_CAP = 12;
const GROUPS = ['linked:party', 'linked:external', 'linked:holds', 'linked:claims', 'linked:', 'place:'] as const;
const groupOf = (i: CrossItem) => `${i.tier}:${i.role ?? ''}`;

export function CrossPanel({ sel, k }: { sel: Sel; k: Kit }) {
  const { t, pick: L, db, lang, fmt } = k;
  const lens = useAtlas((s) => s.lens), layers = useAtlas((s) => s.layers), filters = useAtlas((s) => s.filters);
  const [more, setMore] = useState<Set<string>>(new Set());
  const drawer = useDrawer();
  const x = crossLens(db, sel, k.clock, { energy: getEnergy(), power: getPower(), industry: getIndustry(), ucdp: getUcdp(), milsites: getMilsites(), ports: getPorts(), violence: getViolence() });
  const isState = sel.kind === 'country';
  const S = { lens, layers, filters };

  const tieItem = (e: Edge): EvItem => ({
    key: `tie:${e.id}`, title: `${k.nameC(e.a)} · ${L(db.relations.edgeTypeById.get(e.type) as Partial<Bi>)} · ${k.nameC(e.b)}`,
    text: L(e as Partial<Bi>), basis: k.kindPill(e.kind), claim: e,
    note: e.kind === 'treaty' ? null : L((db.relations.edgeKinds as Record<string, Bi> | undefined)?.[e.kind]),
  });
  const row = (i: CrossItem) => {
    if (i.t === 'rec') return k.kchip(i.kind, i.id, db.nameOf(i.kind, i.id, lang), { isos: db.countriesOf(i.kind, i.id) });
    if (i.t === 'res') return <span key={`res:${i.entry.iso3}:${i.entry.type}`} className="chip dz-chip is-static" data-hl={i.entry.iso3}>{k.sw(k.resColor(i.entry.type))}{k.resTypeName(i.entry.type)}{isState ? null : ` · ${k.nameC(i.entry.iso3)}`}</span>;
    const e = i.edge;
    return (
      <div key={`tie:${e.id}`} className="dz-xl-tie" data-hl={`${e.a} ${e.b}`}>
        {isState ? k.cchip(e.a === sel.id ? e.b : e.a) : <>{k.cchip(e.a)}{k.cchip(e.b)}</>}
        <span className="dz-kg-ty">{L(db.relations.edgeTypeById.get(e.type) as Partial<Bi>)}</span>
        {k.kindPill(e.kind)}{k.period(e.since, e.validTo)}
        <EvButton it={tieItem(e)} drawer={drawer} k={k} />
      </div>
    );
  };

  const group = (sec: CrossSection, g: string, items: CrossItem[], captioned: boolean) => {
    const id = `${sec.lens}|${g}`, open = more.has(id), shown = open ? items : items.slice(0, CROSS_CAP);
    const ties = shown.filter((i) => i.t === 'tie'), chips = shown.filter((i) => i.t !== 'tie');
    return (
      <div key={g} className="dz-xl-g" data-group={g}>
        {captioned ? <p className="dz-xl-cap">{t(`dz.xl.g.${g}`)}<span className="n">{fmt.num(items.length)}</span></p> : null}
        {chips.length ? <div className="chips dz-chips">{chips.map(row)}</div> : null}
        {ties.length ? <div className="dz-xl-ties">{ties.map(row)}</div> : null}
        {items.length > CROSS_CAP ? (
          <button type="button" className="btn ghost dz-xl-more" data-act="x-more" aria-expanded={open}
            onClick={() => setMore((m) => { const n = new Set(m); if (open) n.delete(id); else n.add(id); return n; })}>
            {open ? t('dz.xl.less') : t('dz.xl.more', { n: fmt.num(items.length) })}
          </button>
        ) : null}
      </div>
    );
  };

  const section = (sec: CrossSection) => {
    const o = OVERLAY_BY_ID[sec.lens], def = LENSES.find((l) => l.id === o.lens)!;
    const base = !canOverlay(o, lens), on = base || layers[o.id];
    const layerBtn = (
      <button type="button" className="btn ghost dz-xl-layer" data-act="x-layer" data-xl-layer={o.id} aria-pressed={on} disabled={base}
        onClick={() => atlas.setLayer(o.id, !layers[o.id])}>
        <Icon name="layers" size={14} /><span>{t(base ? 'dz.xl.layerBase' : on ? 'dz.xl.layerOn' : 'dz.xl.layerAdd')}</span>
      </button>
    );
    let body: ReactNode[];
    if (sec.data === 'unlinked') body = [k.note(t('dz.xl.unlinked'))];
    else if (sec.data === 'unloaded') {
      // nothing is fetched to fill the panel: the lens's files load when the reader puts the layer on the map
      const st = on ? overlayData(o, S) : null;
      body = [
        <p key="u" className="dz-xl-unloaded" data-state={st ?? 'off'}><Icon name="info" size={15} /><span>{t(st === 'failed' ? 'dz.xl.failed' : st ? 'dz.xl.loading' : 'dz.xl.unloaded')}</span></p>,
        st === 'failed' ? <button key="r" type="button" className="btn ghost" data-act="x-retry" onClick={() => retryOverlay(o, S)}>{t('dz.xl.retry')}</button> : null,
      ];
    } else {
      const present = GROUPS.filter((g) => sec.items.some((i) => groupOf(i) === g));
      // a state's own records need no caption; any other place says which records the data ties to it and which merely share its states
      const captioned = present.some((g) => g !== 'linked:') && !(isState && present.length === 1 && present[0] === 'linked:');
      const total = sectionCount(sec);
      body = [
        ...present.map((g) => group(sec, g, sec.items.filter((i) => groupOf(i) === g), captioned || !isState)),
        sec.counts.length ? <p key="c" className="dz-xl-counts">{sec.counts.map((c) => <span key={c.key}>{t(c.key, { n: fmt.num(c.n) })}</span>)}</p> : null,
        sec.lens === 'industry' ? k.note([getPower() ? '' : t('dz.xl.noPower'), getIndustry() ? '' : t('dz.xl.noIndustry')].filter(Boolean).join(' ')) : null,
        !total ? (sec.undated || sec.outside ? k.noneIn('') : k.empty(t('dz.xl.none'))) : null,
        k.timeNote(sec),
        sec.asToday && total ? k.note(t('dz.xl.asToday', { y: k.clock.year })) : null,
      ];
    }
    return (
      <section key={sec.lens} className="dz-sec dz-xl-sec" id={`dz-a-xl-${sec.lens}`} data-lens={sec.lens} data-state={sec.data}>
        <h3 className="dz-h dz-xl-h"><Icon name={def.icon} size={15} /><span>{L(def)}</span>{sec.data === 'ready' ? <span className="n">{fmt.num(sectionCount(sec))}</span> : null}{layerBtn}</h3>
        {body}
      </section>
    );
  };

  return <>
    <section className="dz-sec first dz-xl-lead">
      <p className="dz-note dz-xl-rule"><Icon name="info" size={15} /><span>{t('dz.xl.rule')}</span></p>
      {x.states.length && !isState ? <><p className="dz-xl-cap">{t('dz.xl.states')}</p>{k.cchips(x.states)}</> : null}
      {!x.states.length ? k.note(t('dz.xl.noStates')) : null}
      {WHY_KINDS.includes(sel.kind) ? <button type="button" className="btn dz-wide-btn" data-act="x-why" onClick={() => k.goto('why', null)}><Icon name="book" size={16} /><span>{t('dz.xl.toWhy')}</span></button> : null}
    </section>
    {x.sections.map(section)}
    <EvidenceDrawer drawer={drawer} k={k} />
  </>;
}

// ---------------------------------------------------------------------------------------------------------------
// Why here?

export function WhyPanel({ sel, k }: { sel: Sel; k: Kit }) {
  const { t, pick: L, db, lang, fmt } = k;
  const picked = useAtlas((s) => s.filters.whyTab);
  const drawer = useDrawer();
  const why = whyHere(db, sel, k.clock);
  const cats = db.graph.driverCats;
  const tab = cats.find((c) => c.id === picked) ?? cats[0]!;
  const name = db.nameOf(sel.kind, sel.id, lang);
  const linkPool = why.eventLinks.shown.length + why.eventLinks.undated + why.eventLinks.outside;

  const lead = (
    <section className="dz-sec first dz-wy-lead">
      {k.note(t(sel.kind === 'conflict' ? 'dz.wy.leadConflict' : 'dz.wy.lead', { name }))}
      {k.note(t('dz.kg.driversNote'))}
      {k.clock.on && why.pool ? k.note(t('dz.tm.drivers')) : null}
      {k.timeNote(why.drivers)}
    </section>
  );
  // no sourced reason is recorded: the panel says so and adds nothing of its own
  if (!why.pool && !linkPool) return <>{lead}<section className="dz-sec">{k.empty(t('dz.wy.none', { name }))}</section></>;

  const driverItem = (d: Driver): EvItem => ({
    key: `driver:${d.id}`, title: `${L(cats.find((c) => c.id === d.category))} · ${db.nameOf('conflict', d.conflictId, lang)}`,
    text: L(d), basis: k.basisPill(d.basis), note: d.basis === 'assessed' ? t('dz.evd.assessed') : null, claim: d,
  });
  const driver = (d: Driver) => (
    <div key={d.id} className="dz-rel dz-kg-driver" id={`dz-driver-${d.id}`} data-basis={d.basis}>
      {k.prose(L(d), { clamp: false })}
      <div className="dz-rel-h">
        {k.basisPill(d.basis)}{k.period(d.from, d.to)}
        {sel.kind === 'conflict' && sel.id === d.conflictId ? null : k.kchip('conflict', d.conflictId, db.nameOf('conflict', d.conflictId, lang), { lead: <Icon name="flame" size={13} />, isos: db.countriesOf('conflict', d.conflictId) })}
        {d.entities.map(k.refChip)}
      </div>
      <EvButton it={driverItem(d)} drawer={drawer} k={k} />
    </div>
  );
  const linkItem = (l: EventLink): EvItem => ({
    key: `el:${l.from}>${l.to}>${l.type}`, title: `${db.nameOf('event', l.from, lang)} · ${t(`dz.kg.el.${l.type}.out`)} · ${db.nameOf('event', l.to, lang)}`,
    text: L(l), basis: k.basisPill(l.basis), note: l.basis === 'assessed' ? t('dz.evd.assessed') : null, claim: l,
  });
  const chip = (id: string) => { const e = db.eventById.get(id); return e ? k.kchip('event', e.id, L(e), { isos: e.countries }) : null; };
  const link = (l: EventLink) => (
    <div key={`${l.from}>${l.to}>${l.type}`} className="dz-rel dz-kg-link dz-wy-link" data-type={l.type} data-basis={l.basis}>
      <div className="dz-rel-h">{chip(l.from)}<span className="dz-kg-ty">{t(`dz.kg.el.${l.type}.out`)}</span>{chip(l.to)}{k.basisPill(l.basis)}</div>
      {k.prose(L(l), { clamp: false, cls: 'sm' })}
      <EvButton it={linkItem(l)} drawer={drawer} k={k} />
    </div>
  );

  const list = why.byCategory.find((c) => c.id === tab.id)?.drivers ?? [];
  const setTab = (id: string) => { atlas.setFilter('whyTab', id); };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const fwd = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight', back = lang === 'ar' ? 'ArrowRight' : 'ArrowLeft';
    const i = cats.findIndex((c) => c.id === tab.id);
    const j = e.key === fwd ? (i + 1) % cats.length : e.key === back ? (i - 1 + cats.length) % cats.length : e.key === 'Home' ? 0 : e.key === 'End' ? cats.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault(); e.stopPropagation();
    setTab(cats[j]!.id);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[j]?.focus({ preventScroll: true });
  };
  return <>
    {lead}
    <div className="tabs dz-wy-tabs" role="tablist" aria-label={t('dz.wy.cats')} onKeyDown={onKey}>
      {why.byCategory.map((c) => (
        <button key={c.id} type="button" role="tab" id={`dz-wy-tab-${c.id}`} data-wy={c.id} aria-controls="dz-wy-panel" aria-selected={c.id === tab.id}
          tabIndex={c.id === tab.id ? 0 : -1} className={c.drivers.length ? undefined : 'is-empty'} onClick={() => setTab(c.id)}>
          {L(cats.find((x) => x.id === c.id))}<span className="n">{fmt.num(c.drivers.length)}</span>
        </button>
      ))}
    </div>
    <div id="dz-wy-panel" role="tabpanel" aria-labelledby={`dz-wy-tab-${tab.id}`} data-cat={tab.id}>
      <section className="dz-sec first" id={`dz-a-drv-${tab.id}`}>
        {list.length ? k.rows(list.map(driver)) : k.noneIn(t(why.pool ? 'dz.kg.drivers0' : 'dz.wy.noDrivers', { name }))}
      </section>
      {tab.id === 'historical' && (linkPool || why.unsourcedLinks) ? k.sec(t('dz.wy.chain'), [
        k.note(t('dz.wy.chainNote')),
        why.eventLinks.shown.length ? k.rows(why.eventLinks.shown.map(link)) : linkPool ? k.noneIn('') : null,
        k.timeNote(why.eventLinks, 'dz.tm.after'),
        why.unsourcedLinks ? k.note(t('dz.wy.unsourced', { n: fmt.num(why.unsourcedLinks) })) : null,
      ], { id: 'chain', count: why.eventLinks.shown.length }) : null}
    </div>
    <EvidenceDrawer drawer={drawer} k={k} />
  </>;
}

/** The "Why here?" tab of a record; its count is the drivers the year shows. */
export const whyTabDef = (sel: Sel, k: Kit): TabDef => ({
  id: 'why', label: k.t('dz.t.why'), count: driversInTime(driversFor(k.db, sel), k.clock).shown.length,
  render: () => <WhyPanel key={`${sel.kind}:${sel.id}`} sel={sel} k={k} />,
});

/** A panel's tabs with the two shared ones added where the kind takes them. A single unlabelled tab gets a label. */
export function withInsight(tabs: TabDef[], sel: Sel, k: Kit): TabDef[] {
  const has = (id: string) => tabs.some((x) => x.id === id);
  const extra: TabDef[] = [];
  if (CROSS_KINDS.includes(sel.kind) && !has('cross')) extra.push({ id: 'cross', label: k.t('dz.t.cross'), render: () => <CrossPanel key={`${sel.kind}:${sel.id}`} sel={sel} k={k} /> });
  if (WHY_KINDS.includes(sel.kind) && !has('why')) extra.push(whyTabDef(sel, k));
  if (!extra.length) return tabs;
  return [...tabs.map((x) => (x.label ? x : { ...x, label: k.t('dz.t.main') })), ...extra];
}
