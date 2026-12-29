// The written pages a search engine reads (scripts/pages.ts): an overview of the atlas, and a page per conflict and per
// state, in both languages, written from the atlas's own data files.

// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { PAGES, brief, buildPages, esc, pageFile, readAtlas } from '../scripts/pages';
import { sitemapXml } from '../scripts/seo';

const site = 'https://example.org';
const data = readAtlas();
const pages = buildPages(site, data);
const at = (path: string) => pages.find((p) => p.path === path)!;

describe('the written pages', () => {
  test('every subject named has a page in Arabic and in English, plus the overview', () => {
    const subjects = PAGES.conflicts.length + Object.keys(PAGES.countries).length;
    expect(pages).toHaveLength(2 * (subjects + 1));
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
    for (const id of PAGES.conflicts) expect(data.conflicts.some((c) => c.id === id), id).toBe(true);
    for (const iso of Object.keys(PAGES.countries)) expect(data.countries.some((c) => c.iso3 === iso), iso).toBe(true);
    expect(pageFile(at('/ar/conflict/sudan/'))).toBe('ar/conflict/sudan/index.html');
    expect(pageFile(at('/en/'))).toBe('en/index.html');
  });

  test('a page names its own address, its other language, a title and a description of its own', () => {
    const titles = new Set<string>();
    for (const p of pages) {
      expect(p.html).toContain(`<link rel="canonical" href="${site}${p.path}">`);
      expect(p.html).toContain(`<link rel="alternate" hreflang="ar" href="${site}${p.alt.ar}">`);
      expect(p.html).toContain(`<link rel="alternate" hreflang="en" href="${site}${p.alt.en}">`);
      expect(p.html).toContain(`<html lang="${p.lang}" dir="${p.lang === 'ar' ? 'rtl' : 'ltr'}">`);
      expect(p.html.match(/<h1>/g)).toHaveLength(1);
      const description = /<meta name="description" content="([^"]*)">/.exec(p.html)![1]!;
      expect(description.length, p.path).toBeGreaterThan(50);
      expect(description.length, p.path).toBeLessThanOrEqual(160);
      titles.add(/<title>([^<]*)<\/title>/.exec(p.html)![1]!);
      const ld = JSON.parse(/<script type="application\/ld\+json">(.*)<\/script>/.exec(p.html)![1]!) as { '@type': string; url?: string }[];
      expect(ld[0]).toMatchObject({ '@type': p.kind === 'hub' ? 'AboutPage' : 'Article', url: `${site}${p.path}` });
      expect(ld[1]!['@type']).toBe('BreadcrumbList');
    }
    expect(titles.size).toBe(pages.length);
  });

  test('a conflict page carries the file\'s own text and opens the file on the map', () => {
    const sudan = data.conflicts.find((c) => c.id === 'sudan')!;
    const ar = at('/ar/conflict/sudan/').html;
    expect(ar).toContain(`<h1>${esc(sudan.name.ar)}</h1>`);
    expect(ar).toContain(esc(sudan.status!.ar));
    expect(ar).toContain(esc(sudan.history!.ar));
    expect(ar).toContain(esc(sudan.recent![0]!.ar));
    expect(ar).toContain('href="/?lang=ar#conflict-sudan"');
    expect(ar).toContain('<a href="/ar/country/sudan/">السودان</a>');
    const en = at('/en/conflict/sudan/').html;
    expect(en).toContain(esc(sudan.status!.en));
    expect(en).toContain('href="/?lang=en#conflict-sudan"');
    expect(en).not.toContain(esc(sudan.status!.ar));
    // the Gaza toll is on the page of the conflict it belongs to
    expect(at('/ar/conflict/israel-palestine/').html).toContain(esc(data.tolls[0]!.figures[0]!.label.ar));
  });

  test('a state page lists its conflicts, links those that have a page, and opens the state on the map', () => {
    const ar = at('/ar/country/sudan/').html;
    expect(ar).toContain('<h1>السودان</h1>');
    expect(ar).toContain('href="/?lang=ar#country-SDN"');
    expect(ar).toContain('<a href="/ar/conflict/sudan/">');
    expect(ar).toContain('href="/?lang=ar#conflict-south-sudan"'); // no page of its own: its file on the map
    expect(ar).toContain(esc(data.intel.SDN!.system!.ar));
    expect(at('/en/country/iran/').html).toContain('<a href="/en/conflict/iran-us-israel/">');
  });

  test('the overview links every page of its language', () => {
    for (const lang of ['ar', 'en'] as const) {
      const hub = at(`/${lang}/`).html;
      for (const p of pages) if (p.lang === lang && p.kind !== 'hub') expect(hub, p.path).toContain(`href="${p.path}"`);
    }
  });

  test('text from the data is written as text, never as markup', () => {
    expect(esc('<b>"a" & b</b>')).toBe('&lt;b&gt;&quot;a&quot; &amp; b&lt;/b&gt;');
    const odd = { ...data, conflicts: data.conflicts.map((c) => (c.id === 'sudan' ? { ...c, name: { ar: '<script>x</script>', en: '</script><img>' } } : c)) };
    for (const p of buildPages(site, odd).filter((x) => x.id === 'sudan')) {
      expect(p.html).not.toContain('<script>x');
      expect(p.html).not.toContain('<img>');
      expect(p.html.match(/<\/script>/g)).toHaveLength(1);
    }
  });

  test('a description is cut at a word', () => {
    expect(brief('short')).toBe('short');
    const cut = brief(`${'word '.repeat(60)}`);
    expect(cut.length).toBeLessThanOrEqual(158);
    expect(cut.endsWith('word…')).toBe(true);
  });

  test('the sitemap lists the atlas and every page with its other language', () => {
    const map = sitemapXml(site, '2026-12-29', pages);
    expect(map.match(/<loc>/g)).toHaveLength(2 + pages.length);
    expect(map).toContain(`<loc>${site}/ar/conflict/sudan/</loc>`);
    expect(map).toContain(`<xhtml:link rel="alternate" hreflang="en" href="${site}/en/conflict/sudan/"/>`);
    for (const d of map.match(/<lastmod>[^<]+/g)!) expect(d).toMatch(/^<lastmod>\d{4}-\d\d-\d\d$/);
  });
});
