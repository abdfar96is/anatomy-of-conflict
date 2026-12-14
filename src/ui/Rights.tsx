// The copyright line, with the holder's name linked to their LinkedIn profile.

import { useT } from '../app/useT';

export const OWNER_PROFILE = 'https://www.linkedin.com/in/abdallahbanifaris/';

export function Rights() {
  const { t } = useT();
  const [pre, post = ''] = t('rights').split('{name}');
  return (
    <strong className="rights">
      {pre}<a href={OWNER_PROFILE} target="_blank" rel="noopener author" aria-label={t('rightsProfile')}>{t('rightsName')}</a>{post}
    </strong>
  );
}
