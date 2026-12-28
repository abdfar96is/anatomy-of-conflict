// Sources & method: every dataset with publisher, licence, dates, resolution, method and limits; references; credit;
// the corrections this edition applied (db.corrections, all applied) and the counts of records it did not verify.

import { Fragment, type ReactNode } from 'react';
import { usePart } from '../../app/parts';
import { useDb, useT } from '../../app/useT';
import type { DB, Kind } from '../../data/types';
import type { Bi } from '../../i18n/format';
import { registerStrings } from '../../i18n/strings';
import { Icon } from '../../ui/Icon';
import { PartStatus } from '../../ui/PartStatus';
import { Rights } from '../../ui/Rights';

registerStrings({
  ar: {
    'sr.credit': 'الإسناد والترخيص',
    'sr.creditBody': 'جُمعت البيانات أولاً في الأطلس الأصلي {link} المنشور بترخيص CC-BY-4.0، والحدود من Natural Earth وهي ملكية عامة.',
    'sr.terms': 'حقوق النشر وشروط الاستخدام',
    'sr.t1': 'الكود البرمجي: جميع الحقوق محفوظة. لا يجوز نسخه أو تعديله أو نشره أو تشغيله في موقع آخر دون إذن كتابي.',
    'sr.t2': 'محتوى الأطلس الأصلي (النصوص والتحليل والتقييمات والترجمة والتصميم والخرائط التي ينتجها): بترخيص CC BY-NC-ND 4.0. يجوز نسخه ومشاركته كما هو لأغراض غير تجارية مع ذكر «تشريح النزاع» ورابطه، ولا يجوز استخدامه تجارياً أو نشر نسخة معدّلة منه دون إذن.',
    'sr.t3': 'بيانات الجهات الأخرى تبقى برخص مصادرها كما في بطاقات مجموعات البيانات أدناه. منها ما يشترط المشاركة بالمثل: الحدود التاريخية ومناطق المجموعات العرقية (CC BY-NC-SA 4.0)، والمواقع العسكرية من OpenStreetMap ومحطات الطاقة النووية (ODbL 1.0).',
    'sr.t4': 'النسخ المنشورة قبل 14 ديسمبر 2026 صدرت بترخيصي MIT للكود وCC BY 4.0 للمحتوى، وتبقى كذلك لمن نسخها حينها.',
    'sr.tAsk': 'لطلب إذن: {link}.',
    'sr.tLink': 'افتح طلباً في مستودع الأطلس',
    'sr.asOf': 'وضع النزاعات محدّث حتى {date}.',
    'sr.edition': 'تعيد هذه النسخة تصميم الواجهة فقط، ولا تتحقّق بشكل مستقل من حقول الوضع الحالي.',
    'sr.datasets': 'مجموعات البيانات',
    'sr.publisher': 'الجهة',
    'sr.license': 'الترخيص',
    'sr.published': 'تاريخ النشر',
    'sr.retrieved': 'آخر استرجاع',
    'sr.updated': 'آخر تحديث',
    'sr.attribution': 'صيغة الإسناد',
    'sr.geo': 'التغطية الجغرافية',
    'sr.temporal': 'التغطية الزمنية',
    'sr.restrictions': 'قيود الاستخدام',
    'sr.file': 'الملف',
    'sr.resolution': 'الدقة المكانية',
    'sr.method': 'المنهجية',
    'sr.limits': 'القيود',
    'sr.fields': 'الحقول المستخدمة',
    'sr.primary': 'مصادر أولية موصى بها',
    'sr.open': 'صفحة المصدر',
    'sr.derived': 'محسوب في هذه النسخة',
    'sr.d1': 'التنوّع الديني',
    'sr.d1t': 'مؤشر جيني–سيمبسون على حصص التقاليد الدينية: واحد ناقص مجموع مربّعات الحصص. صفر يعني تقليداً واحداً، وكلما ارتفع زاد التنوّع.',
    'sr.d2': 'الجوار',
    'sr.d2t': 'أقرب نقاط تسمية الدول داخل الإقليم الفرعي نفسه. هذا تقريب للقرب الجغرافي، لا قائمة حدود رسمية.',
    'sr.d3': 'أعداد الارتباط',
    'sr.d3t': 'عدد السجلات المرتبطة بالدولة في هذا الأطلس (نزاعات، روابط، أحداث، موارد). تقيس تغطية الأطلس لا درجة الخطر.',
    'sr.refs': 'المراجع',
    'sr.errata': 'تصحيحات هذه النسخة',
    'sr.errataLede': 'بيانات الأطلس الأصلي منشورة بترخيص CC-BY-4.0، وهذه هي التغييرات التي أدخلتها هذه النسخة عليها.',
    'sr.uvTitle': 'علامة «لم تتحقّق منها هذه النسخة»',
    'sr.unverified': 'كل سجلّ يحمل حقلين: هل تحقّقت منه هذه النسخة مقابل مصادره، ومتى كان آخر تدقيق. السجلات المنقولة من الأطلس الأصلي (حتى {d}) التي لم تُدقَّق بعد أو لا مصدر موثّقاً لها تحمل هذه العلامة: في لوحة التفاصيل شارة، وفي الخط الزمني إطار متقطّع حول نقطة الحدث. السجلات المعلَّمة: {list}.',
    'sr.k.conflict': 'نزاعات', 'sr.k.event': 'أحداث', 'sr.k.choke': 'مضائق وممرات', 'sr.k.country': 'دول', 'sr.k.site': 'مواقع موارد', 'sr.k.nsite': 'مواقع نووية', 'sr.k.bloc': 'تكتّلات',
  },
  en: {
    'sr.credit': 'Credit and licence',
    'sr.creditBody': 'The data was first compiled by the original atlas {link}, published under CC-BY-4.0; borders are from Natural Earth, in the public domain.',
    'sr.terms': 'Copyright and terms of use',
    'sr.t1': 'The code: all rights reserved. It may not be copied, changed, published or run on another site without written permission.',
    'sr.t2': 'The atlas\'s own content (texts, analysis, assessments, translations, design and the map images it makes): CC BY-NC-ND 4.0. You may copy and share it unchanged, non-commercially, crediting “Anatomy of Conflict” with a link; commercial use or a changed version needs permission.',
    'sr.t3': 'Third-party data keeps its sources\' licences, as each dataset card below shows. Some are share-alike: historical borders and ethnic group areas (CC BY-NC-SA 4.0), and OpenStreetMap military sites and nuclear power plants (ODbL 1.0).',
    'sr.t4': 'Versions published before 14 December 2026 were released under MIT (code) and CC BY 4.0 (content), and stay so for anyone who copied them then.',
    'sr.tAsk': 'To ask for permission: {link}.',
    'sr.tLink': 'open an issue on the atlas\'s repository',
    'sr.asOf': 'Conflict status as of {date}.',
    'sr.edition': 'This edition redesigns the interface only and does not independently verify the current-status fields.',
    'sr.datasets': 'Datasets',
    'sr.publisher': 'Publisher',
    'sr.license': 'Licence',
    'sr.published': 'Published',
    'sr.retrieved': 'Last retrieved',
    'sr.updated': 'Last updated',
    'sr.attribution': 'Attribution',
    'sr.geo': 'Geographic coverage',
    'sr.temporal': 'Temporal coverage',
    'sr.restrictions': 'Restrictions',
    'sr.file': 'File',
    'sr.resolution': 'Spatial resolution',
    'sr.method': 'Method',
    'sr.limits': 'Limitations',
    'sr.fields': 'Fields used',
    'sr.primary': 'Recommended primary sources',
    'sr.open': 'Source page',
    'sr.derived': 'Derived in this edition',
    'sr.d1': 'Religious diversity',
    'sr.d1t': 'The Gini–Simpson index over religious-tradition shares: one minus the sum of squared shares. Zero means a single tradition; higher means more diverse.',
    'sr.d2': 'Neighbours',
    'sr.d2t': 'The nearest country label points within the same subregion. A proximity approximation, not an official border list.',
    'sr.d3': 'Linked-record counts',
    'sr.d3t': 'The number of records linked to a state in this atlas (conflicts, ties, events, resources). They measure the atlas’s coverage, not risk.',
    'sr.refs': 'References',
    'sr.errata': 'Corrections in this edition',
    'sr.errataLede': 'The original atlas\'s data is published under CC-BY-4.0; these are the changes this edition made to it.',
    'sr.uvTitle': 'The “not yet verified” mark',
    'sr.unverified': 'Every record carries two fields: whether this edition verified it against its sources, and when it was last checked. Records carried over from the original atlas (as of {d}) that have not been checked yet, or have no documented source, carry this mark: a badge in the details panel, a dashed outline around the event’s dot in the timeline. Marked records: {list}.',
    'sr.k.conflict': 'conflicts', 'sr.k.event': 'events', 'sr.k.choke': 'chokepoints', 'sr.k.country': 'states', 'sr.k.site': 'resource sites', 'sr.k.nsite': 'nuclear sites', 'sr.k.bloc': 'blocs',
  },
});

type Named = Partial<Bi> | string | null | undefined;
interface DatasetMeta {
  id: string; file?: string; title?: Named; publisher?: Named; url?: string; license?: Named; published?: string; lastRetrieved?: string;
  resolution?: Named; methodology?: Named; limitations?: Named; fieldsUsed?: string[]; recommendedPrimary?: string[];
  attribution?: string; lastUpdated?: string; coverage?: { geographic?: Named; temporal?: Named }; restrictions?: Named;
}
interface ReferenceMeta { id: string; name?: Named; url?: string; role?: Named }

const REPO_ISSUES = 'https://github.com/abdfar96is/anatomy-of-conflict/issues';
const ORIGINAL = { url: 'https://claude.ai/artifact/7Y8KPakRKzrUtZYxjCwJai', title: 'الأطلس الجيوسياسي والعرقي الديني العالمي' };
const safeUrl = (u: unknown) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : null);

// The unverified flags by kind, in v2's order (v2 kept them as id lists; the data now carries them on the records).
const UV_KINDS = ['conflict', 'event', 'choke', 'country', 'site', 'nsite', 'bloc'] as const satisfies readonly Kind[];
function idsOf(db: DB, kind: (typeof UV_KINDS)[number]): string[] {
  switch (kind) {
    case 'conflict': return db.conflicts.map((c) => c.id);
    case 'event': return db.timeline.events.map((e) => e.id);
    case 'choke': return db.chokepoints.map((p) => p.id);
    case 'country': return [...db.countries.keys()];
    case 'site': return [...db.siteById.keys()];
    case 'nsite': return [...db.nsiteById.keys()];
    case 'bloc': return [...db.relations.blocById.keys()];
  }
}

function Ext({ url, label }: { url: unknown; label: string }) {
  const href = safeUrl(url);
  return href ? <a href={href} target="_blank" rel="noopener">{label}<Icon name="external" size={13} /></a> : <>{label}</>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

function Card({ d }: { d: DatasetMeta }) {
  const db = useDb();
  const { t, fmt, pick } = useT();
  const L = pick as (o: Named) => string;
  const ref = (id: string) => {
    const r = db.referenceById.get(id) as ReferenceMeta | undefined;
    return r ? <Ext url={r.url} label={L(r.name)} /> : <>{id}</>;
  };
  const license = L(d.license), resolution = L(d.resolution), method = L(d.methodology), limits = L(d.limitations);
  const link = safeUrl(d.url);
  return (
    <article className="src-card" aria-labelledby={`src-${d.id}`}>
      <header className="src-card-h">
        <h4 id={`src-${d.id}`}>{L(d.title)}</h4>
        <p className="src-pub">{L(d.publisher)}</p>
      </header>
      <dl className="src-meta">
        {license && <Row label={t('sr.license')}>{license}</Row>}
        <Row label={t('sr.published')}>{fmt.date(d.published)}</Row>
        <Row label={t('sr.retrieved')}>{fmt.date(d.lastRetrieved)}</Row>
        {d.lastUpdated && <Row label={t('sr.updated')}>{fmt.date(d.lastUpdated)}</Row>}
        <Row label={t('sr.file')}><span className="num">{d.file ?? ''}</span></Row>
      </dl>
      <dl className="src-text">
        {d.attribution && <Row label={t('sr.attribution')}><span dir="auto">{d.attribution}</span></Row>}
        {d.coverage?.geographic && <Row label={t('sr.geo')}>{L(d.coverage.geographic)}</Row>}
        {d.coverage?.temporal && <Row label={t('sr.temporal')}>{L(d.coverage.temporal)}</Row>}
        {d.restrictions && <Row label={t('sr.restrictions')}>{L(d.restrictions)}</Row>}
        {resolution && <Row label={t('sr.resolution')}>{resolution}</Row>}
        {method && <Row label={t('sr.method')}>{method}</Row>}
        {limits && <Row label={t('sr.limits')}>{limits}</Row>}
        {!!d.fieldsUsed?.length && (
          <Row label={t('sr.fields')}><ul className="src-fields">{d.fieldsUsed.map((f, i) => <li key={i}>{f}</li>)}</ul></Row>
        )}
        {!!d.recommendedPrimary?.length && (
          <Row label={t('sr.primary')}>
            {d.recommendedPrimary.map((id, i) => <Fragment key={i}>{i > 0 && <span className="src-sep">، </span>}{ref(id)}</Fragment>)}
          </Row>
        )}
      </dl>
      {link && <a className="src-link" href={link} target="_blank" rel="noopener">{t('sr.open')}<Icon name="external" size={14} /></a>}
    </article>
  );
}

export function SourcesView() {
  const db = useDb();
  const { t, fmt, pick, lang } = useT();
  const L = pick as (o: Named) => string;
  const S = db.sources as { note?: Named; datasets: DatasetMeta[]; references: ReferenceMeta[] };
  // the corrections load with this view
  const errataState = usePart('corrections');
  const errata = db.corrections;
  const uv = UV_KINDS.map((k) => [k, idsOf(db, k).filter((id) => db.isUnverified(k, id)).length] as const).filter(([, n]) => n > 0);
  const uvList = uv.map(([k, n]) => `${t('sr.k.' + k)} ${n}`).join(lang === 'ar' ? '، ' : ', ');
  const [pre, post = ''] = t('sr.creditBody').split('{link}');
  const [askPre, askPost = ''] = t('sr.tAsk').split('{link}');

  return (
    <div className="src">
      <p className="src-lede">{L(S.note)}</p>
      <section className="src-credit" aria-labelledby="src-credit-h">
        <h3 className="vw-h3" id="src-credit-h">{t('sr.credit')}</h3>
        <p>{pre}<a href={ORIGINAL.url} target="_blank" rel="noopener" lang="ar">«{ORIGINAL.title}»</a>{post}</p>
        <p>{t('sr.asOf', { date: fmt.date(db.conflictsAsOf) })} {t('sr.edition')}</p>
      </section>
      <section className="src-credit src-terms" aria-labelledby="src-terms-h">
        <h3 className="vw-h3" id="src-terms-h">{t('sr.terms')}</h3>
        <p><Rights /></p>
        <ul>{['t1', 't2', 't3', 't4'].map((k) => <li key={k}>{t('sr.' + k)}</li>)}</ul>
        <p>{askPre}<a href={REPO_ISSUES} target="_blank" rel="noopener">{t('sr.tLink')}</a>{askPost}</p>
      </section>
      {uv.length > 0 && (
        <section className="src-uv" aria-labelledby="src-uv-h">
          <h3 className="vw-h3" id="src-uv-h"><Icon name="info" size={15} />{t('sr.uvTitle')}</h3>
          <p>{t('sr.unverified', { d: fmt.date(db.conflictsAsOf), list: uvList })}</p>
        </section>
      )}
      {errataState !== 'ready' && (
        <section aria-labelledby="src-er-h">
          <h3 className="vw-h3" id="src-er-h">{t('sr.errata')}</h3>
          <PartStatus part="corrections" state={errataState} className="vw-note" />
        </section>
      )}
      {errataState === 'ready' && errata.length > 0 && (
        <section aria-labelledby="src-er-h">
          <h3 className="vw-h3" id="src-er-h">{t('sr.errata')} <span className="n">{errata.length}</span></h3>
          <p className="vw-note src-er-lede">{t('sr.errataLede')}</p>
          <dl className="src-derived">{errata.map((e) => <div key={e.id}><dt>{L(e.where)}</dt><dd>{L(e.what)}</dd></div>)}</dl>
        </section>
      )}
      <section aria-labelledby="src-ds-h">
        <h3 className="vw-h3" id="src-ds-h">{t('sr.datasets')} <span className="n">{S.datasets.length}</span></h3>
        <div className="src-grid">{S.datasets.map((d) => <Card key={d.id} d={d} />)}</div>
      </section>
      <section aria-labelledby="src-dv-h">
        <h3 className="vw-h3" id="src-dv-h">{t('sr.derived')}</h3>
        <dl className="src-derived">
          {['d1', 'd2', 'd3'].map((k) => <div key={k}><dt>{t('sr.' + k)}</dt><dd>{t(`sr.${k}t`)}</dd></div>)}
        </dl>
      </section>
      <section aria-labelledby="src-rf-h">
        <h3 className="vw-h3" id="src-rf-h">{t('sr.refs')} <span className="n">{S.references.length}</span></h3>
        <ul className="src-refs">
          {S.references.map((r) => (
            <li key={r.id}><span className="src-ref-n"><Ext url={r.url} label={L(r.name)} /></span><span className="src-ref-r">{L(r.role)}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
