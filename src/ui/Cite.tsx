// A claim's evidence, item by item: publisher (linked), source class, date, and the passage it rests on.
// Shared by the dossier's kit (`cite`) and the network view's link rows.

import { useDb, useT } from '../app/useT';
import { registerStrings } from '../i18n/strings';
import type { Evidence } from '../data/types';
import { Icon } from './Icon';

registerStrings({
  ar: {
    'dz.kg.noEvidence': 'لا دليل مرفقاً بهذا الادّعاء.',
    'dz.pv.verified': 'آخر تحقّق {d}',
    'dz.pv.ok': 'تحقّقت منه هذه النسخة',
    'dz.pv.no': 'لم يُتحقّق منه بعد',
    'dz.pv.partly': 'دُقّق ولم يكتمل التحقّق',
  },
  en: {
    'dz.kg.noEvidence': 'No evidence is attached to this claim.',
    'dz.pv.verified': 'last checked {d}',
    'dz.pv.ok': 'Verified by this edition',
    'dz.pv.no': 'Not yet verified',
    'dz.pv.partly': 'Checked, not fully verified',
  },
});

export function Cite({ evidence, verified, lastChecked }: { evidence?: Evidence[]; verified?: boolean; lastChecked?: string | null }) {
  const db = useDb();
  const { t, pick, fmt } = useT();
  const ev = evidence ?? [];
  const classLabel = (id: string) => pick((db.raw.sourceClasses?.classes ?? []).find((c) => c.id === id));
  const state = verified === undefined ? null
    : <span className={`dz-pv-v ${verified ? 'is-ok' : 'is-no'}`}><Icon name={verified ? 'check' : 'info'} size={11} />{t(verified ? 'dz.pv.ok' : lastChecked ? 'dz.pv.partly' : 'dz.pv.no')}</span>;
  if (!ev.length) return <p className="dz-pv">{state}<span className="dz-pv-none">{t('dz.kg.noEvidence')}</span></p>;
  return (
    <ul className="dz-cite" role="list">
      {ev.map((e, i) => {
        const cl = classLabel(e.class);
        return (
          <li key={`${e.url}:${i}`}>
            <span className="dz-cite-h">
              <a href={e.url} target="_blank" rel="noopener">{e.publisher}<Icon name="external" size={11} /></a>
              {cl ? <span className="dz-pv-c" data-class={e.class}>{cl}</span> : null}
              {e.published ? <bdi className="dz-date">{fmt.date(e.published)}</bdi> : null}
            </span>
            {e.quote ? <q className="dz-cite-q" lang="en" dir="ltr">{e.quote}</q> : null}
          </li>
        );
      })}
      {state ? <li className="dz-cite-s">{state}{lastChecked ? <span className="dz-pv-m">{t('dz.pv.verified', { d: fmt.date(lastChecked) })}</span> : null}</li> : null}
    </ul>
  );
}
