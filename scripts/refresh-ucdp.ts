// Keeps the Armed conflicts over territory lens on UCDP's current version. Run monthly by
// .github/workflows/update-ucdp.yml, or by hand: `npx tsx scripts/refresh-ucdp.ts` (needs `unzip`, and about 3 GB of
// memory for the event file: NODE_OPTIONS=--max-old-space-size=4000).
//
// It reads UCDP's downloads page. When the Armed Conflict Dataset and the Georeferenced Event Dataset linked there
// carry a newer version than public/data/ucdp/territory.json, it downloads both, takes the citations the page asks for
// from each dataset's "Please cite" box, and runs scripts/build-ucdp.ts on them.
//
// It never guesses. Exit 0: nothing newer, or the files were rebuilt. Exit 3, with nothing written: the page no longer
// reads the way this script expects, the two datasets carry different versions, a download failed, or the new version
// has a territory name without an Arabic translation or a state the build does not know (build-ucdp.ts stops on
// both). A person then adds the translation to TERR_AR, or the state to ISO, and runs it again.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PAGE = 'https://ucdp.uu.se/downloads/';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const stop = (msg: string): never => { console.error('STOPPED, a person must look at this: ' + msg); process.exit(3); };
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').trim();

/** One dataset's entry on the page: its version badge, its CSV zip and the citations of its "Please cite" box. */
export function entry(html: string, id: string, zip: RegExp): { version: string; url: string; cite: string[] } | null {
  const from = html.indexOf(`class="dataset-heading" id="${id}"`);
  if (from < 0) return null;
  const next = html.indexOf('class="dataset-heading"', from + 30), body = html.slice(from, next < 0 ? undefined : next);
  const version = /class="ver-badge">\s*version\s+(\d+\.\d+)\s*</.exec(body)?.[1], url = zip.exec(body)?.[0];
  const box = /class="cite-box">([\s\S]*?)<\/div>/.exec(body)?.[1] ?? '';
  // the funding line is an acknowledgement, not a citation
  const cite = [...box.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1]!)).filter((x) => x.startsWith('•') && !/DEMSCORE/.test(x)).map((x) => x.replace(/^•\s*/, ''));
  return version && url && cite.length ? { version, url, cite } : null;
}

async function main() {
  const held = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/ucdp/territory.json'), 'utf8')) as { meta: { source: { version: string } } }).meta.source.version;
  const res = await fetch(PAGE, { headers: { 'User-Agent': 'atlas-data-refresh' } });
  if (!res.ok) stop(`UCDP's downloads page answered ${res.status}`);
  const html = await res.text();
  const acd = entry(html, 'armedconflict', /https:\/\/ucdp\.uu\.se\/downloads\/ucdpprio\/ucdp-prio-acd-\d+-csv\.zip/);
  const ged = entry(html, 'ged_global', /https:\/\/ucdp\.uu\.se\/downloads\/ged\/ged\d+-csv\.zip/);
  if (!acd || !ged) return stop('the page no longer shows the two datasets, their versions, CSV files and citations the way this script reads them');
  if (acd.version !== ged.version) return stop(`the two datasets carry different versions (${acd.version} and ${ged.version}): wait until both are out`);
  const force = process.argv.includes('--force');
  if (Number(acd.version) <= Number(held) && !force) { console.log(`UCDP version ${acd.version} is the one the atlas holds (${held}): nothing to do.`); return; }

  console.log(`UCDP ${acd.version} is published (the atlas holds ${held}): rebuilding.`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ucdp-'));
  const csv = async (url: string, name: string) => {
    const r = await fetch(url, { headers: { 'User-Agent': 'atlas-data-refresh' } });
    if (!r.ok) stop(`${url} answered ${r.status}`);
    const zip = path.join(dir, name + '.zip'), out = path.join(dir, name);
    fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
    fs.mkdirSync(out);
    execFileSync('unzip', ['-o', '-q', zip, '-d', out]);
    const files = fs.readdirSync(out).filter((f) => f.toLowerCase().endsWith('.csv'));
    if (files.length !== 1) stop(`${url} holds ${files.length} CSV files, expected one`);
    return path.join(out, files[0]!);
  };
  const acdCsv = await csv(acd.url, 'acd'), gedCsv = await csv(ged.url, 'ged');
  const cite = path.join(dir, 'citations.json');
  fs.writeFileSync(cite, JSON.stringify([...new Set([...acd.cite, ...ged.cite])]));
  // build-ucdp.ts stops with exit 3, before writing anything, on a territory or a state it does not know
  const run = spawnSync('npx', ['tsx', path.join(ROOT, 'scripts/build-ucdp.ts'), acdCsv, gedCsv, acd.version, cite], { stdio: 'inherit' });
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(run.status ?? 3);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
