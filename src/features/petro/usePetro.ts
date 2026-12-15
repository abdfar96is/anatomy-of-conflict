// The oil and gas production figures for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { petroFailed, getPetro, loadPetro, subscribePetro, type Petro } from '../../data/petro';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchPetro(): void { loadPetro().catch(() => {}); }

/** Load the data when the Oil and gas production lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startPetroData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'petro' && !getPetro() && !petroFailed()) fetchPetro(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function usePetro(): { M: Petro | null; failed: boolean } {
  const M = useSyncExternalStore(subscribePetro, getPetro, getPetro);
  const failed = useSyncExternalStore(subscribePetro, petroFailed, petroFailed);
  useEffect(() => { if (!M && !failed) fetchPetro(); }, [M, failed]);
  return { M, failed };
}
