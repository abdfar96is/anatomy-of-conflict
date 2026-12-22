// A lens as a table: one row a state, the lens's own figures in columns, sorted by any of them, filtered by name and
// downloadable as CSV. Every number is the one the lens's card, map and state file show (the same functions work them
// out); nothing is estimated here. A lens gets a table by an entry in TABLES; the card's button and the view follow.

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { atlas, useAtlas, type AtlasState } from '../../app/store';
import { useDb, useT } from '../../app/useT';
import { CONTINENTS } from '../map/engine/scene';
import { LENSES, TABLE_LENSES, type LensId } from '../../config';
import { aidFigure, getAid, subscribeAid } from '../../data/aid';
import { dispFigure, dispYear, getDisplacement, subscribeDisplacement } from '../../data/displacement';
import { foodFigure, getFood, subscribeFood } from '../../data/food';
import { getPeace, subscribePeace } from '../../data/peace';
import { getPetro, subscribePetro } from '../../data/petro';
import { SAN_LISTS, getSanctions, sanFigure, subscribeSanctions } from '../../data/sanctions';
import type { DB } from '../../data/types';
import { getViolPop, getViolence, loadViolPop, subscribeViolence, violFigure, violPopFailed, violRate, violYear } from '../../data/violence';
import { normalize } from '../../i18n/format';
import { registerStrings } from '../../i18n/strings';
import { Icon } from '../../ui/Icon';
import { download } from '../map/snapshot';
import { peaceFigure } from '../peace/model';
import { petroFigure } from '../petro/model';

registerStrings({
  ar: {
    'lt.state': 'الدولة', 'lt.filter': 'تصفية بالاسم', 'lt.count': '{n} من {all} دولة', 'lt.csv': 'تنزيل CSV', 'lt.sortBy': 'رتّب حسب {name}',
    'lt.open': 'افتح ملف {name} على الخريطة', 'lt.none': 'لا دولة بهذا الاسم.', 'lt.of': 'جدول: {name}',
    'lt.loading': 'جارٍ تحميل بيانات العدسة…',
    'lt.noTable': 'لا جدول لهذه العدسة بعد. الجداول متاحة الآن في: {list}.',
    'lt.note': 'الأرقام هي نفسها التي تعرضها العدسة وملف الدولة، من المصدر نفسه. «—» تعني أن المصدر لا يعطي رقماً، وليست صفراً. انقر اسم دولة لفتح ملفها.',
    'lt.year': 'السنة: {y}.', 'lt.latest': 'أحدث رقم لدى المصدر لكل دولة.',
    'lt.c.continent': 'القارة', 'lt.c.pop': 'السكان', 'lt.c.gdp': 'الناتج المحلي (دولار)', 'lt.c.gdpPc': 'نصيب الفرد (دولار)', 'lt.c.area': 'المساحة (كم²)', 'lt.c.density': 'الكثافة (نسمة/كم²)',
    'lt.c.deaths': 'القتلى (أفضل تقدير)', 'lt.c.low': 'أدنى تقدير', 'lt.c.high': 'أعلى تقدير', 'lt.c.events': 'الأحداث', 'lt.c.sb': 'بين دولة وطرف مسلح', 'lt.c.ns': 'بين جماعات', 'lt.c.os': 'ضد المدنيين', 'lt.c.civ': 'مدنيون من القتلى', 'lt.c.rate': 'لكل 100 ألف نسمة',
    'lt.c.fled': 'لاجئون خرجوا منها', 'lt.c.hosted': 'لاجئون تستضيفهم', 'lt.c.idps': 'نازحون داخلياً',
    'lt.c.foodPeople': 'في أزمة غذائية أو أسوأ', 'lt.c.foodShare': 'نسبتهم ممن شملهم التحليل', 'lt.c.analysed': 'من شملهم التحليل', 'lt.c.coverage': 'تغطية التحليل للسكان', 'lt.c.from': 'من', 'lt.c.to': 'إلى',
    'lt.c.req': 'المطلوب (دولار)', 'lt.c.fund': 'ما وصل (دولار)', 'lt.c.funded': 'نسبة التمويل', 'lt.c.gap': 'الفجوة (دولار)', 'lt.c.need': 'المحتاجون', 'lt.c.targeted': 'المستهدفون',
    'lt.c.ofac': 'القائمة الأمريكية (OFAC)', 'lt.c.eu': 'قائمة الاتحاد الأوروبي', 'lt.c.uk': 'القائمة البريطانية',
    'lt.c.oil': 'النفط الخام (ألف ب/ي)', 'lt.c.oilShare': 'حصته من العالم', 'lt.c.oilChange': 'تغيّره عن سنة', 'lt.c.gas': 'الغاز (مليار م³)', 'lt.c.gasShare': 'حصته من العالم', 'lt.c.oilx': 'صادرات النفط (ألف ب/ي)', 'lt.c.gasx': 'صادرات الغاز (مليار م³)',
    'lt.c.total': 'الأفراد النظاميون', 'lt.c.military': 'عسكريون', 'lt.c.police': 'شرطة', 'lt.c.womenN': 'نساء', 'lt.c.women': 'نسبة النساء', 'lt.c.missions': 'البعثات',
  },
  en: {
    'lt.state': 'State', 'lt.filter': 'Filter by name', 'lt.count': '{n} of {all} states', 'lt.csv': 'Download CSV', 'lt.sortBy': 'Sort by {name}',
    'lt.open': 'Open {name} on the map', 'lt.none': 'No state by that name.', 'lt.of': 'Table: {name}',
    'lt.loading': 'Loading the lens data…',
    'lt.noTable': 'This lens has no table yet. Tables are available for: {list}.',
    'lt.note': 'The figures are the ones the lens and the state\'s file show, from the same source. "—" means the source gives no figure; it is not zero. Click a state\'s name to open its file.',
    'lt.year': 'Year: {y}.', 'lt.latest': 'The newest figure the source has for each state.',
    'lt.c.continent': 'Continent', 'lt.c.pop': 'Population', 'lt.c.gdp': 'GDP (US$)', 'lt.c.gdpPc': 'GDP per person (US$)', 'lt.c.area': 'Area (km²)', 'lt.c.density': 'Density (people/km²)',
    'lt.c.deaths': 'Deaths (best estimate)', 'lt.c.low': 'Low estimate', 'lt.c.high': 'High estimate', 'lt.c.events': 'Events', 'lt.c.sb': 'State against armed group', 'lt.c.ns': 'Between groups', 'lt.c.os': 'Against civilians', 'lt.c.civ': 'Civilians among the dead', 'lt.c.rate': 'Per 100,000 people',
    'lt.c.fled': 'Refugees from it', 'lt.c.hosted': 'Refugees it hosts', 'lt.c.idps': 'Internally displaced',
    'lt.c.foodPeople': 'In food crisis or worse', 'lt.c.foodShare': 'Share of people analysed', 'lt.c.analysed': 'People analysed', 'lt.c.coverage': 'Analysis coverage of the population', 'lt.c.from': 'From', 'lt.c.to': 'To',
    'lt.c.req': 'Required (US$)', 'lt.c.fund': 'Received (US$)', 'lt.c.funded': 'Funded', 'lt.c.gap': 'Gap (US$)', 'lt.c.need': 'People in need', 'lt.c.targeted': 'People targeted',
    'lt.c.ofac': 'US list (OFAC)', 'lt.c.eu': 'EU list', 'lt.c.uk': 'UK list',
    'lt.c.oil': 'Crude oil (thousand b/d)', 'lt.c.oilShare': 'Share of the world', 'lt.c.oilChange': 'Change on a year', 'lt.c.gas': 'Gas (bn m³)', 'lt.c.gasShare': 'Share of the world', 'lt.c.oilx': 'Oil exports (thousand b/d)', 'lt.c.gasx': 'Gas exports (bn m³)',
    'lt.c.total': 'Uniformed personnel', 'lt.c.military': 'Military', 'lt.c.police': 'Police', 'lt.c.womenN': 'Women', 'lt.c.women': 'Share of women', 'lt.c.missions': 'Missions',
  },
});

// ---- the model (pure: read by the view, the CSV and the tests)

export type Cell = number | string | null;
/** A column: `kind` says how a number is written (a whole number, one to `digits` decimals, a percentage, a signed percentage). */
export interface TableCol { id: string; kind: 'int' | 'num' | 'pct' | 'signed' | 'text'; digits?: number }
export interface LensTable {
  cols: TableCol[];
  /** One row a state that has at least one figure. */
  rows: { iso3: string; v: Cell[] }[];
  /** The column the table opens sorted by, largest first. */
  sort: string;
  /** The year the figures are of, when the lens has one for all its rows. */
  year?: number | string;
  /** Lines under the table: where the figures come from. */
  source: string;
}
type S = Pick<AtlasState, 'year' | 'yearFilter' | 'filters'>;
/** A lens's table, `null` while its data has not arrived. */
type Maker = (DB: DB, s: S) => LensTable | null;

const int = (id: string): TableCol => ({ id, kind: 'int' });
const pct = (id: string, digits = 1): TableCol => ({ id, kind: 'pct', digits });
const rowsOf = (DB: DB, isos: Iterable<string>, f: (iso3: string) => Cell[] | null) =>
  [...isos].filter((i) => DB.countries.has(i)).flatMap((iso3) => { const v = f(iso3); return v && v.some((x) => x != null) ? [{ iso3, v }] : []; });

export const TABLES: Partial<Record<LensId, Maker>> = {
  overview: (DB) => ({
    cols: [{ id: 'continent', kind: 'text' }, int('pop'), int('gdp'), int('gdpPc'), int('area'), { id: 'density', kind: 'num', digits: 1 }],
    rows: rowsOf(DB, DB.countries.keys(), (iso) => { const c = DB.countries.get(iso)!; return [c.continent ?? null, c.stats.pop?.v ?? c.pop ?? null, c.stats.gdp?.v ?? null, c.stats.gdpPc?.v ?? c.gdpPerCap, Math.round(c.areaKm2), c.density]; }),
    sort: 'pop', source: 'World Bank Open Data (UN WPP, national accounts) · Natural Earth',
  }),
  violence: (DB, s) => {
    const M = getViolence();
    if (!M) return null;
    const y = violYear(M, s), Pp = getViolPop();
    return {
      cols: [int('deaths'), ...(Pp ? [{ id: 'rate', kind: 'num', digits: 2 } as TableCol] : []), int('low'), int('high'), int('events'), int('sb'), int('ns'), int('os'), int('civ')],
      rows: rowsOf(DB, M.iso, (iso) => { const f = violFigure(M, iso, y); return f && f.events ? [f.deaths, ...(Pp ? [violRate(Pp, iso, y, f.deaths)] : []), f.low, f.high, f.events, f.sb, f.ns, f.os, f.civ] : null; }),
      sort: 'deaths', year: y, source: `${M.meta.source.name} ${M.meta.source.gedVersion} · ${M.meta.source.license}${Pp ? ` · ${Pp.source.publisher}` : ''}`,
    };
  },
  displacement: (DB, s) => {
    const M = getDisplacement();
    if (!M) return null;
    const y = dispYear(s), shown = y ?? M.years[M.years.length - 1]!;
    return {
      cols: [int('fled'), int('hosted'), int('idps')],
      rows: rowsOf(DB, M.byIso.keys(), (iso) => { const st = M.byIso.get(iso); return (['fled', 'hosted', 'idps'] as const).map((m) => dispFigure(M, st, m, y)?.v ?? null); }),
      sort: 'fled', year: shown, source: `${M.meta.source.name} · ${M.meta.source.license}`,
    };
  },
  food: (DB) => {
    const M = getFood();
    if (!M) return null;
    return {
      cols: [int('foodPeople'), pct('foodShare'), int('analysed'), pct('coverage', 0), { id: 'from', kind: 'text' }, { id: 'to', kind: 'text' }],
      rows: rowsOf(DB, Object.keys(M.states), (iso) => { const f = foodFigure(M, iso); return f && f.age !== 'old' ? [f.people, f.share, f.analysed, f.coverage, f.period.from, f.period.to] : null; }),
      sort: 'foodPeople', source: `${M.meta.source.name} · ${M.meta.source.license}`,
    };
  },
  aid: (DB) => {
    const M = getAid();
    if (!M) return null;
    return {
      cols: [int('req'), int('fund'), pct('funded', 0), int('gap'), int('need'), int('targeted')],
      rows: rowsOf(DB, Object.keys(M.states), (iso) => { const f = aidFigure(M, iso); return f ? [f.req, f.req == null ? null : f.fund, f.funded, f.gap, f.need, f.targeted] : null; }),
      sort: 'req', year: M.year, source: `${M.meta.source.name} · ${M.meta.source.license}`,
    };
  },
  sanctions: (DB) => {
    const M = getSanctions();
    if (!M) return null;
    const isos = new Set(SAN_LISTS.flatMap((l) => Object.keys(M.lists[l])));
    return {
      cols: SAN_LISTS.map(int),
      rows: rowsOf(DB, isos, (iso) => SAN_LISTS.map((l) => sanFigure(M, iso, l)?.n ?? null)),
      sort: 'ofac', source: SAN_LISTS.map((l) => M.meta.sources[l].name).join(' · '),
    };
  },
  petro: (DB) => {
    const M = getPetro();
    if (!M) return null;
    return {
      cols: [{ id: 'oil', kind: 'num', digits: 0 }, pct('oilShare'), { id: 'oilChange', kind: 'signed', digits: 1 }, { id: 'gas', kind: 'num', digits: 1 }, pct('gasShare'), { id: 'oilx', kind: 'num', digits: 0 }, { id: 'gasx', kind: 'num', digits: 1 }],
      rows: rowsOf(DB, Object.keys(M.states), (iso) => { const f = petroFigure(M, iso); return f ? [f.oil || null, f.oil ? f.oilShare : null, f.oil ? f.oilChange : null, f.gas || null, f.gas ? f.gasShare : null, f.oilx || null, f.gasx || null] : null; }),
      sort: 'oil', source: `${M.meta.source.name} · ${M.meta.source.license}`,
    };
  },
  peace: (DB) => {
    const M = getPeace();
    if (!M) return null;
    return {
      cols: [int('total'), int('military'), int('police'), int('womenN'), pct('women'), int('missions')],
      rows: rowsOf(DB, Object.keys(M.states), (iso) => { const f = peaceFigure(M, iso); return f && f.total ? [f.total, f.military, f.police, f.womenN, f.women, f.missions] : null; }),
      sort: 'total', year: M.month, source: `${M.meta.source.name} · ${M.meta.source.license}`,
    };
  },
};

// ---- CSV
const cell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const plain = (v: Cell) => (typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : v ?? '');
/** The table as CSV, by state code: plain numbers (no grouping, at most three decimals), an empty cell where the source gives none. */
export function lensCsv(DB: DB, T: LensTable): string {
  const head = ['iso3', 'name_ar', 'name_en', ...(T.year != null ? ['year'] : []), ...T.cols.map((c) => c.id)];
  const lines = [...T.rows].sort((a, b) => a.iso3.localeCompare(b.iso3)).map(({ iso3, v }) => {
    const c = DB.countries.get(iso3);
    return [iso3, c?.nameAr ?? iso3, c?.nameEn ?? iso3, ...(T.year != null ? [T.year] : []), ...v.map(plain)].map(cell).join(',');
  });
  // a byte-order mark, so that spreadsheet programs read the Arabic names as UTF-8
  return '\uFEFF' + [head.join(','), ...lines].join('\r\n') + '\r\n';
}

// ---- the view
const STORES = [subscribeViolence, subscribeDisplacement, subscribeFood, subscribeAid, subscribeSanctions, subscribePetro, subscribePeace];
let tick = 0;
/** Re-render when any lens's data arrives. */
function subscribeAll(cb: () => void) {
  const offs = STORES.map((sub) => sub(() => { tick++; cb(); }));
  return () => { for (const off of offs) off(); };
}
type Sort = { col: string; desc: boolean };

export function LensTableView() {
  const DB = useDb();
  const { t, pick: L, fmt, lang } = useT();
  const lens = useAtlas((s) => s.lens), year = useAtlas((s) => s.year), yearFilter = useAtlas((s) => s.yearFilter), filters = useAtlas((s) => s.filters);
  const arrived = useSyncExternalStore(subscribeAll, () => tick, () => 0);
  // the violence table carries the rate: ask for the populations once
  useEffect(() => { if (lens === 'violence' && !getViolPop() && !violPopFailed()) loadViolPop().catch(() => {}); }, [lens]);
  const make = TABLES[lens];
  // `arrived` is a dependency on purpose: the makers read the data stores
  const T = useMemo(() => (make ? make(DB, { year, yearFilter, filters }) : null), [make, DB, year, yearFilter, filters, arrived]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sort, setSort] = useState<Sort | null>(null);
  const [q, setQ] = useState('');
  const lensDef = LENSES.find((l) => l.id === lens)!;

  const rows = useMemo(() => {
    if (!T) return [];
    const name = (iso: string) => { const c = DB.countries.get(iso); return (lang === 'ar' ? c?.nameAr : c?.nameEn) ?? iso; };
    const nq = normalize(q.trim());
    const list = nq ? T.rows.filter(({ iso3 }) => { const c = DB.countries.get(iso3); return normalize(c?.nameAr ?? '').includes(nq) || normalize(c?.nameEn ?? '').includes(nq) || iso3.toLowerCase() === nq; }) : [...T.rows];
    const so = sort && (sort.col === 'state' || T.cols.some((c) => c.id === sort.col)) ? sort : { col: T.sort, desc: true };
    const j = T.cols.findIndex((c) => c.id === so.col);
    const coll = new Intl.Collator(lang);
    const byName = (a: { iso3: string }, b: { iso3: string }) => coll.compare(name(a.iso3), name(b.iso3));
    return list.sort((a, b) => {
      if (j < 0) return so.desc ? byName(b, a) : byName(a, b);
      const va = a.v[j] ?? null, vb = b.v[j] ?? null;
      // the states without a figure go last whichever way the column runs
      if (va == null || vb == null) return va == null ? (vb == null ? byName(a, b) : 1) : -1;
      const d = typeof va === 'number' && typeof vb === 'number' ? va - vb : coll.compare(String(va), String(vb));
      return (so.desc ? -d : d) || byName(a, b);
    });
  }, [T, DB, q, sort, lang]);

  if (!make) {
    return <p className="empty" data-k="lt-none">{t('lt.noTable', { list: TABLE_LENSES.map((id) => L(LENSES.find((l) => l.id === id))).join(lang === 'ar' ? '، ' : ', ') })}</p>;
  }
  if (!T) return <p className="empty" data-k="lt-loading" role="status">{t('lt.loading')}</p>;

  const cur = sort && (sort.col === 'state' || T.cols.some((c) => c.id === sort.col)) ? sort : { col: T.sort, desc: true };
  const label = (id: string) => (id === 'state' ? t('lt.state') : t(`lt.c.${id}`));
  const toggle = (c: string, text: boolean) => setSort(cur.col === c ? { col: c, desc: !cur.desc } : { col: c, desc: !text });
  const head = (c: string, text: boolean) => (
    <th key={c} scope="col" className={c === 'state' ? 'rt-name' : text ? 'rt-text' : 'rt-num'} aria-sort={cur.col === c ? (cur.desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="rt-sort" data-col={c} aria-label={t('lt.sortBy', { name: label(c) })} onClick={() => toggle(c, text)}>
        <span>{label(c)}</span>
        <span className="rt-arrow" aria-hidden="true">{cur.col === c ? (cur.desc ? '↓' : '↑') : ''}</span>
      </button>
    </th>
  );
  const name = (iso: string) => DB.nameOf('country', iso, lang);
  const open = (iso: string) => { atlas.closeView(); atlas.select('country', iso, { fly: true }); };
  const show = (c: TableCol, v: Cell) => (v == null ? '—' : typeof v === 'string' ? (c.id === 'continent' ? L(CONTINENTS.find((x) => x.id === v)) || v : v) : cellText(c, v, fmt));
  const file = `${lens}${T.year != null ? `-${T.year}` : ''}.csv`;

  return (
    <div className="rt" data-k="lt" data-lens={lens}>
      <div className="rt-bar">
        <strong className="lt-title" data-k="lt-title">{t('lt.of', { name: L(lensDef) })}</strong>
        <label className="rt-filter">
          <Icon name="search" size={15} />
          <input type="search" value={q} placeholder={t('lt.filter')} aria-label={t('lt.filter')} onChange={(e) => setQ(e.target.value)} />
        </label>
        <span className="rt-count" role="status">{t('lt.count', { n: fmt.num(rows.length), all: fmt.num(T.rows.length) })}</span>
        <button type="button" className="btn rt-csv" data-act="csv" onClick={() => download(new Blob([lensCsv(DB, T)], { type: 'text/csv;charset=utf-8' }), file)}>
          <Icon name="download" size={16} /><span>{t('lt.csv')}</span>
        </button>
      </div>
      <div className="rt-wrap scroll">
        <table className="rt-table">
          <thead><tr>{head('state', true)}{T.cols.map((c) => head(c.id, c.kind === 'text'))}</tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.iso3} data-iso={x.iso3}>
                <th scope="row" className="rt-name">
                  <button type="button" className="rt-state" aria-label={t('lt.open', { name: name(x.iso3) })} onClick={() => open(x.iso3)}>{name(x.iso3)}</button>
                </th>
                {T.cols.map((c, j) => <td key={c.id} className={`${c.kind === 'text' ? 'rt-text' : 'rt-num num'}${x.v[j] == null ? ' rt-zero' : ''}`}>{show(c, x.v[j] ?? null)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="vw-muted">{t('lt.none')}</p>}
      </div>
      <p className="vw-muted rt-note" data-k="lt-note">
        {T.year != null ? `${t('lt.year', { y: T.year })} ` : `${t('lt.latest')} `}{t('lt.note')} <bdi dir="ltr" lang="en">{T.source}</bdi>
      </p>
    </div>
  );
}

/** A number as its column writes it. */
export function cellText(c: TableCol, v: number, fmt: { num: (n: number, d?: number) => string; pct: (n: number, d?: number) => string }): string {
  if (c.kind === 'pct') return fmt.pct(v, c.digits ?? 1);
  if (c.kind === 'signed') return `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt.pct(Math.abs(v), c.digits ?? 1)}`;
  return fmt.num(v, c.kind === 'int' ? 0 : c.digits ?? 1);
}
