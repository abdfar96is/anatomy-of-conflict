// Writes the first load's copy of the conflict files (data/conflictCore.ts) from curated/conflicts/*.json.
// Run after editing a conflict file (format-data runs it too); --check fails when the copy is out of date.

import fs from 'node:fs';
import path from 'node:path';
import { conflictCore } from '../src/data/conflictCore';
import { CONFLICT_CORE, CONFLICT_FILES, FILES } from '../src/data/files';
import type { ConflictFile } from '../src/data/types';

export function coreText(dir: string): string {
  const files = Object.fromEntries(CONFLICT_FILES.map((k) => [k, JSON.parse(fs.readFileSync(path.join(dir, FILES[k]), 'utf8')) as ConflictFile]));
  return JSON.stringify(conflictCore(files as Parameters<typeof conflictCore>[0])) + '\n';
}

export function writeCore(dir = path.resolve(import.meta.dirname, '../public/data'), check = false): boolean {
  const text = coreText(dir), out = path.join(dir, CONFLICT_CORE);
  const was = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (check) return was === text;
  if (was !== text) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); console.log(`wrote ${CONFLICT_CORE}`); }
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  if (process.argv.includes('--check')) {
    if (!writeCore(undefined, true)) { console.error(`${CONFLICT_CORE} is not what the conflict files give: run "npm run build-conflict-core"`); process.exit(1); }
    console.log(`${CONFLICT_CORE} matches the conflict files`);
  } else writeCore();
}
