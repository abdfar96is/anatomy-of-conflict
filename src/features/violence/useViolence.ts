// UCDP's organized violence figures for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { getViolCells, getViolPop, getViolence, loadViolCells, loadViolPop, loadViolence, subscribeViolence, violCellsFailed, violPopFailed, violenceFailed, type RawCells, type RawViolPop, type Violence } from '../../data/violence';

/** Fetch the figures (again after a failure, when asked). The map and the open file subscribe and redraw by themselves. */
export function fetchViolence(): void { loadViolence().catch(() => {}); }
/** Fetch the figures and the places. */
export function fetchViolenceAll(): void { fetchViolence(); loadViolCells().catch(() => {}); }
/** Fetch the populations the per-100,000 measure needs. */
export function fetchViolPop(): void { loadViolPop().catch(() => {}); }

/** Load the figures and the places when the Organized violence lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startViolenceData(): () => void {
  const go = (s: { lens: string; filters: { violMeasure: string } }) => {
    if (s.lens !== 'violence') return;
    if (!getViolence() && !violenceFailed()) fetchViolence();
    if (!getViolCells() && !violCellsFailed()) loadViolCells().catch(() => {});
    if (s.filters.violMeasure === 'rate' && !getViolPop() && !violPopFailed()) fetchViolPop();
  };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens || s.filters.violMeasure !== prev.filters.violMeasure) go(s); });
}

export function useViolence(): { M: Violence | null; failed: boolean; C: RawCells | null; cellsFailed: boolean; Pp: RawViolPop | null; popFailed: boolean } {
  const M = useSyncExternalStore(subscribeViolence, getViolence, getViolence);
  const failed = useSyncExternalStore(subscribeViolence, violenceFailed, violenceFailed);
  const C = useSyncExternalStore(subscribeViolence, getViolCells, getViolCells);
  const cellsFailed = useSyncExternalStore(subscribeViolence, violCellsFailed, violCellsFailed);
  useEffect(() => { if (!M && !failed) fetchViolence(); }, [M, failed]);
  const Pp = useSyncExternalStore(subscribeViolence, getViolPop, getViolPop);
  const popFailed = useSyncExternalStore(subscribeViolence, violPopFailed, violPopFailed);
  return { M, failed, C, cellsFailed, Pp, popFailed };
}
