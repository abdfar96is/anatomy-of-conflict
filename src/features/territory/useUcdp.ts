// The UCDP territorial-conflict model for React: loads it on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { emit } from '../../app/events';
import { atlas, useAtlas } from '../../app/store';
import { getUcdp, loadUcdp, subscribeUcdp, ucdpFailed, type Ucdp } from '../../data/ucdp';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchUcdp(): void {
  loadUcdp().then(() => {
    // a share link selected a conflict before its data arrived: show it now
    const sel = atlas.get().selection;
    if (sel?.kind === 'ucdp') emit('flyto', sel);
  }).catch(() => {});
}

/** Load the data when the lens opens or a conflict of it is selected (from a link too). Asked once; after a failure the card's button asks again. */
export function startUcdpData(): () => void {
  const go = (s: { lens: string; selection: { kind: string } | null }) => { if ((s.lens === 'territory' || s.selection?.kind === 'ucdp') && !getUcdp() && !ucdpFailed()) fetchUcdp(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens || s.selection !== prev.selection) go(s); });
}

export function useUcdp(): { U: Ucdp | null; failed: boolean } {
  const U = useSyncExternalStore(subscribeUcdp, getUcdp, getUcdp);
  const failed = useSyncExternalStore(subscribeUcdp, ucdpFailed, ucdpFailed);
  useEffect(() => { if (!U && !failed) fetchUcdp(); }, [U, failed]);
  return { U, failed };
}
