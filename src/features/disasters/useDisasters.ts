// The disaster alerts for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { disastersFailed, getDisasters, loadDisasters, subscribeDisasters, type Disasters } from '../../data/disasters';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchDisasters(): void { loadDisasters().catch(() => {}); }

/** Load the data when the Disasters lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startDisastersData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'disasters' && !getDisasters() && !disastersFailed()) fetchDisasters(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function useDisasters(): { M: Disasters | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeDisasters, getDisasters, getDisasters);
  const failed = useSyncExternalStore(subscribeDisasters, disastersFailed, disastersFailed);
  useEffect(() => { if (!M && !failed) fetchDisasters(); }, [M, failed]);
  return { M, failed };
}
