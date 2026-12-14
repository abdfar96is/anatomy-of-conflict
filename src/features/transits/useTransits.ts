// PortWatch's chokepoint transits for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { getTransits, loadTransits, subscribeTransits, transitsFailed, type Transits } from '../../data/transits';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchTransits(): void { loadTransits().catch(() => {}); }

/** Load the data when the Chokepoints lens opens or a chokepoint is selected (from a link too). Asked once per failure. */
export function startTransitsData(): () => void {
  const go = (s: { lens: string; selection: { kind: string } | null }) => {
    if ((s.lens === 'chokepoints' || s.selection?.kind === 'choke') && !getTransits() && !transitsFailed()) fetchTransits();
  };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens || s.selection !== prev.selection) go(s); });
}

export function useTransits(): { M: Transits | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeTransits, getTransits, getTransits);
  const failed = useSyncExternalStore(subscribeTransits, transitsFailed, transitsFailed);
  useEffect(() => { if (!M && !failed) fetchTransits(); }, [M, failed]);
  return { M, failed };
}
