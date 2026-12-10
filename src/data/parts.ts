// The parts of the data that stay out of the first load (data/files.ts PARTS) and are fetched when the reader first
// needs them. A part is added to the model in place
// (build.ts attachPart), so the model keeps its identity: the map and the share links hold it for the whole visit.
// React reads `partsVersion` through useSyncExternalStore and renders again when a part arrives or fails.

import { attachPart } from './build';
import { FILES, PARTS, type Part } from './files';
import type { DB, RawData } from './types';

let version = 0;
const listeners = new Set<() => void>();
const notify = () => { version++; for (const l of listeners) l(); };
const loading = new WeakMap<DB, Map<Part, Promise<void>>>();
const failed = new WeakMap<DB, Set<Part>>();

export const partsVersion = () => version;
export function subscribeParts(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export const hasPart = (db: DB, part: Part) => db.parts.has(part);
export const partFailed = (db: DB, part: Part) => failed.get(db.root)?.has(part) ?? false;

/** Fetch one part's files (pure of the model; loadAll uses it for a part a share link needs at once). */
export async function fetchPart(part: Part, base = import.meta.env.BASE_URL + 'data/'): Promise<Partial<RawData>> {
  const out: Record<string, unknown> = {};
  await Promise.all(PARTS[part].map(async (key) => {
    const res = await fetch(base + FILES[key]);
    if (!res.ok) throw new Error(`${FILES[key]}: HTTP ${res.status}`);
    out[key] = await res.json();
  }));
  return out as Partial<RawData>;
}

/** Load a part into the model: once, shared by everyone who asks. After a failure the next call asks again. */
export function loadPart(given: DB, part: Part, base?: string): Promise<void> {
  const db = given.root; // React holds copies of the model; the state is kept by the model itself
  if (db.parts.has(part)) return Promise.resolve();
  let mine = loading.get(db);
  if (!mine) loading.set(db, (mine = new Map()));
  let p = mine.get(part);
  if (!p) {
    if (failed.get(db)?.delete(part)) notify();
    p = fetchPart(part, base).then(
      (files) => { attachPart(db, part, files); mine.delete(part); notify(); },
      (err: unknown) => {
        mine.delete(part);
        let f = failed.get(db);
        if (!f) failed.set(db, (f = new Set()));
        f.add(part);
        console.error(`[atlas] ${part} data failed to load`, err);
        notify();
        throw err;
      },
    );
    mine.set(part, p);
  }
  return p;
}

/** Ask for a part without waiting for it; a failure shows where the part is read. */
export function wantPart(db: DB, part: Part): void {
  if (!db.parts.has(part)) loadPart(db, part).catch(() => {});
}
