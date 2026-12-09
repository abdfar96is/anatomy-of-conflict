// Actor dossier: a non-state actor or organisation: what it is, where it is based, the conflicts it is party to, and
// who backs or fights it, each link with its own evidence.

import { conflictsInTime, linksInTime } from '../../../data/time';
import type { Actor } from '../../../data/types';
import type { ConflictX, Panel } from '../model';
import type { Kit } from '../parts';
import { linkRow } from './graph';

export function actorPanel(id: string, k: Kit): Panel | null {
  const a = k.db.graph.actorById.get(id);
  if (!a) return null;
  return {
    head: { region: k.pick(k.db.graph.actorTypes.get(a.type)) || k.t('dz.kind.actor'), title: k.pick(a), plate: [k.altSpan(a)], badges: [] },
    tabs: [{ id: 'main', render: () => body(a, k) }],
  };
}

function body(a: Actor, k: Kit) {
  const { t, pick: L, db } = k;
  const confT = conflictsInTime(a.conflictIds.map((cid) => db.conflictById.get(cid) as ConflictX | undefined).filter((c) => !!c), k.clock), conf = confT.shown;
  const pool = db.graph.linksFor(`actor:${a.id}`), linksT = linksInTime(pool, k.clock), links = linksT.shown;
  return <>
    {k.sec(null, [k.prose(L(a.note), { clamp: false }), k.cite(a)], { cls: 'first' })}
    {k.sec(t('dz.ac.countries'), k.cchips(a.countries))}
    {k.sec(t('dz.ac.conflicts'), [k.rows(conf.map((cf) => k.conflictRow(cf))), k.timeNote(confT, 'dz.tm.later')], { id: 'conflicts', count: conf.length })}
    {k.sec(t('dz.kg.links'), links.length ? [k.rows(links.map((l) => linkRow(l, k))), k.timeNote(linksT), k.note(t('dz.kg.linksNote'))] : pool.length ? [k.noneIn(''), k.timeNote(linksT)] : k.empty(t('dz.kg.links0')), { id: 'links', count: links.length || null })}
  </>;
}
