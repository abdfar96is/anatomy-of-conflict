// Figures in the data face, words in the UI face: Arabic set in the mono face reads cramped (and its letter spacing
// can break the joins), and a Latin word in it ("10th or unranked") looks like code.

const LETTER = /\p{L}/u;

/** Is the text a figure only (digits, signs, separators, a percent sign; no letters)? */
export const isFigure = (s: string) => !LETTER.test(s);

/** A figure, or text mixing figures and words: each whitespace-separated piece with no letters in the data face, the
 *  rest in the UI face ('34.3 مليون', '6 ديسمبر 2026'). A piece that joins digits and letters ('10th') stays text. */
export function Num({ v }: { v: string }) {
  if (isFigure(v)) return <span className="num">{v}</span>;
  return <>{v.split(/(\s+)/).map((p, i) => (p.trim() && isFigure(p) ? <span key={i} className="num">{p}</span> : p))}</>;
}
