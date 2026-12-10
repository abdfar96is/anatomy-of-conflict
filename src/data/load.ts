// Fetches the data files of the first load and builds the model. Progress is reported per file (0–1). The files of
// PARTS (data/files.ts) are left to data/parts.ts, which fetches them when the reader first needs them; `parts` names
// those a share link needs before it can be read.

import { build } from './build';
import { DEFERRED_FILES, FILES, OPTIONAL_FILES, type FileKey, type Part } from './files';
import { fetchPart } from './parts';
import type { DB, RawData } from './types';

export async function loadAll(onProgress: (p: number, file: string) => void = () => {}, base = import.meta.env.BASE_URL + 'data/', parts: readonly Part[] = []): Promise<DB> {
  const entries = Object.entries(FILES).filter(([key]) => !DEFERRED_FILES.includes(key as FileKey));
  const raw: Record<string, unknown> = {};
  let done = 0;
  // a part the link asks for that does not arrive is not a reason to fail the load: it is asked for again when read
  const extra = Promise.all(parts.map((p) => fetchPart(p, base).then((files) => { Object.assign(raw, files); }, (err: unknown) => { console.error(`[atlas] ${p} data failed to load`, err); })));
  await Promise.all(entries.map(async ([key, file]) => {
    try {
      const res = await fetch(base + file);
      if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
      raw[key] = await res.json();
    } catch (err) {
      if (!OPTIONAL_FILES.includes(key as FileKey)) throw err;
      raw[key] = null;
    }
    onProgress(++done / entries.length, file);
  }));
  await extra;
  return build(raw as unknown as RawData);
}
