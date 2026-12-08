// Number, date and search-text formatting. Pure functions: the language is always an argument.

export type Lang = 'ar' | 'en';
export type Bi = { ar: string; en: string };
type Num = number | null | undefined;

// Western digits in both languages: the data is quantitative and reads more reliably that way.
const locale = (lang: Lang) => (lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB');
const missing = (n: Num): n is null | undefined => n == null || Number.isNaN(n);

export function fmtNum(n: Num, lang: Lang, digits = 0): string {
  if (missing(n)) return '—';
  return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
}

export function fmtPct(n: Num, lang: Lang, digits = 0): string {
  if (missing(n)) return '—';
  return lang === 'ar' ? `${fmtNum(n, lang, digits)}٪` : `${fmtNum(n, lang, digits)}%`;
}

/** 13 → "13.0": every decimal place written, for a column of figures. */
export function fmtFixed(n: number, lang: Lang, digits = 1): string {
  return new Intl.NumberFormat(locale(lang), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
}

/** 1.24 → "+1.2", -3 → "−3", 0 → "0": signed with a true minus, isolated left to right for an Arabic line. `fixed`
 *  writes every decimal place ("−3.0", "0.0"), for a column of figures. */
export function fmtSigned(n: number, lang: Lang, digits = 1, fixed = false): string {
  const v = Math.round(n * 10 ** digits) / 10 ** digits;
  const abs = fixed ? fmtFixed(Math.abs(v), lang, digits) : fmtNum(Math.abs(v), lang, digits);
  return v === 0 ? (fixed ? abs : fmtNum(0, lang)) : `\u2066${v > 0 ? '+' : '\u2212'}${abs}\u2069`;
}

/** [29, 34] → "29–34%", isolated left to right so that an Arabic line does not reverse it; a decimal under 10%, and
 *  where whole numbers would write both ends alike ([13.2, 13.4] → "13.2–13.4%", not "13–13%"). */
export function fmtPctRange(lo: number, hi: number, lang: Lang, digits = hi < 10 || Math.round(lo) === Math.round(hi) ? 1 : 0): string {
  return `\u2066${fmtNum(lo, lang, digits)}–${fmtPct(hi, lang, digits)}\u2069`;
}

/** 34268528 → "34.3 مليون" / "34.3 M" */
/** A large number as a figure and its word: [2.1, "bn"]; under 10,000 the figure alone. */
function compactParts(n: number, lang: Lang, digits = 1): [string, string] {
  const ar = lang === 'ar';
  const a = Math.abs(n);
  if (a >= 1e12) return [fmtNum(n / 1e12, lang, digits), ar ? 'تريليون' : 'tn'];
  if (a >= 1e9) return [fmtNum(n / 1e9, lang, digits), ar ? 'مليار' : 'bn'];
  if (a >= 1e6) return [fmtNum(n / 1e6, lang, digits), ar ? 'مليون' : 'M'];
  if (a >= 1e4) return [fmtNum(n / 1e3, lang, 0), ar ? 'ألف' : 'K'];
  return [fmtNum(n, lang), ''];
}

/** 34,268,528 → "34.3 M"; `digits` for the millions and up (a world total to 2: "2.02 bn"). */
export function fmtCompact(n: Num, lang: Lang, digits = 1): string {
  if (missing(n)) return '—';
  const [v, w] = compactParts(n, lang, digits);
  return w ? `${v} ${w}` : v;
}

/** 3,450,000 → "+3.5 M" / "+3.5 مليون": the sign and the figure isolated left to right, the word outside it, so that an
 *  Arabic line keeps the sign before the figure and the word after it. */
export function fmtSignedCompact(n: number, lang: Lang): string {
  if (!n) return fmtNum(0, lang);
  const [v, w] = compactParts(Math.abs(n), lang);
  const s = `\u2066${n > 0 ? '+' : '\u2212'}${v}\u2069`;
  return w ? `${s} ${w}` : s;
}

/** GDP stored in million USD → "$793 bn" / "793 مليار دولار" */
export function fmtGdp(mdUsd: Num, lang: Lang): string {
  if (missing(mdUsd)) return '—';
  return lang === 'ar' ? `${fmtCompact(mdUsd * 1e6, lang)} دولار` : `$${fmtCompact(mdUsd * 1e6, lang)}`;
}

const MONTHS: Record<Lang, string[]> = {
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** '2023-10-07' → '7 أكتوبر 2023'; '1912-10' → 'Oct 1912'; '1948' → '1948'. */
export function fmtDate(str: string | null | undefined, lang: Lang): string {
  if (!str) return '—';
  const [y = '', m, d] = String(str).split('-');
  const mm = m ? (MONTHS[lang][+m - 1] ?? '') : '';
  if (d) return `${+d} ${mm} ${y}`;
  if (m) return `${mm} ${y}`;
  return y;
}

/** Search normalisation: strips Arabic diacritics/tatweel, unifies alef/ya/ta marbuta/hamza seats, lowercases Latin. */
export function normalize(s: unknown): string {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064b-\u0670\u065f\u06d6-\u06ed]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[آأإا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ؤئ]/g, 'ء')
    .replace(/\s+/g, ' ')
    .trim();
}
