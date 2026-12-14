// Chokepoint dossier: one panel with oil flow, width, why it matters, bordering states, alternatives, risk and conflicts.

import { getTransits, trChange, transitsFailed } from '../../../data/transits';
import { fmtSigned } from '../../../i18n/format';
import { Histogram } from '../../../ui/charts';
import { Icon } from '../../../ui/Icon';
import { fetchTransits } from '../../transits/useTransits';
import type { ChokeX, ConflictX, Panel } from '../model';
import type { Kit } from '../parts';

export function chokePanel(id: string, k: Kit): Panel | null {
  const p = k.db.chokeById.get(id) as ChokeX | undefined;
  if (!p) return null;
  return {
    head: { region: '', title: k.pick(p), plate: [k.altSpan(p), k.coord(p.coords)], badges: [k.chokePill(p), k.unverifiedPill('choke', p.id)] },
    tabs: [{ id: 'main', render: () => body(p, k) }],
  };
}

function body(p: ChokeX, k: Kit) {
  const { t, pick: L, pickKey: Lk, fmt, db } = k;
  const flow = p.oilFlowMbd != null
    ? (
      <div className="dz-figure">
        <b className="data">{fmt.num(p.oilFlowMbd, 1)}</b><span>{t('dz.ch.mbd')}</span>
        {p.flowYear ? <span className="dz-yr dz-when">{t('dz.ch.year', { y: p.flowYear })}</span> : null}
      </div>
    )
    : k.empty(t('dz.ch.noFlow'));
  const conf = (p.conflictIds ?? []).map((cid) => db.conflictById.get(cid) as ConflictX | undefined).filter((c) => !!c);
  return <>
    {k.sec(t('dz.ch.flow'), [flow, k.note(L(db.chokeNote))], { cls: 'first' })}
    {transitsSec(p, k)}
    {k.sec(t('dz.ch.width'), k.prose(Lk(p, 'widthKm'), { clamp: false }))}
    {k.sec(t('dz.ch.share'), k.prose(Lk(p, 'shareNote')))}
    {k.sec(t('dz.ch.borders'), k.cchips(p.borderStates))}
    {k.sec(t('dz.ch.alts'), k.prose(Lk(p, 'alternatives')))}
    {k.sec(t('dz.ch.risk'), k.prose(Lk(p, 'risk')))}
    {k.sec(t('dz.ch.conflicts'), conf.length ? k.rows(conf.map((cf) => k.conflictRow(cf))) : k.empty(t('dz.ch.noConflicts')), { count: conf.length })}
    {k.evidence(p)}
  </>;
}

/**
 * Ship transits (chokepoints/transits.json): PortWatch's ships a day through the chokepoint over the newest week, set
 * against the average of the baseline years, tankers apart, with the average of each complete month since 2019. The
 * file loads when a chokepoint is selected; until it arrives the section says so, and after a failure offers a retry.
 */
function transitsSec(p: ChokeX, k: Kit) {
  const { t, fmt, lang } = k;
  const M = getTransits();
  if (!M) {
    const failed = transitsFailed();
    return k.sec(t('dz.tr2.title'), [
      k.note(t(failed ? 'dz.tr2.failed' : 'dz.tr2.loading')),
      failed ? <button key="retry" type="button" className="btn dz-wide-btn" data-act="transits-load" onClick={fetchTransits}><Icon name="route" size={16} /><span>{t('dz.tr2.retry')}</span></button> : null,
    ], { id: 'transits' });
  }
  const x = M.byId.get(p.id), src = M.meta.source;
  if (!x) return k.sec(t('dz.tr2.title'), k.empty(t(p.id === 'turkish-caspian' ? 'dz.tr2.noneCaspian' : 'dz.tr2.none')), { id: 'transits' });
  const pct = (v: number | null) => (v == null ? '—' : fmtSigned(v * 100, lang, 0) + (lang === 'ar' ? '٪' : '%'));
  const ch = trChange(x), cht = trChange(x, true);
  const [a, b] = M.base;
  const srcFact = { label: t('dz.tr2.srcShort'), url: src.url, tip: src.credit };
  const months = M.months.map((m, i) => ({ m, v: x.m[i] ?? null }));
  return k.sec(t('dz.tr2.title'), [
    k.caveat(t('dz.tr2.scope')),
    k.facts([
      k.fact(t('dz.tr2.week'), <span className="data" data-k="tr-week">{fmt.num(x.week[0], 1)}</span>, { year: t('dz.tr2.to', { d: fmt.date(x.last) }), source: srcFact, tipText: t('dz.tr2.weekTip', { n: x.weekDays }) }),
      k.fact(t('dz.tr2.base', { a, b }), <span className="data" data-k="tr-base">{fmt.num(x.base[0], 1)}</span>),
      k.fact(t('dz.tr2.change'), <span className="data" data-k="tr-change">{pct(ch)}</span>, { tipText: t('dz.tr2.changeTip', { a, b }) }),
      k.fact(t('dz.tr2.tankers'), <span className="data" data-k="tr-tankers">{t('dz.tr2.tankersV', { v: fmt.num(x.week[1], 1), base: fmt.num(x.base[1], 1), pct: pct(cht) })}</span>),
    ]),
    <Histogram key="h" bins={months.map(({ m, v }) => ({ x: m, value: v ?? 0, label: v == null ? t('dz.tr2.gap', { m }) : `\u2066${m}\u2069: ${fmt.num(v, 1)}` }))} h={56}
      label={t('dz.tr2.series', { a: M.months[0]!, b: M.months[M.months.length - 1]! })} />,
    <p key="hx" className="dz-note" data-k="tr-span">{t('dz.tr2.span', { a: M.months[0]!, b: M.months[M.months.length - 1]! })}</p>,
    p.id === 'danish-straits' ? k.note(t('dz.tr2.oresund')) : null,
    <p className="dz-pv" key="s"><span className="dz-pv-s">
      <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
      <a href={src.termsUrl} target="_blank" rel="noopener">{t('dz.pw.licence')}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
    </span></p>,
  ], { id: 'transits' });
}
