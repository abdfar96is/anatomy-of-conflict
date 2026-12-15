// The humanitarian funding figures for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { aidFailed, getAid, loadAid, subscribeAid, type Aid } from '../../data/aid';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchAid(): void { loadAid().catch(() => {}); }

/** Load the data when the Aid lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startAidData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'aid' && !getAid() && !aidFailed()) fetchAid(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function useAid(): { M: Aid | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeAid, getAid, getAid);
  const failed = useSyncExternalStore(subscribeAid, aidFailed, aidFailed);
  useEffect(() => { if (!M && !failed) fetchAid(); }, [M, failed]);
  return { M, failed };
}
