// Relations network: every country with a recorded tie, laid out once with d3-force and then held still.
// The graph is drawn by networkGraph.ts on refs; the filters, ties list and caption are React.
//
// Three things can be on the chart. With nothing selected, the whole network of states. With a state or an actor
// selected, that entity and its neighbours (the ego network, actor links included), unless the reader asks for the
// whole network. With the path explorer's two ends picked and a path found, the paths between them.

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { atlas, useAtlas } from '../../app/store';
import { useDb, useT } from '../../app/useT';
import type { Bi } from '../../i18n/format';
import { registerStrings } from '../../i18n/strings';
import { Pips } from '../../ui/charts';
import { Cite } from '../../ui/Cite';
import { esc, reducedMotion } from '../../ui/dom';
import { Icon } from '../../ui/Icon';
import { edgeVar } from '../../ui/palette';
import { refName, refTarget, validIn } from '../../data/entities';
import { PATH_MAX_PATHS, PATH_MAX_STEPS, egoOf, findPaths, linkPool, type FoundPath, type LinkPool, type PathLink, type PathResult } from '../../data/paths';
import { linksInTime, tiesOf, type Clock } from '../../data/time';
import { createNetGraph, dashOf, egoModel, netModel, pathModel, type NetEdge, type NetGraph, type NetText } from './networkGraph';

registerStrings({
  ar: {
    'nw.chart': 'شبكة من {n} علاقة بين {m} دولة',
    'nw.types': 'نوع العلاقة',
    'nw.kinds': 'درجة التوثيق',
    'nw.blocs': 'أبرز تكتل',
    'nw.treaty': 'موثّقة بمعاهدة',
    'nw.assessed': 'تقدير تحليلي',
    'nw.contested': 'محلّ خلاف',
    'nw.width': 'السماكة = قوة الرابط من 2 إلى 5',
    'nw.size': 'حجم الدائرة = مجموع قوة روابط الدولة',
    'nw.strongest': 'أقوى الروابط',
    'nw.weight': 'القوة {n} من 5',
    'nw.ties': 'الروابط: {n}',
    'nw.weighted': 'مجموع القوة: {n}',
    'nw.empty': 'لا روابط تطابق الفلاتر الحالية.',
    'nw.members': '{name}: {n} من أعضائه الـ{of} ظاهرون في الشبكة.',
    'nw.noMembers': '{name}: لا يظهر أي من أعضائه في شبكة العلاقات المسجّلة.',
    'nw.notIn': '{name} ليست طرفاً في أي رابط مسجّل في هذه الشبكة.',
    'nw.compare': 'قارن بينهما',
    'nw.in': 'تكبير',
    'nw.year': 'الشبكة كما كانت عام {y}: {n} علاقة سارية. {u} من علاقات اليوم بلا تاريخ بداية فتُستبعد.',
    'nw.out': 'تصغير',
    'nw.fit': 'إظهار الشبكة كاملة',
    'nw.hint': 'اسحب الدول لتحريكها، ومرّر للتكبير. الأسهم تنقلك بين الدول بالترتيب.',
    'nw.links': 'الروابط: {n}',
    'nw.scope': 'ما يعرضه الرسم',
    'nw.scope.ego': 'شبكة {name}',
    'nw.scope.full': 'الشبكة الكاملة',
    'nw.scope.path': 'المسارات بين {a} و{b}',
    'nw.chart.ego': 'شبكة {name}: {n} رابطاً مع {m} من الجيران',
    'nw.chart.path': 'المسارات بين {a} و{b}: {n}',
    'nw.ego.list': 'روابط {name}',
    'nw.ego.cap': 'شبكة {name}: {n} رابطاً مسجّلاً مع {m} من الدول والفاعلين. تشمل روابط الفاعلين من غير الدول، وهي لا تظهر في الشبكة الكاملة.',
    'nw.ego.capIn': 'شبكة {name} كما كانت عام {y}: {n} رابطاً سارياً مع {m} من الدول والفاعلين.',
    'nw.ego.none': 'لا رابط مسجّلاً يسمّي {name}.',
    'nw.ego.noneIn': 'لا رابط مسجّلاً يسمّي {name} كان سارياً عام {y}.',
    'nw.ego.ended': '{n} من روابطه انتهت فلا تظهر هنا؛ يُظهرها شريط السنة في سنوات سريانها.',
    'nw.ego.left': 'استُبعد {o} رابطاً لم يكن سارياً ذلك العام و{u} بلا تاريخ بداية.',
    'nw.sq': 'مربّع = فاعل من غير الدول أو تكتل',
    'nw.flat': 'خط رمادي = رابط فاعل؛ البيانات لا تعطيه درجة قوة',
    'nw.l.tie': 'علاقة بين دولتين',
    'nw.l.link': 'رابط فاعل',
    'nw.l.noWeight': 'بلا درجة قوة مسجّلة',
    'nw.l.conf.high': 'ثقة عالية', 'nw.l.conf.medium': 'ثقة متوسطة', 'nw.l.conf.low': 'ثقة منخفضة',
    'nw.l.since': 'منذ {y}', 'nw.l.until': 'حتى {y}',
    'nw.l.evidence': 'الأدلة',
    'nw.l.doc': 'موثّق',
    'nw.l.assessed': 'تقدير تحليلي',
    'nw.p.title': 'كيف يتصل كيانان؟',
    'nw.p.from': 'الطرف الأول',
    'nw.p.to': 'الطرف الثاني',
    'nw.p.search': 'ابحث عن دولة أو فاعل',
    'nw.p.noMatch': 'لا نتيجة',
    'nw.p.state': 'دولة',
    'nw.p.swap': 'بدّل الطرفين',
    'nw.p.clear': 'امسح المسار',
    'nw.p.hint': 'اختر طرفين لترى أقصر سلاسل الروابط المسجّلة بينهما. لا يُسلك إلا رابط له مصدر.',
    'nw.p.same': 'الطرفان كيان واحد. اختر كيانين مختلفين.',
    'nw.p.none': 'لا مسار: الروابط المسجّلة لا تصل بين {a} و{b}.',
    'nw.p.isolated': 'لا مسار: لا رابط مسجّلاً يسمّي {name} ضمن الروابط المسلوكة.',
    'nw.p.far': 'لا مسار ضمن الحدّ: {a} و{b} متصلان، لكن عبر {n} روابط، والمستكشف لا يعرض أكثر من {max}.',
    'nw.p.direct': 'بين {a} و{b} رابط مسجّل مباشر.',
    'nw.p.found': '{a} و{b} متصلان عبر سلسلة من الروابط المسجّلة، عدد حلقاتها {n}.',
    'nw.p.count': 'المسارات بهذا الطول: {total}. المعروض منها: {shown} (الحدّ {max}).',
    'nw.p.unranked': 'المسارات كثيرة فلم تُرتَّب كلها؛ المعروض أول ما وُجد.',
    'nw.p.caveat': 'المسار سلسلة روابط مسجّلة فقط. لا يعني أن طرفاً يعمل عبر آخر، ولا أن رابطاً سبب لرابط.',
    'nw.p.now': 'يسلك البحث روابط اليوم ({n}). {e} رابطاً منتهياً لا يُسلك.',
    'nw.p.year': 'يسلك البحث ما كان سارياً عام {y} فقط ({n} رابطاً). استُبعد {o} خارج تلك السنة و{u} بلا تاريخ بداية.',
    'nw.p.kinds': 'فلتر درجة التوثيق مفعّل: يسلك البحث الروابط «{k}» فقط.',
    'nw.p.refused': 'استُبعد {n} رابطاً لأنه بلا مصدر.',
    'nw.p.path': 'المسار {n}',
    'nw.p.allDoc': 'كل خطواته موثّقة',
    'nw.p.someAssessed': 'خطوات تقديرية فقط: {n}',
    'nw.p.via': 'متصل عبر',
    'nw.p.cap': 'الحدّ: {steps} روابط في المسار و{paths} مسارات معروضة.',
  },
  en: {
    'nw.chart': 'Network of {n} ties between {m} states',
    'nw.types': 'Type of tie',
    'nw.kinds': 'Evidence',
    'nw.blocs': 'Outline a bloc',
    'nw.treaty': 'Treaty-documented',
    'nw.assessed': 'Analytical assessment',
    'nw.contested': 'Contested',
    'nw.width': 'Line width = strength of the tie, 2 to 5',
    'nw.size': 'Circle size = total strength of a state’s ties',
    'nw.strongest': 'Strongest ties',
    'nw.weight': 'Strength {n} of 5',
    'nw.ties': 'Ties: {n}',
    'nw.weighted': 'Total strength: {n}',
    'nw.empty': 'No ties match the current filters.',
    'nw.members': '{name}: {n} of its {of} members appear in the network.',
    'nw.noMembers': '{name}: none of its members appear in the recorded network.',
    'nw.notIn': '{name} is not a party to any recorded tie in this network.',
    'nw.compare': 'Compare the two',
    'nw.in': 'Zoom in',
    'nw.year': 'The network as it stood in {y}: {n} ties in force. {u} of today\'s ties give no start date and are left out.',
    'nw.out': 'Zoom out',
    'nw.fit': 'Show the whole network',
    'nw.hint': 'Drag states to move them; scroll to zoom. Arrow keys step through the states in order.',
    'nw.links': 'Links: {n}',
    'nw.scope': 'What the chart shows',
    'nw.scope.ego': "{name}'s network",
    'nw.scope.full': 'Full network',
    'nw.scope.path': 'Paths between {a} and {b}',
    'nw.chart.ego': "{name}'s network: {n} links to {m} neighbours",
    'nw.chart.path': 'Paths between {a} and {b}: {n}',
    'nw.ego.list': "{name}'s links",
    'nw.ego.cap': "{name}'s network: {n} recorded links to {m} states and actors. It includes links to non-state actors, which the full network does not show.",
    'nw.ego.capIn': "{name}'s network as it stood in {y}: {n} links in force, to {m} states and actors.",
    'nw.ego.none': 'No recorded link names {name}.',
    'nw.ego.noneIn': 'No recorded link naming {name} was in force in {y}.',
    'nw.ego.ended': '{n} of its links have ended and are not shown here; the year control shows them in the years they held.',
    'nw.ego.left': '{o} links not in force that year and {u} with no start date are left out.',
    'nw.sq': 'Square = non-state actor or bloc',
    'nw.flat': 'Grey line = actor link; the data gives it no strength score',
    'nw.l.tie': 'State-to-state tie',
    'nw.l.link': 'Actor link',
    'nw.l.noWeight': 'no strength score recorded',
    'nw.l.conf.high': 'High confidence', 'nw.l.conf.medium': 'Medium confidence', 'nw.l.conf.low': 'Low confidence',
    'nw.l.since': 'since {y}', 'nw.l.until': 'until {y}',
    'nw.l.evidence': 'Evidence',
    'nw.l.doc': 'Documented',
    'nw.l.assessed': 'Analytical assessment',
    'nw.p.title': 'How are two entities connected?',
    'nw.p.from': 'First end',
    'nw.p.to': 'Second end',
    'nw.p.search': 'Search for a state or an actor',
    'nw.p.noMatch': 'No match',
    'nw.p.state': 'State',
    'nw.p.swap': 'Swap the two ends',
    'nw.p.clear': 'Clear the path',
    'nw.p.hint': 'Pick two ends to see the shortest chains of recorded links between them. Only links with a source are walked.',
    'nw.p.same': 'Both ends are the same entity. Pick two different ones.',
    'nw.p.none': 'No path: the recorded links do not connect {a} and {b}.',
    'nw.p.isolated': 'No path: no recorded link among those walked names {name}.',
    'nw.p.far': 'No path within the limit: {a} and {b} are connected, but through {n} links, and the explorer shows at most {max}.',
    'nw.p.direct': 'A recorded link connects {a} and {b} directly.',
    'nw.p.found': '{a} and {b} are connected through a chain of {n} recorded links.',
    'nw.p.count': 'Paths of this length: {total}. Shown: {shown} (limit {max}).',
    'nw.p.unranked': 'There are too many paths to rank them all; the ones shown are the first found.',
    'nw.p.caveat': 'A path is a chain of recorded links and nothing more. It does not mean one party acts through another, or that one link is the reason for the next.',
    'nw.p.now': "The search walks today's links ({n}). {e} ended links are not walked.",
    'nw.p.year': 'The search walks only what was in force in {y} ({n} links). {o} outside that year and {u} with no start date are left out.',
    'nw.p.kinds': 'The evidence filter is on: the search walks only links marked "{k}".',
    'nw.p.refused': '{n} links were left out because they name no source.',
    'nw.p.path': 'Path {n}',
    'nw.p.allDoc': 'Every step documented',
    'nw.p.someAssessed': 'Assessment-only steps: {n}',
    'nw.p.via': 'connected through',
    'nw.p.cap': 'Limit: {steps} links in a path and {paths} paths shown.',
  },
});

type Named = Partial<Bi> | string | null | undefined;

/** Short line key that mirrors an edge: type color, solid/dashed/dotted. type=null draws it in ink. */
export function LineKey({ type, kind, contested = false, w = 22 }: { type: string | null; kind: string; contested?: boolean; w?: number }) {
  const dash = dashOf(kind, contested);
  return (
    <svg className="lk" width={w} height="10" viewBox={`0 0 ${w} 10`} aria-hidden="true">
      <line x1="2" y1="5" x2={w - 2} y2="5" style={{ stroke: type ? edgeVar(type) : 'var(--fg-2)' }} strokeWidth="2.4"
        strokeDasharray={dash ?? undefined} strokeLinecap={contested ? 'round' : undefined} />
    </svg>
  );
}

const refOfSelection = (s: { kind: string; id: string } | null) => (s?.kind === 'country' ? `state:${s.id}` : s?.kind === 'actor' ? `actor:${s.id}` : null);

function SwapIcon() {
  return (
    <svg className="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 4v15l-3.5-3.5M16 20V5l3.5 3.5" />
    </svg>
  );
}

export function NetworkView() {
  const db = useDb();
  const T = useT();
  const { t, pick } = T;
  const L = pick as (o: Named) => string;
  const filters = useAtlas((s) => s.filters);
  const selection = useAtlas((s) => s.selection);
  const R = db.relations;
  const year = useAtlas((s) => s.year), yearFilter = useAtlas((s) => s.yearFilter);
  // with the timeline on: the network as it stood that year, ended ties included, undated ones left out
  const clock = useMemo(() => ({ on: yearFilter, year }), [yearFilter, year]);
  // every sourced link the year allows: the ego network and the path explorer both read this one pool
  const pool = useMemo(() => linkPool(db, clock), [db, clock]);
  const egoRef = refOfSelection(selection);
  const { pathFrom, pathTo, netScope, relKinds } = filters;
  const found = useMemo(() => (pathFrom && pathTo ? findPaths(pool.links, pathFrom, pathTo, { kinds: relKinds }) : null), [pool, pathFrom, pathTo, relKinds]);
  const mode: 'path' | 'ego' | 'full' = found?.status === 'found' ? 'path' : egoRef && netScope === 'ego' ? 'ego' : 'full';
  const ego = useMemo(() => (mode === 'ego' && egoRef ? egoOf(pool.links, egoRef) : null), [mode, egoRef, pool]);
  const M = useMemo(() => {
    if (mode === 'path' && found) return pathModel(found.paths, T.lang === 'ar');
    if (ego) return egoModel(ego);
    return netModel(db, yearFilter ? (R.allEdges as NetEdge[]).filter((e) => validIn(e, year)) : undefined);
  }, [db, R, year, yearFilter, mode, found, ego, T.lang]);
  // the whole network names its nodes by ISO code; the ego network and the paths name theirs by entity reference
  const name = useCallback((id: string) => (id.includes(':') ? refName(db, id, T.lang) : db.nameOf('country', id, T.lang)), [db, T.lang]);
  const typeName = useCallback((e: { type: string; pl?: PathLink }) => L((e.pl?.source === 'link' ? db.graph.linkTypes.get(e.type) : R.edgeTypeById.get(e.type)) as Named) || e.type, [L, R, db]);
  const select = useCallback((id: string) => {
    const to = id.includes(':') ? refTarget(db, id) : { kind: 'country' as const, id };
    if (to) atlas.select(to.kind, to.id);
  }, [db]);

  const [pinnedRaw, setPinned] = useState<string | null>(null);
  const [hoverEdge, setHoverEdge] = useState<string | null>(null);
  const scrollPin = useRef(false);
  const pin = useCallback((id: string | null, fromChart = false) => { scrollPin.current = fromChart; setPinned(id); }, []);

  const { visE, visN, members, bloc } = useMemo(() => {
    // the type chips are the state ties' types: an actor link answers to the evidence chips only; a path is drawn whole
    const shown = (e: NetEdge) => mode === 'path' || ((e.pl?.source === 'link' || filters.relTypes.has(e.type)) && filters.relKinds.has(e.kind));
    const visE = new Set(M.edges.filter(shown).map((e) => e.id));
    const visN = new Set<string>();
    for (const e of M.edges) if (visE.has(e.id)) { visN.add(e.a); visN.add(e.b); }
    if (mode === 'ego' && egoRef) visN.add(egoRef);
    const bloc = filters.bloc ? R.blocById.get(filters.bloc) : undefined;
    const members = new Set(bloc ? bloc.members.map((m) => (mode === 'full' ? m : `state:${m}`)).filter((m) => M.byId.has(m)) : []);
    return { visE, visN, members, bloc };
  }, [M, R, filters, mode, egoRef]);
  // a pinned tie the filters hide is let go, as v2's applyFilters did
  if (pinnedRaw && !visE.has(pinnedRaw)) setPinned(null);
  const pinned = pinnedRaw && visE.has(pinnedRaw) ? pinnedRaw : null;
  const selIso = mode === 'ego' ? egoRef : mode === 'full' && selection?.kind === 'country' && M.byId.has(selection.id) ? selection.id : null;

  const text = useMemo<NetText>(() => ({
    name,
    nodeLabel: (d) => `${name(d.id)} — ${t(mode === 'full' ? 'nw.ties' : 'nw.links', { n: d.n })}`,
    edgeTip: (e) => `<b>${esc(name(e.a))} — ${esc(name(e.b))}</b><span class="tip-sub">${esc(typeName(e))} · ${esc(t('nw.' + e.kind))}${e.contested ? ` · ${esc(t('nw.contested'))}` : ''} · ${esc(e.unweighted ? t('nw.l.noWeight') : t('nw.weight', { n: e.weight }))}</span><span class="tip-sub">${esc(L(e as Named))}</span>`,
    nodeTip: (n, vis) => {
      const mine = M.edges.filter((e) => vis.has(e.id) && (e.a === n.id || e.b === n.id)).sort((a, b) => b.weight - a.weight);
      const top = mine.slice(0, 4).map((e) => `<span class="tip-sub">${esc(name(e.a === n.id ? e.b : e.a))} · ${esc(typeName(e))}</span>`).join('');
      // total strength is a state tie's measure: it is given only where every link counted has one
      const sub = mode === 'full' ? `${esc(t('nw.ties', { n: n.n }))} · ${esc(t('nw.weighted', { n: T.fmt.num(n.w) }))}` : esc(t('nw.links', { n: n.n }));
      return `<b>${esc(name(n.id))}</b><span class="tip-sub">${sub}</span>${top}`;
    },
  }), [M, name, typeName, t, L, T.fmt, mode]);

  // ---- graph: drawn once per mount on the refs, then fed the filters, emphasis and selection
  const svgRef = useRef<SVGSVGElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const graph = useRef<NetGraph | null>(null);
  const placedBy = useRef<NetGraph | null>(null);

  useEffect(() => {
    const svg = svgRef.current, chart = chartRef.current;
    if (!svg || !chart) return;
    const g = createNetGraph(svg, chart, M, text, { pin, hoverEdge: setHoverEdge, select });
    graph.current = g;
    return () => { g.destroy(); graph.current = null; };
  }, [M, text, pin, select]);

  useEffect(() => {
    graph.current?.update({ visE, visN, members, pinned, hoverEdge, selIso });
  }, [visE, visN, members, pinned, hoverEdge, selIso, M, text, pin]);

  // the first placement (per drawn graph) centres on the selected state at once; later selections glide to it
  useEffect(() => {
    const g = graph.current;
    if (!g) return;
    const first = placedBy.current !== g;
    placedBy.current = g;
    // the ego network and the paths are small and stay fitted; the whole network centres on the selected state
    if (selIso && mode === 'full') { g.centerOn(selIso, !first); g.setFocus(selIso); }
    else if (selIso) g.setFocus(selIso);
    else if (first && M.nodes[0]) g.setFocus(M.nodes[0].id);
  }, [selection, selIso, M, text, pin, mode]);

  // a tie pinned from the chart scrolls its row into view
  useLayoutEffect(() => {
    if (!scrollPin.current || !pinned) return;
    scrollPin.current = false;
    listRef.current?.querySelector(`[data-edge="${pinned}"]`)?.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [pinned]);

  // ---- strongest ties list
  const rows = useMemo(() => (mode === 'path' ? [] : M.edges.filter((e) => visE.has(e.id))
    .sort((a, b) => b.weight - a.weight || (a.kind === b.kind ? 0 : a.kind === 'treaty' ? -1 : 1) || M.byId.get(b.a)!.w - M.byId.get(a.a)!.w)), [M, visE, mode]);
  const hot = hoverEdge || pinned;

  const num = T.fmt.num;
  const caption: string[] = [];
  if (ego && egoRef) {
    const who = name(egoRef);
    caption.push(ego.links.length ? t(yearFilter ? 'nw.ego.capIn' : 'nw.ego.cap', { name: who, y: year, n: num(ego.links.length), m: num(ego.neighbours.length) })
      : yearFilter ? t('nw.ego.noneIn', { name: who, y: year }) : t('nw.ego.none', { name: who }));
    // what the year, or today, leaves out of this entity's own links
    const all = db.graph.linksFor(egoRef), iso = selection?.kind === 'country' ? selection.id : null;
    if (yearFilter) {
      const k = linksInTime(all, clock), ti = iso ? tiesOf(db, iso, clock) : { undated: 0, outside: 0 };
      if (k.undated + ti.undated + k.outside + ti.outside) caption.push(t('nw.ego.left', { o: num(k.outside + ti.outside), u: num(k.undated + ti.undated) }));
    } else {
      const ended = all.filter((l) => !!l.validTo).length + (iso ? db.countries.get(iso)?.pastEdges.length ?? 0 : 0);
      if (ended) caption.push(t('nw.ego.ended', { n: num(ended) }));
    }
  }
  if (mode === 'full' && yearFilter) caption.push(t('nw.year', { y: year, n: M.edges.length, u: R.edges.filter((e) => !e.since).length }));
  if (bloc && mode !== 'path') caption.push(members.size ? t('nw.members', { name: L(bloc), n: members.size, of: bloc.members.length }) : t('nw.noMembers', { name: L(bloc) }));
  if (mode === 'full' && selection?.kind === 'country' && !M.byId.has(selection.id)) caption.push(t('nw.notIn', { name: name(selection.id) }));
  const chartLabel = mode === 'path' && found ? t('nw.chart.path', { a: name(pathFrom!), b: name(pathTo!), n: found.paths.length })
    : ego ? t('nw.chart.ego', { name: name(ego.center), n: ego.links.length, m: ego.neighbours.length })
      : t('nw.chart', { n: M.edges.length, m: M.nodes.length });
  const clearPath = () => { atlas.setFilter('pathFrom', null); atlas.setFilter('pathTo', null); };
  // the ends offered before anything is typed: the selected entity, then the entities with the most links
  const suggest = useMemo(() => {
    const deg = new Map<string, number>();
    for (const l of pool.links) for (const r of [l.a, l.b]) if (!r.startsWith('bloc:')) deg.set(r, (deg.get(r) ?? 0) + 1);
    const top = [...deg].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 8).map(([r]) => r);
    return [...new Set([...(egoRef ? [egoRef] : []), ...top])];
  }, [pool, egoRef]);

  const count = (k: 'type' | 'kind', v: string) => M.edges.filter((e) => e[k] === v).length;
  const kinds = R.edgeKinds as Record<string, Named>;

  return (
    <div className="net">
      <div className="vw-filters">
        {/* a path is drawn whole: the type chips and the bloc outline do not apply to it, the evidence chips do */}
        <div className="vw-fgroup" hidden={mode === 'path'}>
          <span className="eyebrow" id="nw-gt">{t('nw.types')}</span>
          <div className="chips" role="group" aria-labelledby="nw-gt" data-g="type">
            {R.edgeTypes.map((ty) => (
              <button key={ty.id} className="chip" type="button" data-type={ty.id} aria-pressed={filters.relTypes.has(ty.id)}
                onClick={() => atlas.toggleInSet('relTypes', ty.id)}>
                <LineKey type={ty.id} kind="treaty" />{L(ty as Named)}<span className="n">{count('type', ty.id)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="vw-fgroup">
          <span className="eyebrow" id="nw-gk">{t('nw.kinds')}</span>
          <div className="chips" role="group" aria-labelledby="nw-gk" data-g="kind">
            {(['treaty', 'assessed'] as const).map((k) => (
              <button key={k} className="chip" type="button" data-kind={k} aria-pressed={filters.relKinds.has(k)} data-tip={esc(L(kinds[k]))}
                onClick={() => atlas.toggleInSet('relKinds', k)}>
                <LineKey type={null} kind={k} />{t('nw.' + k)}<span className="n">{count('kind', k)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="vw-fgroup" hidden={mode === 'path'}>
          <span className="eyebrow" id="nw-gb">{t('nw.blocs')}</span>
          <div className="chips" role="group" aria-labelledby="nw-gb" data-g="bloc">
            {(yearFilter ? R.allBlocs.filter((b) => validIn(b, year)) : R.blocs).map((b) => (
              <button key={b.id} className="chip" type="button" data-bloc={b.id} aria-pressed={filters.bloc === b.id}
                data-tip={b.note ? esc(L(b.note)) : undefined}
                onClick={() => atlas.setFilter('bloc', atlas.get().filters.bloc === b.id ? null : b.id)}>
                {L(b)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="net-main">
        <div className="net-col">
          <div className="net-chart" ref={chartRef}>
            <svg ref={svgRef} className="net-svg" role="group" data-mode={mode} aria-label={chartLabel}>
              <path className="net-hull" /><g className="net-edges" /><g className="net-ehits" /><g className="net-nodes" /><g className="net-labels" aria-hidden="true" />
            </svg>
            {mode === 'path' ? (
              <div className="net-scope">
                <span className="net-scope-t">{t('nw.scope.path', { a: name(pathFrom!), b: name(pathTo!) })}</span>
                <button className="chip" type="button" data-act="path-clear" onClick={clearPath}><Icon name="close" size={13} />{t('nw.p.clear')}</button>
              </div>
            ) : egoRef ? (
              <div className="net-scope" role="group" aria-label={t('nw.scope')}>
                <button className="chip" type="button" data-scope="ego" aria-pressed={netScope === 'ego'} onClick={() => atlas.setFilter('netScope', 'ego')}>{t('nw.scope.ego', { name: name(egoRef) })}</button>
                <button className="chip" type="button" data-scope="full" aria-pressed={netScope === 'full'} onClick={() => atlas.setFilter('netScope', 'full')}>{t('nw.scope.full')}</button>
              </div>
            ) : null}
            <div className="net-tools">
              {([['in', 'plus'], ['out', 'minus'], ['fit', 'home']] as const).map(([z, ic]) => (
                <button key={z} className="btn icon" type="button" data-z={z} aria-label={t('nw.' + z)} data-tip={esc(t('nw.' + z))}
                  onClick={() => graph.current?.tool(z)}>
                  <Icon name={ic} size={16} />
                </button>
              ))}
            </div>
          </div>
          <p className="net-caption" hidden={!caption.length}>{caption.join(' ')}</p>
          <ul className="vw-legend net-legend">
            <li><LineKey type={null} kind="treaty" />{t('nw.treaty')}</li>
            <li><LineKey type={null} kind="assessed" />{t('nw.assessed')}</li>
            <li><LineKey type={null} kind="assessed" contested />{t('nw.contested')}</li>
            <li>
              <svg className="lk" width="22" height="10" aria-hidden="true">
                <line x1="2" y1="3" x2="20" y2="3" style={{ stroke: 'var(--fg-2)' }} strokeWidth="1.5" />
                <line x1="2" y1="8" x2="20" y2="8" style={{ stroke: 'var(--fg-2)' }} strokeWidth="2.9" />
              </svg>
              {t('nw.width')}
            </li>
            {mode === 'full' ? (
              <li>
                <svg className="lk" width="22" height="14" aria-hidden="true">
                  <circle cx="5" cy="9" r="3" style={{ fill: 'var(--fg-3)' }} /><circle cx="15" cy="7" r="6" style={{ fill: 'var(--fg-3)' }} />
                </svg>
                {t('nw.size')}
              </li>
            ) : null}
            {M.nodes.some((n) => n.sq) ? (
              <li><svg className="lk" width="14" height="14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" rx="2" style={{ fill: 'var(--fg-3)' }} /></svg>{t('nw.sq')}</li>
            ) : null}
            {M.edges.some((e) => e.unweighted) ? <li><LineKey type="" kind="treaty" />{t('nw.flat')}</li> : null}
          </ul>
          <p className="vw-note">{t('nw.hint')}</p>
        </div>
        <div className="net-side">
        <section className="net-path" aria-labelledby="nw-path-h">
          <h3 className="vw-h3" id="nw-path-h">{t('nw.p.title')}</h3>
          <div className="net-path-pick">
            <EndPicker i={0} value={pathFrom} other={pathTo} suggest={suggest} name={name} />
            <EndPicker i={1} value={pathTo} other={pathFrom} suggest={suggest} name={name} />
            <div className="net-path-acts">
              <button className="btn ghost" type="button" data-act="path-swap" disabled={!pathFrom && !pathTo}
                onClick={() => { const f = atlas.get().filters; atlas.setFilter('pathFrom', f.pathTo); atlas.setFilter('pathTo', f.pathFrom); }}>
                <SwapIcon />{t('nw.p.swap')}
              </button>
              <button className="btn ghost" type="button" data-act="path-clear" disabled={!pathFrom && !pathTo} onClick={clearPath}><Icon name="close" size={15} />{t('nw.p.clear')}</button>
            </div>
          </div>
          {found && pathFrom && pathTo
            ? <PathOut r={found} a={pathFrom} b={pathTo} pool={pool} clock={clock} kinds={relKinds} name={name} typeName={typeName} select={select}
                pinned={pinned} hot={hot} onToggle={(id) => pin(pinned === id ? null : id)} />
            : <p className="vw-note net-path-hint">{t('nw.p.hint')} {t('nw.p.cap', { steps: PATH_MAX_STEPS, paths: PATH_MAX_PATHS })}</p>}
        </section>
        <section className="net-side-list" aria-labelledby="nw-list-h" hidden={mode === 'path'}>
          <h3 className="vw-h3" id="nw-list-h">{ego ? t('nw.ego.list', { name: name(ego.center) }) : t('nw.strongest')} <span className="n">{rows.length}</span></h3>
          <ol className="net-list scroll" ref={listRef}
            onPointerOver={(e) => {
              const id = (e.target as Element).closest?.('.net-li')?.getAttribute('data-edge') || null;
              if (id !== hoverEdge) setHoverEdge(id);
            }}
            onPointerLeave={() => setHoverEdge(null)}>
            {rows.length ? rows.map((e) => (e.pl && ego
              ? <li key={e.id}><LinkRow l={e.pl} idp="nw-" open={e.id === pinned} hot={e.id === hot} name={name} typeName={typeName} select={select}
                  label={<>{name(e.a === ego.center ? e.b : e.a)}<span className="net-sep" aria-hidden="true"> · </span><span className="net-row-t">{typeName(e)}</span></>}
                  onToggle={() => pin(pinned === e.id ? null : e.id)} /></li>
              : <TieRow key={e.id} e={e} open={e.id === pinned} hot={e.id === hot} name={name} typeName={typeName}
                  onToggle={() => pin(pinned === e.id ? null : e.id)} />))
              : <li className="empty">{t('nw.empty')}</li>}
          </ol>
        </section>
        </div>
      </div>
    </div>
  );
}

function TieRow({ e, open, hot, name, typeName, onToggle }: {
  e: NetEdge; open: boolean; hot: boolean; name: (iso: string) => string; typeName: (e: NetEdge) => string; onToggle: () => void;
}) {
  const { t, pick } = useT();
  const cls = `net-li${open ? ' is-open' : ''}${hot ? ' is-hot' : ''}`;
  return (
    <li className={cls} data-edge={e.id}>
      <button className="net-row" type="button" aria-expanded={open} aria-controls={`nw-${e.id}`} onClick={onToggle}>
        <LineKey type={e.type} kind={e.kind} contested={!!e.contested} />
        <span className="net-row-n">{name(e.a)}<span className="net-sep" aria-hidden="true"> — </span>{name(e.b)}</span>
        <span className="net-row-w"><Pips n={e.weight} of={5} color="var(--fg-2)" /><span className="vh">{t('nw.weight', { n: e.weight })}</span></span>
      </button>
      <div className="net-more" id={`nw-${e.id}`} hidden={!open}>
        <p className="net-more-k">{typeName(e)} · {t('nw.' + e.kind)}{e.contested ? ` · ${t('nw.contested')}` : ''}</p>
        <p>{pick(e as Named)}</p>
        {open ? <><p className="eyebrow">{t('nw.l.evidence')}</p><Cite evidence={e.evidence} verified={e.verified} lastChecked={e.lastChecked} /></> : null}
        <div className="net-more-a">
          <button className="btn" type="button" data-sel={e.a} onClick={() => atlas.select('country', e.a)}>{name(e.a)}</button>
          <button className="btn" type="button" data-sel={e.b} onClick={() => atlas.select('country', e.b)}>{name(e.b)}</button>
          <button className="btn ghost" type="button" data-cmp={`${e.a}|${e.b}`} onClick={() => atlas.set({ compare: [e.a, e.b], view: 'compare' })}>
            <Icon name="compare" size={15} />{t('nw.compare')}
          </button>
        </div>
      </div>
    </li>
  );
}

type NameOf = (id: string) => string;
type TypeName = (e: { type: string; pl?: PathLink }) => string;
const yearOf = (d?: string) => /^\d{4}/.exec(d ?? '')?.[0] ?? null;

/**
 * One recorded link, as a row that opens onto its text and its evidence. Used for the ego network's list and for each
 * step of a path. Documented and analytical links never look alike: the line, the badge and the row's class all differ.
 */
function LinkRow({ l, idp, label, open, hot, name, typeName, select, onToggle }: {
  l: PathLink; idp: string; label: ReactNode; open: boolean; hot: boolean; name: NameOf; typeName: TypeName; select: (id: string) => void; onToggle: () => void;
}) {
  const { t, pick, lang } = useT();
  const doc = l.kind === 'treaty';
  const from = yearOf(l.validFrom), to = yearOf(l.validTo);
  const period = from && to ? (from === to ? from : `${from}–${to}`) : from ? t('nw.l.since', { y: from }) : to ? t('nw.l.until', { y: to }) : null;
  // an arrow for a link that runs one way (who backs, arms or hosts whom); a dash for a tie that holds both ways
  const arrow = l.directed ? (lang === 'ar' ? '←' : '→') : '—';
  const facts = [
    t(l.source === 'tie' ? 'nw.l.tie' : 'nw.l.link'), typeName({ type: l.type, pl: l }),
    l.weight != null ? t('nw.weight', { n: l.weight }) : t('nw.l.noWeight'),
    l.confidence ? t('nw.l.conf.' + l.confidence) : null, l.contested ? t('nw.contested') : null,
  ].filter(Boolean);
  return (
    <div className={`net-li net-lk ${doc ? 'is-doc' : 'is-assessed'}${open ? ' is-open' : ''}${hot ? ' is-hot' : ''}`} data-edge={l.id} data-basis={l.kind}>
      <button className="net-row" type="button" aria-expanded={open} aria-controls={`${idp}${l.id}`} onClick={onToggle}>
        <LineKey type={l.source === 'tie' ? l.type : ''} kind={l.kind} contested={l.contested} />
        <span className="net-row-n">{label}</span>
        <span className={`net-kind ${doc ? 'is-doc' : 'is-assessed'}`}>{t(doc ? 'nw.l.doc' : 'nw.l.assessed')}</span>
      </button>
      <div className="net-more" id={`${idp}${l.id}`} hidden={!open}>
        {open ? (
          <>
            <p className="net-more-k">{facts.join(' · ')}{period ? <> · <bdi>{period}</bdi></> : null}</p>
            <p className="net-more-d"><bdi>{name(l.a)}</bdi> <span aria-hidden="true">{arrow}</span> <bdi>{name(l.b)}</bdi></p>
            <p>{pick(l)}</p>
            <p className="eyebrow">{t('nw.l.evidence')}</p>
            {l.evidence.length
              ? <Cite evidence={l.evidence} verified={l.verified} lastChecked={l.lastChecked} />
              : <ul className="dz-cite" role="list">{l.sources.map((u) => <li key={u}><a href={u} target="_blank" rel="noopener">{hostOf(u)}</a></li>)}</ul>}
            <div className="net-more-a">
              <button className="btn" type="button" data-sel={l.a} onClick={() => select(l.a)}>{name(l.a)}</button>
              <button className="btn" type="button" data-sel={l.b} onClick={() => select(l.b)}>{name(l.b)}</button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
const hostOf = (u: string): string => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/** What the path search found, in words first, then each path as a chain: entity, the links to the next one, entity. */
function PathOut({ r, a, b, pool, clock, kinds, name, typeName, select, pinned, hot, onToggle }: {
  r: PathResult; a: string; b: string; pool: LinkPool; clock: Clock; kinds: Set<string>; name: NameOf; typeName: TypeName; select: (id: string) => void;
  pinned: string | null; hot: string | null; onToggle: (id: string) => void;
}) {
  const { t, fmt } = useT();
  const A = name(a), B = name(b);
  const sum = r.status === 'same' ? t('nw.p.same')
    : r.status === 'far' ? t('nw.p.far', { a: A, b: B, n: r.steps, max: r.maxSteps })
      : r.status === 'none' ? (r.isolated.length ? r.isolated.map((x) => t('nw.p.isolated', { name: name(x) })).join(' ') : t('nw.p.none', { a: A, b: B }))
        : r.steps === 1 ? t('nw.p.direct', { a: A, b: B }) : t('nw.p.found', { a: A, b: B, n: r.steps });
  const notes = [
    r.status === 'found' ? t('nw.p.count', { total: fmt.num(r.total), shown: r.paths.length, max: r.maxPaths }) : null,
    r.unranked ? t('nw.p.unranked') : null,
    clock.on ? t('nw.p.year', { y: clock.year, n: fmt.num(pool.links.length), o: fmt.num(pool.outside), u: fmt.num(pool.undated) })
      : t('nw.p.now', { n: fmt.num(pool.links.length), e: fmt.num(pool.ended) }),
    kinds.size === 1 ? t('nw.p.kinds', { k: t(kinds.has('treaty') ? 'nw.l.doc' : 'nw.l.assessed') }) : null,
    r.refused ? t('nw.p.refused', { n: fmt.num(r.refused) }) : null,
  ].filter(Boolean);
  return (
    <div className="net-path-out">
      <p className="net-path-sum" role="status" data-status={r.status}>{sum}</p>
      {r.status === 'found' ? <p className="net-path-caveat">{t('nw.p.caveat')}</p> : null}
      <p className="vw-note">{notes.join(' ')}</p>
      {r.status === 'found' ? (
        <ol className="net-paths">
          {r.paths.map((p, i) => <PathItem key={p.nodes.join('|')} p={p} i={i} name={name} typeName={typeName} select={select} pinned={pinned} hot={hot} onToggle={onToggle} />)}
        </ol>
      ) : null}
    </div>
  );
}

function PathItem({ p, i, name, typeName, select, pinned, hot, onToggle }: {
  p: FoundPath; i: number; name: NameOf; typeName: TypeName; select: (id: string) => void; pinned: string | null; hot: string | null; onToggle: (id: string) => void;
}) {
  const { t } = useT();
  return (
    <li className="net-p" data-path={i} data-assessed={p.assessedHops}>
      <p className="net-p-h">
        <b>{t('nw.p.path', { n: i + 1 })}</b>
        <span className={`net-kind ${p.assessedHops ? 'is-assessed' : 'is-doc'}`}>{p.assessedHops ? t('nw.p.someAssessed', { n: p.assessedHops }) : t('nw.p.allDoc')}</span>
      </p>
      <ol className="net-chain">
        {p.nodes.map((ref, k) => {
          const hop = p.hops[k];
          return (
            <Fragment key={ref}>
              <li className="net-chain-n"><button className="btn" type="button" data-ref={ref} onClick={() => select(ref)}>{name(ref)}</button></li>
              {hop ? (
                <li className="net-hop">
                  <span className="vh">{t('nw.p.via')}</span>
                  {hop.links.map((l) => <LinkRow key={l.id} l={l} idp={`np${i}-`} label={typeName({ type: l.type, pl: l })} open={l.id === pinned} hot={l.id === hot}
                    name={name} typeName={typeName} select={select} onToggle={() => onToggle(l.id)} />)}
                </li>
              ) : null}
            </Fragment>
          );
        })}
      </ol>
    </li>
  );
}

// ---- an end of the path: a searchable combobox over states and actors (the compare view's pattern)
function EndPicker({ i, value, other, suggest, name }: { i: 0 | 1; value: string | null; other: string | null; suggest: string[]; name: NameOf }) {
  const db = useDb();
  const { t, pick } = useT();
  const [opts, setOpts] = useState<string[] | null>(null); // null: the list is closed
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const lbRef = useRef<HTMLUListElement>(null);
  const label = t(i ? 'nw.p.to' : 'nw.p.from');
  const curName = value ? name(value) : '';
  useLayoutEffect(() => { if (inputRef.current) inputRef.current.value = curName; }, [curName]);
  useLayoutEffect(() => {
    if (opts && active >= 0) lbRef.current?.querySelector(`#np-o-${i}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [opts, active, i]);

  const reset = () => { if (inputRef.current) inputRef.current.value = curName; };
  function results(): string[] {
    const q = (inputRef.current?.value ?? '').trim();
    if (!q || q === curName) return suggest.filter((r) => r !== other).slice(0, 8);
    return db.search(q, 400).filter((r) => r.kind === 'country' || r.kind === 'actor').slice(0, 8).map((r) => `${r.kind === 'country' ? 'state' : 'actor'}:${r.id}`);
  }
  const sub = (ref: string) => (ref.startsWith('state:') ? t('nw.p.state') : pick(db.graph.actorTypes.get(db.graph.actorById.get(ref.slice(6))?.type ?? '')));
  const open = (list: string[]) => { setOpts(list); setActive(list.length ? 0 : -1); };
  const close = () => { setOpts(null); setActive(-1); };
  function choose(ref: string) {
    close();
    atlas.setFilter(i ? 'pathTo' : 'pathFrom', ref);
    if (inputRef.current) inputRef.current.value = name(ref);
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!opts) { open(results()); return; }
      setActive(Math.max(0, Math.min(opts.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Enter') {
      const ref = opts?.[active];
      if (ref) { e.preventDefault(); choose(ref); }
    } else if (e.key === 'Escape') {
      // close only the list; the shell's Esc (close the view) should not also fire
      if (opts) { e.preventDefault(); e.stopPropagation(); close(); reset(); }
    } else if (e.key === 'Tab') close();
  };
  return (
    <div className="cmp-pick">
      <label className="eyebrow" htmlFor={`np-in-${i}`}>{label}</label>
      <div className="cmp-combo">
        <input ref={inputRef} id={`np-in-${i}`} className="cmp-in" type="text" role="combobox" aria-autocomplete="list" aria-expanded={!!opts}
          aria-controls={`np-lb-${i}`} aria-activedescendant={opts && active >= 0 ? `np-o-${i}-${active}` : undefined}
          autoComplete="off" spellCheck={false} placeholder={t('nw.p.search')}
          onChange={() => open(results())}
          onFocus={(e) => e.target.select()}
          onClick={() => { if (!opts) open(results()); }}
          onKeyDown={onKeyDown}
          onBlur={() => { close(); reset(); }} />
        <Icon name="search" size={16} />
        <ul ref={lbRef} className="cmp-lb" id={`np-lb-${i}`} role="listbox" aria-label={label} hidden={!opts}
          onMouseDown={(e) => e.preventDefault() /* keep focus in the input while choosing */}>
          {opts && (opts.length ? opts.map((ref, k) => (
            <li key={ref} id={`np-o-${i}-${k}`} role="option" aria-selected={k === active} data-ref={ref} onClick={() => choose(ref)}>
              <span>{name(ref)}</span><span className="cmp-o-sub">{sub(ref)}</span>
            </li>
          )) : <li className="cmp-o-none">{t('nw.p.noMatch')}</li>)}
        </ul>
      </div>
    </div>
  );
}
