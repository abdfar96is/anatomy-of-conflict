// The Sanctions lists lens's card, loaded with the lens (a chunk of its own, so the first load does not carry it).
// Its strings come with it (./strings), and with the data (data/sanctions.ts), for the map's tip.

import { atlas } from '../../app/store';
import { SAN_BREAKS, SAN_LISTS, sanClass, sanFigure, sanRanked, type SanList } from '../../data/sanctions';
import { HUBS_SHOWN, sanFill } from '../map/engine/scene';
import { About, Caveat, Chip, Chips, KeyRow, Keys, Note, Sec, Sw, type Ctx } from '../map/Legend';
import { fetchSanctions, useSanctions } from './useSanctions';
import './strings';
/**
 * Sanctions lists (OFAC, EU, UK), the list picked: what the count is and is not first, the list chips, the classes with
 * their counts, the states with the most designations linked, a selected state's figures (by kind, from the UN, the
 * largest programmes as the list names them), the places the atlas has no state for, and the list's licence.
 */
export default function SanctionsCard({ DB, S, P, T: { t, pickKey: Lk, fmt, lang } }: Ctx) {
  const { M, failed } = useSanctions();
  if (!M) {
    return failed
      ? <div data-k="sn-state" data-state="failed"><Note text={t('map.sn.failed')} /><button type="button" className="btn ghost" data-act="sn-retry" onClick={fetchSanctions}>{t('map.pt.retry')}</button></div>
      : <div data-k="sn-state" data-state="loading"><Note text={t('map.sn.loading')} /></div>;
  }
  const list = S.filters.sanList as SanList, head = M.meta.lists[list], src = M.meta.sources[list];
  const ranked = sanRanked(M, list).filter((x) => DB.countries.has(x.iso3)), top = ranked.slice(0, HUBS_SHOWN), max = top[0]?.f.n ?? 1;
  const counts = Array.from({ length: SAN_BREAKS.length + 1 }, (_, i) => ranked.filter((x) => sanClass(x.f.n) === i).length);
  const range = (i: number) => (i === 0 ? t('map.ml.under', { v: SAN_BREAKS[0] }) : i === SAN_BREAKS.length ? t('map.ml.over', { v: fmt.num(SAN_BREAKS[i - 1]!) }) : t('map.ml.range', { a: fmt.num(SAN_BREAKS[i - 1]!), b: fmt.num(SAN_BREAKS[i]!) }));
  const name = (iso: string) => Lk(DB.countries.get(iso), 'name') || iso;
  const picked = S.selection?.kind === 'country' && DB.countries.has(S.selection.id) ? S.selection.id : null;
  const mine = picked ? sanFigure(M, picked, list) : null;
  const unplaced = Object.entries(head.unplaced);
  return (
    <div data-k="sn-state" data-state="ready" data-retrieved={M.meta.retrieved}>
      <Caveat text={t('map.sn.scope')} />
      <Sec k="map.sn.list">
        <Chips label={t('map.sn.list')}>
          {SAN_LISTS.map((x) => <Chip key={x} act="set" k="sanList" val={x} pressed={list === x} label={t('map.sn.l.' + x)} onClick={() => atlas.setFilter('sanList', x)} />)}
        </Chips>
      </Sec>
      <Note text={t('map.sn.def.' + list)} />
      <Sec k="map.sn.key">
        <Keys>
          {counts.map((c, i) => <KeyRow key={i} lead={<Sw bg={sanFill(P, i)} cls="sw-land" />} label={range(i)} n={c} />)}
          <KeyRow lead={<Sw bg={P.land} cls="sw-land" />} label={t('map.sn.noneKey')} />
        </Keys>
      </Sec>
      <p className="lc-note lc-picked" role="status" data-k="sn-sum">
        {t('map.sn.sum', { total: fmt.num(head.total), linked: fmt.num(head.linked), n: fmt.num(ranked.length), d: fmt.date(head.date) })}
      </p>
      {top.length ? <Sec k="map.sn.top">
        <ol className="lc-hubs lc-hubs-wide" data-k="sn-top">{top.map(({ iso3, f }) => {
          const sel = picked === iso3;
          return (
            <li key={iso3}>
              <button type="button" className="lc-hub" data-country={iso3} aria-pressed={sel} onClick={() => atlas.select(sel ? null : 'country', iso3)}>
                <span className="lc-hub-n">{name(iso3)}</span>
                <span className="lc-hub-track"><span className="lc-hub-bar" style={{ inlineSize: `${(f.n / max) * 100}%` }}><i style={{ flexGrow: 1, background: sanFill(P, sanClass(f.n)) }} /></span></span>
                <span className="num lc-hub-v">{fmt.num(f.n)}</span>
              </button>
            </li>
          );
        })}</ol>
      </Sec> : null}
      {picked ? <div role="status" data-k="sn-in">
        <p className="lc-note lc-picked">{mine ? t('map.sn.in', { name: name(picked), n: fmt.num(mine.n), p: fmt.num(mine.p), e: fmt.num(mine.e), v: fmt.num(mine.v) }) : t('map.sn.in0', { name: name(picked) })}</p>
        {mine && mine.un != null ? <p className="lc-note">{t('map.sn.un', { n: fmt.num(mine.un) })}</p> : null}
        {mine?.r.length ? <>
          <p className="lc-note">{t('map.sn.regimes.' + list)}</p>
          <ol className="lc-src" data-k="sn-regimes">{mine.r.map(([r, n]) => <li key={r}><bdi dir="ltr">{r}</bdi>: <span className="num">{fmt.num(n)}</span></li>)}</ol>
        </> : null}
      </div> : null}
      <About notes={[t('map.sn.what'), t('map.sn.link'), t('map.sn.notOn'), t('map.sn.noLink', { n: fmt.num(head.noLink) }), unplaced.length ? t('map.sn.unplaced', { list: unplaced.map(([k, n]) => `${k} (${fmt.num(n)})`).join(lang === 'ar' ? '، ' : ', ') }) : null, t('map.sn.unLeft'), t('map.sn.update')]} />
      <p className="lc-note" data-k="sn-source">
        <a className="lc-link" href={src.url} target="_blank" rel="noreferrer">{src.credit}</a>{' · '}<a className="lc-link" href={src.licenseUrl} target="_blank" rel="noreferrer">{src.license}</a>{' · '}{t('map.pt.retrieved', { d: M.meta.retrieved })}
      </p>
    </div>
  );
}
