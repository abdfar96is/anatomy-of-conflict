// Bloc dossier: basis, member count, the members' combined population and GDP, the member list, each member's dates
// (from the on-demand memberships file), the blocs it shares members with, the ties drawn among its members by name,
// and the network button.

import { heldIn, tiesAmong } from '../../../data/time';
import { blocOverlaps, blocSum } from '../../../data/blocs';
import { SPELL_LABEL, getMemberships, membershipsFailed } from '../../../data/memberships';
import { fetchMemberships } from '../../blocs/useMemberships';
import type { Bi } from '../../../i18n/format';
import { Pips } from '../../../ui/charts';
import { esc } from '../../../ui/dom';
import { Icon } from '../../../ui/Icon';
import { edgeVar } from '../../../ui/palette';
import type { BlocX, EdgeX, Panel } from '../model';
import type { Kit } from '../parts';

const basisKey = (b: BlocX) => (b.kind === 'treaty' ? 'dz.b.treaty' : b.kind === 'forum' ? 'dz.b.forum' : 'dz.b.assessed');
/** How many shared members a row names before "and n more". */
const SHARED_SHOWN = 6;

export function blocPanel(id: string, k: Kit): Panel | null {
  const b = k.db.relations.blocById.get(id) as BlocX | undefined;
  if (!b) return null;
  const { t, fmt } = k;
  return {
    head: {
      region: t(basisKey(b)), title: k.pick(b), plate: [k.altSpan(b)],
      badges: [<span className="pill">{t('dz.b.membersN', { n: fmt.num(b.members.length) })}</span>],
    },
    tabs: [{ id: 'main', render: () => body(b, k) }],
  };
}

/** The members' population or GDP added up, with its share of the atlas's world total, the years and the source. */
function sumFact(b: BlocX, key: 'pop' | 'gdp', k: Kit) {
  const { t, fmt, db } = k;
  const s = blocSum(db, b.members, key);
  if (!s.n) return null;
  const value = key === 'pop' ? fmt.compact(s.v) : fmt.gdp(s.v / 1e6);
  const years = s.years ? (s.years[0] === s.years[1] ? String(s.years[0]) : `${s.years[0]}–${s.years[1]}`) : null;
  const tip = [
    t('dz.b.sumTip', { n: fmt.num(s.n), m: fmt.num(b.members.length) }),
    s.src.size > 1 ? t('dz.b.sumMixed') : '',
  ].filter(Boolean).join(' ');
  return k.fact(t(key === 'pop' ? 'dz.b.pop' : 'dz.b.gdp'), <>
    {k.numUnit(value)}
    {s.share != null ? <span className="dz-b-share">{t(key === 'pop' ? 'dz.b.popShare' : 'dz.b.gdpShare', { p: fmt.pct(s.share, 1) })}</span> : null}
  </>, { year: years, source: k.statSource(key, s.src.has('live') ? 'live' : 'ne'), tipText: tip });
}

/** The members' latest military spending added up, with its share of SIPRI's world total for the latest year. */
function milFact(b: BlocX, k: Kit) {
  const { t, fmt, db } = k;
  const rows = b.members.map((iso) => db.countries.get(iso)?.military).filter((m) => !!m);
  if (!rows.length) return null;
  const v = rows.reduce((a, m) => a + m.usd, 0), ys = rows.map((m) => m.y), lo = Math.min(...ys), hi = Math.max(...ys);
  return k.fact(t('dz.b.mil'), <>
    {k.numUnit(fmt.gdp(v / 1e6))}
    <span className="dz-b-share">{t('dz.b.milShare', { p: fmt.pct((100 * v) / db.military.world.usd, 1) })}</span>
  </>, { year: lo === hi ? String(lo) : `${lo}–${hi}`, source: { label: 'SIPRI', url: db.military.url, tip: k.pick(db.military.source) }, tipText: t('dz.b.milTip', { n: fmt.num(rows.length), m: fmt.num(b.members.length) }) });
}

/**
 * Each member's spells as the memberships file records them: the state, its dates, any status other than member and
 * the source each rests on, the states that left included; then the sources, linked. Until the file arrives (here, or
 * by opening the Blocs lens) the section shows a button.
 */
function datesSec(b: BlocX, k: Kit) {
  const { t, pick: L } = k;
  const M = getMemberships();
  if (!M) {
    return k.sec(t('dz.bh.title'), [
      k.note(t(membershipsFailed() ? 'dz.bm.failed' : 'dz.bh.ask')),
      <button key="load" type="button" className="btn dz-wide-btn" data-act="bh-load" onClick={fetchMemberships}><Icon name="layers" size={16} /><span>{t('dz.bm.load')}</span></button>,
    ], { id: 'dates' });
  }
  const mb = M.byId.get(b.id);
  if (!mb) return null;
  // dated spells by start, then the undated
  const spells = [...mb.spells].sort((x, y) => (x.from ? 0 : 1) - (y.from ? 0 : 1) || (x.from ?? '').localeCompare(y.from ?? '') || k.nameC(x.iso).localeCompare(k.nameC(y.iso)));
  const rows = spells.map((s, i) => (
    <button key={`${s.iso}-${i}`} type="button" className="dz-row" data-sel-kind="country" data-sel-id={s.iso} data-hl={s.iso}>
      <span className="dz-row-g" />
      <span className="dz-row-t">{k.nameC(s.iso)}</span>
      <span className="dz-row-m">{k.period(s.from, s.to) ?? <span className="dz-date">{t('dz.bm.undated')}</span>}</span>
      <span className="dz-row-s">{[s.status !== 'member' ? L(SPELL_LABEL[s.status]) : '', s.src.map((j) => mb.evidence[j]?.publisher).filter(Boolean).join(t('map.sep'))].filter(Boolean).join(' · ')}</span>
    </button>
  ));
  return k.sec(t('dz.bh.title'), [k.rows(rows), k.note(t('dz.bh.note')), k.cite(mb)], { id: 'dates', count: new Set(mb.spells.map((s) => s.iso)).size });
}

function body(b: BlocX, k: Kit) {
  const { t, pick: L, fmt, db } = k;
  const innerT = tiesAmong(db, b.members, k.clock);
  const inner = (innerT.shown as EdgeX[]).sort((x, y) => (y.weight || 0) - (x.weight || 0));
  const overlaps = blocOverlaps(db, b).filter(({ bloc: o }) => heldIn(o, k.clock)).map(({ bloc: o, shared }) => k.rowBtn({
    kind: 'bloc', id: o.id, isos: shared, title: L(o),
    meta: <span className="data">{t('dz.b.sharedN', { n: fmt.num(shared.length), m: fmt.num(o.members.length) })}</span>,
    sub: shared.length > SHARED_SHOWN
      ? `${shared.slice(0, SHARED_SHOWN - 1).map(k.nameC).join(t('map.sep'))} ${t('dz.b.sharedMore', { n: fmt.num(shared.length - SHARED_SHOWN + 1) })}`
      : shared.map(k.nameC).join(t('map.sep')),
    lines: 2,
  }));
  const ties = inner.map((e) => {
    const weight = t('dz.r.weight', { n: e.weight ?? 0 }), ty = db.relations.edgeTypeById.get(e.type);
    return (
      <div key={e.id} className="dz-rel" data-hl={`${e.a},${e.b}`}>
        <div className="dz-rel-h">{k.cchip(e.a)}{k.cchip(e.b)}
          <span className="dz-b-ty">{k.sw(edgeVar(e.type))}{L(ty as Partial<Bi>)}</span>{k.kindPill(e.kind)}{k.clock.on ? k.period(e.since, e.validTo) : null}
          {e.contested ? <span className="pill warn" data-tip={esc(t('dz.r.contestedTip'))}><Icon name="alert" size={12} />{t('dz.r.contested')}</span> : null}
          {e.weight ? <span className="dz-weight" data-tip={esc(weight)}><Pips n={e.weight} of={5} color={edgeVar(e.type)} /><span className="vh">{weight}</span></span> : null}
        </div>
        {k.prose(L(e), { clamp: false, cls: 'sm' })}
        {k.provenance(e)}
      </div>
    );
  });
  return <>
    {k.sec(null, k.facts([
      k.fact(t('dz.b.kind'), t(basisKey(b)), { text: true, wide: true }),
      k.fact(t('dz.b.members'), <span className="data">{fmt.num(b.members.length)}</span>),
      k.fact(t('dz.b.edges'), <span className="data">{fmt.num(inner.length)}</span>, { tipText: t('dz.b.edgesTip') }),
      sumFact(b, 'pop', k),
      sumFact(b, 'gdp', k),
      milFact(b, k),
    ].filter((x) => !!x)), { cls: 'first' })}
    {heldIn(b, k.clock) ? null : k.sec(null, k.caveat(t('dz.tm.blocOff', { y: k.clock.year })), { id: 'time' })}
    {b.note ? k.sec(null, k.caveat(L(b.note))) : null}
    {k.sec(null, k.provenance(b))}
    {k.sec(t('dz.b.members'), [k.cchips(b.members, { sort: true }), k.clock.on ? k.note(t('dz.tm.members')) : null], { count: b.members.length })}
    {datesSec(b, k)}
    {b.pending?.length ? k.sec(t('dz.b.pending'), [k.cchips(b.pending, { sort: true }), k.note(t('dz.b.pendingNote'))], { id: 'pending', count: b.pending.length }) : null}
    {k.sec(t('dz.b.overlap'), overlaps.length ? k.rows(overlaps) : k.note(t('dz.b.overlap0')), { id: 'overlap', count: overlaps.length || null })}
    {k.sec(t('dz.b.inner'), [ties.length ? k.rows(ties) : k.clock.on ? k.noneIn('') : k.note(t('dz.b.inner0')), k.timeNote(innerT)], { id: 'inner', count: ties.length || null })}
    {k.sec(null, k.networkBtn())}
  </>;
}
