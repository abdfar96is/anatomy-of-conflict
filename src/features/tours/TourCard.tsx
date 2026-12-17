// The tour card's markup (the bar #tour shows), its strings and what it says of a stop, with the written sentences
// (notes.ts). Nothing of it is in the first load: it comes with the file panel's code, which a tour's first stop asks
// for (features/layout/dossier.ts). It takes the language and the data as props.

import { createElement, Fragment, type ReactNode } from 'react';
import type { useT } from '../../app/useT';
import { CHOKE_STATUS, SEVERITY } from '../../config';
import type { Chokepoint, Conflict, DB, TimelineEvent } from '../../data/types';
import type { Bi } from '../../i18n/format';
import { sectBalance, shareDigits } from '../../data/religion';
import { esc } from '../../ui/dom';
import { Icon } from '../../ui/Icon';
import { Num } from '../../ui/Num';
import { registerStrings } from '../../i18n/strings';
import { sevMark, trimCaption, type Tour, type TourStep } from './tours';

export { TOUR_NOTES } from './notes';

registerStrings({
  ar: {
    'tr.tour': 'جولة',
    'tr.region': 'جولة: {title}',
    'tr.stepOf': 'المحطة {i} من {n}',
    'tr.prev': 'السابق',
    'tr.next': 'التالي',
    'tr.finish': 'إنهاء الجولة',
    'tr.goTo': 'المحطة {i}: {name}',
    'tr.stops': 'محطات الجولة',
    'tr.done': 'انتهت الجولة',
    'tr.doneSub': 'مررت بكل محطات «{title}».',
    'tr.again': 'أعد الجولة',
    'tr.onward': 'الجولة التالية: {title}',
    'tr.close': 'أغلق',
    'tr.exit': 'اخرج من الجولة',
    'tr.play': 'تشغيل تلقائي',
    'tr.playTip': 'ينتقل إلى المحطة التالية بعد مهلة تناسب طول نصها، ويتوقف ما دام المؤشر فوق البطاقة',
    'tr.playOff': 'التشغيل التلقائي متوقف لأن جهازك مضبوط على تقليل الحركة',
    'tr.more': 'اقرأ المزيد',
    'tr.less': 'اعرض أقل',
    'tr.since': 'منذ',
    'tr.unverified': 'من الأطلس الأصلي، بتاريخ {date} — لم تتحقّق منه هذه النسخة',
    'tr.mbd': 'مليون برميل يومياً',
    'tr.sect': 'سنّة {a} · شيعة {b}',
  },
  en: {
    'tr.tour': 'Tour',
    'tr.region': 'Tour: {title}',
    'tr.stepOf': 'Stop {i} of {n}',
    'tr.prev': 'Previous',
    'tr.next': 'Next',
    'tr.finish': 'Finish',
    'tr.goTo': 'Stop {i}: {name}',
    'tr.stops': 'The tour’s stops',
    'tr.done': 'End of the tour',
    'tr.doneSub': 'You have seen every stop of “{title}”.',
    'tr.again': 'Start again',
    'tr.onward': 'Next tour: {title}',
    'tr.close': 'Close',
    'tr.exit': 'Exit the tour',
    'tr.play': 'Autoplay',
    'tr.playTip': 'Moves to the next stop after a pause that fits the length of its text; holds while the pointer is over the card',
    'tr.playOff': 'Autoplay is off because your device asks for reduced motion',
    'tr.more': 'Read more',
    'tr.less': 'Show less',
    'tr.since': 'since',
    'tr.unverified': 'From the original atlas, as of {date}; not independently verified by this edition',
    'tr.mbd': 'million barrels a day',
    'tr.sect': 'Sunni {a} · Shia {b}',
  },
});

type Tx = ReturnType<typeof useT>;
type ConflictX = Conflict & { status?: Bi; dimensionNote?: Bi };
type ChokeX = Chokepoint & { status?: string; oilFlowMbd?: number; flowYear?: number };
type EventX = TimelineEvent & { cat?: string[] };

function SevMark({ id }: { id: string }) {
  const m = sevMark(id);
  if (!m) return null;
  return (
    <svg className="sev-mk" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ color: m.color }}>
      {m.parts.map((p, i) => createElement(p.tag, { key: i, ...p.attrs }))}
    </svg>
  );
}

/** A translated string whose {slots} are React nodes (e.g. numbers set in <b class="num">). */
function tNodes(tx: Tx, key: string, nodes: Record<string, ReactNode>): ReactNode[] {
  const names = Object.keys(nodes);
  const vars = Object.fromEntries(names.map((k, j) => [k, `\u0000${j}\u0000`]));
  return tx.t(key, vars).split('\u0000').map((part, j) => (j % 2 ? <Fragment key={j}>{nodes[names[+part] ?? '']}</Fragment> : part));
}

function metaOf(db: DB, s: TourStep, tx: Tx): ReactNode[] {
  const { t, pick: L, fmt, lang } = tx;
  const parts: ReactNode[] = [<span className="tour-kind">{t('kind.' + s.kind)}</span>];
  if (s.kind === 'conflict') {
    const x = db.conflictById.get(s.id);
    const sev = SEVERITY.find((v) => v.id === x?.severity);
    if (x?.regionName) parts.push(<span>{L(x.regionName)}</span>);
    if (sev) parts.push(<span className="tour-sev"><SevMark id={sev.id} />{L(sev)}</span>);
    if (x?.startYear) parts.push(<span>{t('tr.since')} <span className="num">{x.startYear}</span></span>);
  } else if (s.kind === 'choke') {
    const x = db.chokeById.get(s.id) as ChokeX | undefined;
    const st = x?.status ? CHOKE_STATUS[x.status as keyof typeof CHOKE_STATUS] : undefined;
    if (st) parts.push(<span className={`pill ${st.tone}`}><Icon name={st.tone === 'good' ? 'check' : 'alert'} size={12} />{L(st)}</span>);
    if (x?.oilFlowMbd != null) {
      parts.push(<span><span className="num">{fmt.num(x.oilFlowMbd, 1)}</span> {t('tr.mbd')}{x.flowYear ? <> <span className="num">({x.flowYear})</span></> : null}</span>);
    }
  } else if (s.kind === 'country' && s.lens === 'religion') {
    // the Sunni/Shia balance where a source gives it, and the conflicts with a religious dimension
    const r = db.countries.get(s.id)?.religion, b = r ? sectBalance(r) : null;
    const pc = (id: string, v: number) => { const g = r?.ranges[id]; return g ? fmt.pctRange(g[0], g[1]) : fmt.pct(v, shareDigits(v)); };
    if (b) parts.push(<span>{t('tr.sect', { a: pc('sunni', b.sunni), b: pc('shia', b.shia) })}</span>);
    for (const cf of religiousConflictsOf(db, s.id)) parts.push(<span>{L(cf.name)}</span>);
  } else if (s.kind === 'event') {
    const x = db.eventById.get(s.id) as EventX | undefined;
    parts.push(<span><Num v={fmt.date(x?.date)} /></span>);
    const cats = (x?.cat ?? []).map((c) => db.timeline.catById.get(c)).filter((c) => !!c).map((c) => L(c as Partial<Bi>));
    if (cats.length) parts.push(<span>{cats.join(lang === 'ar' ? '، ' : ', ')}</span>);
  }
  return parts.map((p, j) => <Fragment key={j}>{j > 0 && <span className="tour-dot" aria-hidden="true">·</span>}{p}</Fragment>);
}

export function captionOf(db: DB, s: TourStep, { pick: L, pickKey: Lk }: Tx): string {
  if (s.kind === 'conflict') { const x = db.conflictById.get(s.id) as ConflictX | undefined; return trimCaption(L(x?.status) || L(x?.dimensionNote)); }
  if (s.kind === 'choke') { const x = db.chokeById.get(s.id); return trimCaption([Lk(x, 'shareNote'), Lk(x, 'risk')].filter(Boolean).join(' ')); }
  if (s.kind === 'event') return trimCaption(Lk(db.eventById.get(s.id), 'sum'));
  if (s.kind === 'country' && s.lens === 'religion') {
    // the religious side of its conflict; else the record's note; else who gives its Sunni/Shia split
    const r = db.countries.get(s.id)?.religion, cf = religiousConflictsOf(db, s.id)[0];
    return trimCaption(L(cf?.religion?.note) || L(r?.note as Bi | undefined) || L(r?.sect));
  }
  return '';
}

/** A state's conflicts with a religious dimension, the gravest first. */
const religiousConflictsOf = (db: DB, iso: string): ConflictX[] => (db.countries.get(iso)?.conflicts ?? [])
  .map((id) => db.conflictById.get(id) as ConflictX | undefined).filter((x): x is ConflictX => !!x?.religion).sort((a, b) => b.rank - a.rank);

export interface TourCardProps {
  db: DB; tx: Tx; tour: Tour; i: number;
  /** The written sentence of the stop, and the record's own text, trimmed. */
  why: string; cap: string;
  /** Autoplay's stay on this stop, and how far its bar had run when autoplay resumed. */
  ms: number; fillMs: number;
  done: boolean; playing: boolean;
  /** The device asks for reduced motion: autoplay is off. */
  still: boolean;
  expanded: boolean;
  /** The tour the end of this one offers. */
  onward: Tour | undefined;
  onGo: (j: number) => void; onEnd: () => void; onFinish: () => void; onPlay: () => void; onMore: (open: boolean) => void;
  onStart: (id: string) => void;
}

export function TourCard({ db, tx, tour: tr, i, why, cap, ms, fillMs, done, playing: on, still: rm, expanded, onward, onGo, onEnd, onFinish, onPlay, onMore, onStart }: TourCardProps) {
  const { t, pick: L, lang } = tx;
  const n = tr.steps.length, s = tr.steps[i]!, last = i === n - 1;
  return (
    <>
      <div className="tour-head">
        <span className="tour-ic"><Icon name={tr.icon} size={15} /></span>
        <span className="tour-title"><span className="eyebrow">{t('tr.tour')}</span><b>{L(tr)}</b></span>
        <span className="tour-count">{tNodes(tx, 'tr.stepOf', { i: <b className="num">{i + 1}</b>, n: <b className="num">{n}</b> })}</span>
        <button type="button" className="btn ghost icon tour-x" data-k="tour-exit" aria-label={t('tr.exit')} data-tip={esc(t('tr.exit'))} onClick={onEnd}>
          <Icon name="close" size={16} />
        </button>
      </div>
      {/* one bar per stop: it shows how far the tour has come, and goes to its stop when pressed */}
      <div className="tour-segs" role="group" aria-label={t('tr.stops')}>
        {tr.steps.map((st, j) => {
          const label = t('tr.goTo', { i: j + 1, name: db.nameOf(st.kind, st.id, lang) });
          return (
            <button key={j} type="button" className={`seg${done || j < i ? ' done' : j === i ? ' cur' : ''}`} data-k={`tour-seg-${j}`}
              aria-label={label} aria-current={!done && j === i ? 'step' : undefined} data-tip={esc(label)} onClick={() => onGo(j)}>
              {!done && j === i && <i style={{ animationDuration: `${ms}ms`, animationDelay: `-${fillMs}ms` }} />}
            </button>
          );
        })}
      </div>
      {done ? (
        <div className="tour-main tour-end">
          <div className="tour-txt">
            <h2 className="tour-name">{t('tr.done')}</h2>
            <p className="tour-why">{t('tr.doneSub', { title: L(tr) })}</p>
          </div>
          <div className="tour-ctrl">
            <button type="button" className="btn tour-again" data-k="tour-again" onClick={() => onGo(0)}><span>{t('tr.again')}</span></button>
            {onward
              ? <button type="button" className="btn primary tour-onward" data-k="tour-onward" onClick={() => onStart(onward.id)}><span>{t('tr.onward', { title: L(onward) })}</span><Icon name="chevron" size={16} /></button>
              : <button type="button" className="btn primary" data-k="tour-close" onClick={onEnd}><span>{t('tr.close')}</span></button>}
          </div>
        </div>
      ) : (
        <>
          <div className="tour-main">
            <div className="tour-txt">
              <h2 className="tour-name">{db.nameOf(s.kind, s.id, lang)}</h2>
              <p className="tour-meta">{metaOf(db, s, tx)}</p>
              {why && <p className="tour-why">{why}</p>}
              {cap && (
                <button type="button" className="tour-more" data-k="tour-more" aria-expanded={expanded} aria-controls="tour-cap"
                  onClick={() => onMore(!expanded)}>{t(expanded ? 'tr.less' : 'tr.more')}</button>
              )}
            </div>
            <div className="tour-ctrl">
              <button type="button" className="btn ghost tour-play" data-k="tour-play" aria-label={t('tr.play')} aria-pressed={on}
                aria-disabled={rm ? 'true' : undefined} data-tip={esc(t(rm ? 'tr.playOff' : 'tr.playTip'))} onClick={onPlay}>
                <Icon name={on ? 'pause' : 'play'} size={15} /><span>{t('tr.play')}</span>
              </button>
              <button type="button" className="btn tour-prev" data-k="tour-prev" aria-label={t('tr.prev')} disabled={i === 0} onClick={() => { if (i > 0) onGo(i - 1); }}>
                <Icon name="chevron" size={16} /><span>{t('tr.prev')}</span>
              </button>
              <button type="button" className="btn primary tour-next" data-k="tour-next" onClick={() => { if (!last) onGo(i + 1); else onFinish(); }}>
                <span>{t(last ? 'tr.finish' : 'tr.next')}</span>{!last && <Icon name="chevron" size={16} />}
              </button>
            </div>
          </div>
          {/* the record's own text, trimmed: closed until asked for, since the file beside the map holds it whole */}
          <div className="tour-full" hidden={!expanded}>
            <p className="tour-cap" id="tour-cap">{cap}</p>
            {/* a country stop on the religion lens tells sourced religion data, not the country's unverified intel */}
            {db.isUnverified(s.kind, s.id) && !(s.kind === 'country' && s.lens === 'religion') && (
              <p className="tour-unv"><Icon name="info" size={13} /><span>{tNodes(tx, 'tr.unverified', { date: <Num v={tx.fmt.date(db.conflictsAsOf)} /> })}</span></p>
            )}
          </div>
        </>
      )}
    </>
  );
}
