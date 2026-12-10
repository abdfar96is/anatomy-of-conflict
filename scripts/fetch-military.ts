// Fetches SIPRI's military expenditure by state from Our World in Data's grapher downloads (no key needed) and
// writes public/data/curated/military.json. Run `npm run fetch-military`; the weekly GitHub workflow
// (.github/workflows/update-indicators.yml) runs it and commits the result when the figures changed.
//
// Two series: spending in constant US dollars, and as a share of GDP. For every state the file keeps the latest
// year with a dollar figure (2021 or later), and the share of GDP of that same year where there is one. The world
// total is SIPRI's own, for the newest year. The source's wording (`source`, `note`) is kept from the file as it
// stands: it is written by hand.
//
// SIPRI publishes once a year, so most runs change nothing: the file is then left as it is, `retrieved` included.
// A fetch that fails, covers too few states or is off by orders of magnitude writes nothing.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MilitaryFile, MilSpend } from '../src/data/types';
import { formatJson } from './format-json';

const GRAPHER = 'https://ourworldindata.org/grapher/';
export const SERIES = {
  usd: { slug: 'military-spending-sipri', column: 'constant_usd' },
  gdp: { slug: 'military-spending-as-a-share-of-gdp-sipri', column: 'share_gdp' },
} as const;
/** The oldest year a state's latest figure may be. */
export const MIN_YEAR = 2021;
/** The fewest states the dollar series must cover, or the fetch is treated as broken. */
export const MIN_STATES = 120;
// Our World in Data gives Kosovo a code of its own; Natural Earth and the atlas call it KOS.
const ISO_ALIAS: Record<string, string> = { OWID_KOS: 'KOS' };

// ---- parsing (pure, tested)

export interface Row { entity: string; code: string; year: number; value: number }

/** One CSV line into fields: quoted fields may hold commas and doubled quotes. */
function fields(line: string): string[] {
  const out: string[] = [];
  let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') quoted = false; else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** A grapher CSV (entity, code, year, <column>, …) into rows; lines with no number in the column are left out. */
export function parseCsv(text: string, column: string): Row[] {
  const lines = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(/\r?\n/).filter((l) => l.trim());
  const head = fields(lines[0] ?? '');
  const at = (name: string) => head.indexOf(name);
  const [e, c, y, v] = [at('entity'), at('code'), at('year'), at(column)];
  if (e < 0 || c < 0 || y < 0 || v < 0) throw new Error(`unexpected columns: ${head.join(', ') || '(none)'}`);
  const rows: Row[] = [];
  for (const line of lines.slice(1)) {
    const f = fields(line), year = Number(f[y]), value = f[v] === '' || f[v] == null ? NaN : Number(f[v]);
    if (!Number.isInteger(year) || !Number.isFinite(value)) continue;
    const code = f[c] ?? '';
    rows.push({ entity: f[e] ?? '', code: ISO_ALIAS[code] ?? code, year, value });
  }
  return rows;
}

/** What the grapher's metadata says about a series: when it was last updated, its unit and how to cite it. */
export function parseMeta(json: unknown, column: string): { lastUpdated?: string; unit?: string; citation?: string } {
  const col = (json as { columns?: Record<string, { lastUpdated?: unknown; unit?: unknown; citationShort?: unknown }> } | null)?.columns?.[column];
  const str = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : undefined);
  const date = str(col?.lastUpdated);
  return { lastUpdated: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined, unit: str(col?.unit), citation: str(col?.citationShort) };
}

export interface Fetched { usd: Row[]; gdp: Row[]; lastUpdated?: string; unit?: string; citation?: string }

/**
 * Assembles the file from the two series. `keep` is the states the atlas maps. Throws when the dollar series covers
 * too few states, has no world total, or a well-known figure is off by orders of magnitude. With the figures and the
 * source's own details unchanged from `prev`, returns `prev` itself, so nothing is rewritten.
 */
export function assemble(f: Fetched, keep: Set<string>, retrieved: string, prev: MilitaryFile): { file: MilitaryFile; changed: boolean } {
  const latest = new Map<string, Row>();
  for (const r of f.usd) {
    if (!keep.has(r.code) || r.year < MIN_YEAR || r.value < 0) continue;
    const b = latest.get(r.code);
    if (!b || r.year > b.year) latest.set(r.code, r);
  }
  if (latest.size < MIN_STATES) throw new Error(`${latest.size} states with a figure since ${MIN_YEAR}, expected at least ${MIN_STATES}`);
  const share = new Map(f.gdp.map((r) => [`${r.code}|${r.year}`, r.value]));
  const values: Record<string, MilSpend> = {};
  for (const iso of [...latest.keys()].sort()) {
    const r = latest.get(iso)!, g = share.get(`${iso}|${r.year}`);
    values[iso] = { y: r.year, usd: Math.round(r.value), ...(g != null && g >= 0 && g <= 100 ? { gdp: Math.round(g * 100) / 100 } : {}) };
  }
  const w = f.usd.filter((r) => r.entity === 'World').sort((a, b) => b.year - a.year)[0];
  if (!w) throw new Error('no world total in the dollar series');
  const world = { y: w.year, usd: Math.round(w.value) };
  const usa = values.USA?.usd ?? 0, sum = Object.values(values).reduce((a, v) => a + v.usd, 0);
  const checks: [string, boolean][] = [
    ['United States between 300 billion and 3 trillion USD', usa > 3e11 && usa < 3e12],
    ['world total between 1 and 10 trillion USD', world.usd > 1e12 && world.usd < 1e13],
    ['no state above the world total', Object.values(values).every((v) => v.usd < world.usd)],
    ['the states add up to between half and 1.2 times the world total', sum > 0.5 * world.usd && sum < 1.2 * world.usd],
    ['the world total is for a year no state is newer than', Object.values(values).every((v) => v.y <= world.y)],
  ];
  for (const [what, ok] of checks) if (!ok) throw new Error(`sanity check failed: ${what}`);
  const file: MilitaryFile = {
    ...prev,
    citation: f.citation ?? prev.citation, unit: f.unit ?? prev.unit, lastUpdated: f.lastUpdated ?? prev.lastUpdated,
    world, values,
  };
  const same = JSON.stringify({ ...file, retrieved: '' }) === JSON.stringify({ ...prev, retrieved: '' });
  return same ? { file: prev, changed: false } : { file: { ...file, retrieved }, changed: true };
}

// ---- network

async function get(url: string, tries = 3): Promise<string> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000), headers: { 'user-agent': 'atlas data refresh' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      last = err;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
    }
  }
  throw new Error(`${url}: ${(last as Error)?.message ?? last}`);
}

const QUERY = '?v=1&csvType=full&useColumnShortNames=true';

async function main() {
  const dataDir = path.resolve(import.meta.dirname, '../public/data');
  const out = path.join(dataDir, 'curated/military.json');
  const prev = JSON.parse(fs.readFileSync(out, 'utf8')) as MilitaryFile;
  const geo = JSON.parse(fs.readFileSync(path.join(dataDir, 'geo/countries.json'), 'utf8')) as { features: { properties: { iso3: string } }[] };
  const keep = new Set(geo.features.map((x) => x.properties.iso3));

  const usd = parseCsv(await get(`${GRAPHER}${SERIES.usd.slug}.csv${QUERY}`), SERIES.usd.column);
  const gdp = parseCsv(await get(`${GRAPHER}${SERIES.gdp.slug}.csv${QUERY}`), SERIES.gdp.column);
  console.log(`  ${SERIES.usd.slug}: ${usd.length} rows; ${SERIES.gdp.slug}: ${gdp.length} rows`);
  let meta: ReturnType<typeof parseMeta> = {};
  try { // the series' own details; informative, so a failure here keeps those in the file
    meta = parseMeta(JSON.parse(await get(`${GRAPHER}${SERIES.usd.slug}.metadata.json${QUERY}`)), SERIES.usd.column);
  } catch (err) { console.log(`::warning title=Military spending metadata not refreshed::${(err as Error).message}`); }

  const { file, changed } = assemble({ usd, gdp, ...meta }, keep, new Date().toISOString().slice(0, 10), prev);
  console.log(`  ${Object.keys(file.values).length} states, world total for ${file.world.y}, source updated ${file.lastUpdated}`);
  if (!changed) { console.log('no change: the file is left as it is'); return; }
  fs.writeFileSync(out, formatJson(file));
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(`fetch-military failed: ${(err as Error).message}`); process.exit(1); });
}
