// The SIPRI Top 100 model for React: loads it on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { armsFailed, getArms, loadArms, subscribeArms, type Arms } from '../../data/arms';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchArms(): void {
  loadArms().catch(() => {});
}

/** Load the list when the Defense industries lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startArmsData(): () => void {
  const go = (lens: string) => { if (lens === 'arms' && !getArms() && !armsFailed()) fetchArms(); };
  go(useAtlas.getState().lens);
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s.lens); });
}

/** The model as it stands, without asking for it (the country file loads it only when the reader asks). */
export function useArmsState(): { A: Arms | null; failed: boolean } {
  const A = useSyncExternalStore(subscribeArms, getArms, getArms);
  const failed = useSyncExternalStore(subscribeArms, armsFailed, armsFailed);
  return { A, failed };
}

export function useArms(): { A: Arms | null; failed: boolean } {
  const s = useArmsState();
  useEffect(() => { if (!s.A && !s.failed) fetchArms(); }, [s.A, s.failed]);
  return s;
}
