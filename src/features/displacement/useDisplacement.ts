// UNHCR's displacement figures for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { displacementFailed, getDisplacement, loadDisplacement, subscribeDisplacement, type Displacement } from '../../data/displacement';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchDisplacement(): void { loadDisplacement().catch(() => {}); }

/** Load the data when the Displacement lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startDisplacementData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'displacement' && !getDisplacement() && !displacementFailed()) fetchDisplacement(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function useDisplacement(): { M: Displacement | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeDisplacement, getDisplacement, getDisplacement);
  const failed = useSyncExternalStore(subscribeDisplacement, displacementFailed, displacementFailed);
  useEffect(() => { if (!M && !failed) fetchDisplacement(); }, [M, failed]);
  return { M, failed };
}
