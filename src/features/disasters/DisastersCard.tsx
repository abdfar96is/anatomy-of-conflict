// The Disasters lens's card, loaded with the lens (a chunk of its own, so the first load does not carry it). Its
// strings come with it (./strings), and with the data (data/disasters.ts), for the map's tip and the file.

import { atlas } from '../../app/store';
import { DIS_TYPES, type DisType } from '../../data/disasters';
import { HUBS_SHOWN } from '../map/engine/scene';
import { DIS_BREAKS, disClass, disEvents, disFill, disLine, disOf, disPointColor, disRanked } from './model';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchDisasters, useDisasters } from './useDisasters';
import './strings';

/** How many of the latest events the card lists. */
export const DIS_EVENTS_SHOWN = 8;

/**
 * GDACS's Orange and Red alerts of the last twelve months, by the states affected: what an alert is and is not first,
 * the kind chips, the classes with their counts, the points' key, the window's total, the states with the most events,
 * the latest events, a selected state's events, and the source.
 */
export default function DisastersCard({ DB, S, P, T: { t, pickKey: Lk, fmt, lang } }: Ctx) {
  const { M, failed } = useDisasters();
  if (!M) {
    return failed
      ? <div data-k="dx-state" data-state="failed"><Note text={t('map.dx.failed')} /><button type="button" className="btn ghost" data-act="dx-retry" onClick={fetchDisasters}>{t('map.pt.retry')}</button></div>
      : <div data-k="dx-state" data-state="loading"><Note text={t('map.dx.loading')} /></div>;
  }
  const ty = S.filters.disType as DisType, src = M.meta.source, d = fmt.date(M.since), kind = t('map.dx.of.' + ty);
  const events = disEvents(M, ty), ranked = disRanked(M, ty).filter((x) => DB.countries.has(x.iso3));
  const top = ranked.slice(0, HUBS_SHOWN), max = Math.max(1, ...top.map((x) => x.f.n));
  const counts = Array.from({ length: DIS_BREAKS.length + 1 }, (_, i) => ranked.filter((x) => disClass(x.f.n) === i).length);
  const range = (i: number) => {
    const lo = DIS_BREAKS[i - 1] ?? 1, hi = DIS_BREAKS[i];
    return hi == null ? t('map.ml.over', { v: fmt.num(lo) }) : hi - 1 === lo ? fmt.num(lo) : t('map.dx.range', { a: fmt.num(lo), b: fmt.num(hi - 1) });
  };
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const where = (isos: string[]) => {
    const known = isos.filter((x) => DB.countries.has(x)), shown = known.slice(0, 3).map(name).join(t('map.sep'));
    return known.length > 3 ? t('map.dx.andMore', { list: shown, n: fmt.num(known.length - 3) }) : shown;
  };
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? disOf(M, picked, ty) : [];
  return (
    <div data-k="dx-state" data-state="ready" data-retrieved={M.meta.retrieved} data-since={M.since}>
      <Caveat text={t('map.dx.scope', { d })} />
      <Sec k="map.dx.type">
        <Chips label={t('map.dx.type')}>
          {DIS_TYPES.map((x) => <Chip key={x} act="set" k="disType" val={x} pressed={ty === x} label={t('map.dx.t.' + x)} onClick={() => atlas.setFilter('disType', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.dx.def.' + ty)} />
      <Sec k="map.dx.key">
        <Keys>
          {counts.map((n, i) => <KeyRow key={i} lead={<Sw bg={disFill(P, i)} cls="sw-land" />} label={t('map.dx.keyRow', { v: range(i) })} n={n} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.dx.noneKey')} />
          <KeyRow lead={<Sw bg={disPointColor(P, 1)} cls="sw-dot" />} label={t('map.dx.pointOrange')} />
          <KeyRow lead={<Sw bg={disPointColor(P, 2)} cls="sw-dot" />} label={t('map.dx.pointRed')} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="dx-sum">{t('map.dx.sum', { d, k: kind, n: fmt.num(events.length), r: fmt.num(events.filter((e) => e[1] === 2).length), s: fmt.num(ranked.length) })}</p>
      {top.length ? <Sec k="map.dx.top">
        <ol className="lc-hubs lc-hubs-wide" data-k="dx-top">{top.map(({ iso3, f }) => {
          const sel = picked === iso3;
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(f.n / max) * 100}%` }}><i style={{ flexGrow: 1, background: disFill(P, disClass(f.n)) }} /></span></span>
                <span className="num lc-hub-v">{fmt.num(f.n)}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec> : null}
      {events.length ? <Sec k="map.dx.latest">
        <ul className="lc-keys" data-k="dx-latest">{events.slice(0, DIS_EVENTS_SHOWN).map((e, i) => (
          <li key={i}><Sw bg={disPointColor(P, e[1])} cls="sw-dot" /><span className="k-l">{disLine(M, e, lang)}{t('map.sep')}{where(e[6])}</span></li>
        ))}</ul>
        {events.length > DIS_EVENTS_SHOWN ? <Note text={t('map.dx.latestNote', { n: fmt.num(events.length) })} /> : null}
      </Sec> : null}
      {picked ? <div role="status" data-k="dx-in">
        <p className="lc-note lc-picked">{t(mine.length ? 'map.dx.in' : 'map.dx.in0', { name: name(picked), d, k: kind, n: fmt.num(mine.length), r: fmt.num(mine.filter((e) => e[1] === 2).length) })}</p>
        {mine.slice(0, 4).map((e, i) => <p className="lc-note" key={i}>{disLine(M, e, lang)}</p>)}
      </div> : null}
      <About notes={[t('map.dx.what'), t('map.dx.left'), t('map.dx.kinds'), t('map.dx.states'), t('map.dx.update')]} />
      <p className="lc-note" data-k="dx-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
