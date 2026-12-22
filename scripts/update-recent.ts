// Daily update of the conflicts' "recent developments" lists (أحدث التطوّرات), run by
// .github/workflows/update-recent.yml with no person reading the result before it is published (the owner's choice,
// 2026-12-21). See docs/daily-developments.md.
//
// 1. Reads the "Latest News" of each conflict's page on the Council on Foreign Relations Global Conflict Tracker
//    (CFR_PAGES below): dated items whose sentences each cite the outlet they come from, with a link.
// 2. Keeps the items newer than the conflict's newest entry and at most MAX_AGE_DAYS old; one entry per item (its
//    first sentence), at most MAX_NEW per conflict.
// 3. Has the Gemini API (Google; the owner's free key in the GEMINI_API_KEY secret) reword the sentence and put it
//    into Arabic. Without the key nothing is written.
// 4. Writes the entries that pass the gate's own rules (scripts/check-recent.ts) at the top of the list.
// The workflow then runs the gate, the data checks and the unit tests before it commits.
//
// Run: `npx tsx scripts/update-recent.ts` (needs GEMINI_API_KEY; `--dry` prints the items without translating).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { entryProblems, KEEP, MAX_AGE_DAYS, MAX_NEW, type Entry } from './check-recent';

/** The CFR tracker page read for each conflict. A page is given to one conflict only, so that two files never
 *  show the same item; conflicts with no page of their own are not updated. */
export const CFR_PAGES: Record<string, string> = {
  'sudan': 'power-struggle-sudan',
  'ethiopia': 'conflict-ethiopia',
  'sahel': 'violent-extremism-sahel',
  'drc-east': 'violence-democratic-republic-congo',
  'somalia': 'al-shabab-somalia',
  'south-sudan': 'civil-war-south-sudan',
  'israel-palestine': 'israeli-palestinian-conflict',
  'iran-us-israel': 'confrontation-between-united-states-and-iran',
  'syria-transition': 'conflict-syria',
  'lebanon-israel': 'political-instability-lebanon',
  'yemen': 'war-yemen',
  'iraq-kurdistan': 'political-instability-iraq',
  'turkey-kurdish': 'conflict-between-turkey-and-armed-kurdish-groups',
  'venezuela': 'instability-venezuela',
  'haiti': 'instability-haiti',
  'mexico-cartels': 'criminal-violence-mexico',
  'taiwan-strait': 'confrontation-over-taiwan',
  'south-china-sea': 'territorial-disputes-south-china-sea',
  'kashmir': 'conflict-between-india-and-pakistan',
  'afghanistan-pakistan': 'islamist-militancy-pakistan',
  'myanmar': 'rohingya-crisis-myanmar',
  'korean-peninsula': 'north-korea-crisis',
  'russia-ukraine': 'conflict-ukraine',
  'armenia-azerbaijan': 'nagorno-karabakh-conflict',
};
const CFR = 'https://www.cfr.org/global-conflict-tracker/conflict/';

export interface Item { date: string; headline: string; text: string; outlet: string; link: string }

const decode = (s: string) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;|\u00a0/g, ' ')
  .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

/** The items of a tracker page's "Latest News": each article's date, headline and first cited sentence. */
export function parseLatest(html: string): Item[] {
  const start = html.indexOf('data-section="latest-news"');
  if (start < 0) return [];
  const section = html.slice(start, start + 200_000);
  const out: Item[] = [];
  for (const art of section.split('<article').slice(1)) {
    const body = art.slice(0, art.indexOf('</article>') >>> 0);
    const headline = decode(/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(body)?.[1] ?? '');
    const date = /<time[^>]*dateTime="(\d{4}-\d{2}-\d{2})/i.exec(body)?.[1] ?? '';
    const li = /<li[^>]*>([\s\S]*?)<\/li>/.exec(body)?.[1] ?? /<p[^>]*>([\s\S]*?)<\/p>/.exec(body)?.[1] ?? '';
    const cite = /<a[^>]*href="(https:\/\/[^"]+)"[^>]*>\s*\(([^)<]+)\)\s*<\/a>/.exec(li);
    if (!headline || !date || !li || !cite) continue;
    const text = decode(li.replace(cite[0], '')).replace(/\s+([.,;])/g, '$1').replace(/[\s.]+$/, '') + '.';
    out.push({ date, headline, text, outlet: decode(cite[2] ?? ''), link: decode(cite[1] ?? '') });
  }
  return out;
}

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** The items a conflict should gain: newer than its newest entry, recent enough, not already there, newest first. */
export function pickNew(items: Item[], recent: Entry[], today: string): Item[] {
  const newest = recent.map((e) => e.date).sort().at(-1) ?? '';
  const seen = new Set(recent.map((e) => e.url).filter(Boolean));
  return items
    .filter((it) => it.date > newest.slice(0, 10) && it.date <= today && daysBetween(it.date, today) <= MAX_AGE_DAYS && !seen.has(it.link))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_NEW);
}

/** The digits of a text, in order: a reworded or translated sentence must keep every number of the original. */
export const digits = (s: string) => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((d) => d.replace(/,/g, '')).sort().join(' ');
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const westernDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/٬/g, ',').replace(/٫/g, '.');

/** Builds the entry from an item and its Arabic and English wording; the link is the outlet's page when its domain
 *  has a source class, else the CFR page. */
export function toEntry(it: Item, words: { ar: string; en: string }, page: string, domains: Record<string, string>): Entry {
  const host = hostOf(it.link);
  const known = Object.keys(domains).some((d) => host === d || host.endsWith(`.${d}`));
  return {
    date: it.date, ar: words.ar.trim(), en: words.en.trim(),
    source: `Council on Foreign Relations, citing ${it.outlet}`,
    url: known ? it.link : `${CFR}${page}`,
  };
}

/** Whether the wording keeps the facts' numbers (CFR writes most numbers in words; any digit must survive). */
export function sameNumbers(it: Item, words: { ar: string; en: string }): boolean {
  const want = digits(it.text);
  return digits(words.en) === want && digits(westernDigits(words.ar)) === want;
}

const PROMPT = `You write the "recent developments" list of a neutral, bilingual (Arabic and English) atlas of conflicts.
For each news item below, return one entry with:
- "en": the item's sentence reworded in plain, neutral English (one or two sentences, 40 to 400 characters). Keep every
  fact, name, number and the attribution ("X said", "according to Y") exactly; add nothing, judge nothing, drop no claim's
  attribution. Write numbers the same way the item does (digits stay digits, words stay words).
- "ar": the same in Modern Standard Arabic as Arab news media write it (Arabic names of places and groups as Al Jazeera
  Arabic writes them), with the same facts and attribution, numbers written with Western digits where the item has digits.
Return only JSON: {"entries":[{"i":<item number>,"en":"...","ar":"..."}]}.`;

interface Gemini { (items: Item[]): Promise<{ i: number; en: string; ar: string }[]> }

/** Models tried in turn: when one is overloaded (503), busy (429), slow or unreachable, the next is asked. */
const MODELS = [process.env.GEMINI_MODEL || 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash'];

export function gemini(key: string, models = [...new Set(MODELS)]): Gemini {
  return async (items) => {
    const text = items.map((it, i) => `${i}. (${it.date}) ${it.headline}: ${it.text}`).join('\n');
    const failures: string[] = [];
    // two rounds over the models, with a pause between rounds
    for (let attempt = 0; attempt < models.length * 2; attempt++) {
      const model = models[attempt % models.length] ?? models[0];
      if (attempt === models.length) await new Promise((r) => setTimeout(r, 30_000));
      let res: Response;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${PROMPT}\n\nItems:\n${text}` }] }],
            generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
          }),
          signal: AbortSignal.timeout(90_000),
        });
      } catch (err) {
        failures.push(`${model}: ${(err as Error).message}`);
        continue;
      }
      if (res.status === 429 || res.status >= 500 || res.status === 404) { failures.push(`${model}: ${res.status}`); continue; }
      if (!res.ok) throw new Error(`Gemini answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const body = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const out = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      let parsed: { entries?: { i: number; en: string; ar: string }[] };
      try { parsed = JSON.parse(out) as typeof parsed; } catch { failures.push(`${model}: not JSON`); continue; }
      return (parsed.entries ?? []).filter((e) => Number.isInteger(e.i) && typeof e.en === 'string' && typeof e.ar === 'string');
    }
    throw new Error(`no model answered (${failures.join(', ')})`);
  };
}

interface Conflict { id: string; recent?: Entry[] }

export async function run(root: string, { today, fetchPage, translate, log = console.log }: {
  today: string; fetchPage: (slug: string) => Promise<string>; translate: Gemini | null; log?: (s: string) => void;
}): Promise<{ added: number; asked: number; errors: string[] }> {
  const dir = path.join(root, 'public/data/curated/conflicts');
  const domains = (JSON.parse(fs.readFileSync(path.join(root, 'public/data/curated/source_classes.json'), 'utf8')) as { domains: Record<string, string> }).domains;
  let added = 0;
  let asked = 0;
  const errors: string[] = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const full = path.join(dir, file);
    const data = JSON.parse(fs.readFileSync(full, 'utf8')) as { conflicts: Conflict[] };
    let changed = false;
    for (const c of data.conflicts) {
      const page = CFR_PAGES[c.id];
      if (!page) continue;
      let items: Item[];
      try { items = parseLatest(await fetchPage(page)); } catch (err) { log(`${c.id}: page not read (${(err as Error).message})`); continue; }
      if (!items.length) { log(`${c.id}: no Latest News found on ${page}`); continue; }
      const fresh = pickNew(items, c.recent ?? [], today);
      if (!fresh.length) { log(`${c.id}: nothing new`); continue; }
      if (!translate) { for (const it of fresh) log(`${c.id}: would add ${it.date} ${it.text} (${it.outlet})`); continue; }
      let words: { i: number; en: string; ar: string }[];
      asked++;
      try { words = await translate(fresh); } catch (err) { errors.push((err as Error).message); log(`${c.id}: not translated (${(err as Error).message})`); continue; }
      const entries: Entry[] = [];
      fresh.forEach((it, i) => {
        const w = words.find((x) => x.i === i);
        if (!w) { log(`${c.id}: ${it.date} left out (no wording returned)`); return; }
        if (!sameNumbers(it, w)) { log(`${c.id}: ${it.date} left out (a number changed in the wording)`); return; }
        const e = toEntry(it, w, page, domains);
        const problems = entryProblems(e, today);
        if (problems.length) { log(`${c.id}: ${it.date} left out (${problems.join('; ')})`); return; }
        entries.push(e);
      });
      if (!entries.length) continue;
      const list = [...entries, ...(c.recent ?? [])];
      // drop the oldest only beyond KEEP entries, as the gate allows
      list.sort((a, b) => b.date.localeCompare(a.date));
      c.recent = list.length > KEEP ? list.slice(0, Math.max(KEEP, entries.length)) : list;
      for (const e of entries) log(`${c.id}: added ${e.date} ${e.en}`);
      added += entries.length;
      changed = true;
      await new Promise((r) => setTimeout(r, Number(process.env.GEMINI_PAUSE_MS ?? 6000))); // the free tier's per-minute limit
    }
    if (changed) fs.writeFileSync(full, JSON.stringify(data));
  }
  return { added, asked, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // a key pasted with quotes, spaces, line breaks or invisible characters (a copied "AQ." key can carry U+2060 on
  // each side) is still read
  const key = process.env.GEMINI_API_KEY?.replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\s"']/g, '');
  const dry = process.argv.includes('--dry');
  // `::error::` and `::notice::` lines show on the run's page in GitHub Actions, also to visitors who are not signed in
  if (!key && !dry) { console.log('::error::GEMINI_API_KEY is not set (or is empty): nothing written. Add it as a repository secret (docs/daily-developments.md).'); process.exit(1); }
  const root = path.resolve(import.meta.dirname, '..');
  // CFR answers 429 when its pages are read quickly one after another: a pause before each page, and a longer
  // wait and another try when it still answers 429
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const fetchPage = async (slug: string) => {
    for (let attempt = 0; ; attempt++) {
      await sleep(attempt ? 30_000 * attempt : 5_000);
      const res = await fetch(`${CFR}${slug}`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; atlas-daily-update)' } });
      if (res.status === 429 && attempt < 3) continue;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    }
  };
  const { added, asked, errors } = await run(root, { today: new Date().toISOString().slice(0, 10), fetchPage, translate: dry ? null : gemini(key ?? '') });
  const oneLine = (s: string) => s.replace(/\s+/g, ' ').slice(0, 400);
  if (errors.some((e) => e.includes('API_KEY_INVALID'))) console.log('::error::Google says the GEMINI_API_KEY secret is not a valid Gemini API key. Create one at https://aistudio.google.com/apikey and paste it as the secret, with nothing around it.');
  if (errors.length) console.log(`::warning::Gemini failed on ${errors.length} of ${asked} conflicts; first error: ${oneLine(errors[0] ?? '')}`);
  console.log(`${added ? '::notice::' : ''}${added} entr${added === 1 ? 'y' : 'ies'} added`);
  if (asked && errors.length === asked) { console.log('::error::Every call to Gemini failed: nothing written. See the warning above.'); process.exit(1); }
}
