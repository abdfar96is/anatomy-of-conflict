// A port of IMF PortWatch's ports table: how many ships call at it in an average year, by the source's ship
// categories, its dominant traded industries and its share of its country's maritime trade. Every figure is the
// source's estimate from ship tracking signals (AIS), not an official statistic, and the file says so first. The match
// to a port of the World Port Index names its basis (the same UN/LOCODE, or the nearest port by position).

import { getPorts } from '../../../data/ports';
import { PW_INDUSTRY_LABEL, PW_SHIPS, PW_SHIP_LABEL, getTraffic, type PwPort, type Traffic } from '../../../data/portwatch';
import { Icon } from '../../../ui/Icon';
import '../../map/strings';
import type { Panel } from '../model';
import type { Kit } from '../parts';

export function pwportPanel(id: string, k: Kit): Panel | null {
  const M = getTraffic(), p = M?.byId.get(id);
  if (!M || !p) return null;
  const known = k.db.countries.has(p.iso3);
  return {
    head: {
      region: known ? k.nameC(p.iso3) : p.land, title: p.name,
      plate: [<span key="s">IMF PortWatch</span>],
      badges: [<span key="t" className="pill">{k.t('dz.pw.badge')}</span>],
    },
    tabs: [{ id: 'main', render: () => body(M, p, k, known) }],
  };
}

function body(M: Traffic, p: PwPort, k: Kit, known: boolean) {
  const { t, pick: L, fmt } = k, src = M.meta.source;
  const pct = (v: number) => k.numUnit(t('dz.pw.pct', { v: fmt.num(v, 2) }));
  const wpiName = p.wpi ? getPorts()?.byId.get(p.wpi.id)?.name ?? '#' + p.wpi.id : '';
  return <>
    {k.sec(null, [
      k.caveat(t('dz.pw.what', { period: src.period })),
      k.facts(PW_SHIPS.map((s) => k.fact(L(PW_SHIP_LABEL[s]), <span data-ship={s}>{fmt.num(p.calls[s])}</span>, { wide: s === 'total', tipText: s === 'total' ? t('dz.pw.callsTip', { period: src.period }) : undefined }))),
    ], { cls: 'first' })}
    {k.sec(t('dz.pw.trade'), [
      k.facts([
        p.industries.length ? k.fact(t('dz.pw.industries'), p.industries.map((i) => L(PW_INDUSTRY_LABEL[i]!)).join(t('dz.pw.sep')), { text: true, wide: true, tipText: t('dz.pw.industriesTip') }) : null,
        p.shareImport != null ? k.fact(t('dz.pw.shareImport'), pct(p.shareImport), { tipText: t('dz.pw.shareTip') }) : null,
        p.shareExport != null ? k.fact(t('dz.pw.shareExport'), pct(p.shareExport), { tipText: t('dz.pw.shareTip') }) : null,
      ]),
      k.note(t('dz.pw.tradeNote')),
    ], { id: 'trade' })}
    {k.sec(t('dz.pw.record'), [
      k.facts([
        k.fact(t('dz.pt.land'), known ? <div className="chips dz-chips">{k.cchip(p.iso3)}</div> : p.land, { wide: known, text: !known, tipText: t('dz.pt.landTip', { src: p.land }) }),
        p.locode ? k.fact(t('dz.pt.locode'), <span dir="ltr">{p.locode}</span>, { text: true }) : null,
        k.fact(t('dz.pw.number'), <span dir="ltr">{p.id}</span>, { text: true }),
        k.fact(t('dz.pt.where'), k.coord(p.coords)),
      ]),
    ], { id: 'record' })}
    {k.sec(t('dz.pw.wpi'), p.wpi ? [
      <div className="chips dz-chips" key="c" data-k="pw-wpi" data-basis={p.wpi.basis}>{k.kchip('port', p.wpi.id, wpiName)}</div>,
      k.note(t(p.wpi.basis === 'locode' ? 'dz.pw.byLocode' : 'dz.pw.byNear', { km: fmt.num(p.wpi.km, 1) })),
    ] : [<p className="dz-note" key="n" data-k="pw-wpi" data-basis="none">{t('dz.pw.wpiNone')}</p>], { id: 'wpi' })}
    {k.sec(t('dz.pt.source'), [
      <p className="dz-pv" key="s"><span className="dz-pv-s">
        <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
        <a href={src.termsUrl} target="_blank" rel="noopener">{t('dz.pw.licence')}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
      </span></p>,
      k.note(t('dz.pw.limits')),
    ], { id: 'source' })}
  </>;
}
