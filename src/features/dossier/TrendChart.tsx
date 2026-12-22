// The enlarged view of a state's trend line (population, GDP or GDP per person since 2000): one axis from zero, the
// years along the bottom, a year read by pointing at it or with the arrow keys, a second state to compare with on the
// same axis, and the same numbers as a table. Opened by the small line beside the figure in the state's summary.
import { useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { trendOf, type TrendKey, type TrendPoint, type Trends } from '../../data/trends';
import { Icon } from '../../ui/Icon';

// ---- which state's figure is enlarged ("SDN:pop"), shared by the small lines and the chart under the figures

let open: string | null = null;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const getTrendOpen = () => open;
export function setTrendOpen(v: string | null) { open = v; for (const l of listeners) l(); }
export const useTrendOpen = () => useSyncExternalStore(subscribe, getTrendOpen, getTrendOpen);

/** The small line as the button that opens and closes the enlarged chart of its figure. */
export function TrendButton({ id, k, label, children }: { id: string; k: string; label: string; children: ReactNode }) {
  const on = useTrendOpen() === id;
  return (
    <button type="button" className={`dz-spark${on ? ' is-on' : ''}`} data-k={'trend-' + k} data-act="trend-open" aria-expanded={on} aria-label={label} data-tip={label}
      onClick={() => setTrendOpen(on ? null : id)}>{children}</button>
  );
}

/** A round top for the axis: 1, 2, 2.5 or 5 times a power of ten, the first at or above the value. */
export function niceTop(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** The path of a series over the chart's years: a year without a value breaks the line. */
export function linePath(pts: TrendPoint[], X: (y: number) => number, Y: (v: number) => number): string {
  return pts.map((p, i) => `${i === 0 || p.y - pts[i - 1]!.y > 1 ? 'M' : 'L'}${X(p.y).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
}

export interface TrendChartProps {
  T: Trends; tkey: TrendKey; iso3: string; name: string; title: string;
  /** Every state that can be compared with: [iso3, name], in the order to list them. */
  others: [string, string][];
  say: (v: number) => string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  note?: string;
}

const W = 340, H = 168, PAD = { l: 8, r: 8, t: 14, b: 22 };

export function TrendChart({ T, tkey, iso3, name, title, others, say, t, note }: TrendChartProps) {
  const [vs, setVs] = useState('');
  const [at, setAt] = useState<number | null>(null);
  const mine = trendOf(T, tkey, iso3);
  if (!mine) return null;
  const other = vs ? trendOf(T, tkey, vs) : null;
  const vsName = others.find((o) => o[0] === vs)?.[1] ?? '';
  const years = T.years, y0 = years[0]!, y1 = years[years.length - 1]!;
  const top = niceTop(Math.max(...mine.map((p) => p.v), ...(other ?? []).map((p) => p.v)));
  const X = (y: number) => PAD.l + ((y - y0) / (y1 - y0 || 1)) * (W - PAD.l - PAD.r);
  const Y = (v: number) => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
  const year = at ?? mine[mine.length - 1]!.y;
  const val = (pts: TrendPoint[] | null) => pts?.find((p) => p.y === year)?.v;
  const a = val(mine), b = val(other);
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    setAt(Math.min(y1, Math.max(y0, Math.round(y0 + ((x - PAD.l) / (W - PAD.l - PAD.r)) * (y1 - y0)))));
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : e.key === 'Home' ? -1e4 : e.key === 'End' ? 1e4 : 0;
    if (!d) return;
    e.preventDefault();
    setAt(Math.min(y1, Math.max(y0, year + d)));
  };
  const mid = years[years.length >> 1]!;
  const none = '—';
  return (
    <div className="dz-trend" data-k="trend-chart" data-key={tkey}>
      <div className="dz-trend-h">
        <b>{title}</b>
        <button type="button" className="btn ghost icon" data-act="trend-close" aria-label={t('dz.tc.close')} data-tip={t('dz.tc.close')} onClick={() => setTrendOpen(null)}><Icon name="close" size={16} /></button>
      </div>
      <p className="dz-trend-read" data-k="trend-read" aria-live="polite">
        <span className="data">{year}</span>
        <span><i className="dz-trend-sw" />{name}: <b className="data">{a != null ? say(a) : none}</b></span>
        {other ? <span><i className="dz-trend-sw is-vs" />{vsName}: <b className="data">{b != null ? say(b) : none}</b></span> : null}
      </p>
      <svg className="dz-trend-svg" viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} aria-label={t('dz.tc.label', { title, a: y0, b: y1 })}
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={Y(top * f)} y2={Y(top * f)} stroke={f ? 'var(--chart-grid, var(--line-2))' : 'var(--chart-axis)'} strokeWidth="1" />
            {f ? <text x={PAD.l} y={Y(top * f) - 3} className="dz-trend-tick" textAnchor="start">{say(top * f)}</text> : null}
          </g>
        ))}
        {[y0, mid, y1].map((y) => <text key={y} x={X(y)} y={H - 6} className="dz-trend-tick" textAnchor={y === y0 ? 'start' : y === y1 ? 'end' : 'middle'}>{y}</text>)}
        <line x1={X(year)} x2={X(year)} y1={PAD.t} y2={H - PAD.b} stroke="var(--fg-3)" strokeWidth="1" strokeDasharray="2 3" />
        {other ? <path d={linePath(other, X, Y)} fill="none" stroke="var(--cat-1)" strokeWidth="2" strokeDasharray="5 3" strokeLinejoin="round" /> : null}
        <path d={linePath(mine, X, Y)} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {b != null ? <circle cx={X(year)} cy={Y(b)} r="4" fill="var(--cat-1)" stroke="var(--surface)" strokeWidth="2" /> : null}
        {a != null ? <circle cx={X(year)} cy={Y(a)} r="4" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" /> : null}
      </svg>
      <label className="dz-trend-vs">
        <span>{t('dz.tc.vs')}</span>
        <select value={vs} data-act="trend-vs" onChange={(e) => setVs(e.target.value)}>
          <option value="">{t('dz.tc.none')}</option>
          {others.filter((o) => o[0] !== iso3).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
      </label>
      {note ? <p className="dz-trend-note">{note}</p> : null}
      <details className="dz-trend-table">
        <summary>{t('dz.tc.table')}</summary>
        <table>
          <thead><tr><th scope="col">{t('dz.tc.year')}</th><th scope="col">{name}</th>{other ? <th scope="col">{vsName}</th> : null}</tr></thead>
          <tbody>
            {[...years].reverse().map((y) => {
              const m = mine.find((p) => p.y === y)?.v, o = other?.find((p) => p.y === y)?.v;
              return <tr key={y}><th scope="row" className="data">{y}</th><td className="data">{m != null ? say(m) : none}</td>{other ? <td className="data">{o != null ? say(o) : none}</td> : null}</tr>;
            })}
          </tbody>
        </table>
      </details>
    </div>
  );
}
