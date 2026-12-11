// IMF PortWatch's ports table for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { emit } from '../../app/events';
import { atlas, useAtlas } from '../../app/store';
import { getTraffic, loadTraffic, subscribeTraffic, trafficFailed, type Traffic } from '../../data/portwatch';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchTraffic(): void {
  loadTraffic().then(() => {
    // a share link selected a port before its data arrived: show it now
    const sel = atlas.get().selection;
    if (sel?.kind === 'pwport') emit('flyto', sel);
  }).catch(() => {});
}

/** Load the data when the Ports lens shows ship traffic, or a port of either source is selected (a port of the index
 *  shows its traffic where the two sources match). Asked once; after a failure the card's button asks again. */
export function startTrafficData(): () => void {
  const want = (s: { lens: string; filters: { portView: string }; selection: { kind: string } | null }) =>
    (s.lens === 'ports' && s.filters.portView === 'traffic') || s.selection?.kind === 'pwport' || s.selection?.kind === 'port';
  const go = (s: Parameters<typeof want>[0]) => { if (want(s) && !getTraffic() && !trafficFailed()) fetchTraffic(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens || s.selection !== prev.selection || s.filters.portView !== prev.filters.portView) go(s); });
}

export function useTraffic(): { M: Traffic | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeTraffic, getTraffic, getTraffic);
  const failed = useSyncExternalStore(subscribeTraffic, trafficFailed, trafficFailed);
  useEffect(() => { if (!M && !failed) fetchTraffic(); }, [M, failed]);
  return { M, failed };
}
