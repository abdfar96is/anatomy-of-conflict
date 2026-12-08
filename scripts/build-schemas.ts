// Writes a JSON Schema (draft 2020-12) for every curated data file and for live/indicators.json into schemas/,
// generated from the zod shapes in scripts/schema.ts so the two cannot drift (a unit test compares them).
// The schemas describe shapes; links between records and the evidence rules are check-data's job.
// Run `npm run build-schemas` after changing scripts/schema.ts.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { conflictFile, liveFile, SCHEMAS } from './schema';

export const SCHEMA_DIR = path.resolve(import.meta.dirname, '../schemas');

/** file name in schemas/ → its JSON Schema text. */
export function buildSchemas(): Record<string, string> {
  const all: [string, string, z.ZodType][] = [
    ...Object.entries(SCHEMAS).map(([f, s]) => [f.replace(/\.json$/, ''), `public/data/curated/${f}`, s] as [string, string, z.ZodType]),
    ['conflicts', 'public/data/curated/conflicts/*.json', conflictFile],
    ['indicators', 'public/data/live/indicators.json', liveFile],
  ];
  const out: Record<string, string> = {};
  for (const [name, file, schema] of all.sort((a, b) => a[0].localeCompare(b[0]))) {
    const js = z.toJSONSchema(schema, { target: 'draft-2020-12', unrepresentable: 'any' }) as Record<string, unknown>;
    out[`${name}.schema.json`] = JSON.stringify({ $schema: js.$schema, title: file, ...js }, null, 2) + '\n';
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(SCHEMA_DIR, { recursive: true });
  const built = buildSchemas();
  for (const f of fs.readdirSync(SCHEMA_DIR)) if (!built[f]) fs.rmSync(path.join(SCHEMA_DIR, f));
  for (const [f, text] of Object.entries(built)) fs.writeFileSync(path.join(SCHEMA_DIR, f), text);
  console.log(`${Object.keys(built).length} schemas written to schemas/`);
}
