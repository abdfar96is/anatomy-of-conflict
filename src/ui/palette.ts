// Theme-resolved data colours. HTML uses the CSS vars directly (var(--cat-3)); canvas needs hex, so it calls pal().
// pal() is cached and rebuilt when the theme changes. Categorical slots are fixed per entity (never by rank).

import * as d3 from 'd3';
import { EDGE_SLOT, RELIGION_COMMUNITIES, RELIGION_FAMILIES, RESOURCE_CLASSES, SEVERITY } from '../config';
import { useAtlas } from '../app/store';
import { cssVar } from './dom';

export interface Palette {
  dark: boolean;
  ocean: string; land: string; landHover: string; landMuted: string;
  border: string; coast: string; graticule: string;
  fg: string; fg2: string; fg3: string; halo: string;
  accent: string; accent2: string; sel: string; hatch: string;
  cat: string[];
  sev: Record<string, string>;
  family: Record<string, string>;
  tradition: Record<string, string>;
  edge: Record<string, string>;
  resClass: Record<string, string>;
  seq: (t: number) => string;
  /** Diverging: pole a at 0, the grey midpoint at 0.5, pole b at 1. */
  div: (t: number) => string;
  status: { good: string; warn: string; critical: string };
}

// The cache is keyed on the theme the page shows (data-theme + OS scheme), not on the store: Boot mirrors
// the store onto <html> after render, so a component that reads pal() in that render must not pin the old theme.
let cache: (Palette & { key: string }) | null = null;
const osDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
const pageThemeKey = () => `${document.documentElement.dataset.theme ?? 'system'}|${osDark()}`;

/** CSS var reference for a categorical slot (0 = neutral). */
export const catVar = (slot?: number) => (slot ? `var(--cat-${slot})` : 'var(--cat-0)');
export const sevVar = (id: string) => `var(--sev-${id})`;
export const edgeVar = (type: string) => catVar(EDGE_SLOT[type] ?? 0);
export const familyVar = (fid: string) => catVar(RELIGION_FAMILIES.find((f) => f.id === fid)?.slot ?? 0);
export const resClassVar = (cid: string) => catVar(RESOURCE_CLASSES.find((c) => c.id === cid)?.slot ?? 0);

/** Is the theme dark right now? (explicit choice or OS setting) */
export function isDark(): boolean {
  const theme = useAtlas.getState().theme;
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Resolved colours for canvas drawing. */
export function pal(): Palette {
  const key = pageThemeKey();
  if (cache?.key === key) return cache;
  const v = cssVar;
  const cat = Array.from({ length: 9 }, (_, i) => v(`--cat-${i}`));
  // the religion lens's own colours (--rel-*): the seven religions apart from each other, and the branches of Islam and
  // Christianity apart from each other on their own views; the first member (branch not given) takes its religion's colour.
  // Without the tokens (tests), the categorical slot and steps inside its hue.
  const family: Record<string, string> = {}, tradition: Record<string, string> = {};
  for (const f of RELIGION_FAMILIES) {
    family[f.id] = v(`--rel-${f.id}`) || cat[f.slot] || '';
    const base = d3.lab(family[f.id]!);
    f.members.forEach((m, i) => {
      const step = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 9;
      tradition[m] = (i > 0 && v(`--rel-${m.replace('_', '-')}`)) || d3.lab(base.l + step, base.a, base.b).formatHex();
    });
  }
  // a community takes the colour of the tradition it is drawn under
  for (const [c, parent] of Object.entries(RELIGION_COMMUNITIES)) tradition[c] = tradition[parent] ?? '';
  const shown = document.documentElement.dataset.theme;
  cache = {
    key,
    dark: shown === 'dark' || (shown !== 'light' && osDark()),
    ocean: v('--ocean'), land: v('--land'), landHover: v('--land-2'), landMuted: v('--land-muted'),
    border: v('--geo-border'), coast: v('--geo-coast'), graticule: v('--graticule'),
    fg: v('--fg'), fg2: v('--fg-2'), fg3: v('--fg-3'), halo: v('--label-halo'),
    accent: v('--accent'), accent2: v('--accent-2'), sel: v('--sel'), hatch: v('--hatch'),
    cat,
    sev: Object.fromEntries(SEVERITY.map((s) => [s.id, v(`--sev-${s.id}`)])),
    family,
    tradition,
    edge: Object.fromEntries(Object.entries(EDGE_SLOT).map(([k, s]) => [k, cat[s] ?? ''])),
    resClass: Object.fromEntries(RESOURCE_CLASSES.map((c) => [c.id, cat[c.slot] ?? ''])),
    seq: (t: number) => d3.interpolateLab(v('--seq-0'), v('--seq-1'))(Math.max(0, Math.min(1, t))),
    div: (t: number) => {
      const x = Math.max(0, Math.min(1, t));
      return x < 0.5 ? d3.interpolateLab(v('--div-a'), v('--div-mid'))(x * 2) : d3.interpolateLab(v('--div-mid'), v('--div-b'))(x * 2 - 1);
    },
    status: { good: v('--good'), warn: v('--warn'), critical: v('--critical') },
  };
  return cache;
}

/** Tradition colour as a CSS value usable in HTML (resolved hex, so it matches the map exactly). */
export const traditionColor = (tid: string) => pal().tradition[tid] || pal().cat[0] || '';
/** A religion's colour (its family's). */
export const familyColor = (id: string) => pal().family[id] || pal().cat[0] || '';
