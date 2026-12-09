// The yearly military spending series for React: loads it when asked to and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { atlas } from '../../app/store';
import { getMilSeries, loadMilSeries, milSeriesFailed, subscribeMilSeries, type MilSeries } from '../../data/milseries';

/** Fetch the series (again after a failure, when asked); the map scene is rebuilt from the store once it is in. */
export function fetchMilSeries(): void {
  loadMilSeries().then(() => { atlas.setFilter('milMeasure', atlas.get().filters.milMeasure); }).catch(() => {});
}

/** The series, fetched only while `want` is true: the lens asks for it with a year chosen, the country file on request. */
export function useMilSeries(want: boolean): { M: MilSeries | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeMilSeries, getMilSeries, getMilSeries);
  const failed = useSyncExternalStore(subscribeMilSeries, milSeriesFailed, milSeriesFailed);
  useEffect(() => { if (want && !M && !failed) fetchMilSeries(); }, [want, M, failed]);
  return { M, failed };
}
