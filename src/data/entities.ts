// Entity references: the knowledge graph names every entity as `<kind>:<id>` (state:IRN, actor:hezbollah, event:wwi).
// This maps a reference onto the atlas's own selection kinds and gives its display name.

import type { Lang } from '../i18n/format';
import type { DB, Kind } from './types';

export const REF_KINDS = ['state', 'actor', 'bloc', 'treaty', 'resource', 'choke', 'disputed', 'event', 'conflict', 'group', 'religion'] as const;
export type RefKind = (typeof REF_KINDS)[number];
export interface Ref { kind: RefKind; id: string }

/** The treaties a reference can name: the three whose parties curated/nuclear.json lists. */
export const TREATIES: Record<string, { ar: string; en: string }> = {
  npt: { ar: 'معاهدة عدم انتشار الأسلحة النووية', en: 'Treaty on the Non-Proliferation of Nuclear Weapons' },
  ctbt: { ar: 'معاهدة الحظر الشامل للتجارب النووية', en: 'Comprehensive Nuclear-Test-Ban Treaty' },
  tpnw: { ar: 'معاهدة حظر الأسلحة النووية', en: 'Treaty on the Prohibition of Nuclear Weapons' },
};

export function parseRef(ref: string): Ref | null {
  const i = ref.indexOf(':');
  const kind = ref.slice(0, i) as RefKind, id = ref.slice(i + 1);
  return i > 0 && id && REF_KINDS.includes(kind) ? { kind, id } : null;
}

/**
 * A disputed area as a reference names it. The references use the atlas's own record ids (`disputed:abu-musa`), while
 * an area matched to a Natural Earth polygon keeps that polygon's id in the model: look it up by either.
 */
export const disputedByRef = (db: DB, id: string) => db.disputedById.get(id) ?? db.disputed.find((d) => d.rec?.id === id);
/** The id a reference to a disputed area carries: its record's id where it has one. */
export const disputedRefId = (db: DB, id: string) => db.disputedById.get(id)?.rec?.id ?? id;

/** The dossier a reference opens; null for the kinds that have none (a treaty, a resource type) or an unknown id. */
export function refTarget(db: DB, ref: string): { kind: Kind; id: string } | null {
  const r = parseRef(ref);
  if (!r || r.kind === 'treaty' || r.kind === 'resource') return null;
  if (r.kind === 'disputed') { const d = disputedByRef(db, r.id); return d ? { kind: 'disputed', id: d.id } : null; }
  const kind: Kind = r.kind === 'state' ? 'country' : r.kind;
  return db.exists(kind, r.id) ? { kind, id: r.id } : null;
}

export function refName(db: DB, ref: string, lang: Lang): string {
  const r = parseRef(ref);
  if (!r) return ref;
  if (r.kind === 'resource') { const ty = db.resources.typeById.get(r.id); return String((ty as Record<string, unknown> | undefined)?.[lang] ?? r.id); }
  if (r.kind === 'treaty') return (TREATIES[r.id] as Record<string, string> | undefined)?.[lang] ?? r.id.toUpperCase();
  if (r.kind === 'disputed') return db.nameOf('disputed', disputedByRef(db, r.id)?.id ?? r.id, lang);
  return db.nameOf(r.kind === 'state' ? 'country' : r.kind, r.id, lang);
}

/** The states a reference stands for on the map: the state itself, or an actor's home states. */
export function refStates(db: DB, ref: string): string[] {
  const r = parseRef(ref);
  if (!r) return [];
  if (r.kind === 'state') return [r.id];
  if (r.kind === 'actor') return db.graph.actorById.get(r.id)?.countries ?? [];
  return [];
}

const year = (d?: string | null) => { const m = /^(\d{4})/.exec(d ?? ''); return m ? Number(m[1]) : null; };
/**
 * Was a dated record in force in `y`? It had begun by then (validFrom or since) and had not ended before it (validTo).
 * A record with no start date is left out, as the map's year filter does: an undated tie cannot be placed in time.
 */
export function validIn(x: { since?: string; validFrom?: string; validTo?: string }, y: number): boolean {
  const from = year(x.validFrom ?? x.since), to = year(x.validTo);
  return from != null && from <= y && (to == null || to >= y);
}
