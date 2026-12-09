// A military site as mapped in OpenStreetMap: its name as mapped, its class, the state it lies in (not the state
// that operates it), its mapped area and position, a link to the object on openstreetmap.org, and what the data
// cannot say. The record is the volunteers' map, not a verified entry of a list of bases.

import { MIL_CLASS_LABEL, getMilsites, osmUrl, type MilSite, type Milsites } from '../../../data/milsites';
import { Icon } from '../../../ui/Icon';
import '../../map/strings';
import type { Panel } from '../model';
import type { Kit } from '../parts';

export function milsitePanel(id: string, k: Kit): Panel | null {
  const M = getMilsites(), s = M?.byId.get(id);
  if (!M || !s) return null;
  return {
    head: {
      region: s.iso3 ? k.nameC(s.iso3) : k.t('dz.ms.noState'), title: s.name,
      plate: [<span key="s">OpenStreetMap</span>],
      badges: [<span key="t" className="pill">{k.pick(MIL_CLASS_LABEL[s.cls])}</span>],
    },
    tabs: [{ id: 'main', render: () => body(M, s, k) }],
  };
}

function body(M: Milsites, s: MilSite, k: Kit) {
  const { t, pick: L, fmt } = k, src = M.meta.source;
  return <>
    {k.sec(null, [
      k.caveat(t('dz.ms.what')),
      k.facts([
        k.fact(t('dz.ms.class'), L(MIL_CLASS_LABEL[s.cls]), { text: true, tipText: t('dz.ms.classTip') }),
        k.fact(t('dz.ms.state'), s.iso3 ? <div className="chips dz-chips">{k.cchip(s.iso3)}</div> : t('dz.ms.noState'), { wide: !!s.iso3, text: !s.iso3, tipText: t('dz.ms.stateTip') }),
        k.fact(t('dz.ms.area'), k.numUnit(t('dz.ms.km2', { v: fmt.num(s.km2, s.km2 < 10 ? 2 : 0) })), { tipText: t('dz.ms.areaTip') }),
        k.fact(t('dz.ms.where'), k.coord(s.coords)),
      ]),
      k.note(t('dz.ms.name')),
      <p key="osm" className="dz-note" data-k="ms-osm"><a href={osmUrl(s.id)} target="_blank" rel="noopener">{t('dz.ms.osm')}<Icon name="external" size={11} /></a></p>,
    ], { cls: 'first' })}
    {k.sec(t('dz.ms.source'), [
      <p className="dz-pv" key="s"><span className="dz-pv-s">
        <a href={src.osmUrl} target="_blank" rel="noopener">{src.credit}<Icon name="external" size={11} /></a>{' · '}
        <a href={src.licenseUrl} target="_blank" rel="noopener">{src.license}<Icon name="external" size={11} /></a>{' · '}
        <a href={src.url} target="_blank" rel="noopener">{t('dz.ms.release', { r: M.meta.release })}<Icon name="external" size={11} /></a>
      </span></p>,
      k.note(t('dz.ms.limits')),
    ], { id: 'source' })}
  </>;
}
