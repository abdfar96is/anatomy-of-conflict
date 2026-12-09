// Looks at UCDP's downloads page and compares the version of the Armed Conflict Dataset linked there with the one the
// atlas holds (public/data/ucdp/territory.json). Exit 0: the same. Exit 3: a newer version is published, or the page
// no longer links the dataset the way this script reads it; a person must look. It writes nothing.
// Used by .github/workflows/check-ucdp.yml; run by hand with `npx tsx scripts/check-ucdp-version.ts`.
import fs from 'node:fs';

const held = (JSON.parse(fs.readFileSync(new URL('../public/data/ucdp/territory.json', import.meta.url), 'utf8')) as { meta: { source: { version: string } } }).meta.source.version;
const res = await fetch('https://ucdp.uu.se/downloads/', { headers: { 'User-Agent': 'atlas-data-check' } });
if (!res.ok) { console.error(`STOPPED: UCDP's downloads page answered ${res.status}`); process.exit(3); }
const found = [...(await res.text()).matchAll(/ucdp-prio-acd-(\d{2})(\d)-csv\.zip/g)].map((m) => `${m[1]}.${m[2]}`);
if (!found.length) { console.error('STOPPED: no Armed Conflict Dataset link found on the page; check how it is linked now'); process.exit(3); }
const latest = found.sort((a, b) => Number(b) - Number(a))[0]!;
if (Number(latest) > Number(held)) {
  console.error(`STOPPED: UCDP has published version ${latest}; the atlas holds ${held}. Rebuild by hand: see the top of scripts/build-ucdp.ts.`);
  process.exit(3);
}
console.log(`UCDP version ${latest} is the one the atlas holds (${held}).`);
