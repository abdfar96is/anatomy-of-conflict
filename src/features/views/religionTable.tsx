// The religion lens's table: each state's shares of Pew's seven groups, its Sunni/Shia split where a source gives one,
// its diversity, the widest gap between its sources and the day they were last checked; or Pew's shares ten years before,
// or the change between the two. Sorted by any column, filtered by name, kept to the states picked on the map's key, and
// downloadable as CSV with the ranges, Pew's 2010 shares, the sources and the contested flag.

import { useMemo, useState } from 'react';
import { atlas, useAtlas } from '../../app/store';
import { useDb, useT } from '../../app/useT';
import { RELIGION_FAMILIES } from '../../config';
import { religionChange, religionSpread, shareDigits } from '../../data/religion';
import type { CountryReligion, DB } from '../../data/types';
import { fmtFixed, fmtPct, fmtPctRange, fmtSigned, normalize, type Lang } from '../../i18n/format';
import { registerStrings } from '../../i18n/strings';
import { esc } from '../../ui/dom';
import { Icon } from '../../ui/Icon';
import { pickedKey, religionKeys } from '../map/engine/scene';
import { download } from '../map/snapshot';

registerStrings({
  ar: {
    'rt.state': 'الدولة',
    'rt.sunni': 'السنّة',
    'rt.shia': 'الشيعة',
    'rt.diversity': 'التنوّع',
    'rt.spread': 'أوسع فرق',
    'rt.spreadTip': 'أوسع مدى بين المصادر: {name} {range}',
    'rt.verified': 'آخر تحقّق',
    'rt.filter': 'تصفية بالاسم',
    'rt.count': '{n} من {all} دولة',
    'rt.csv': 'تنزيل CSV',
    'rt.sortBy': 'رتّب حسب {name}',
    'rt.open': 'افتح ملف {name} على الخريطة',
    'rt.note': 'الأساس تقديرات Pew لعام 2020 (عبر Our World in Data). المدى حيث تختلف المصادر، والترتيب بمنتصفه. السنّة والشيعة حصّتان من السكان حيث يعطي مصدر تقسيماً، و«—» حيث لا يعطيه. التنوّع احتمال أن يكون شخصان عشوائيان من دينين مختلفين. أوسع فرق: أعرض مدى بين المصادر في حصة دين أو فرع، بالنقاط، و«—» حيث لا يحمل الأطلس إلا رقماً واحداً. يضيف ملف CSV حدود كل مدى وحصص 2010 والمصادر.',
    'rt.terms': 'شروط استخدام Pew',
    'rt.none': 'لا دولة بهذا الاسم.',
    'rt.show': 'الأعمدة',
    'rt.change': 'التغيّر {y0}–{y1} بالنقاط',
    'rt.picked': 'الدول التي اخترتها في مفتاح الخريطة فقط: {n}',
    'rt.showAll': 'اعرض كل الدول',
    'rt.onlyPicked': 'اقصرها على اختيار المفتاح ({n})',
    'rt.noteYears': 'حصص {y0} والتغيّر حتى {y1} بالنقاط من مجموعة بيانات Pew نفسها (عبر Our World in Data)، للأديان السبعة وحدها: لا تقسيم سنّياً وشيعياً لعام {y0}.',
  },
  en: {
    'rt.state': 'State',
    'rt.sunni': 'Sunni',
    'rt.shia': 'Shia',
    'rt.diversity': 'Diversity',
    'rt.spread': 'Widest gap',
    'rt.spreadTip': 'Widest range between sources: {name} {range}',
    'rt.verified': 'Last checked',
    'rt.filter': 'Filter by name',
    'rt.count': '{n} of {all} states',
    'rt.csv': 'Download CSV',
    'rt.sortBy': 'Sort by {name}',
    'rt.open': 'Open {name} on the map',
    'rt.note': "The base is Pew's 2020 estimates (via Our World in Data). A range where the sources differ, ranked by its middle. Sunni and Shia are shares of the population where a source gives a split, and \"—\" where none does. Diversity is the chance that two people at random belong to different religions. Widest gap: the widest range between sources on a religion's or branch's share, in points, and \"—\" where the atlas holds one figure. The CSV adds each range's bounds, Pew's 2010 shares and the sources.",
    'rt.terms': "Pew's terms of use",
    'rt.none': 'No state by that name.',
    'rt.show': 'Columns',
    'rt.change': 'Change {y0}–{y1}, points',
    'rt.picked': 'Only the states you picked on the map key: {n}',
    'rt.showAll': 'Show every state',
    'rt.onlyPicked': 'Only the key pick ({n})',
    'rt.noteYears': "The {y0} shares and the change to {y1}, in points, are from the same Pew dataset (via Our World in Data), for the seven groups only: there is no Sunni/Shia split for {y0}.",
  },
});

export interface ReligionRow { iso: string; ar: string; en: string; r: CountryReligion }

/** Every state with a religion record, with its names. */
export function religionRows(DB: DB): ReligionRow[] {
  return Object.entries(DB.religion.countries).map(([iso, r]) => {
    const c = DB.countries.get(iso);
    return { iso, ar: c?.nameAr ?? iso, en: c?.nameEn ?? iso, r };
  });
}

const famShare = (r: CountryReligion, f: string) => r.families.find(([id]) => id === f)?.[1] ?? 0;
const SECT = ['sunni', 'shia'] as const;

/** The table's columns after the state: the seven groups, Sunni and Shia, diversity, the widest gap between sources,
 *  last checked. */
type ColId = (typeof RELIGION_FAMILIES)[number]['id'] | (typeof SECT)[number] | 'diversity' | 'spread' | 'verified';
const COLS: ColId[] = [...RELIGION_FAMILIES.map((f) => f.id), ...SECT, 'diversity', 'spread', 'verified'];
/** What the seven groups' columns show: the base year's shares, Pew's shares ten years before, or the change between. */
type Shown = 'to' | 'from' | 'change';
const FAMS = RELIGION_FAMILIES.map((f) => f.id) as ColId[];
const colsOf = (shown: Shown): ColId[] => (shown === 'to' ? COLS : FAMS);
const value = (r: CountryReligion, id: ColId, shown: Shown = 'to'): number | string | null => {
  if (shown !== 'to') {
    if (!r.change) return null;
    return shown === 'from' ? r.change[id]?.[0] ?? 0 : religionChange(r, id)!.d;
  }
  if (id === 'verified') return r.lastChecked ?? null;
  if (id === 'diversity') return r.diversity * 100;
  if (id === 'spread') return religionSpread(r)[0]?.w ?? null;
  if (id === 'sunni' || id === 'shia') return r.groups[id] ?? null;
  return famShare(r, id);
};

// ---- CSV
const cell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const num = (v: number | undefined | null) => (v == null ? '' : String(Math.round(v * 100) / 100));

/** The table as CSV: one row a state; a range's bounds in their own columns where any state has one. */
export function religionCsv(DB: DB): string {
  const rows = religionRows(DB).sort((a, b) => a.iso.localeCompare(b.iso));
  const ranged = [...RELIGION_FAMILIES.map((f) => f.id), ...SECT].filter((id) => rows.some(({ r }) => r.ranges[id]));
  const fams = RELIGION_FAMILIES.map((f) => f.id);
  const head = ['iso3', 'name_ar', 'name_en', 'year', ...fams, ...SECT, 'sect_basis', 'diversity', 'widest_gap_points', 'widest_gap_group',
    ...ranged.flatMap((id) => [`${id}_low`, `${id}_high`]), ...fams.map((f) => `${f}_${DB.religion.change?.from ?? 2010}`), 'contested', 'sources', 'verified'];
  const lines = rows.map(({ iso, ar, en, r }) => [
    iso, ar, en, r.year ?? '',
    ...fams.map((f) => num(famShare(r, f))),
    ...SECT.map((id) => num(r.groups[id])), r.sect?.basis ?? '',
    num(r.diversity * 100), num(religionSpread(r)[0]?.w), religionSpread(r)[0]?.id ?? '',
    ...ranged.flatMap((id) => (r.ranges[id] ? [num(r.ranges[id][0]), num(r.ranges[id][1])] : ['', ''])),
    ...fams.map((f) => (r.change ? num(r.change[f]?.[0] ?? 0) : '')),
    r.contested ? 'true' : 'false', (r.sources ?? []).join(' '), r.lastChecked ?? '',
  ].map(cell).join(','));
  // a byte-order mark, so that spreadsheet programs read the Arabic names as UTF-8
  return '﻿' + [head.join(','), ...lines].join('\r\n') + '\r\n';
}

export function downloadReligionCsv(DB: DB) {
  download(new Blob([religionCsv(DB)], { type: 'text/csv;charset=utf-8' }), `religion-by-state-${DB.religion.baseline?.year ?? 2020}.csv`);
}

// ---- the view
type Sort = { col: ColId | 'state'; desc: boolean };

function shareText(r: CountryReligion, id: string, v: number, lang: Lang) {
  const g = r.ranges[id];
  return g ? fmtPctRange(g[0], g[1], lang) : fmtPct(v, lang, shareDigits(v));
}

export function ReligionTableView() {
  const DB = useDb();
  const { t, pick: L, fmt, lang } = useT();
  const [sort, setSort] = useState<Sort>({ col: 'state', desc: false });
  const [q, setQ] = useState('');
  const [shown, setShown] = useState<Shown>('to');
  const span = DB.religion.change;
  const cols = colsOf(shown);
  const all = useMemo(() => religionRows(DB), [DB]);
  // the states picked on the map's key, while the map shows the religion lens: the table keeps to them unless asked not to
  // (asked for one pick only: a new pick applies again)
  const filters = useAtlas((s) => s.filters), lens = useAtlas((s) => s.lens);
  const [unsync, setUnsync] = useState<string | null>(null);
  const key = lens === 'religion' ? pickedKey(filters) : null;
  const picked = useMemo(() => (key ? new Set(all.filter((x) => religionKeys(x.r, filters).includes(key)).map((x) => x.iso)) : null), [all, filters, key]);
  const synced = !!picked && unsync !== filters.religionPick;
  const col = sort.col === 'state' || cols.includes(sort.col) ? sort.col : 'state';
  const name = (x: ReligionRow) => (lang === 'ar' ? x.ar : x.en);

  const rows = useMemo(() => {
    const name = (x: ReligionRow) => (lang === 'ar' ? x.ar : x.en);
    const nq = normalize(q.trim());
    const base = synced ? all.filter((x) => picked!.has(x.iso)) : all;
    const list = nq ? base.filter((x) => normalize(x.ar).includes(nq) || normalize(x.en).includes(nq) || x.iso.toLowerCase() === nq) : [...base];
    const coll = new Intl.Collator(lang);
    const byName = (a: ReligionRow, b: ReligionRow) => coll.compare(name(a), name(b));
    return list.sort((a, b) => {
      if (col === 'state') return sort.desc ? byName(b, a) : byName(a, b);
      const va = value(a.r, col, shown), vb = value(b.r, col, shown);
      // the states without a figure go last whichever way the column runs
      if (va == null || vb == null) return va == null ? (vb == null ? byName(a, b) : 1) : -1;
      const d = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return (sort.desc ? -d : d) || byName(a, b);
    });
  }, [all, q, sort, col, shown, lang, synced, picked]);

  const label = (id: ColId | 'state') => (id === 'state' || SECT.includes(id as never) || id === 'diversity' || id === 'spread' || id === 'verified'
    ? t(`rt.${id}`) : L(RELIGION_FAMILIES.find((f) => f.id === id)));
  // a number column starts high to low; the state and the date low to high
  const toggle = (c: Sort['col']) => setSort((s) => (s.col === c ? { col: c, desc: !s.desc } : { col: c, desc: c !== 'state' && c !== 'verified' }));
  const head = (c: Sort['col']) => (
    <th key={c} scope="col" className={c === 'state' ? 'rt-name' : 'rt-num'} aria-sort={col === c ? (sort.desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="rt-sort" data-col={c} aria-label={t('rt.sortBy', { name: label(c) })} onClick={() => toggle(c)}>
        <span>{label(c)}</span>
        <span className="rt-arrow" aria-hidden="true">{col === c ? (sort.desc ? '↓' : '↑') : ''}</span>
      </button>
    </th>
  );
  const open = (iso: string) => { atlas.closeView(); atlas.select('country', iso, { fly: true }); };
  const terms = DB.religion.baseline?.terms;

  return (
    <div className="rt">
      <div className="rt-bar">
        <label className="rt-filter">
          <Icon name="search" size={15} />
          <input type="search" value={q} placeholder={t('rt.filter')} aria-label={t('rt.filter')} onChange={(e) => setQ(e.target.value)} />
        </label>
        {span ? (
          <div className="rt-shown" role="group" aria-label={t('rt.show')}>
            {(['to', 'from', 'change'] as const).map((s) => (
              <button key={s} type="button" className="chip" data-shown={s} aria-pressed={shown === s} onClick={() => setShown(s)}>
                {s === 'change' ? t('rt.change', { y0: span.from, y1: span.to }) : s === 'from' ? span.from : DB.religion.baseline?.year ?? span.to}
              </button>
            ))}
          </div>
        ) : null}
        <span className="rt-count" role="status">{t('rt.count', { n: fmt.num(rows.length), all: fmt.num(all.length) })}</span>
        <button type="button" className="btn rt-csv" data-act="csv" onClick={() => downloadReligionCsv(DB)}>
          <Icon name="download" size={16} /><span>{t('rt.csv')}</span>
        </button>
      </div>
      {picked ? (
        <p className="rt-pick" data-synced={synced}>
          {synced ? <><span>{t('rt.picked', { n: fmt.num(picked.size) })}</span>
            <button type="button" className="rt-link" data-act="rtAll" onClick={() => setUnsync(filters.religionPick)}>{t('rt.showAll')}</button></>
            : <button type="button" className="rt-link" data-act="rtPicked" onClick={() => setUnsync(null)}>{t('rt.onlyPicked', { n: fmt.num(picked.size) })}</button>}
        </p>
      ) : null}
      <div className="rt-wrap scroll">
        <table className="rt-table">
          <thead><tr>{head('state')}{cols.map(head)}</tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.iso} data-iso={x.iso}>
                <th scope="row" className="rt-name">
                  <button type="button" className="rt-state" aria-label={t('rt.open', { name: name(x) })} onClick={() => open(x.iso)}>{name(x)}</button>
                </th>
                {cols.map((id) => {
                  const v = value(x.r, id, shown);
                  let text: string;
                  if (shown !== 'to') {
                    // ten years before, or the change: to a tenth, as the change is
                    text = v == null ? '—' : shown === 'from' ? fmtPct(v as number, lang, 1) : fmtSigned(v as number, lang, 1, true);
                    return <td key={id} className={`rt-num num${!v ? ' rt-zero' : ''}`}>{text}</td>;
                  }
                  if (id === 'verified') text = v ? fmt.date(String(v)) : '—';
                  else if (id === 'diversity') text = fmt.pct(v as number);
                  else if (id === 'spread') {
                    // the gap in points, its range and religion in the tooltip
                    const s = religionSpread(x.r)[0];
                    const nm = s ? L(RELIGION_FAMILIES.find((f) => f.id === s.id)) || L(DB.religion.traditionById.get(s.id)) : '';
                    return <td key={id} className={`rt-num num${s ? '' : ' rt-zero'}`} data-tip={s ? esc(t('rt.spreadTip', { name: nm, range: fmtPctRange(s.lo, s.hi, lang) })) : undefined}>{s ? fmtFixed(s.w, lang, 1) : '—'}</td>;
                  }
                  else if (v == null) text = '—';
                  else text = v === 0 && !x.r.ranges[id] ? fmt.pct(0) : shareText(x.r, id, v as number, lang);
                  return <td key={id} className={`rt-num num${v === 0 || v == null ? ' rt-zero' : ''}`}>{text}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="vw-muted">{t('rt.none')}</p>}
      </div>
      <p className="vw-muted rt-note">
        {t('rt.note')}{span ? ` ${t('rt.noteYears', { y0: span.from, y1: span.to })}` : ''}{terms ? <>{' '}<a href={terms} target="_blank" rel="noopener noreferrer">{t('rt.terms')}</a></> : null}
      </p>
    </div>
  );
}
