// Religious tradition dossier: where it is (shares by state) and the method notes.

import { RELIGION_COMMUNITIES, RELIGION_CONFLICT_KINDS, RELIGION_FAMILIES } from '../../../config';
import { isCommunity, largestBranch } from '../../../data/religion';
import { BarList } from '../../../ui/charts';
import { esc } from '../../../ui/dom';
import { traditionColor } from '../../../ui/palette';
import type { ConflictX, Panel, Tradition } from '../model';
import type { Kit } from '../parts';

/** The states the majority map gives this tradition: its religion is the largest there and, for a religion with branches,
 *  it is that religion's largest branch (its first entry where no source gives the branch). */
function majorityCount(id: string, k: Kit) {
  const fam = RELIGION_FAMILIES.find((f) => f.members.includes(id));
  let n = 0;
  for (const c of k.db.countries.values()) {
    const r = c.religion;
    if (!r || !fam || r.majorityFamily !== fam.id) continue;
    if (fam.members.length === 1) n++;
    else { const b = largestBranch(r, fam.id); if (b && !b.tied && b.id === id) n++; }
  }
  return n;
}
type ShareRow = [iso: string, share: number, year: number | undefined, range: [number, number] | undefined, upTo?: boolean];
/** Covered states where the tradition is 1% or more, or where a source gives the community a figure: [iso, share (a
 *  range's midpoint, or an upper bound), year, range, upper bound only], largest first. */
function sharesOf(id: string, k: Kit): ShareRow[] {
  if (isCommunity(id)) {
    return Object.entries(k.db.religion.countries).filter(([, v]) => v.community[id])
      .map(([iso, v]): ShareRow => { const c = v.community[id]!; return [iso, c.mid, undefined, c.lo < c.hi && !c.upTo ? [c.lo, c.hi] : undefined, c.upTo]; })
      .sort((a, b) => b[1] - a[1]);
  }
  return Object.entries(k.db.religion.countries)
    .map(([iso, v]): ShareRow => [iso, v.groups[id] || 0, v.year, v.ranges[id]])
    .filter(([, p]) => p >= 1)
    .sort((a, b) => b[1] - a[1]);
}
/** The conflicts with a religious dimension that name this tradition: itself, a community drawn under it, or, for a
 *  family's first entry (its followers of no stated branch), anything in the family. Most severe first. */
function conflictsOf(id: string, k: Kit): ConflictX[] {
  const famOf = k.db.religion.familyOf, fam = famOf[id];
  const base = RELIGION_FAMILIES.find((f) => f.id === fam)?.members[0] === id;
  const names = (x: string) => x === id || RELIGION_COMMUNITIES[x] === id || (base && (x === fam || famOf[x] === fam));
  return (k.db.conflicts as ConflictX[]).filter((c) => c.religion?.traditions.some(names)).sort((a, b) => b.rank - a.rank);
}
const familyOf = (id: string, k: Kit) => RELIGION_FAMILIES.find((f) => f.id === k.db.religion.familyOf[id]);

export function religionPanel(id: string, k: Kit): Panel | null {
  const tr = k.db.religion.traditionById.get(id);
  if (!tr) return null;
  const { t, pick: L, fmt } = k;
  const fam = familyOf(id, k), cf = conflictsOf(id, k);
  const parent = RELIGION_COMMUNITIES[id];
  return {
    head: {
      region: fam ? L(fam) : '', title: L(tr), plate: [k.altSpan(tr)],
      badges: [parent
        ? <span className="pill dz-pill">{k.sw(traditionColor(id))}{t('dz.rl.under', { name: k.tradName(parent) })}</span>
        : <span className="pill dz-pill">{k.sw(traditionColor(id))}{t('dz.rl.majorityIn')}{' '}<span className="data">{fmt.num(majorityCount(id, k))}</span></span>],
    },
    tabs: [
      { id: 'spread', label: t('dz.rl.t.spread'), count: sharesOf(id, k).length, render: () => spread(tr, k) },
      ...(cf.length ? [{ id: 'conflicts', label: t('dz.rl.t.conflicts'), count: cf.length, render: () => conflicts(cf, k) }] : []),
      { id: 'method', label: t('dz.rl.t.method'), render: () => method(k) },
    ],
  };
}

function spread(tr: Tradition, k: Kit) {
  const { t, pick: L, fmt } = k;
  const id = tr.id;
  const all = sharesOf(id, k);
  const top = all.slice(0, 25);
  const fam = familyOf(id, k), parent = RELIGION_COMMUNITIES[id];
  const src = (tr as { source?: string }).source;
  const head = k.facts(parent ? [
    fam && k.fact(t('dz.rl.family'), L(fam), { text: true, wide: true }),
    k.fact(t('dz.rl.drawn'), k.tradName(parent), { text: true, wide: true, tipText: t('dz.rl.drawnTip') }),
    k.fact(t('dz.rl.figuresIn'), k.numUnit(t('dz.rl.states', { n: fmt.num(all.length) })), src ? { source: { label: t('dz.rl.page'), url: src } } : {}),
  ] : [
    fam && k.fact(t('dz.rl.family'), L(fam), { text: true, wide: true }),
    k.fact(t('dz.rl.majorityIn'), k.numUnit(t('dz.rl.states', { n: fmt.num(majorityCount(id, k)) })), { tipText: t('dz.rl.majorityTip') }),
    k.fact(t('dz.rl.presentIn'), k.numUnit(t('dz.rl.states', { n: fmt.num(all.length) }))),
  ]);
  const color = traditionColor(id);
  const bars = top.length
    ? [
      <BarList unit="%" max={100} rows={top.map(([iso, p, yr, g, upTo]) => {
        const v = g ? fmt.pctRange(g[0], g[1]) : upTo ? t('dz.rel.upTo', { v: fmt.pct(p, p < 10 ? 1 : 0) }) : fmt.pct(p, p < 1 ? 2 : p < 10 ? 1 : 0);
        return {
          label: k.nameC(iso), value: p, color, valueLabel: g || upTo || p < 1 ? v : undefined, range: g ? [g[0], g[1]] as [number, number] : undefined,
          tip: `<b>${esc(k.nameC(iso))}</b> ${esc(v)}${yr ? ` <span class="tip-sub">${esc(yr)}</span>` : ''}`,
          rowProps: k.barRowProps(iso),
        };
      })} />,
      k.note(t(parent ? 'dz.rl.comSharesNote' : 'dz.rl.sharesNote')),
    ]
    : [k.empty(t('dz.rl.none'))];
  return <>
    {k.sec(null, head, { cls: 'first' })}
    {k.sec(t('dz.rl.shares'), <div className="dz-bars">{bars[0]}{bars[1]}</div>, { count: top.length || null })}
  </>;
}

function conflicts(list: ConflictX[], k: Kit) {
  const { t, pick: L } = k;
  return <>
    {k.sec(null, k.rows(list.map((cf) => k.conflictRow(cf, {
      sub: <><span className="dz-sevlab">{k.sevName(cf.severity)}</span><span className="dz-one">{cf.religion!.kinds.map((x) => L(RELIGION_CONFLICT_KINDS[x as keyof typeof RELIGION_CONFLICT_KINDS])).join(' · ')}</span></>,
    }))), { cls: 'first', count: list.length })}
    {k.sec(null, k.note(t('dz.rl.conflictsNote')))}
  </>;
}

function method(k: Kit) {
  const { t, pick: L, db } = k;
  return <>
    {k.sec(t('dz.rl.coverage'), k.prose(L(db.religion.coverageNote), { clamp: false }), { cls: 'first' })}
    {k.sec(t('dz.rl.method'), k.prose(L(db.religion.methodNote), { clamp: false }))}
  </>;
}
