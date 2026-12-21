// Fetches the data files of the first load and builds the model. Progress is reported per file (0–1). The files of
// PARTS (data/files.ts) are left to data/parts.ts, which fetches them when the reader first needs them; `parts` names
// those a share link needs before it can be read.

import { build } from './build';
import { CONFLICT_CORE, CONFLICT_FILES, DEFERRED_FILES, FILES, OPTIONAL_FILES, PACKED, type FileKey, type Part } from './files';
import { fetchPart } from './parts';
import { unpackCollection, type PackedTopology } from './topo';
import type { DB, RawData } from './types';

export async function loadAll(onProgress: (p: number, file: string) => void = () => {}, base = import.meta.env.BASE_URL + 'data/', parts: readonly Part[] = []): Promise<DB> {
  // the map's shapes come packed in one file (scripts/build-geo.ts), which unpacks to exactly the GeoJSON files; the
  // conflicts come in one file without their reading text, which the `graph` part brings (data/conflictCore.ts)
  const entries: [string, string][] = [...Object.entries(FILES).filter(([key]) => !DEFERRED_FILES.includes(key as FileKey) && !(key in PACKED.sources)), ['', PACKED.file], ['', CONFLICT_CORE]];
  const raw: Record<string, unknown> = {};
  let done = 0;
  // a part the link asks for that does not arrive is not a reason to fail the load: it is asked for again when read
  const extra = Promise.all(parts.map((p) => fetchPart(p, base).then((files) => { Object.assign(raw, files); }, (err: unknown) => { console.error(`[atlas] ${p} data failed to load`, err); })));
  await Promise.all(entries.map(async ([key, file]) => {
    try {
      const res = await fetch(base + file);
      if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
      const json: unknown = await res.json();
      if (file === PACKED.file) for (const k of Object.keys(PACKED.sources)) raw[k] = unpackCollection(json as PackedTopology, k);
      // the whole files, when a share link's `graph` part came first, are kept
      else if (file === CONFLICT_CORE) for (const k of CONFLICT_FILES) raw[k] ??= (json as Record<string, unknown>)[k];
      else raw[key] = json;
    } catch (err) {
      if (!OPTIONAL_FILES.includes(key as FileKey)) throw err;
      raw[key] = null;
    }
    onProgress(++done / entries.length, file);
  }));
  await extra;
  return build(raw as unknown as RawData);
}
