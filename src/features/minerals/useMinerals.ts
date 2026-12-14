// USGS's critical-mineral figures for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { getMinerals, loadMinerals, mineralsFailed, subscribeMinerals, type Minerals } from '../../data/minerals';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchMinerals(): void { loadMinerals().catch(() => {}); }

/** Load the data when the Critical minerals lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startMineralsData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'minerals' && !getMinerals() && !mineralsFailed()) fetchMinerals(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function useMinerals(): { M: Minerals | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeMinerals, getMinerals, getMinerals);
  const failed = useSyncExternalStore(subscribeMinerals, mineralsFailed, mineralsFailed);
  useEffect(() => { if (!M && !failed) fetchMinerals(); }, [M, failed]);
  return { M, failed };
}
