// The daily "recent developments" update (scripts/update-recent.ts): reading the CFR tracker's Latest News, choosing
// the new items and writing the entries, without the network.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { CFR_PAGES, parseLatest, pickNew, run, sameNumbers, toEntry, type Item } from '../scripts/update-recent';
import type { Entry } from '../scripts/check-recent';

const article = (date: string, head: string, li: string, url: string, outlet: string) =>
  `<article class="x"><div><h3 class="h">${head}</h3><time dateTime="${date}T12:00:00Z" class="t">x</time></div>` +
  `<div><ul><li><span>${li} <a href="${url}" target="_blank">(${outlet})</a>.</span></li><li><span>Second sentence <a href="https://apnews.com/b">(AP)</a>.</span></li></ul></div></article>`;
const page = (...arts: string[]) => `<html><div data-section="other"><article>no</article></div><div data-section="latest-news"><h2>Latest News</h2>${arts.join('')}</div></html>`;
const PAGE = page(
  article('2026-12-20', 'Fighting Around Taiz', 'Government forces said they conducted fifty-five air strikes; Houthi shelling killed 1 person and injured 2&nbsp;others', 'https://www.aljazeera.com/news/a', 'Al Jazeera'),
  article('2026-12-18', 'Older', 'The UN warned of conditions for one million people trapped in Taiz', 'https://news.un.org/x', 'UN News'),
);

describe('the tracker page', () => {
  test('reads each article: date, headline, first sentence without its citation, outlet and link', () => {
    const items = parseLatest(PAGE);
    expect(items).toHaveLength(2);
    expect(items[0]).toEqual({
      date: '2026-12-20', headline: 'Fighting Around Taiz',
      text: 'Government forces said they conducted fifty-five air strikes; Houthi shelling killed 1 person and injured 2 others.',
      outlet: 'Al Jazeera', link: 'https://www.aljazeera.com/news/a',
    });
  });
  test('a page without the section gives nothing', () => expect(parseLatest('<html></html>')).toEqual([]));
  test('each page belongs to one conflict', () => expect(new Set(Object.values(CFR_PAGES)).size).toBe(Object.keys(CFR_PAGES).length));
});

describe('choosing and writing', () => {
  const items = parseLatest(PAGE);
  const have = (date: string, url?: string): Entry => ({ date, ar: 'خبر', en: 'News', source: 'CFR', ...(url ? { url } : {}) });
  test('only items newer than the newest entry, not older than two weeks, not already linked', () => {
    expect(pickNew(items, [have('2026-12-19')], '2026-12-21').map((i) => i.date)).toEqual(['2026-12-20']);
    expect(pickNew(items, [have('2026-12-01')], '2027-01-10')).toEqual([]);
    expect(pickNew(items, [have('2026-12-01', 'https://www.aljazeera.com/news/a')], '2026-12-21').map((i) => i.date)).toEqual(['2026-12-18']);
  });
  test('a wording must keep the numbers, in either digit set', () => {
    const it = items[0] as Item;
    expect(sameNumbers(it, { en: 'They said 1 died and 2 were hurt.', ar: 'قُتل 1 وأصيب 2.' })).toBe(true);
    expect(sameNumbers(it, { en: 'They said 1 died and 2 were hurt.', ar: 'قُتل ١ وأصيب ٢.' })).toBe(true);
    expect(sameNumbers(it, { en: 'They said 3 died.', ar: 'قُتل 1 وأصيب 2.' })).toBe(false);
  });
  test('the link is the outlet page when its domain is known, else the CFR page', () => {
    const w = { ar: 'ا', en: 'a' };
    expect(toEntry(items[0] as Item, w, 'war-yemen', { 'aljazeera.com': 'news' }).url).toBe('https://www.aljazeera.com/news/a');
    expect(toEntry(items[0] as Item, w, 'war-yemen', {}).url).toBe('https://www.cfr.org/global-conflict-tracker/conflict/war-yemen');
    expect(toEntry(items[0] as Item, w, 'war-yemen', {}).source).toBe('Council on Foreign Relations, citing Al Jazeera');
  });
});

test('a run writes the good entries at the top, keeps six, and leaves out a wording that lost a number', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'recent-'));
  fs.mkdirSync(path.join(root, 'public/data/curated/conflicts'), { recursive: true });
  const old = ['10', '09', '08', '07', '06', '05'].map((d) => ({ date: `2026-12-${d}`, ar: 'قديم', en: 'Old', source: 'CFR' }));
  fs.writeFileSync(path.join(root, 'public/data/curated/conflicts/m.json'), JSON.stringify({ region: 'm', conflicts: [{ id: 'yemen', recent: old }, { id: 'tibet', recent: [] }] }));
  fs.writeFileSync(path.join(root, 'public/data/curated/source_classes.json'), JSON.stringify({ classes: [], domains: { 'aljazeera.com': 'news' } }));
  process.env.GEMINI_PAUSE_MS = '0';
  const logs: string[] = [];
  const { added, asked, errors } = await run(root, {
    today: '2026-12-21', fetchPage: async () => PAGE, log: (s) => logs.push(s),
    translate: async (its) => its.map((_it, i) => i === 0
      ? { i, en: 'Government forces said they carried out fifty-five air strikes; Houthi shelling killed 1 person and injured 2 others.', ar: 'أعلنت القوات الحكومية تنفيذ خمس وخمسين غارة جوية، وقُتل 1 وأصيب 2 في قصف للحوثيين.' }
      : { i, en: 'The UN warned about 1 million people trapped in Taiz by the siege of the city.', ar: 'حذّرت الأمم المتحدة من أوضاع مليون شخص محاصرين في مدينة تعز.' }),
  });
  expect(added).toBe(1);
  expect([asked, errors]).toEqual([1, []]);
  expect(logs.some((l) => l.includes('a number changed'))).toBe(true);
  const out = JSON.parse(fs.readFileSync(path.join(root, 'public/data/curated/conflicts/m.json'), 'utf8')) as { conflicts: { recent: Entry[] }[] };
  const list = out.conflicts[0]!.recent;
  expect(list).toHaveLength(6);
  expect(list[0]).toMatchObject({ date: '2026-12-20', url: 'https://www.aljazeera.com/news/a', source: 'Council on Foreign Relations, citing Al Jazeera' });
  expect(list.at(-1)!.date).toBe('2026-12-06');
  expect(out.conflicts[1]!.recent).toEqual([]);
});
