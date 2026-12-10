// The on-demand parts of the data (data/parts.ts) for React: a component that reads a part asks for it here and
// renders again when it arrives or fails.

import { useEffect, useSyncExternalStore } from 'react';
import type { Part } from '../data/files';
import { hasPart, partFailed, partsVersion, subscribeParts, wantPart } from '../data/parts';
import { useDb } from './useT';

export type PartState = 'ready' | 'loading' | 'failed';

/** The state of a part; with `want` it is fetched when missing (once: after a failure the reader asks again). */
export function usePart(part: Part, want = true): PartState {
  const db = useDb();
  useSyncExternalStore(subscribeParts, partsVersion, partsVersion);
  const state: PartState = hasPart(db, part) ? 'ready' : partFailed(db, part) ? 'failed' : 'loading';
  useEffect(() => { if (want && state === 'loading') wantPart(db, part); }, [db, part, want, state]);
  return state;
}
