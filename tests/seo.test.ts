// What search engines read: the site's address, the head tags, robots.txt and the sitemap; and the language a link names.

import { afterEach, describe, expect, test } from 'vitest';
import { DEFAULT_SITE, headTags, robotsTxt, siteUrl, sitemapXml, visitorCounter } from '../scripts/seo';
import { loadPrefs } from '../src/app/prefs';

describe('the site address', () => {
  test('is the host\'s production domain, unless SITE_URL names another; without either, the atlas domain', () => {
    expect(siteUrl({})).toBe(DEFAULT_SITE);
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'example.org' })).toBe('https://example.org');
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'example.org', SITE_URL: 'https://www.example.com/' })).toBe('https://www.example.com');
    expect(siteUrl({ SITE_URL: '  ' })).toBe(DEFAULT_SITE);
  });
});

describe('what a search engine is given', () => {
  const site = 'https://example.org';
  test('the head names one address to index, both languages and the preview picture', () => {
    const head = headTags(site);
    expect(head).toContain('<link rel="canonical" href="https://example.org/">');
    expect(head).toContain('<link rel="alternate" hreflang="en" href="https://example.org/?lang=en">');
    expect(head).toContain('<meta property="og:image" content="https://example.org/og.png">');
    const about = JSON.parse(/<script type="application\/ld\+json">(.*)<\/script>/.exec(head)![1]!) as { url: string; '@type': string };
    expect(about).toMatchObject({ '@type': 'WebSite', url: 'https://example.org/' });
  });
  test('robots.txt lets every crawler in and points to the sitemap, which lists the two pages', () => {
    expect(robotsTxt(site)).toBe('User-agent: *\nAllow: /\n\nSitemap: https://example.org/sitemap.xml\n');
    const map = sitemapXml(site, '2026-12-20');
    expect(map.match(/<loc>[^<]+<\/loc>/g)).toEqual(['<loc>https://example.org/</loc>', '<loc>https://example.org/?lang=en</loc>']);
    expect(map).toContain('<lastmod>2026-12-20</lastmod>');
  });
});

describe('the visitor counter', () => {
  test('is the host\'s own script, written only in a build on Vercel, and it waits for the page', () => {
    expect(visitorCounter({})).toBe('');
    expect(visitorCounter({ VERCEL: '1' }).trim()).toBe('<script defer src="/_vercel/insights/script.js"></script>');
  });
});

describe('the language a link names', () => {
  afterEach(() => { history.replaceState(null, '', '/'); localStorage.clear(); });
  test('?lang=en opens the atlas in English, over the stored choice; any other value is ignored', () => {
    localStorage.setItem('atlas-v2-prefs', JSON.stringify({ lang: 'ar', theme: 'dark' }));
    history.replaceState(null, '', '/?lang=en');
    expect(loadPrefs()).toEqual({ lang: 'en', theme: 'dark' });
    history.replaceState(null, '', '/?lang=fr');
    expect(loadPrefs()).toEqual({ lang: 'ar', theme: 'dark' });
    localStorage.setItem('atlas-v2-prefs', 'not json');
    history.replaceState(null, '', '/?x=1&lang=en');
    expect(loadPrefs()).toEqual({ lang: 'en' });
  });
});
