// The SIPRI Top 100 arms-producing and military services companies for ONE year (curated/arms.json, built by
// scripts/build-arms.py): each company's rank, state of headquarters, arms revenues and total revenues, as SIPRI
// publishes them. SIPRI's fair-use terms allow less than a tenth of a data set to be reproduced, so the other years
// of its workbook are not here and must not be added. Loaded on demand, never with the first load.
//
// A state's number of companies and the sum of their arms revenues are worked out here from those rows and are
// labelled so wherever they show. The source places a company by its headquarters only: it has no plants and no
// coordinates, so nothing is drawn as a point.

import type { Bi } from '../i18n/format';

export interface ArmsCompany {
  rank: number; name: string;
  /** The country as the source writes it ("Trans-European" for companies owned in more than one European state). */
  country: string;
  /** The atlas's state, where the source names one. */
  iso?: string;
  /** Arms revenues and total revenues, in millions of US dollars at current prices. */
  arms: number; total?: number;
  /** The source's footnote letters for the row (keys of `notes`). */
  notes?: string[];
}
export interface ArmsFile {
  datasetId: string; source: Bi; citation: string; url: string; fileUrl: string; termsUrl: string; unit: string;
  retrieved: string; sourceLine: string; year: number; note: Bi; multi: Bi;
  /** The source's footnotes by letter, translated, each with the source's own text (`src`) the translation was made from. */
  notes: Record<string, Bi & { src: string }>;
  /** Footnotes left out on purpose (they concern figures the file does not carry), with the source's text. */
  dropped?: Record<string, string>;
  companies: ArmsCompany[];
}
export interface ArmsState { iso: string; companies: ArmsCompany[]; arms: number }
export interface Arms {
  meta: Omit<ArmsFile, 'companies'>;
  companies: ArmsCompany[];
  /** The states with a company on the list, largest sum of arms revenues first (the sums are computed here). */
  states: ArmsState[];
  byState: Map<string, ArmsState>;
  /** The companies the source assigns to no single state. */
  multi: ArmsCompany[];
  /** The sum of the list's arms revenues (computed here). */
  total: number;
}

/** Build the model (pure; exported for tests). */
export function buildArms(file: ArmsFile): Arms {
  const { companies: rows, ...meta } = file;
  const companies = [...rows].sort((a, b) => a.rank - b.rank);
  const byState = new Map<string, ArmsState>();
  for (const c of companies) {
    if (!c.iso) continue;
    const s = byState.get(c.iso) ?? { iso: c.iso, companies: [], arms: 0 };
    s.companies.push(c); s.arms += c.arms; byState.set(c.iso, s);
  }
  const states = [...byState.values()].sort((a, b) => b.arms - a.arms);
  return { meta, companies, states, byState, multi: companies.filter((c) => !c.iso), total: companies.reduce((n, c) => n + c.arms, 0) };
}

/** Classes of a state's summed arms revenues: the lower bounds above the first, in millions of US dollars. */
export const ARMS_BREAKS = [5e3, 20e3, 50e3, 100e3] as const;
export const armsClass = (v: number) => ARMS_BREAKS.filter((b) => v >= b).length;
/** How many states fall in each class. */
export function armsCounts(A: Arms): number[] {
  const n = [...ARMS_BREAKS.map(() => 0), 0];
  for (const s of A.states) n[armsClass(s.arms)]!++;
  return n;
}

// ---- on-demand loading, shared by the map, the lens card and the country file

let state: Arms | null = null;
let loading: Promise<Arms> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getArms = () => state;
export const armsFailed = () => failed;
export function subscribeArms(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setArms(a: Arms | null) { state = a; loading = null; failed = false; notify(); }

export function loadArms(base = import.meta.env.BASE_URL + 'data/'): Promise<Arms> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    loading = fetch(base + 'curated/arms.json')
      .then((r) => { if (!r.ok) throw new Error(`arms: HTTP ${r.status}`); return r.json() as Promise<ArmsFile>; })
      .then((file) => { state = buildArms(file); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
