// The first load's copy of the five conflict files: every field but the reading text (data/files.ts CONFLICT_TEXT),
// which arrives with the `graph` part. scripts/build-conflict-core.ts writes it; tests/conflict-core.test.ts checks it.

import { CONFLICT_FILES, CONFLICT_TEXT } from './files';
import type { ConflictFile } from './types';

export type ConflictKey = (typeof CONFLICT_FILES)[number];
const TEXT = new Set<string>(CONFLICT_TEXT);

export const conflictCore = (files: Record<ConflictKey, ConflictFile>): Record<ConflictKey, ConflictFile> =>
  Object.fromEntries(CONFLICT_FILES.map((k) => [k, {
    ...files[k], core: true,
    conflicts: files[k].conflicts.map((c) => Object.fromEntries(Object.entries(c).filter(([f]) => !TEXT.has(f)))),
  }])) as Record<ConflictKey, ConflictFile>;
