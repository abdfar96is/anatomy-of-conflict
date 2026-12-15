// The Ports lens's ship-traffic and container-traffic cards. Loaded when one of the two views is chosen (React.lazy in
// Legend.tsx), so neither is in the first script.

import { atlas } from '../../app/store';
import { HUBS_SHOWN, PORT_MARK, PORT_R, TRAFFIC_R, containerFill, portColor, shipColor, trafficColor, trafficMark } from './engine/scene';
import { PORT_CARGO, PORT_FLAG_LABEL, PORT_SIZES, PORT_SIZE_LABEL, portShown, portsStated, visiblePorts } from '../../data/ports';
import { fetchPorts, usePorts } from '../ports/usePorts';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, PortGlyph, Sec, Sw, type Ctx } from './Legend';
import { PW_BREAKS, PW_SHIPS, PW_SHIP_LABEL, pwCalls, pwClass, visibleTraffic } from '../../data/portwatch';
import { fetchTraffic, useTraffic } from '../ports/useTraffic';
import { CT_BREAKS, ctClass, ctFigure, ctRanked, ctYear } from '../../data/containers';
import { fetchContainers, useContainers } from '../ports/useContainers';

/** Ship traffic by IMF PortWatch: the caveat first (estimates from ship signals, not official statistics), the ship
 *  category, the size key, the busiest ports, and the source's required credit. */
export function TrafficCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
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
export function ContainersCard({ DB, S, P, T: { t, pickKey: Lk, fmt } }: Ctx) {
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

/** The World Port Index view: the harbor size classes (each a switch), the cargo facility that narrows the map, the
 *  ports under a selected state, and what the index is not. Here, not in the first script, since the Food lens's ceiling. */
export function IndexCard({ DB, S, P, T: { t, pick: L, pickKey: Lk, fmt } }: Ctx) {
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
