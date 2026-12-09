// The GeoEPR model for React: loads it on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { emit } from '../../app/events';
import { atlas } from '../../app/store';
import { geoEprFailed, getGeoEpr, loadGeoEpr, subscribeGeoEpr, type GeoEpr } from '../../data/geoepr';

/** Fetch the data (again after a failure, when asked); the map scene is rebuilt from the store once it is in. */
export function fetchGeoEpr(): void {
  loadGeoEpr().then(() => {
    atlas.setFilter('ethnicSource', atlas.get().filters.ethnicSource);
    // a share link selected an area before its data arrived: show it now
    const sel = atlas.get().selection;
    if (sel?.kind === 'epr' && atlas.get().lens === 'ethnic') emit('flyto', sel);
  }).catch(() => {});
}

export function useGeoEpr(): { G: GeoEpr | null; failed: boolean } {
  const G = useSyncExternalStore(subscribeGeoEpr, getGeoEpr, getGeoEpr);
  const failed = useSyncExternalStore(subscribeGeoEpr, geoEprFailed, geoEprFailed);
  useEffect(() => { if (!G) fetchGeoEpr(); }, [G]);
  return { G, failed };
}
