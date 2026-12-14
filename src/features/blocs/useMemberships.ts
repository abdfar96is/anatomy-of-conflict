// Bloc memberships for React: loads the model on first use and re-renders when it arrives (or fails).

import { useEffect, useSyncExternalStore } from 'react';
import { useAtlas } from '../../app/store';
import { getMemberships, loadMemberships, membershipsFailed, subscribeMemberships, type Memberships } from '../../data/memberships';

/** Fetch the data (again after a failure, when asked). The map subscribes and redraws by itself. */
export function fetchMemberships(): void { loadMemberships().catch(() => {}); }

/** Load the data when the Blocs lens opens (from a link too). Asked once; after a failure the card's button asks again. */
export function startMembershipsData(): () => void {
  const go = (s: { lens: string }) => { if (s.lens === 'blocs' && !getMemberships() && !membershipsFailed()) fetchMemberships(); };
  go(useAtlas.getState());
  return useAtlas.subscribe((s, prev) => { if (s.lens !== prev.lens) go(s); });
}

export function useMemberships(): { M: Memberships | null; failed: boolean } {
  const M = useSyncExternalStore(subscribeMemberships, getMemberships, getMemberships);
  const failed = useSyncExternalStore(subscribeMemberships, membershipsFailed, membershipsFailed);
  useEffect(() => { if (!M && !failed) fetchMemberships(); }, [M, failed]);
  return { M, failed };
}
