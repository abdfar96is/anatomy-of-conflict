// The line over the map while a state waits for its data (app/store.ts): the first lens, file or view a reader opens
// on a fresh visit fetches the data of all of them. The app under it does not take input until the data is in.

import { useSyncExternalStore } from 'react';
import { dropHold, holdState, retryHold, subscribeHold } from '../../app/store';
import { useT } from '../../app/useT';

export function Hold() {
  const { t } = useT();
  const state = useSyncExternalStore(subscribeHold, holdState, () => null);
  if (!state) return null;
  return (
    <div id="hold" data-state={state}>
      {state === 'loading' ? <p role="status"><i className="hold-spin" aria-hidden="true" />{t('partLoading')}</p> : (
        <div role="alert">
          <p>{t('partFailed')}</p>
          <p className="hold-acts">
            <button type="button" className="btn primary" data-act="hold-retry" onClick={retryHold}>{t('retry')}</button>
            <button type="button" className="btn" data-act="hold-drop" onClick={dropHold}>{t('close')}</button>
          </p>
        </div>
      )}
    </div>
  );
}
