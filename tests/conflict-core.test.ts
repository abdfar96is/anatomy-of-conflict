// The first load fetches the conflicts without their reading text (core/conflicts.json, scripts/build-conflict-core.ts);
// the text comes with the `graph` part. The copy must be what the conflict files give today, less the text only.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { coreText } from '../scripts/build-conflict-core';
import { attachPart, build } from '../src/data/build';
import { CONFLICT_CORE, CONFLICT_FILES, CONFLICT_TEXT, FILES, PARTS } from '../src/data/files';
import type { ConflictFile, RawData } from '../src/data/types';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = (f: string) => fs.readFileSync(path.join(DATA_DIR, f), 'utf8');
const core = JSON.parse(read(CONFLICT_CORE)) as Record<string, ConflictFile>;

describe('the first load\'s copy of the conflicts', () => {
  test('is what the conflict files give today (after editing one: npm run format-data or build-conflict-core)', () => {
    expect(coreText(DATA_DIR)).toBe(read(CONFLICT_CORE));
  });

  test.each(CONFLICT_FILES)('%s keeps every field but the reading text', (k) => {
    const whole = JSON.parse(read(FILES[k])) as ConflictFile;
    expect(core[k]!.conflicts.map((c) => c.id)).toEqual(whole.conflicts.map((c) => c.id));
    whole.conflicts.forEach((c, i) => {
      const kept = core[k]!.conflicts[i] as Record<string, unknown>;
      for (const [f, v] of Object.entries(c)) {
        if ((CONFLICT_TEXT as readonly string[]).includes(f)) expect(kept[f], `${c.id}.${f}`).toBeUndefined();
        else expect(kept[f], `${c.id}.${f}`).toEqual(v);
      }
    });
  });

  test('a model built from it gets the text, in place, with the graph', () => {
    const raw = readRaw() as unknown as Record<string, unknown>;
    const files = Object.fromEntries(PARTS.graph.map((k) => [k, raw[k]])) as Partial<RawData>;
    for (const k of PARTS.graph) delete raw[k];
    Object.assign(raw, core);
    const db = build(raw as unknown as RawData);
    expect(db.parts.has('graph')).toBe(false);
    const yemen = db.conflictById.get('yemen') as unknown as Record<string, unknown>;
    expect(yemen.status).toBeUndefined();
    attachPart(db, 'graph', files);
    expect(db.conflictById.get('yemen')).toBe(yemen);
    expect((yemen.status as { en: string }).en.length).toBeGreaterThan(0);
    expect((yemen.sources as string[]).length).toBeGreaterThan(0);
  });
});
