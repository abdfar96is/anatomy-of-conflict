// The International blocs and Displacement lens cards. Loaded with their lens (React.lazy in Legend.tsx), so neither is
// in the first script.

import type { ReactNode } from 'react';
import { atlas } from '../../app/store';
import { BLOC_STANDING, HUBS_SHOWN, blocCountFill, blocMemberFill, dispFill, dispYearLabel, outsideStandings, standingFill } from './engine/scene';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from './Legend';
import { BLOC_CATS, BLOC_CAT_LABEL, CLASS_FLOORS, COUNT_CLASSES, SPELL_LABEL, STANDINGS, STANDING_LABEL, blocYear, blocsIn, blocsOfState, countByState, countClass, membersIn, yearOf, type BlocCat, type MBloc } from '../../data/memberships';
import { fetchMemberships, useMemberships } from '../blocs/useMemberships';
import { DISP_BREAKS, DISP_MEASURES, dispClass, dispFigure, dispRanked, dispYear, unrwaFigure, type DispMeasure } from '../../data/displacement';
import { fetchDisplacement, useDisplacement } from '../displacement/useDisplacement';

export function DisplacementCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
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
 * International blocs, today or in the timeline's year: what membership is and is not first, the category, the key
 * (blocs per state, or with a bloc picked its members by status), the blocs of the category with their member counts
 * (each a button that picks it), the picked bloc's dates, note and sources, and the blocs of a selected state.
 */
export function BlocsCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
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
