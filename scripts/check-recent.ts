// Gate for the daily "recent developments" update (docs/daily-developments.md). It compares the working tree with a
// base commit and passes only when the change is nothing but new dated entries in the conflicts' `recent` lists:
// the daily update is published with no person reading it (.github/workflows/update-recent.yml), so anything else in
// it is refused here.
// Run `npm run check-recent -- <base ref>` (default origin/main).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Entry { date: string; ar: string; en: string; source: string; url?: string }
interface Conflict { id: string; recent?: Entry[]; [k: string]: unknown }
interface ConflictFile { conflicts: Conflict[]; [k: string]: unknown }
type Classes = { domains?: Record<string, string>; [k: string]: unknown };

/** A list keeps at least this many entries: older ones may leave only from a longer list. */
export const KEEP = 6;
/** New entries per conflict in one run. */
export const MAX_NEW = 3;
/** A new entry's event is at most this many days old. */
export const MAX_AGE_DAYS = 14;

const CONFLICTS = /^public\/data\/curated\/conflicts\/[a-z-]+\.json$/;
const CLASSES = 'public/data/curated/source_classes.json';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ARABIC = /[\u0600-\u06FF]/;
/** Letters that are neither Arabic nor Latin, and in English, letters that are not Latin. */
const FOREIGN_IN_AR = /(?![\p{Script=Arabic}\p{Script=Latin}])\p{L}/u;
const FOREIGN_IN_EN = /(?!\p{Script=Latin})\p{L}/u;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const key = (e: Entry) => JSON.stringify([e.date, e.en]);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** What is wrong with one new entry (nothing: it may be published). */
export function entryProblems(e: Entry, today: string): string[] {
  const out: string[] = [];
  const extra = Object.keys(e).filter((k) => !['date', 'ar', 'en', 'source', 'url'].includes(k));
  if (extra.length) out.push(`unknown field ${extra.join(', ')}`);
  if (typeof e.date !== 'string' || !DAY.test(e.date) || Number.isNaN(Date.parse(e.date))) out.push('date is not a full YYYY-MM-DD day');
  else if (e.date > today) out.push('date is in the future');
  else if (daysBetween(e.date, today) > MAX_AGE_DAYS) out.push(`event is more than ${MAX_AGE_DAYS} days old`);
  for (const lang of ['ar', 'en'] as const) {
    const s = e[lang];
    if (typeof s !== 'string' || s.trim() !== s || s.length < 40 || s.length > 420) out.push(`${lang} must be one trimmed sentence or two (40 to 420 characters)`);
    else if (/https?:\/\/|[<>]/.test(s)) out.push(`${lang} holds a link or markup`);
  }
  if (typeof e.ar === 'string' && !ARABIC.test(e.ar)) out.push('ar is not Arabic');
  if (typeof e.en === 'string' && ARABIC.test(e.en)) out.push('en holds Arabic letters');
  // a word of another script slips into a model's wording at times (a Chinese 和 for «و» did, 2026-12-22)
  if (typeof e.ar === 'string' && FOREIGN_IN_AR.test(e.ar)) out.push('ar holds letters of another script');
  if (typeof e.en === 'string' && FOREIGN_IN_EN.test(e.en)) out.push('en holds letters of another script');
  if (typeof e.source !== 'string' || e.source.trim().length < 2 || e.source.length > 120) out.push('source must name the publisher');
  if (typeof e.url !== 'string' || !/^https:\/\/[^\s]+\.[^\s]+$/.test(e.url)) out.push('url must be the https link of the page the entry was read from');
  return out;
}

/** Problems in one conflict file's change: only `recent` may differ, by new entries and by old ones leaving a long list. */
export function fileProblems(file: string, before: ConflictFile, after: ConflictFile, today: string): string[] {
  const out: string[] = [];
  const strip = (f: ConflictFile) => ({ ...f, conflicts: f.conflicts.map(({ recent: _recent, ...rest }) => rest) });
  if (!same(strip(before), strip(after))) return [`${file}: something other than the recent lists changed`];
  after.conflicts.forEach((c, i) => {
    const at = `${file} › ${c.id}`;
    const was = before.conflicts[i]?.recent ?? [];
    const now = c.recent ?? [];
    if (same(was, now)) return;
    const wasKeys = new Map(was.map((e) => [key(e), e]));
    const nowKeys = new Set(now.map(key));
    if (nowKeys.size !== now.length) out.push(`${at}: the same entry twice`);
    const added = now.filter((e) => !wasKeys.has(key(e)));
    const kept = now.filter((e) => wasKeys.has(key(e)));
    const removed = was.filter((e) => !nowKeys.has(key(e)));
    for (const e of kept) if (!same(e, wasKeys.get(key(e)))) out.push(`${at}: an existing entry was edited (${e.date})`);
    if (added.length > MAX_NEW) out.push(`${at}: ${added.length} new entries, at most ${MAX_NEW} in one run`);
    for (const e of added) for (const p of entryProblems(e, today)) out.push(`${at} › ${String(e.date)}: ${p}`);
    if (removed.length) {
      if (now.length < KEEP) out.push(`${at}: entries removed from a list of fewer than ${KEEP}`);
      const oldestLeft = now.map((e) => e.date).sort()[0] ?? '';
      for (const e of removed) if (e.date > oldestLeft) out.push(`${at}: removed an entry (${e.date}) newer than one that stays`);
    }
  });
  return out;
}

/** source_classes.json may only gain domains. */
export function classProblems(before: Classes, after: Classes): string[] {
  const strip = (f: Classes) => ({ ...f, domains: null });
  if (!same(strip(before), strip(after))) return [`${CLASSES}: something other than the domain list changed`];
  const out: string[] = [];
  for (const [d, c] of Object.entries(before.domains ?? {})) if (after.domains?.[d] !== c) out.push(`${CLASSES}: the class of ${d} was changed or removed`);
  return out;
}

export function checkRecent(root: string, base: string, today = new Date().toISOString().slice(0, 10)): { problems: string[]; added: number } {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const changed = git('diff', '--name-status', base).split('\n').filter(Boolean).map((l) => l.split('\t') as [string, ...string[]]);
  const problems: string[] = [];
  let added = 0;
  for (const [status, ...names] of changed) {
    const file = names[names.length - 1] ?? '';
    if (status !== 'M' || !(CONFLICTS.test(file) || file === CLASSES)) { problems.push(`${file}: not a file the daily update may change (${status})`); continue; }
    const before = JSON.parse(git('show', `${base}:${file}`)) as ConflictFile;
    const after = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')) as ConflictFile;
    if (file === CLASSES) { problems.push(...classProblems(before as Classes, after as Classes)); continue; }
    if (!same(before.conflicts.map((c) => c.id), after.conflicts.map((c) => c.id))) { problems.push(`${file}: the list of conflicts changed`); continue; }
    problems.push(...fileProblems(file, before, after, today));
    after.conflicts.forEach((c, i) => {
      const was = new Set((before.conflicts[i]?.recent ?? []).map(key));
      added += (c.recent ?? []).filter((e) => !was.has(key(e))).length;
    });
  }
  return { problems, added };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const base = process.argv[2] ?? 'origin/main';
  const { problems, added } = checkRecent(path.resolve(import.meta.dirname, '..'), base);
  for (const p of problems) console.log(p);
  if (!problems.length && !added) console.log('No new entry.');
  console.log(problems.length ? `\n${problems.length} problem(s): this change is not a plain daily update` : `daily update: ${added} new entr${added === 1 ? 'y' : 'ies'}, nothing else changed`);
  process.exit(problems.length || !added ? 1 : 0);
}
