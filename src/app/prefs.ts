// Per-viewer preferences (best effort: the app works without storage). Same key as v2, so returning visitors keep theirs.

export type Prefs = { lang: 'ar' | 'en'; theme: 'system' | 'dark' | 'light'; projection: 'globe' | 'flat' };
const KEY = 'atlas-v2-prefs';

export function loadPrefs(): Partial<Prefs> {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, unknown>;
    const out: Partial<Prefs> = {};
    if (p.lang === 'ar' || p.lang === 'en') out.lang = p.lang;
    if (p.theme === 'system' || p.theme === 'dark' || p.theme === 'light') out.theme = p.theme;
    if (p.projection === 'globe' || p.projection === 'flat') out.projection = p.projection;
    const q = urlLang(); // a link that names the language wins over the stored choice
    if (q) out.lang = q;
    return out;
  } catch {
    const q = urlLang();
    return q ? { lang: q } : {}; // storage blocked or the value is not JSON: use the defaults
  }
}

/** `?lang=en` or `?lang=ar` in the address: the English page that search engines index is the first of these. */
function urlLang(): Prefs['lang'] | null {
  const q = /[?&]lang=(ar|en)\b/.exec(location.search);
  return q ? (q[1] as Prefs['lang']) : null;
}

const stored = (): Record<string, unknown> => {
  const p: unknown = JSON.parse(localStorage.getItem(KEY) || '{}');
  return p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, unknown>) : {};
};

export function savePrefs({ lang, theme, projection }: Prefs): void {
  try {
    let folded: unknown;
    try { folded = stored().folded; } catch { /* an unreadable value is replaced */ }
    localStorage.setItem(KEY, JSON.stringify({ lang, theme, projection, ...(Array.isArray(folded) ? { folded } : {}) }));
  } catch {
    // storage blocked (private window): the choice lasts this visit only
  }
}

/** The rail categories the reader folded (ids). Kept beside the other preferences, never in the share link. */
export function loadFolds(): string[] | null {
  try {
    const f = stored().folded;
    return Array.isArray(f) ? f.filter((x): x is string => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

export function saveFolds(folded: string[]): void {
  try {
    let rest: Record<string, unknown> = {};
    try { rest = stored(); } catch { /* an unreadable value is replaced */ }
    localStorage.setItem(KEY, JSON.stringify({ ...rest, folded }));
  } catch {
    // storage blocked: the folds last this visit only
  }
}
