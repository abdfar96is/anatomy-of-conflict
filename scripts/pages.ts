// Plain written pages for search engines and for readers who arrive from a search: an overview of the atlas, and one
// page per conflict and per state named in PAGES, each in Arabic and in English. The atlas itself is one address whose
// files open only after a click on the map, so a search engine has nothing to show for "the conflict in Sudan"; these
// pages give each subject an address, a title and a text of its own, and a button that opens it on the map.
//
// Every word and figure comes from the atlas's own data files at build time (public/data), so the pages follow the data:
// a daily update of a conflict's developments is on its page with the next deploy. Nothing here is loaded by the atlas,
// so the pages add nothing to its first load. To add a page, add its id to PAGES.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIMENSIONS, LENSES, RELIGION_FAMILIES, SEVERITY } from '../src/config';
import { fmtCompact, fmtDate, fmtNum, fmtPct, type Bi, type Lang } from '../src/i18n/format';

/** The subjects that have a page: conflict ids (curated/conflicts), and states with the word their address uses. */
export const PAGES = {
  conflicts: ['sudan', 'israel-palestine', 'yemen', 'syria-transition', 'lebanon-israel', 'iran-us-israel', 'russia-ukraine', 'kashmir', 'drc-east', 'myanmar', 'afghanistan-pakistan', 'taiwan-strait'],
  countries: { SDN: 'sudan', YEM: 'yemen', SYR: 'syria', IRQ: 'iraq', IRN: 'iran', UKR: 'ukraine', LBN: 'lebanon', AFG: 'afghanistan' } as Record<string, string>,
};

// ---- the data the pages read
type BiList = { ar: string[]; en: string[] };
interface Conflict {
  id: string; name: Bi; countries: string[]; severity: string; started?: string; currentPhaseStarted?: string; dimensions?: string[];
  dimensionNote?: Bi; parties?: BiList; ethnoReligious?: Bi; history?: Bi; politicalCauses?: Bi; territorialClaims?: Bi; strategicInterests?: Bi;
  externalPowers?: { iso3: string; role?: Bi }[]; status?: Bi; statusAsOf?: string;
  recent?: { date: string; ar: string; en: string; source?: string; url?: string }[]; lastChecked?: string; sources?: string[]; religion?: { note?: Bi };
}
interface Country { iso3: string; name: string; nameAr: string }
interface Intel { system?: Bi; langs?: BiList; separatists?: Bi[]; disputes?: Bi[]; blocs?: string[]; lastChecked?: string; sources?: string[] }
interface Toll { name: Bi; countries: string[]; conflicts: string[]; figures: { value: number; atLeast?: boolean; label: Bi; by: Bi; asOf: string }[]; caveat?: Bi; sources?: string[] }
interface Area { id: string; ar: string; en: string; control?: string[]; parties?: string[]; conflictIds?: string[] }
interface Publisher { name?: string; publisher: string; url: string; site?: string }
export interface AtlasData {
  conflicts: Conflict[]; countries: Country[]; intel: Record<string, Intel>; tolls: Toll[]; areas: Area[];
  live: { retrieved: string; indicators: Record<string, { url: string; origin: Bi }>; values: Record<string, Record<string, [number, number]>> };
  military: { url: string; values: Record<string, { y: number; usd: number; gdp?: number }> };
  religions: { baseline: { year: number; sources: string[] }; countries: Record<string, { groups: Record<string, number>; note?: Bi }> };
  blocs: { id: string; ar: string; en: string }[];
  food: { states: Record<string, { a: string; p: { from: string; to: string; c: number }[] }>; source: Publisher };
  aid: { states: Record<string, { y: [number, number, number, number][] }>; source: Publisher };
}

/** Read the data files the pages are written from. */
export function readAtlas(dir = 'public/data'): AtlasData {
  const R = <T>(f: string): T => JSON.parse(readFileSync(join(dir, f), 'utf8')) as T;
  const regions = ['middle-east', 'africa', 'europe', 'asia', 'americas'];
  return {
    conflicts: regions.flatMap((r) => R<{ conflicts: Conflict[] }>(`curated/conflicts/${r}.json`).conflicts),
    countries: R<Country[]>('geo/country_index.json'),
    intel: R<{ countries: Record<string, Intel> }>('curated/country_intel.json').countries,
    tolls: R<{ tolls: Toll[] }>('curated/tolls.json').tolls,
    areas: R<{ areas: Area[] }>('curated/disputed.json').areas,
    live: R<AtlasData['live']>('live/indicators.json'),
    military: R<AtlasData['military']>('curated/military.json'),
    religions: R<AtlasData['religions']>('curated/religions.json'),
    blocs: R<{ blocs: AtlasData['blocs'] }>('blocs/memberships.json').blocs,
    food: { states: R<{ states: AtlasData['food']['states'] }>('food/food.json').states, source: R<{ source: Publisher }>('food/meta.json').source },
    aid: { states: R<{ states: AtlasData['aid']['states'] }>('aid/aid.json').states, source: R<{ source: Publisher }>('aid/meta.json').source },
  };
}

// ---- the words of the pages
const W = {
  ar: {
    site: 'تشريح النزاع', home: 'الأطلس', hub: 'عن الأطلس',
    conflictTitle: (n: string) => `${n}: الأطراف والخلفية وآخر التطورات`,
    countryTitle: (n: string) => `${n}: النزاعات والنزوح والأرقام الأساسية`,
    hubTitle: 'تشريح النزاع: أطلس تفاعلي للنزاعات والحدود والموارد في العالم',
    openMap: (n: string) => `افتح «${n}» على الخريطة`, openAtlas: 'افتح الأطلس التفاعلي', other: 'English',
    now: 'الوضع الراهن', asOf: (d: string) => `الوضع كما هو بتاريخ ${d}`, facts: 'في سطور', severity: 'التصنيف', started: 'بدأ', phase: 'المرحلة الحالية منذ',
    countries: 'الدول المعنية', parties: 'أطراف النزاع', dims: 'أبعاد النزاع', toll: 'الحصيلة', recent: 'أحدث التطوّرات', source: 'المصدر',
    history: 'الخلفية التاريخية', causes: 'الأسباب السياسية', claims: 'المطالب الإقليمية', interests: 'المصالح الاستراتيجية', ethno: 'البعد العرقي والديني',
    religion: 'الدين في هذا النزاع', externals: 'القوى الخارجية', human: 'الأثر الإنساني في دول النزاع', state: 'الدولة',
    refOrigin: 'لاجئون منها', refAsylum: 'لاجئون تستضيفهم', idps: 'نازحون داخلياً', battleDeaths: 'قتلى المعارك',
    humNote: 'أرقام الدولة كلها لا هذا النزاع وحده، لآخر سنة متاحة في كل سلسلة (السنة بين قوسين). «—» يعني لا قيمة منشورة.',
    areas: 'أقاليم متنازع عليها', refs: 'مراجع الملف', related: 'صفحات ذات صلة', checked: (d: string) => `آخر تحقّق من هذا الملف: ${d}.`,
    countryLead: (n: string) => `صفحة ${n} في أطلس «تشريح النزاع»: النزاعات التي تدور على أرضها أو تشارك فيها، وأرقام السكان والاقتصاد والنزوح والغذاء، وتركيبها الديني، ومصدر كل رقم.`,
    system: 'النظام السياسي', langs: 'اللغات', pop: 'السكان', gdp: 'الناتج المحلي الإجمالي', gdpPc: 'نصيب الفرد من الناتج', usd: 'دولار',
    milex: 'الإنفاق العسكري', ofGdp: 'من الناتج', blocs: 'التكتلات', itsConflicts: (n: string) => `نزاعات ${n} في الأطلس`, role: (n: string) => `دور ${n} في نزاعات أخرى`,
    humanC: 'النزوح والأثر الإنساني', food: 'في أزمة غذائية أو أسوأ (المرحلة الثالثة فما فوق)', foodSpan: (a: string, b: string) => `من ${a} إلى ${b}`,
    aid: (y: number) => `خطط الاستجابة الإنسانية ${y}`, aidLine: (req: string, pct: string) => `طلبت ${req} دولار، ومُوِّل منها ${pct}`,
    relMix: (y: number) => `التركيب الديني (${y})`, separatists: 'حركات انفصالية أو مسلحة', disputes: 'خلافات حدودية',
    numbers: 'مصادر الأرقام', numbersText: 'السكان والاقتصاد واللاجئون والنازحون وقتلى المعارك من بيانات البنك الدولي المفتوحة (عن الأمم المتحدة والمفوضية السامية لشؤون اللاجئين والأونروا ومركز رصد النزوح وبرنامج أوبسالا). الإنفاق العسكري من SIPRI عبر Our World in Data. التركيب الديني من Pew Research Center. الأمن الغذائي من التصنيف المرحلي المتكامل (IPC). تمويل الخطط الإنسانية من خدمة التتبع المالي لدى أوتشا (FTS).',
    licence: 'محتوى الأطلس الأصلي متاح بترخيص CC BY-NC-ND 4.0: مشاركة دون تعديل ولأغراض غير تجارية مع ذكر المصدر. البيانات الخارجية تبقى برخص مصادرها.',
    by: 'عبدالله بني فارس', sev: (s: string) => s, list: '، ', colon: ': ',
    hubLead: 'تشريح النزاع أطلس تفاعلي مجاني بالعربية والإنجليزية، يقرأ العالم من زاوية ما يقسمه وما يجمعه: النزاعات القائمة وأطرافها، والأقاليم المتنازع عليها، والتركيب العرقي والديني للدول، والموارد والممرات البحرية، وشبكة التحالفات، وأحداث القرن الماضي.',
    hubWhat: 'ما الذي تجده في الأطلس',
    hubWhatText: (c: number, a: number, r: number, l: number) => `خريطة واحدة للعالم تُقرأ من خلال ${l} عدسة، كل عدسة تلوّن الخريطة بموضوع واحد. في الأطلس ${c} ملف نزاع مكتوباً، من الحروب النشطة إلى النزاعات المجمّدة، ولكل ملف أطرافه وخلفيته التاريخية وأسبابه والقوى الخارجية فيه وآخر تطوراته. وفيه سجل لـ${a} إقليماً متنازعاً عليه، والتركيب الديني لـ${r} دولة، وملف لكل دولة يجمع أرقامها ونزاعاتها وعلاقاتها.`,
    hubHow: 'كيف تستخدمه',
    hubHowText: 'اختر عدسة من الشريط الجانبي، أو اضغط على أي دولة أو نزاع لفتح ملفه، أو ابحث عن أي اسم. يمكنك تحريك شريط السنوات لترى كيف تغيّرت الحدود والأرقام، ومقارنة دولتين، وعرض عدستين جنباً إلى جنب، وبدء جولة موجّهة تشرح موضوعاً خطوة بخطوة. يعمل الأطلس في المتصفح على الحاسوب والهاتف دون تسجيل.',
    hubData: 'من أين تأتي البيانات',
    hubDataText: 'كل رقم في الأطلس منسوب إلى مصدره، ومعه تاريخ آخر تحقّق. الأرقام من جهات تنشر بياناتها علناً، منها البنك الدولي، والمفوضية السامية للأمم المتحدة لشؤون اللاجئين، وبرنامج أوبسالا لبيانات النزاعات (UCDP)، ومكتب الأمم المتحدة لتنسيق الشؤون الإنسانية (أوتشا)، ومعهد ستوكهولم لأبحاث السلام (SIPRI)، وهيئة المسح الجيولوجي الأمريكية، وإدارة معلومات الطاقة الأمريكية، ومركز Pew للأبحاث، والحدود من Natural Earth. نصوص ملفات النزاعات كتبها الأطلس من مصادر مذكورة في كل ملف، وتُحدَّث «أحدث التطورات» يومياً. ما لم يُتحقّق منه بعد يحمل إشارة تقول ذلك.',
    hubLenses: 'عدسات الأطلس', hubConflicts: 'ملفات النزاعات', hubCountries: 'ملفات الدول',
    hubWho: 'من أعدّه', hubWhoText: 'أعدّ الأطلس عبدالله بني فارس.',
  },
  en: {
    site: 'Anatomy of Conflict', home: 'Atlas', hub: 'About the atlas',
    conflictTitle: (n: string) => `${n}: parties, background and latest developments`,
    countryTitle: (n: string) => `${n}: conflicts, displacement and key figures`,
    hubTitle: 'Anatomy of Conflict: an interactive atlas of the world\'s conflicts, borders and resources',
    openMap: (n: string) => `Open “${n}” on the map`, openAtlas: 'Open the interactive atlas', other: 'العربية',
    now: 'Current situation', asOf: (d: string) => `Status as of ${d}`, facts: 'At a glance', severity: 'Classification', started: 'Began', phase: 'Current phase since',
    countries: 'States involved', parties: 'Parties to the conflict', dims: 'Dimensions', toll: 'Toll', recent: 'Latest developments', source: 'Source',
    history: 'Historical background', causes: 'Political causes', claims: 'Territorial claims', interests: 'Strategic interests', ethno: 'Ethnic and religious dimension',
    religion: 'Religion in this conflict', externals: 'External powers', human: 'Humanitarian toll in the states involved', state: 'State',
    refOrigin: 'Refugees from', refAsylum: 'Refugees hosted', idps: 'Internally displaced', battleDeaths: 'Battle deaths',
    humNote: 'Whole-country figures, not this conflict alone, for each series\' latest year (in brackets). “—” means no published value.',
    areas: 'Disputed territories', refs: 'References', related: 'Related pages', checked: (d: string) => `This file was last checked on ${d}.`,
    countryLead: (n: string) => `${n} in the Anatomy of Conflict atlas: the conflicts on its soil or in which it takes part, its population, economy, displacement and food figures, its religious make-up, and the source of each figure.`,
    system: 'Political system', langs: 'Languages', pop: 'Population', gdp: 'GDP', gdpPc: 'GDP per capita', usd: 'US$',
    milex: 'Military spending', ofGdp: 'of GDP', blocs: 'Blocs', itsConflicts: (n: string) => `${n}'s conflicts in the atlas`, role: (n: string) => `${n}'s role in other conflicts`,
    humanC: 'Displacement and humanitarian toll', food: 'In food crisis or worse (IPC phase 3 and above)', foodSpan: (a: string, b: string) => `${a} to ${b}`,
    aid: (y: number) => `Humanitarian response plans, ${y}`, aidLine: (req: string, pct: string) => `asked for US$${req}, of which ${pct} was funded`,
    relMix: (y: number) => `Religious make-up (${y})`, separatists: 'Separatist or armed movements', disputes: 'Border disputes',
    numbers: 'Where the figures come from', numbersText: 'Population, economy, refugees, displaced people and battle deaths are from World Bank Open Data (after the UN, UNHCR, UNRWA, IDMC and UCDP). Military spending is from SIPRI through Our World in Data. Religious make-up is from Pew Research Center. Food insecurity is from the Integrated Food Security Phase Classification (IPC). Funding of humanitarian plans is from OCHA\'s Financial Tracking Service (FTS).',
    licence: 'The atlas\'s own content is under CC BY-NC-ND 4.0: share it unchanged, non-commercially, with credit. Third-party data keeps its sources\' licences.',
    by: 'Abdallah Bani Faris', sev: (s: string) => s, list: ', ', colon: ': ',
    hubLead: 'Anatomy of Conflict is a free interactive atlas in Arabic and English that reads the world through what divides and connects it: active conflicts and their parties, disputed territories, the ethnic and religious make-up of states, resources and sea lanes, the web of alliances, and the events of the past century.',
    hubWhat: 'What the atlas holds',
    hubWhatText: (c: number, a: number, r: number, l: number) => `One map of the world, read through ${l} lenses, each colouring the map by one subject. The atlas holds ${c} written conflict files, from active wars to frozen conflicts, each with its parties, historical background, causes, external powers and latest developments. It also keeps a record of ${a} disputed territories, the religious make-up of ${r} countries, and a file for every state that gathers its figures, conflicts and relations.`,
    hubHow: 'How to use it',
    hubHowText: 'Pick a lens on the side rail, click any state or conflict to open its file, or search any name. Move the year bar to see how borders and figures changed, compare two states, put two lenses side by side, or start a guided tour that explains a subject step by step. The atlas runs in the browser on a computer or a phone, with no sign-up.',
    hubData: 'Where the data comes from',
    hubDataText: 'Every figure in the atlas is attributed to its source, with the date it was last checked. The figures come from publishers of open data, among them the World Bank, UNHCR, the Uppsala Conflict Data Program (UCDP), the UN Office for the Coordination of Humanitarian Affairs (OCHA), the Stockholm International Peace Research Institute (SIPRI), the US Geological Survey, the US Energy Information Administration and Pew Research Center; borders are from Natural Earth. The conflict files are written by the atlas from the sources each file lists, and their latest developments are updated daily. What has not yet been verified is marked as such.',
    hubLenses: 'The lenses', hubConflicts: 'Conflict files', hubCountries: 'State files',
    hubWho: 'Who made it', hubWhoText: 'The atlas is made by Abdallah Bani Faris.',
  },
} as const;

// ---- small tools
export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LANGS: Lang[] = ['ar', 'en'];
const web = (u: string | undefined): u is string => !!u && /^https?:\/\//.test(u);
/** A text cut at a word to fit a search result's description. */
export function brief(s: string, max = 158): string {
  const one = s.replace(/\s+/g, ' ').trim();
  if (one.length <= max) return one;
  const cut = one.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 60)).replace(/[،,;:؛.]+$/, '')}…`;
}
/** A link's text: its site and the start of its path, "cfr.org/backgrounder/arab-league". */
const host = (u: string): string => {
  try {
    const { hostname, pathname } = new URL(u);
    const path = decodeURIComponent(pathname).replace(/\/$/, '');
    return hostname.replace(/^www\./, '') + (path.length > 48 ? `${path.slice(0, 47)}…` : path);
  } catch { return u; }
};
const mapLink = (lang: Lang, token = ''): string => `/?lang=${lang}${token ? `#${token}` : ''}`;

export type PageKind = 'hub' | 'conflict' | 'country';
export interface Page {
  kind: PageKind; id: string; lang: Lang;
  /** The address under the site, with slashes at both ends: "/ar/conflict/sudan/". */
  path: string;
  /** The same subject's address in the other language. */
  alt: Record<Lang, string>;
  title: string; lastmod?: string; html: string;
}
const pathOf = (lang: Lang, kind: PageKind, slug: string): string => (kind === 'hub' ? `/${lang}/` : `/${lang}/${kind}/${slug}/`);

const STYLE = `:root{color-scheme:light dark;--bg:#fbfbfa;--fg:#10202b;--fg2:#3f5160;--line:#d3dbe0;--card:#fff;--accent:#8a6516;--ink:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#0a131b;--fg:#e6edf1;--fg2:#9fb0bd;--line:#22333f;--card:#0f1a23;--accent:#d6aa52;--ink:#0a131b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.85 "IBM Plex Sans Arabic",system-ui,sans-serif}
header,main,footer{max-width:780px;margin:0 auto;padding:0 20px}header{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;padding-top:16px;font-size:14.5px}
header .brand{font:600 19px "Reem Kufi","IBM Plex Sans Arabic",sans-serif;color:var(--fg);text-decoration:none;margin-inline-end:auto}
a{color:var(--accent)}h1{font-size:30px;line-height:1.4;margin:26px 0 10px}h2{font-size:21px;margin:34px 0 8px;padding-top:14px;border-top:1px solid var(--line)}h3{font-size:17.5px;margin:20px 0 4px}
p{margin:8px 0}.lead{font-size:18.5px}.note,.when{color:var(--fg2);font-size:14.5px}
.go{display:inline-block;margin:14px 0;padding:9px 20px;border-radius:999px;background:var(--accent);color:var(--ink);font-weight:600;text-decoration:none}
dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 18px;margin:10px 0;padding:14px 18px;background:var(--card);border:1px solid var(--line);border-radius:10px}
dt{color:var(--fg2)}dd{margin:0}ul{padding-inline-start:22px;margin:8px 0}li{margin:6px 0}.cols{columns:2 240px}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15.5px}th,td{text-align:start;padding:7px 10px;border-bottom:1px solid var(--line);white-space:nowrap}th{color:var(--fg2);font-weight:500}td small{color:var(--fg2)}
.refs{font-size:14.5px;overflow-wrap:anywhere}footer{margin-top:44px;padding-top:16px;padding-bottom:36px;border-top:1px solid var(--line);color:var(--fg2);font-size:14px}`;

interface Shell { page: Omit<Page, 'html' | 'title'>; title: string; description: string; crumbs: [string, string][]; body: string; site: string }
/** The whole document: the head a search engine reads, the page's text, and the way back to the atlas. */
function shell({ page, title, description, crumbs, body, site }: Shell): string {
  const { lang } = page;
  const w = W[lang];
  const url = `${site}${page.path}`;
  const full = page.kind === 'hub' ? title : `${title} | ${w.site}`;
  const other: Lang = lang === 'ar' ? 'en' : 'ar';
  const ld = [
    {
      '@context': 'https://schema.org', '@type': page.kind === 'hub' ? 'AboutPage' : 'Article', headline: title, description, inLanguage: lang, url, mainEntityOfPage: url,
      ...(page.lastmod ? { dateModified: page.lastmod } : {}), image: `${site}/og.png`,
      author: { '@type': 'Person', name: w.by }, publisher: { '@type': 'Organization', name: w.site, url: `${site}/` },
      isPartOf: { '@type': 'WebSite', name: w.site, url: `${site}/` },
    },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${site}${href}` })) },
  ];
  return `<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${site}${page.alt[l]}">`).join('\n')}
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${site}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Reem+Kufi:wght@600&display=swap">
<style>${STYLE}</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header>
<a class="brand" href="${mapLink(lang)}">${esc(w.site)}</a>
<a href="${pathOf(lang, 'hub', '')}">${esc(w.hub)}</a>
<a href="${page.alt[other]}" lang="${other}" hreflang="${other}">${esc(w.other)}</a>
</header>
<main>
${body}
</main>
<footer>
<p>© 2026 ${esc(w.by)} · <a href="${mapLink(lang)}">${esc(w.site)}</a></p>
<p>${esc(w.licence)} <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/" rel="license">CC BY-NC-ND 4.0</a></p>
</footer>
</body>
</html>
`;
}

const sec = (title: string, text: string | undefined): string => (text ? `<h2>${esc(title)}</h2>\n<p>${esc(text)}</p>` : '');
const refs = (title: string, urls: (string | undefined)[]): string => {
  const list = [...new Set(urls.filter(web))];
  return list.length ? `<h2>${esc(title)}</h2>\n<ul class="refs cols">${list.map((u) => `<li><a href="${esc(u)}" rel="noopener">${esc(host(u))}</a></li>`).join('')}</ul>` : '';
};

/** Every page, in both languages, written from the data. `site` is the public address without a closing slash. */
export function buildPages(site: string, d: AtlasData, pick = PAGES): Page[] {
  const country = new Map(d.countries.map((c) => [c.iso3, c]));
  const conflict = new Map(d.conflicts.map((c) => [c.id, c]));
  const cName = (iso: string, lang: Lang): string => { const c = country.get(iso); return c ? (lang === 'ar' ? c.nameAr : c.name) : iso; };
  const conflicts = pick.conflicts.map((id) => conflict.get(id)).filter((c): c is Conflict => !!c);
  const states = Object.entries(pick.countries).filter(([iso]) => country.has(iso));
  const hasConflict = new Set(conflicts.map((c) => c.id));
  const slugOf = new Map(states);
  const sevName = (id: string, lang: Lang): string => SEVERITY.find((s) => s.id === id)?.[lang] ?? id;

  /** A state's name, linked to its page when it has one. */
  const stateLink = (iso: string, lang: Lang): string => {
    const slug = slugOf.get(iso);
    return slug ? `<a href="${pathOf(lang, 'country', slug)}">${esc(cName(iso, lang))}</a>` : esc(cName(iso, lang));
  };
  /** A conflict's name, linked to its page when it has one, else to its file on the map. */
  const conflictLink = (c: Conflict, lang: Lang): string => `<a href="${hasConflict.has(c.id) ? pathOf(lang, 'conflict', c.id) : mapLink(lang, `conflict-${c.id}`)}">${esc(c.name[lang])}</a>`;
  /** A live figure with its year: "9.1 M <small>(2025)</small>". */
  const live = (iso: string, key: string, lang: Lang, exact = false): string => {
    const v = d.live.values[iso]?.[key];
    return v ? `${exact ? fmtNum(v[0], lang) : fmtCompact(v[0], lang)} <small>(${v[1]})</small>` : '—';
  };
  const alt = (kind: PageKind, slug: string): Record<Lang, string> => ({ ar: pathOf('ar', kind, slug), en: pathOf('en', kind, slug) });
  const crumbs = (lang: Lang, last?: [string, string]): [string, string][] => [[W[lang].site, '/'], [W[lang].hub, pathOf(lang, 'hub', '')], ...(last ? [last] : [])];
  const newest = (...days: (string | undefined)[]): string | undefined => days.filter((x): x is string => !!x && /^\d{4}-\d\d-\d\d$/.test(x)).sort().pop();

  function conflictPage(c: Conflict, lang: Lang): Page {
    const w = W[lang];
    const name = c.name[lang];
    const page = { kind: 'conflict' as const, id: c.id, lang, path: pathOf(lang, 'conflict', c.id), alt: alt('conflict', c.id), lastmod: newest(c.statusAsOf, c.lastChecked, ...(c.recent ?? []).map((r) => r.date)) };
    const facts: [string, string][] = [
      [w.severity, esc(sevName(c.severity, lang))],
      ...(c.started ? [[w.started, esc(fmtDate(c.started, lang))] as [string, string]] : []),
      ...(c.currentPhaseStarted ? [[w.phase, esc(fmtDate(c.currentPhaseStarted, lang))] as [string, string]] : []),
      [w.countries, c.countries.map((iso) => stateLink(iso, lang)).join(w.list)],
      ...(c.parties?.[lang]?.length ? [[w.parties, esc(c.parties[lang].join(w.list))] as [string, string]] : []),
      ...(c.dimensions?.length ? [[w.dims, esc(c.dimensions.map((k) => (DIMENSIONS as Record<string, Bi>)[k]?.[lang] ?? k).join(w.list))] as [string, string]] : []),
    ];
    const tolls = d.tolls.filter((t) => t.conflicts.includes(c.id));
    const areas = d.areas.filter((a) => a.conflictIds?.includes(c.id));
    // related: another conflict with a page, where one's first-named state is among the other's states
    const others = d.conflicts.filter((o) => o.id !== c.id && hasConflict.has(o.id) && (o.countries.includes(c.countries[0]!) || c.countries.includes(o.countries[0]!)));
    const human = c.countries.filter((iso) => d.live.values[iso]);
    const body = [
      `<h1>${esc(name)}</h1>`,
      c.status ? `<p class="lead">${esc(c.status[lang])}</p>` : '',
      c.statusAsOf ? `<p class="when">${esc(w.asOf(fmtDate(c.statusAsOf, lang)))}</p>` : '',
      `<a class="go" href="${mapLink(lang, `conflict-${c.id}`)}">${esc(w.openMap(name))}</a>`,
      `<h2>${esc(w.facts)}</h2>\n<dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`,
      c.dimensionNote ? `<p>${esc(c.dimensionNote[lang])}</p>` : '',
      ...tolls.map((t) => `<h2>${esc(t.name[lang])}</h2>\n<dl>${t.figures.map((f) => `<dt>${esc(f.label[lang])}</dt><dd>${f.atLeast ? (lang === 'ar' ? 'أكثر من ' : 'over ') : ''}${fmtNum(f.value, lang)} <small>(${esc(f.by[lang])}${w.list}${esc(fmtDate(f.asOf, lang))})</small></dd>`).join('')}</dl>${t.caveat ? `\n<p class="note">${esc(t.caveat[lang])}</p>` : ''}`),
      c.recent?.length ? `<h2>${esc(w.recent)}</h2>\n<ul>${c.recent.map((r) => `<li><strong>${esc(fmtDate(r.date, lang))}${w.colon}</strong>${esc(r[lang])}${r.source ? ` <span class="note">(${web(r.url) ? `<a href="${esc(r.url)}" rel="noopener">${esc(r.source)}</a>` : esc(r.source)})</span>` : ''}</li>`).join('')}</ul>` : '',
      sec(w.history, c.history?.[lang]),
      sec(w.causes, c.politicalCauses?.[lang]),
      sec(w.claims, c.territorialClaims?.[lang]),
      sec(w.interests, c.strategicInterests?.[lang]),
      sec(w.ethno, c.ethnoReligious?.[lang]),
      sec(w.religion, c.religion?.note?.[lang]),
      c.externalPowers?.length ? `<h2>${esc(w.externals)}</h2>\n<ul>${c.externalPowers.map((e) => `<li><strong>${stateLink(e.iso3, lang)}</strong>${e.role ? `${w.colon}${esc(e.role[lang])}` : ''}</li>`).join('')}</ul>` : '',
      human.length ? `<h2>${esc(w.human)}</h2>\n<div class="scroll"><table><thead><tr>${[w.state, w.refOrigin, w.idps, w.battleDeaths].map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${human.map((iso) => `<tr><td>${stateLink(iso, lang)}</td><td>${live(iso, 'refOrigin', lang)}</td><td>${live(iso, 'idps', lang)}</td><td>${live(iso, 'battleDeaths', lang, true)}</td></tr>`).join('')}</tbody></table></div>\n<p class="note">${esc(w.humNote)}</p>` : '',
      areas.length ? `<h2>${esc(w.areas)}</h2>\n<ul class="cols">${areas.map((a) => `<li><a href="${mapLink(lang, `disputed-${a.id}`)}">${esc(a[lang])}</a></li>`).join('')}</ul>` : '',
      others.length ? `<h2>${esc(w.related)}</h2>\n<ul>${others.map((o) => `<li>${conflictLink(o, lang)}</li>`).join('')}</ul>` : '',
      refs(w.refs, [...(c.sources ?? []), ...tolls.flatMap((t) => t.sources ?? [])]),
      c.lastChecked ? `<p class="note">${esc(w.checked(fmtDate(c.lastChecked, lang)))}</p>` : '',
    ].filter(Boolean).join('\n');
    const title = w.conflictTitle(name);
    return { ...page, title, html: shell({ page, title, description: brief(c.status?.[lang] ?? c.history?.[lang] ?? name), crumbs: crumbs(lang, [name, page.path]), body, site }) };
  }

  function countryPage(iso: string, slug: string, lang: Lang): Page {
    const w = W[lang];
    const name = cName(iso, lang);
    const intel = d.intel[iso] ?? {};
    const own = d.conflicts.filter((c) => c.countries.includes(iso));
    const roles = d.conflicts.filter((c) => !c.countries.includes(iso) && c.externalPowers?.some((e) => e.iso3 === iso));
    const page = { kind: 'country' as const, id: iso, lang, path: pathOf(lang, 'country', slug), alt: alt('country', slug), lastmod: newest(intel.lastChecked, d.live.retrieved, ...own.map((c) => c.statusAsOf)) };
    const mil = d.military.values[iso];
    const blocs = (intel.blocs ?? []).map((id) => d.blocs.find((b) => b.id === id)?.[lang]).filter((b): b is string => !!b);
    const facts: [string, string][] = [
      ...(intel.system ? [[w.system, esc(intel.system[lang])] as [string, string]] : []),
      ...(intel.langs?.[lang]?.length ? [[w.langs, esc(intel.langs[lang].join(w.list))] as [string, string]] : []),
      [w.pop, live(iso, 'pop', lang)],
      [w.gdp, d.live.values[iso]?.gdp ? `${live(iso, 'gdp', lang)} ${esc(w.usd)}` : '—'],
      [w.gdpPc, d.live.values[iso]?.gdpPc ? `${live(iso, 'gdpPc', lang, true)} ${esc(w.usd)}` : '—'],
      ...(mil ? [[w.milex, `${fmtCompact(mil.usd, lang)} ${esc(w.usd)}${mil.gdp != null ? `${w.list}${fmtPct(mil.gdp, lang, 1)} ${esc(w.ofGdp)}` : ''} <small>(${mil.y})</small>`] as [string, string]] : []),
      ...(blocs.length ? [[w.blocs, esc(blocs.join(w.list))] as [string, string]] : []),
    ];
    const food = d.food.states[iso];
    const today = new Date().toISOString().slice(0, 10);
    const period = food?.p.find((p) => p.from <= today && today <= p.to) ?? food?.p.filter((p) => p.to < today).pop() ?? food?.p[0];
    const aid = d.aid.states[iso]?.y.at(-1);
    const tolls = d.tolls.filter((t) => t.countries.includes(iso));
    const humanRows: [string, string][] = [
      [w.refOrigin, live(iso, 'refOrigin', lang)], [w.refAsylum, live(iso, 'refAsylum', lang)], [w.idps, live(iso, 'idps', lang)], [w.battleDeaths, live(iso, 'battleDeaths', lang, true)],
      ...(period ? [[w.food, `${fmtCompact(period.c, lang)} <small>(${esc(w.foodSpan(fmtDate(period.from, lang), fmtDate(period.to, lang)))})</small>`] as [string, string]] : []),
      ...(aid && aid[1] > 0 ? [[w.aid(aid[0]), esc(w.aidLine(fmtCompact(aid[1], lang), fmtPct((aid[2] / aid[1]) * 100, lang)))] as [string, string]] : []),
      ...tolls.flatMap((t) => t.figures.map((f) => [f.label[lang], `${fmtNum(f.value, lang)} <small>(${esc(f.by[lang])}${w.list}${esc(fmtDate(f.asOf, lang))})</small>`] as [string, string])),
    ];
    const rel = d.religions.countries[iso];
    const families = rel ? RELIGION_FAMILIES.map((f) => [f[lang], f.members.reduce((s, m) => s + (rel.groups[m] ?? 0), 0)] as [string, number]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]) : [];
    const areas = d.areas.filter((a) => a.control?.includes(iso) || a.parties?.includes(iso));
    const list = (title: string, items: Bi[] | undefined): string => (items?.length ? `<h3>${esc(title)}</h3>\n<ul>${items.map((x) => `<li>${esc(x[lang])}</li>`).join('')}</ul>` : '');
    const body = [
      `<h1>${esc(name)}</h1>`,
      `<p class="lead">${esc(w.countryLead(name))}</p>`,
      `<a class="go" href="${mapLink(lang, `country-${iso}`)}">${esc(w.openMap(name))}</a>`,
      `<h2>${esc(w.facts)}</h2>\n<dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`,
      own.length ? `<h2>${esc(w.itsConflicts(name))}</h2>\n${own.map((c) => `<h3>${conflictLink(c, lang)} <span class="note">· ${esc(sevName(c.severity, lang))}</span></h3>\n${c.status ? `<p>${esc(c.status[lang])}</p>` : ''}${c.statusAsOf ? `\n<p class="when">${esc(w.asOf(fmtDate(c.statusAsOf, lang)))}</p>` : ''}`).join('\n')}` : '',
      roles.length ? `<h2>${esc(w.role(name))}</h2>\n<ul>${roles.map((c) => { const r = c.externalPowers!.find((e) => e.iso3 === iso)!.role; return `<li><strong>${conflictLink(c, lang)}</strong>${r ? `${w.colon}${esc(r[lang])}` : ''}</li>`; }).join('')}</ul>` : '',
      `<h2>${esc(w.humanC)}</h2>\n<dl>${humanRows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`,
      families.length ? `<h2>${esc(w.relMix(d.religions.baseline.year))}</h2>\n<dl>${families.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${fmtPct(v, lang, 1)}</dd>`).join('')}</dl>${rel?.note ? `\n<p>${esc(rel.note[lang])}</p>` : ''}` : '',
      intel.separatists?.length || intel.disputes?.length || areas.length ? `<h2>${esc(w.areas)}</h2>\n${list(w.separatists, intel.separatists)}\n${list(w.disputes, intel.disputes)}${areas.length ? `\n<ul class="cols">${areas.map((a) => `<li><a href="${mapLink(lang, `disputed-${a.id}`)}">${esc(a[lang])}</a></li>`).join('')}</ul>` : ''}` : '',
      `<h2>${esc(w.numbers)}</h2>\n<p class="note">${esc(w.numbersText)}</p>`,
      refs(w.refs, [...(intel.sources ?? []), d.live.indicators.pop?.url, d.military.url, ...d.religions.baseline.sources, d.food.source.site, d.aid.source.site]),
      intel.lastChecked ? `<p class="note">${esc(w.checked(fmtDate(intel.lastChecked, lang)))}</p>` : '',
    ].filter(Boolean).join('\n');
    const title = w.countryTitle(name);
    const about = own.length ? `${w.countryLead(name).split(/[:：]/)[0]}${w.colon}${own.map((c) => c.name[lang]).join(w.list)}. ${intel.system?.[lang] ?? ''}` : w.countryLead(name);
    return { ...page, title, html: shell({ page, title, description: brief(about), crumbs: crumbs(lang, [name, page.path]), body, site }) };
  }

  function hubPage(lang: Lang): Page {
    const w = W[lang];
    const page = { kind: 'hub' as const, id: 'hub', lang, path: pathOf(lang, 'hub', ''), alt: alt('hub', ''), lastmod: newest(...d.conflicts.map((c) => c.statusAsOf), d.live.retrieved) };
    const body = [
      `<h1>${esc(w.hubTitle)}</h1>`,
      `<p class="lead">${esc(w.hubLead)}</p>`,
      `<a class="go" href="${mapLink(lang)}">${esc(w.openAtlas)}</a>`,
      `<h2>${esc(w.hubWhat)}</h2>\n<p>${esc(w.hubWhatText(d.conflicts.length, d.areas.length, Object.keys(d.religions.countries).length, LENSES.length))}</p>`,
      `<h2>${esc(w.hubHow)}</h2>\n<p>${esc(w.hubHowText)}</p>`,
      `<h2>${esc(w.hubData)}</h2>\n<p>${esc(w.hubDataText)}</p>`,
      `<h2>${esc(w.hubConflicts)}</h2>\n<ul class="cols">${conflicts.map((c) => `<li>${conflictLink(c, lang)}</li>`).join('')}</ul>`,
      `<h2>${esc(w.hubCountries)}</h2>\n<ul class="cols">${states.map(([iso]) => `<li>${stateLink(iso, lang)}</li>`).join('')}</ul>`,
      `<h2>${esc(w.hubLenses)}</h2>\n<ul>${LENSES.map((l) => `<li><a href="${mapLink(lang, `lens-${l.id}`)}">${esc(l[lang])}</a>${w.colon}${esc(l.sub[lang])}</li>`).join('')}</ul>`,
      `<h2>${esc(w.hubWho)}</h2>\n<p>${esc(w.hubWhoText)} <a href="https://www.linkedin.com/in/abdallahbanifaris/" rel="author noopener">LinkedIn</a></p>`,
    ].join('\n');
    return { ...page, title: w.hubTitle, html: shell({ page, title: w.hubTitle, description: brief(w.hubLead), crumbs: crumbs(lang), body, site }) };
  }

  return LANGS.flatMap((lang) => [hubPage(lang), ...conflicts.map((c) => conflictPage(c, lang)), ...states.map(([iso, slug]) => countryPage(iso, slug, lang))]);
}

/** The file a page is written to: "/ar/conflict/sudan/" → "ar/conflict/sudan/index.html". */
export const pageFile = (p: Page): string => `${p.path.slice(1)}index.html`;
