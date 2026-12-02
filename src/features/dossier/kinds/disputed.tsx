// Disputed territory dossier: the atlas's sourced record where it has one (its state today, who holds it, the parties, an
// account of the dispute), else the parties read from the Natural Earth note; then Natural Earth's note itself.

import { Fragment } from 'react';
import { DISPUTE_STATUS, type DisputeStatus } from '../../../config';
import type { DB, DisputedRecord } from '../../../data/types';
import type { ConflictX, Disputed, Panel } from '../model';
import type { Kit } from '../parts';

// Abbreviations Natural Earth uses in its notes.
const NE_ALIAS: Record<string, string> = { uk: 'GBR', usa: 'USA', azer: 'AZE', uae: 'ARE' };
function matchCountry(db: DB, name: string): string | null {
  const n = String(name || '').trim().replace(/^the\s+/i, '').toLowerCase();
  if (!n) return null;
  const alias = NE_ALIAS[n.replace(/\./g, '')];
  if (alias && db.countries.has(alias)) return alias;
  for (const c of db.countries.values()) {
    if ([c.nameEn, c.nameLong, c.sovereign].some((x) => x && x.toLowerCase() === n)) return c.iso3;
  }
  return null;
}

/** Names listed after a phrase in a Natural Earth note: "Admin. by India; Claimed by Pakistan and China". */
function noteParties(noteText: string | undefined, re: RegExp): string[] {
  const m = String(noteText || '').match(re);
  return m?.[1] ? m[1].replace(/;\s*$/, '').split(/,|\band\b|\bfor\b/).map((s) => s.trim()).filter(Boolean) : [];
}

export function disputedPanel(id: string, k: Kit): Panel | null {
  const d = k.db.disputedById.get(id);
  if (!d) return null;
  const st = d.rec ? DISPUTE_STATUS[d.rec.status as DisputeStatus] : undefined;
  return {
    head: {
      region: k.ne(d.subregion), title: k.pickKey(d, 'name'), plate: [k.altSpan(d), k.coord([d.lon, d.lat])],
      badges: st ? [<span key="s" className={`pill dz-pill dp-${d.rec!.status}`}>{k.pick(st)}</span>] : [],
    },
    tabs: [{ id: 'main', render: () => (d.rec ? recorded(d, d.rec, k) : body(d, k)) }],
  };
}

/** Natural Earth's own note, quoted, for the areas it has. */
function neNote(d: Disputed, k: Kit) {
  const { t } = k;
  if (!d.note) return null;
  return k.sec(t('dz.d.note'), [<p key="l" className="dz-src-label">{t('dz.d.noteLabel')}</p>, <blockquote key="q" className="dz-quote" lang="en" dir="ltr">{d.note}</blockquote>]);
}

/** An area with the atlas's record: its state today, who holds it, the parties, and the sourced account. */
function recorded(d: Disputed, r: DisputedRecord, k: Kit) {
  const { t, pick: L } = k;
  const chips = (isos: string[]) => <div className="chips dz-chips">{isos.map((iso) => <Fragment key={iso}>{k.cchip(iso)}</Fragment>)}</div>;
  const st = DISPUTE_STATUS[r.status as DisputeStatus];
  const conflicts = (r.conflictIds ?? []).map((id) => k.db.conflictById.get(id) as ConflictX | undefined).filter((c) => !!c);
  return <>
    {k.sec(null, k.facts([
      k.fact(t('dz.d.names'), <><span lang="ar">{d.nameAr}</span>{' · '}<bdi lang="en">{d.nameEn}</bdi></>, { text: true, wide: true }),
      st ? k.fact(t('dz.d.status'), L(st), { text: true, wide: true }) : null,
      r.selfAdmin ? k.fact(t('dz.d.held'), t('dz.d.selfAdmin'), { text: true, wide: true })
        : r.control?.length ? k.fact(t('dz.d.held'), chips(r.control), { text: true, wide: true }) : null,
      r.parties?.length ? k.fact(t('dz.d.parties'), chips(r.parties), { text: true, wide: true }) : null,
    ]), { cls: 'first' })}
    {k.sec(t('dz.d.about'), [k.prose(L(r.note), { clamp: false }), k.provenance(r)])}
    {conflicts.length ? k.sec(t('dz.d.conflicts'), <div className="chips dz-chips">{conflicts.map((c) => k.kchip('conflict', c.id, L(c.name), { lead: k.sevGlyph(c.severity, 11), isos: c.countries }))}</div>, { count: conflicts.length }) : null}
    {d.feature.geometry.type === 'Point' ? k.sec(null, k.note(t('dz.d.pointOnly'))) : null}
    {neNote(d, k)}
    {k.sec(null, k.caveat(t('dz.d.caveat')))}
  </>;
}

function body(d: Disputed, k: Kit) {
  const { t, db } = k;
  // Natural Earth's `claimant` field repeats the de-facto sovereign (Gaza → Israel), so parties come from the note itself;
  // the admin field is the fallback when the note names no administrator.
  const claimants = noteParties(d.note, /claimed by ([^;]+)/i);
  const admins = noteParties(d.note, /admin\. by ([^;]+)/i);
  if (!admins.length && d.admin && d.admin !== d.nameEn) admins.push(d.admin);
  const party = (raw: string, i: number) => {
    if (/^multiple$/i.test(raw)) return <span key={i} className="chip dz-chip is-static">{t('dz.d.multiple')}</span>;
    const iso = matchCountry(db, raw);
    return iso ? <Fragment key={i}>{k.cchip(iso)}</Fragment> : <span key={i} className="chip dz-chip is-static">{raw}</span>;
  };
  return <>
    {k.sec(null, k.facts([
      k.fact(t('dz.d.names'), <><span lang="ar">{d.nameAr}</span>{' · '}<bdi lang="en">{d.nameEn}</bdi></>, { text: true, wide: true }),
      admins.length > 0 && k.fact(t('dz.d.admin'), <div className="chips dz-chips">{admins.map(party)}</div>, { text: true, wide: true }),
      claimants.length > 0 && k.fact(t('dz.d.claimant'), <div className="chips dz-chips">{claimants.map(party)}</div>, { text: true, wide: true, tipText: t('dz.d.claimTip') }),
    ]), { cls: 'first' })}
    {k.sec(t('dz.d.note'), d.note
      ? [<p className="dz-src-label">{t('dz.d.noteLabel')}</p>, <blockquote className="dz-quote" lang="en" dir="ltr">{d.note}</blockquote>]
      : k.empty(t('dz.d.noNote')))}
    {k.sec(null, k.caveat(t('dz.d.caveat')))}
  </>;
}
