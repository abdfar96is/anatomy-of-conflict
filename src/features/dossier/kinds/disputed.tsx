// Disputed territory dossier: the atlas's sourced record where it has one (its state today, who holds it, the parties, an
// account of the dispute), else the parties read from the Natural Earth note; then Natural Earth's note itself.

import { Fragment } from 'react';
import { COURTS, DISPUTE_STATUS, RULING_KIND, type DisputeStatus } from '../../../config';
import { Icon } from '../../../ui/Icon';
import type { DB, DisputedRecord } from '../../../data/types';
import type { ConflictX, Disputed, Panel } from '../model';
import type { Kit } from '../parts';
import { tollSec } from './toll';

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
    {tollSec('disputed', r.id, k)}
    {r.rulings?.length ? k.sec(t('dz.d.rulings'), rulings(r, k), { count: r.rulings.length }) : null}
    {r.missions?.length ? k.sec(t('dz.d.missions'), missions(r, k), { count: r.missions.length }) : null}
    {d.pov ? k.sec(t('dz.d.povs'), povs(d, k)) : null}
    {conflicts.length ? k.sec(t('dz.d.conflicts'), <div className="chips dz-chips">{conflicts.map((c) => k.kchip('conflict', c.id, L(c.name), { lead: k.sevGlyph(c.severity, 11), isos: c.countries }))}</div>, { count: conflicts.length }) : null}
    {d.feature.geometry.type === 'Point' ? k.sec(null, k.note(t('dz.d.pointOnly'))) : null}
    {neNote(d, k)}
    {k.sec(null, k.caveat(t('dz.d.caveat')))}
  </>;
}

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const srcLink = (u: string) => <a className="dz-src" href={u} target="_blank" rel="noopener">{host(u)}<Icon name="external" size={11} /></a>;

/** The international courts' steps on the dispute, oldest first: the year, the court and what it decided (or that it is pending). */
function rulings(r: DisputedRecord, k: Kit) {
  const { pick: L } = k;
  return (
    <ol className="dz-tl dz-tl-static" role="list">
      {[...(r.rulings ?? [])].sort((a, b) => a.year - b.year).map((x, i) => (
        <li key={`${x.year}:${i}`}><div className="dz-tl-item">
          <span className="dz-date"><span className="data">{x.year}</span> · {L(COURTS[x.court as keyof typeof COURTS])} · {L(RULING_KIND[x.kind as keyof typeof RULING_KIND])}</span>
          <p className="dz-prose sm">{L(x)}</p>
          {srcLink(x.source)}
        </div></li>
      ))}
    </ol>
  );
}

/** The UN missions on the ground, with their years (and whether they have ended) and sources. */
function missions(r: DisputedRecord, k: Kit) {
  const { t, pick: L, db } = k;
  const all = db.raw.disputedRec?.missions ?? {};
  return (
    <ul className="dz-missions" role="list">
      {(r.missions ?? []).map((id) => all[id] ? { id, m: all[id]! } : null).filter((x) => !!x).map(({ id, m }) => (
        <li key={id}>
          <b>{L(m)}</b>
          {m.from ? (m.to ? <span className="data" dir="ltr">{`${m.from}–${m.to}`}</span> : <span className="data">{t('dz.d.since', { y: m.from })}</span>) : null}
          {m.to ? <span className="pill dz-pill">{t('dz.d.ended')}</span> : null}
          {m.sources.map((u) => <span key={u}>{srcLink(u)}</span>)}
        </li>
      ))}
    </ul>
  );
}

/**
 * How the area appears on each point of view's map (Natural Earth): the states it is shown as part of, the most common
 * first, each with the countries (and bodies) that show it so; then those that show it on its own.
 */
function povs(d: Disputed, k: Kit) {
  const { t, db, lang } = k;
  const F = db.raw.disputedPov;
  if (!F || !d.pov) return null;
  const groups = new Map<string, string[]>();
  d.pov.forEach((owner, i) => {
    const p = F.povs[i];
    if (!p) return;
    const list = groups.get(owner) ?? [];
    list.push(p.iso3 ? db.nameOf('country', p.iso3, lang) : k.pick(p));
    groups.set(owner, list);
  });
  const rows = [...groups].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || b[1].length - a[1].length);
  return <>
    <ul className="dz-povs" role="list">
      {rows.map(([owner, who]) => (
        <li key={owner || '-'}>
          <p className="dz-povs-h">{owner ? k.cchip(owner) : <span className="chip dz-chip is-static">{t('dz.d.povAlone')}</span>}<span className="n">{t('dz.d.povN', { n: who.length })}</span></p>
          <p className="dz-povs-l">{k.listJoin(who.sort((a, b) => a.localeCompare(b, lang)))}</p>
        </li>
      ))}
    </ul>
    {k.note(t('dz.d.povNote'))}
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
