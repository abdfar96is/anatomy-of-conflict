// A port of the World Port Index (NGA): its names and position, the source's classes for its harbor, its depths and
// largest vessel, and the facilities and services the source answers for (each Yes, No or not stated). Every value
// is the source's; the index is a navigator's reference and carries no traffic or trade figure.

import { PORT_FLAGS, PORT_FLAG_GROUPS, PORT_FLAG_LABEL, PORT_GRADE_LABEL, PORT_MEASURES, PORT_REPAIR_LABEL, PORT_SHELTER_LABEL, PORT_SIZE_LABEL, PORT_TYPE_LABEL, PORT_USE_LABEL, getPorts, type Port, type Ports } from '../../../data/ports';
import { getTraffic, trafficFailed } from '../../../data/portwatch';
import type { Bi } from '../../../i18n/format';
import { Icon } from '../../../ui/Icon';
import '../../map/strings';
import type { Panel } from '../model';
import type { Kit } from '../parts';

export function portPanel(id: string, k: Kit): Panel | null {
  const M = getPorts(), p = M?.byId.get(id);
  if (!M || !p) return null;
  return {
    head: {
      region: p.iso3 ? k.nameC(p.iso3) : p.land, title: p.name,
      plate: [<span key="s">World Port Index</span>],
      badges: [<span key="t" className="pill">{k.pick(PORT_SIZE_LABEL[p.size])}</span>],
    },
    tabs: [
      { id: 'main', label: k.t('dz.pt.t.main'), render: () => main(M, p, k) },
      { id: 'fac', label: k.t('dz.pt.t.fac'), render: () => facilities(p, k) },
    ],
  };
}

function main(M: Ports, p: Port, k: Kit) {
  const { t, pick: L, fmt } = k, src = M.meta.source;
  const cls = (list: Bi[], i: number) => (i >= 0 && list[i] ? L(list[i]) : t('dz.pt.none'));
  const measures = PORT_MEASURES.filter((m) => p.m[m] != null);
  return <>
    {k.sec(null, [
      k.caveat(t('dz.pt.what')),
      k.facts([
        k.fact(t('dz.pt.size'), L(PORT_SIZE_LABEL[p.size]), { text: true, tipText: t('dz.pt.sizeTip') }),
        k.fact(t('dz.pt.type'), cls(PORT_TYPE_LABEL, p.type), { text: true }),
        k.fact(t('dz.pt.use'), cls(PORT_USE_LABEL, p.use), { text: true }),
        k.fact(t('dz.pt.shelter'), cls(PORT_SHELTER_LABEL, p.shelter), { text: true }),
        k.fact(t('dz.pt.land'), p.iso3 ? <div className="chips dz-chips">{k.cchip(p.iso3)}</div> : p.land, { wide: !!p.iso3, text: !p.iso3, tipText: t('dz.pt.landTip', { src: p.land }) }),
        p.water ? k.fact(t('dz.pt.water'), <span dir="ltr">{p.water}</span>, { text: true, wide: true }) : null,
        p.alt ? k.fact(t('dz.pt.alt'), <span dir="ltr">{p.alt}</span>, { text: true }) : null,
        p.locode ? k.fact(t('dz.pt.locode'), <span dir="ltr">{p.locode}</span>, { text: true }) : null,
        k.fact(t('dz.pt.number'), <span dir="ltr">{p.id}</span>, { text: true }),
        k.fact(t('dz.pt.where'), k.coord(p.coords)),
      ]),
    ], { cls: 'first' })}
    {k.sec(t('dz.pt.depths'), measures.length
      ? [k.facts(measures.map((m) => k.fact(t('dz.pt.m.' + m), k.numUnit(t('dz.pt.m', { v: fmt.num(p.m[m]!, 1) })))))]
      : [k.note(t('dz.pt.depthsNone'))], { id: 'depths' })}
    {traffic(p, k)}
    {k.sec(t('dz.pt.source'), [
      <p className="dz-pv" key="s"><span className="dz-pv-s">
        <a href={src.url} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}{t('dz.pt.licence')}{' · '}{t('dz.pt.retrieved', { d: M.meta.retrieved })}
      </span></p>,
      p.pub ? <p className="dz-note" key="p" data-k="pt-pub">{t('dz.pt.pub')}{': '}{p.pub.url ? <a href={p.pub.url} target="_blank" rel="noopener"><span dir="ltr">{p.pub.name}</span><Icon name="external" size={11} /></a> : <span dir="ltr">{p.pub.name}</span>}</p> : null,
      k.note(t('dz.pt.limits')),
    ], { id: 'source' })}
  </>;
}

/** What IMF PortWatch estimates for the port matched to this one, with the basis of the match; a plain line when no
 *  port matched or the table has not arrived. The two sources are never merged: the figure stays PortWatch's. */
function traffic(p: Port, k: Kit) {
  const { t, fmt } = k, T = getTraffic();
  if (!T) return k.sec(t('dz.pt.traffic'), [<p className="dz-note" key="n" data-k="pt-traffic" data-state={trafficFailed() ? 'failed' : 'loading'}>{t(trafficFailed() ? 'dz.pt.trafficFailed' : 'dz.pt.trafficLoading')}</p>], { id: 'traffic' });
  const w = T.byWpi.get(p.id);
  if (!w?.wpi) return k.sec(t('dz.pt.traffic'), [<p className="dz-note" key="n" data-k="pt-traffic" data-state="none">{t('dz.pt.trafficNone')}</p>], { id: 'traffic' });
  return k.sec(t('dz.pt.traffic'), [
    k.facts([k.fact(t('dz.pt.trafficCalls'), <span data-k="pt-traffic" data-state="ready">{fmt.num(w.calls.total)}</span>, { wide: true, tipText: t('dz.pw.callsTip', { period: T.meta.source.period }) })]),
    <div className="chips dz-chips" key="c">{k.kchip('pwport', w.id, w.name)}</div>,
    k.note(t(w.wpi.basis === 'locode' ? 'dz.pt.trafficByLocode' : 'dz.pt.trafficByNear', { km: fmt.num(w.wpi.km, 1) })),
  ], { id: 'traffic' });
}

function facilities(p: Port, k: Kit) {
  const { t, pick: L } = k;
  const answer = (v: boolean | undefined) => (v == null ? t('dz.pt.none') : t(v ? 'dz.pt.yes' : 'dz.pt.no'));
  const cls = (list: Bi[], i: number) => (i >= 0 && list[i] ? L(list[i]) : t('dz.pt.none'));
  const stated = PORT_FLAGS.filter((f) => p.flags[f] != null).length;
  return <>
    {k.sec(null, [k.note(t('dz.pt.stated', { n: k.fmt.num(stated), all: k.fmt.num(PORT_FLAGS.length) }))], { cls: 'first' })}
    {PORT_FLAG_GROUPS.map((g) => k.sec(t('dz.pt.g.' + g.id), [
      k.facts([
        ...g.flags.map((f) => k.fact(L(PORT_FLAG_LABEL[f]), <span data-flag={f} data-v={p.flags[f] == null ? 'none' : String(p.flags[f])}>{answer(p.flags[f])}</span>, { text: true })),
        ...(g.id === 'supply' ? [
          k.fact(t('dz.pt.repairs'), cls(PORT_REPAIR_LABEL, p.repairs), { text: true }),
          k.fact(t('dz.pt.dryDock'), cls(PORT_GRADE_LABEL, p.dryDock), { text: true }),
          k.fact(t('dz.pt.railway'), cls(PORT_GRADE_LABEL, p.railway), { text: true }),
        ] : []),
      ]),
    ], { id: 'pt-' + g.id }))}
  </>;
}
