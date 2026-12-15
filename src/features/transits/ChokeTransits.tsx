// The chokepoints' ship transits in the Chokepoints lens's card, loaded with the lens (a chunk of its own, so the first
// load does not carry it). Its strings come with it (./strings), and with the data (data/transits.ts), for the map's tip.

import { atlas } from '../../app/store';
import { trChange, trStep, type TrStep } from '../../data/transits';
import { fmtSigned } from '../../i18n/format';
import { Note, Sec, type Ctx } from '../map/Legend';
import { fetchTransits, useTransits } from './useTransits';
import './strings';

/** The tone of a step away from the baseline: a fall is the warning, a rise is shown plainly (traffic moved there). */
const TR_TONE: Record<TrStep, string> = { farBelow: 'var(--critical)', below: 'var(--warn)', same: 'var(--fg-3)', above: 'var(--fg-2)', farAbove: 'var(--fg-2)' };

/**
 * The chokepoints' ship transits (PortWatch), under the status key: each chokepoint's ships a day over the newest week,
 * against its average over the baseline years, the largest fall first. Loads with the lens; a failure offers a retry.
 */
export default function ChokeTransits({ DB, S, T: { t, pick: L, fmt, lang } }: Ctx) {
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
