// The ports of the World Port Index for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { emit } from '../../app/events';
import { atlas, useAtlas } from '../../app/store';
import { getPorts, loadPorts, portsFailed, subscribePorts, type Ports } from '../../data/ports';

/** Fetch the data (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchPorts(): void {
  loadPorts().then(() => {
    // a share link selected a port before its data arrived: show it now
    const sel = atlas.get().selection;
    if (sel?.kind === 'port') emit('flyto', sel);
  }).catch(() => {});
}

/** Load the data when the lens opens or one of its ports is selected (from a link too). Asked once; after a failure the card's button asks again. */
export function startPortsData(): () => void {
  const go = (s: { lens: string; selection: { kind: string } | null }) => { if ((s.lens === 'ports' || s.selection?.kind === 'port') && !getPorts() && !portsFailed()) fetchPorts(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens || s.selection !== prev.selection) go(s); });
}

export function usePorts(): { M: Ports | null; failed: boolean } {
  const M = useSyncExternalStore(subscribePorts, getPorts, getPorts);
  const failed = useSyncExternalStore(subscribePorts, portsFailed, portsFailed);
  useEffect(() => { if (!M && !failed) fetchPorts(); }, [M, failed]);
  return { M, failed };
}
