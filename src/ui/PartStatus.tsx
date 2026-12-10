// The line shown in place of content whose data is still on its way (app/parts.ts), or did not arrive.

import { useDb, useT } from '../app/useT';
import type { PartState } from '../app/parts';
import type { Part } from '../data/files';
import { wantPart } from '../data/parts';
import { Icon } from './Icon';

export function PartStatus({ part, state, className = 'dz-empty' }: { part: Part; state: Exclude<PartState, 'ready'>; className?: string }) {
  const db = useDb();
  const { t } = useT();
  if (state === 'loading') return <p className={className} role="status" data-part={part} data-state="loading"><Icon name="clock" size={16} /><span>{t('partLoading')}</span></p>;
  return (
    <div data-part={part} data-state="failed">
      <p className={className} role="alert"><Icon name="info" size={16} /><span>{t('partFailed')}</span></p>
      <button type="button" className="btn" data-act="part-retry" onClick={() => wantPart(db, part)}>{t('retry')}</button>
    </div>
  );
}
