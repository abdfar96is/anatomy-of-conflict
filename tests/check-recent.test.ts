// The gate of the daily "recent developments" update (scripts/check-recent.ts): what a change may and may not hold.
import { describe, expect, test } from 'vitest';
import { classProblems, entryProblems, fileProblems, KEEP, type Entry } from '../scripts/check-recent';

const TODAY = '2026-12-21';
const entry = (over: Partial<Entry> = {}): Entry => ({
  date: '2026-12-20',
  ar: 'أعلنت القوات الحكومية استعادة السيطرة على بلدة قرب الساحل بعد يومين من القتال.',
  en: 'Government forces said they retook a town near the coast after two days of fighting.',
  source: 'Al Jazeera', url: 'https://www.aljazeera.com/news/2026/12/20/x', ...over,
});
const old = (n: number): Entry => ({ date: `2026-11-${String(n).padStart(2, '0')}`, ar: `خبر قديم ${n}`, en: `Old item ${n}`, source: 'CFR' });
const file = (recent: Entry[], over: Record<string, unknown> = {}) => ({ region: 'x', conflicts: [{ id: 'yemen', status: { ar: 'ا', en: 'a' }, recent, ...over }] });

describe('a new entry', () => {
  test('a full entry passes', () => expect(entryProblems(entry(), TODAY)).toEqual([]));
  test('needs a full day, not in the future and not older than two weeks', () => {
    expect(entryProblems(entry({ date: '2026-12' }), TODAY)).toHaveLength(1);
    expect(entryProblems(entry({ date: '2026-12-22' }), TODAY)).toEqual(['date is in the future']);
    expect(entryProblems(entry({ date: '2026-12-01' }), TODAY)).toEqual(['event is more than 14 days old']);
  });
  test('needs both languages in their own script, a publisher and a link', () => {
    expect(entryProblems(entry({ ar: entry().en }), TODAY)).toEqual(['ar is not Arabic']);
    expect(entryProblems(entry({ en: entry().ar }), TODAY)).toEqual(['en holds Arabic letters', 'en holds letters of another script']);
    expect(entryProblems(entry({ ar: 'فرّ أكثر من أربعة عشر ألفاً إلى تشاد和 نيجيريا من جنوب شرق النيجر.' }), TODAY)).toEqual(['ar holds letters of another script']);
    expect(entryProblems(entry({ ar: 'أعربت مجموعة الدول السبع (G7) عن قلقها من الحشد العسكري على الحدود.' }), TODAY)).toEqual([]);
    expect(entryProblems(entry({ en: 'President Félix Tshisekedi’s family was named in the Belgian investigation.' }), TODAY)).toEqual([]);
    expect(entryProblems(entry({ en: 'Too short.' }), TODAY)).toHaveLength(1);
    expect(entryProblems(entry({ source: '' }), TODAY)).toHaveLength(1);
    expect(entryProblems(entry({ url: undefined }), TODAY)).toHaveLength(1);
    expect(entryProblems(entry({ url: 'http://example.org/a' }), TODAY)).toHaveLength(1);
    expect(entryProblems(entry({ en: `${entry().en} <b>https://x.org</b>` }), TODAY)).toHaveLength(1);
  });
});

describe('a conflict file', () => {
  test('new entries alone pass', () => expect(fileProblems('f', file([old(1)]), file([entry(), old(1)]), TODAY)).toEqual([]));
  test('any other change is refused', () => {
    expect(fileProblems('f', file([old(1)]), file([entry(), old(1)], { status: { ar: 'ب', en: 'b' } }), TODAY)).toEqual(['f: something other than the recent lists changed']);
  });
  test('an existing entry may not be edited, and at most three are added', () => {
    expect(fileProblems('f', file([old(1)]), file([{ ...old(1), source: 'Other' }]), TODAY)).toHaveLength(1);
    const four = [17, 18, 19, 20].map((d) => entry({ date: `2026-12-${d}`, en: `${entry().en} (${d})` }));
    expect(fileProblems('f', file([old(1)]), file([...four, old(1)]), TODAY)).toEqual(['f › yemen: 4 new entries, at most 3 in one run']);
  });
  test('the oldest entries may leave a long list only', () => {
    const six = [1, 2, 3, 4, 5, 6].map(old);
    expect(fileProblems('f', file(six), file([entry(), ...six.slice(1)]), TODAY)).toEqual([]);
    expect(fileProblems('f', file(six), file([entry(), ...six.slice(0, 5)]), TODAY)).toHaveLength(1); // the newest old one left
    expect(fileProblems('f', file(six.slice(0, 3)), file([entry(), old(2), old(3)]), TODAY)).toEqual([`f › yemen: entries removed from a list of fewer than ${KEEP}`]);
  });
});

test('source classes may only gain domains', () => {
  const before = { classes: [{ id: 'news' }], domains: { 'a.org': 'news' } };
  expect(classProblems(before, { ...before, domains: { 'a.org': 'news', 'b.org': 'news' } })).toEqual([]);
  expect(classProblems(before, { ...before, domains: { 'a.org': 'official' } })).toHaveLength(1);
  expect(classProblems(before, { classes: [], domains: before.domains })).toHaveLength(1);
});
