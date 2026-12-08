// The knowledge-graph parts the conflict, actor and event dossiers share: a backing or fighting link between two
// entities, a structured driver, and a link between two events, each with its own evidence.

import type { ActorLink, Driver, EventLink } from '../../../data/types';
import type { Kit } from '../parts';

/** One link: who, the link type, whom; documented or assessed; the statement; its evidence. */
export function linkRow(l: ActorLink, k: Kit) {
  const { pick: L, db } = k;
  return (
    <div key={l.id} className="dz-rel dz-kg-link">
      <div className="dz-rel-h">
        {k.refChip(l.from)}
        <span className="dz-kg-ty">{L(db.graph.linkTypes.get(l.type)) || l.type}</span>
        {k.refChip(l.to)}
        {k.basisPill(l.kind)}
        {k.period(l.validFrom, l.validTo)}
      </div>
      {k.prose(L(l), { clamp: false, cls: 'sm' })}
      {k.cite(l)}
    </div>
  );
}

export function driverRow(d: Driver, k: Kit) {
  const { pick: L } = k;
  return (
    <div key={d.id} className="dz-rel dz-kg-driver" id={`dz-driver-${d.id}`}>
      {k.prose(L(d), { clamp: false })}
      <div className="dz-rel-h">{k.basisPill(d.basis)}{k.period(d.from, d.to)}{d.entities.map(k.refChip)}</div>
      {k.cite(d)}
    </div>
  );
}

/** A link between two events, seen from one of them: the other event, the relation, the statement, the evidence. */
export function eventLinkRow(l: EventLink, selfId: string, k: Kit) {
  const { t, pick: L, db, fmt } = k;
  const otherId = l.from === selfId ? l.to : l.from, other = db.eventById.get(otherId);
  if (!other) return null;
  const dir = l.from === selfId ? 'out' : 'in';
  return (
    <div key={`${l.from}>${l.to}>${l.type}`} className="dz-rel dz-kg-link">
      <div className="dz-rel-h">
        <span className="dz-kg-ty">{t(`dz.kg.el.${l.type}.${dir}`)}</span>
        {k.kchip('event', other.id, L(other), { isos: other.countries })}
        <bdi className="dz-date">{fmt.date(other.date)}</bdi>
        {k.basisPill(l.basis)}
      </div>
      {k.prose(L(l), { clamp: false, cls: 'sm' })}
      {l.evidence?.length || l.basis === 'documented' ? k.cite(l) : null}
    </div>
  );
}
