// The mapped military sites for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { emit } from '../../app/events';
import { atlas, useAtlas } from '../../app/store';
import { getMilsites, loadMilsites, milsitesFailed, subscribeMilsites, type Milsites } from '../../data/milsites';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchMilsites(): void {
  loadMilsites().then(() => {
    // a share link selected a site before its data arrived: show it now
    const sel = atlas.get().selection;
    if (sel?.kind === 'milsite') emit('flyto', sel);
  }).catch(() => {});
}

/** Load the data when the lens opens or one of its sites is selected (from a link too). Asked once; after a failure the card's button asks again. */
export function startMilsitesData(): () => void {
  const go = (s: { lens: string; selection: { kind: string } | null }) => { if ((s.lens === 'milsites' || s.selection?.kind === 'milsite') && !getMilsites() && !milsitesFailed()) fetchMilsites(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens || s.selection !== prev.selection) go(s); });
}

export function useMilsites(): { M: Milsites | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeMilsites, getMilsites, getMilsites);
  const failed = useSyncExternalStore(subscribeMilsites, milsitesFailed, milsitesFailed);
  useEffect(() => { if (!M && !failed) fetchMilsites(); }, [M, failed]);
  return { M, failed };
}
