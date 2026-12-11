// The World Bank's container port traffic for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { containersFailed, getContainers, loadContainers, subscribeContainers, type Containers } from '../../data/containers';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchContainers(): void { loadContainers().catch(() => {}); }

/** Load the data when the Ports lens shows container traffic. Asked once; after a failure the card's button asks again. */
export function startContainersData(): () => void {
  const go = (s: { lens: string; filters: { portView: string } }) => { if (s.lens === 'ports' && s.filters.portView === 'containers' && !getContainers() && !containersFailed()) fetchContainers(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens || s.filters.portView !== prev.filters.portView) go(s); });
}

export function useContainers(): { M: Containers | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeContainers, getContainers, getContainers);
  const failed = useSyncExternalStore(subscribeContainers, containersFailed, containersFailed);
  useEffect(() => { if (!M && !failed) fetchContainers(); }, [M, failed]);
  return { M, failed };
}
