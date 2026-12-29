// What search engines and link previews read: the address the site answers at, the tags in the page head,
// robots.txt and sitemap.xml. One build step writes all of it from the site's address, so a new domain needs no edit here.
// The head tags are part of the first load, which has a ceiling (tests/e2e/smoke.spec.ts): keep them few and short.

import type { Plugin } from 'vite';
import { buildPages, pageFile, readAtlas, type Page } from './pages';

/** The site's own domain: used when the host names no other. */
export const DEFAULT_SITE = 'https://atlasofconflict.org';

/**
 * The site's public address, without a closing slash. `SITE_URL` wins when set. Otherwise the host's own production
 * domain: Vercel gives the shortest custom domain of the project, or its vercel.app name when there is none.
 */
export function siteUrl(env: Record<string, string | undefined>): string {
  const named = env.SITE_URL?.trim() || env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || DEFAULT_SITE;
  const full = /^https?:\/\//.test(named) ? named : `https://${named}`;
  return new URL(full).origin;
}

const TITLE = 'تشريح النزاع · Anatomy of Conflict';
const TEXT_AR = 'أطلس تفاعلي مجاني بالعربية والإنجليزية: ملفات النزاعات بأطرافها وخلفياتها وآخر تطوراتها، والأقاليم المتنازع عليها، والتركيب العرقي والديني، والموارد والتحالفات، على خريطة واحدة';

/** The head tags: the one address to index, the two languages, the link preview, and what the site is. */
export function headTags(site: string): string {
  const about = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'تشريح النزاع', alternateName: 'Anatomy of Conflict', url: `${site}/`, inLanguage: ['ar', 'en'] };
  return [
    `<link rel="canonical" href="${site}/">`,
    `<link rel="alternate" hreflang="ar" href="${site}/">`,
    `<link rel="alternate" hreflang="en" href="${site}/?lang=en">`,
    `<meta property="og:url" content="${site}/">`,
    `<meta property="og:title" content="${TITLE}">`,
    `<meta property="og:description" content="${TEXT_AR}">`,
    `<meta property="og:image" content="${site}/og.png">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${JSON.stringify(about)}</script>`,
  ].join('\n');
}

/**
 * The visitor counter (Vercel Web Analytics: no cookies, no personal data). The host serves the script itself, so the
 * tag is written only in a build on Vercel; it waits for the page (`defer`) and is no part of the atlas's own files.
 * It counts nothing until Analytics is enabled for the project in Vercel's dashboard.
 */
export const visitorCounter = (env: Record<string, string | undefined>): string =>
  env.VERCEL ? '\n<script defer src="/_vercel/insights/script.js"></script>' : '';

export const robotsTxt = (site: string): string => `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;

/** The sitemap: the atlas in its two languages, then every written page (scripts/pages.ts) with its other language. */
export function sitemapXml(site: string, day: string, pages: Page[] = []): string {
  const entry = (loc: string, lastmod: string, ar: string, en: string) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <xhtml:link rel="alternate" hreflang="ar" href="${ar}"/>\n    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>\n  </url>\n`;
  const page = (loc: string) => entry(loc, day, `${site}/`, `${site}/?lang=en`);
  const written = pages.map((p) => entry(`${site}${p.path}`, p.lastmod ?? day, `${site}${p.alt.ar}`, `${site}${p.alt.en}`)).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${page(`${site}/`)}${page(`${site}/?lang=en`)}${written}</urlset>\n`;
}

/** Adds the head tags to index.html and writes robots.txt, sitemap.xml and the written pages beside it. */
export function seo(env: Record<string, string | undefined> = process.env): Plugin {
  const site = siteUrl(env);
  return {
    name: 'atlas-seo',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('</title>', `</title>\n${headTags(site)}${visitorCounter(env)}`),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(site) });
      const pages = buildPages(site, readAtlas());
      for (const p of pages) this.emitFile({ type: 'asset', fileName: pageFile(p), source: p.html });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(site, new Date().toISOString().slice(0, 10), pages) });
    },
  };
}
