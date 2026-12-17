// GeoEPR settlement area dossier (the trial): the group as the source names it, its state, settlement type, coded
// periods and area, the same group's other entries in that state, and the source with its licence. Two lists are
// matches by name only (the same name in other states, the atlas's own file of that name) and say so.

import { atlas as store } from '../../../app/store';
import { EPR_TYPE_LABEL, eprAtlasGroup, eprIn, eprName, eprState, eprYear, getGeoEpr, type EprEntry, type GeoEpr } from '../../../data/geoepr';
import { Icon } from '../../../ui/Icon';
import '../../ethnic/strings';
import './epr.strings';
import type { Panel } from '../model';
import type { Kit } from '../parts';

const span = ([from, to]: [number, number]) => (from === to ? String(from) : `${from}–${to}`);

export function eprPanel(id: string, k: Kit): Panel | null {
  const G = getGeoEpr(), e = G?.byId.get(id);
  if (!G || !e) return null;
  const { pick: L, lang, db } = k;
  const name = eprName(db, e, lang);
  return {
    head: {
      region: eprState(G, e, lang), title: name,
      plate: [name === e.name ? null : <bdi key="o" className="dz-alt" lang="en">{e.name}</bdi>, <span key="s">{G.meta.source.name}</span>],
      badges: [<span key="t" className="pill">{L(EPR_TYPE_LABEL[e.type])}</span>],
    },
    tabs: [{ id: 'main', render: () => body(G, e, k) }],
  };
}

function body(G: GeoEpr, e: EprEntry, k: Kit) {
  const { t, pick: L, fmt, lang, db } = k;
  const S = store.get(), shownYear = eprYear(G, S.yearFilter ? S.year : G.meta.range[1]);
  const entry = (o: EprEntry) => k.kchip('epr', o.id, `${eprState(G, o, lang)} · ${k.listJoin(o.periods.map(span))}`);
  const others = G.entries.filter((o) => o.groupId === e.groupId && o.id !== e.id);
  // the other groups the source codes in the same state that year: an area on the map is not the state's only group
  const inState = G.entries.filter((o) => o.gw === e.gw && o.groupId !== e.groupId && eprIn(o, shownYear));
  const same = G.entries.filter((o) => o.name === e.name && o.gw !== e.gw && o.feature && eprIn(o, shownYear));
  const atlasGroup = eprAtlasGroup(db, e);
  const src = G.meta.source;
  return <>
    {k.sec(null, [
      k.note(t('ep.dz.trial')),
      k.facts([
        k.fact(t('ep.dz.state'), eprState(G, e, lang), { text: true }),
        k.fact(t('ep.dz.type'), L(EPR_TYPE_LABEL[e.type]), { text: true }),
        // an area the atlas shows under its own name: the owner asked that its file leave the source's area figure out
        e.km2 && !e.sourceName ? k.fact(t('ep.dz.area'), k.numUnit(t('ep.dz.km2', { v: fmt.num(e.km2) }))) : null,
      ]),
      e.type === 'statewide' ? k.note(t('ep.dz.statewide')) : null,
      !e.sourceName && eprName(db, e, lang) === e.name && lang === 'ar' ? k.note(t('ep.dz.nameNote')) : null,
    ], { cls: 'first' })}
    {inState.length ? k.sec(t('ep.dz.inState'), [
      <div key="c" className="chips dz-chips">{inState.map((o) => (o.feature
        ? k.kchip('epr', o.id, `${eprName(db, o, lang)} · ${L(EPR_TYPE_LABEL[o.type])}`)
        : <span key={o.id} className="chip dz-chip is-static">{`${eprName(db, o, lang)} · ${L(EPR_TYPE_LABEL[o.type])} · ${t('ep.dz.noArea')}`}</span>))}</div>,
      k.note(t('ep.dz.inStateNote')),
    ], { id: 'in-state', count: inState.length }) : null}
    {k.sec(t('ep.dz.periods'), (
      <ol className="dz-tl" role="list">
        {e.periods.map((p) => (
          <li key={p[0]}>
            <button type="button" className={`dz-tl-item${p[0] <= shownYear && shownYear <= p[1] ? ' is-sel' : ''}`} data-act="epr-period" aria-label={`${span(p)} · ${t('ep.dz.show')}`}
              onClick={() => store.set({ year: Math.max(p[0], Math.min(p[1], S.year)), yearFilter: true })}>
              <bdi className="dz-date" dir="ltr">{span(p)}</bdi>
            </button>
          </li>
        ))}
      </ol>
    ), { id: 'periods', count: e.periods.length })}
    {others.length ? k.sec(t('ep.dz.others'), [
      <div key="c" className="chips dz-chips">{others.map((o) => (o.feature
        ? k.kchip('epr', o.id, `${L(EPR_TYPE_LABEL[o.type])} · ${k.listJoin(o.periods.map(span))}`)
        : <span key={o.id} className="chip dz-chip is-static">{`${L(EPR_TYPE_LABEL[o.type])} · ${k.listJoin(o.periods.map(span))} · ${t('ep.dz.noArea')}`}</span>))}</div>,
      k.note(t('ep.dz.othersNote')),
    ], { id: 'others', count: others.length }) : null}
    {same.length ? k.sec(t('ep.dz.same'), [<div key="c" className="chips dz-chips">{same.map(entry)}</div>, k.note(t('ep.dz.sameNote'))], { id: 'same', count: same.length }) : null}
    {atlasGroup ? k.sec(t('ep.dz.atlas'), [
      <div key="c" className="chips dz-chips">{k.kchip('group', atlasGroup.id, lang === 'ar' ? atlasGroup.nameAr : atlasGroup.nameEn, { lead: <Icon name="people" size={13} />, isos: atlasGroup.countries })}</div>,
      k.note(t('ep.dz.atlasNote')),
    ], { id: 'atlas' }) : null}
    {k.sec(t('ep.dz.source'), [
      <p className="dz-pv" key="s"><span className="dz-pv-s">
        <a href={src.url} target="_blank" rel="noopener">{src.name}<Icon name="external" size={11} /></a>{' · '}{src.publisher}{' · '}
        <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}
        <a href={src.codebook} target="_blank" rel="noopener">{t('ep.dz.codebook')}<Icon name="external" size={11} /></a>
      </span></p>,
      <p className="dz-note" key="c" lang="en" dir="ltr">{src.citation}</p>,
      k.note(t('ep.lg.shape')),
      // the licence (CC BY-NC-SA) asks that a change be indicated: said here, with the source
      e.sourceName ? k.note(t('ep.dz.renamed', { n: e.sourceName })) : null,
    ], { id: 'source' })}
  </>;
}
