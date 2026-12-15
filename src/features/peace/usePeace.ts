// The peacekeeping contributions for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { peaceFailed, getPeace, loadPeace, subscribePeace, type Peace } from '../../data/peace';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchPeace(): void { loadPeace().catch(() => {}); }

/** Load the data when the Peace lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startPeaceData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'peace' && !getPeace() && !peaceFailed()) fetchPeace(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function usePeace(): { M: Peace | null; failed: boolean } {
  const M = useSyncExternalStore(subscribePeace, getPeace, getPeace);
  const failed = useSyncExternalStore(subscribePeace, peaceFailed, peaceFailed);
  useEffect(() => { if (!M && !failed) fetchPeace(); }, [M, failed]);
  return { M, failed };
}
