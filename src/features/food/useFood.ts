// The IPC food insecurity figures for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { foodFailed, getFood, loadFood, subscribeFood, type Food } from '../../data/food';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchFood(): void { loadFood().catch(() => {}); }

/** Load the data when the Food lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startFoodData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'food' && !getFood() && !foodFailed()) fetchFood(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function useFood(): { M: Food | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeFood, getFood, getFood);
  const failed = useSyncExternalStore(subscribeFood, foodFailed, foodFailed);
  useEffect(() => { if (!M && !failed) fetchFood(); }, [M, failed]);
  return { M, failed };
}
