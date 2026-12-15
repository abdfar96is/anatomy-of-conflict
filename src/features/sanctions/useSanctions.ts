// The sanctions lists' counts for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { sanctionsFailed, getSanctions, loadSanctions, subscribeSanctions, type Sanctions } from '../../data/sanctions';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchSanctions(): void { loadSanctions().catch(() => {}); }

/** Load the data when the Sanctions lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startSanctionsData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'sanctions' && !getSanctions() && !sanctionsFailed()) fetchSanctions(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function useSanctions(): { M: Sanctions | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeSanctions, getSanctions, getSanctions);
  const failed = useSyncExternalStore(subscribeSanctions, sanctionsFailed, sanctionsFailed);
  useEffect(() => { if (!M && !failed) fetchSanctions(); }, [M, failed]);
  return { M, failed };
}
