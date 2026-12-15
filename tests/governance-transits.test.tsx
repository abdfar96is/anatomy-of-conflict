// Batch 2 of the World Monitor plan, fetched from the open sources directly: the World Bank's Worldwide Governance
// Indicators (CC BY-4.0) in the state's file, and IMF PortWatch's daily chokepoint transits (used with the IMF's
// permission) in the Chokepoints lens and the chokepoint's file. Both load on demand, never with the first load.
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import { WGI_DIMS, buildGovernance, getGovernance, setGovernance, wgiRank, type Governance, type RawWgi, type WgiMeta } from '../src/data/governance';
import { buildTransits, getTransits, setTransits, trChange, trStep, type RawTransits, type TrMeta, type Transits } from '../src/data/transits';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { tipFor } from '../src/features/map/engine/scene';
import '../src/i18n/core';
import '../src/features/transits/strings';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, wgi: RawWgi, wMeta: WgiMeta, G: Governance, tr: RawTransits, tMeta: TrMeta, T: Transits;
beforeAll(() => {
  db = build(readRaw());
  wgi = read<RawWgi>('governance/wgi.json'); wMeta = read<WgiMeta>('governance/meta.json'); G = buildGovernance(wgi, wMeta);
  tr = read<RawTransits>('chokepoints/transits.json'); tMeta = read<TrMeta>('chokepoints/meta.json'); T = buildTransits(tr, tMeta);
});
afterEach(() => { atlas.reset(); setGovernance(null); setTransits(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const t = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const files = () => Object.values(FILES).join(' ');

describe('governance indicators: the file', () => {
  test('six dimensions, each score inside its own range within 0 to 100, counts that match', () => {
    expect(wgi.dims).toEqual([...WGI_DIMS]);
    expect(Object.keys(wgi.v).length).toBe(wMeta.counts.economies);
    for (const dims of Object.values(wgi.v)) for (const [s, lo, hi, y] of Object.values(dims)) {
      expect(lo).toBeGreaterThanOrEqual(0); expect(hi).toBeLessThanOrEqual(100);
      expect(s).toBeGreaterThanOrEqual(lo); expect(s).toBeLessThanOrEqual(hi);
      expect(y).toBeLessThanOrEqual(wgi.year);
    }
    expect(wMeta.source.license).toBe('CC BY-4.0');
  });
  test('not part of the first load', () => { expect(files()).not.toContain('governance/'); expect(files()).not.toContain('chokepoints/transits'); });
  test('the rank counts the economies scoring higher, worked out over those with a score', () => {
    const r = wgiRank(G, 'JOR', 'PV')!, mine = G.byIso.get('JOR')!.scores.PV!.score;
    expect(r.above).toBe([...G.byIso.values()].filter((s) => (s.scores.PV?.score ?? -1) > mine).length);
    expect(r.of).toBe([...G.byIso.values()].filter((s) => s.scores.PV).length);
    expect(wgiRank(G, 'XXX', 'PV')).toBeNull();
  });
});

describe('governance indicators: the state\'s file', () => {
  test('asks before loading, then gives six scores with their range, the rank, the reading note and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? wMeta : wgi) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'JOR'); });
    withDb(<Dossier />);
    const btn = document.querySelector<HTMLElement>('[data-act="governance-load"]')!;
    expect(btn).not.toBeNull();
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('governance/'));
    act(() => { btn.click(); });
    await waitFor(() => expect(document.querySelector('[data-k="gv-PV"]')).not.toBeNull());
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).filter((f) => f.startsWith('governance')).sort()).toEqual(['governance/meta.json', 'governance/wgi.json']);
    expect(getGovernance()).not.toBeNull();
    const pv = G.byIso.get('JOR')!.scores.PV!;
    expect(document.querySelector('[data-k="gv-PV"]')!.textContent).toContain(fmtNum(pv.score, 'en', 0));
    expect(document.querySelector('[data-k="gv-PV"]')!.textContent).toContain(t('en', 'dz.gv.range', { lo: fmtNum(pv.lo, 'en', 0), hi: fmtNum(pv.hi, 'en', 0) }));
    expect(WGI_DIMS.every((d) => document.querySelector(`[data-k="gv-${d}"]`))).toBe(true);
    expect(document.body.textContent).toContain(t('en', 'dz.gv.read'));
    expect(document.body.textContent).toContain('CC BY-4.0');
  });
  test('a state the source does not score says so', () => {
    setGovernance(G);
    const iso = [...db.countries.keys()].find((x) => !G.byIso.has(x));
    if (!iso) return;
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', iso); });
    withDb(<Dossier />);
    expect(document.body.textContent).toContain(t('en', 'dz.gv.none'));
  });
});

describe('chokepoint transits: the file', () => {
  test('consecutive months from 2019, every chokepoint known, tankers within all ships, counts that match', () => {
    expect(tr.months[0]).toBe('2019-01');
    expect(tr.months.length).toBeGreaterThan(60);
    const ids = new Set(db.chokepoints.map((p) => p.id));
    for (const [id, x] of Object.entries(tr.chokepoints)) {
      expect(ids.has(id)).toBe(true);
      expect(x.week[1]).toBeLessThanOrEqual(x.week[0]); expect(x.base[1]).toBeLessThanOrEqual(x.base[0]);
      expect(x.m).toHaveLength(tr.months.length);
    }
    expect(Object.keys(tr.chokepoints).length).toBe(tMeta.counts.chokepoints);
    expect(tr.chokepoints['turkish-caspian']).toBeUndefined();
    expect(tMeta.source.credit).toBe('Sources: UN Global Platform; IMF PortWatch (portwatch.imf.org).');
  });
  test('the change is the week against the baseline; the steps cut at 15% and 50%', () => {
    const x = T.byId.get('suez')!;
    expect(trChange(x)).toBeCloseTo((x.week[0] - x.base[0]) / x.base[0]);
    expect(trChange(undefined)).toBeNull();
    expect([-0.6, -0.2, 0, 0.2, 0.6].map(trStep)).toEqual(['farBelow', 'below', 'same', 'above', 'farAbove']);
  });
});

describe('chokepoint transits: the lens and the chokepoint\'s file', () => {
  test('opening the lens fetches the transits; the card lists the chokepoints, the largest fall first', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? tMeta : tr) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...initialState(), lens: 'chokepoints', lang: 'ar' });
    withDb(<Legend />);
    const card = () => document.querySelector<HTMLElement>('#legend [data-k="ck-tr"]')!;
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(getTransits()).not.toBeNull();
    const rows = [...card().querySelectorAll<HTMLElement>('[data-choke]')].map((b) => b.dataset.choke!);
    expect(rows.length).toBe(Object.keys(tr.chokepoints).length);
    const ch = rows.map((id) => trChange(T.byId.get(id))!);
    expect(ch.every((v, i) => i === 0 || v >= ch[i - 1]!)).toBe(true);
    act(() => { card().querySelector<HTMLElement>(`[data-choke="${rows[0]}"]`)!.click(); });
    expect(atlas.get().selection).toEqual({ kind: 'choke', id: rows[0] });
  });
  test('the hover line adds the week\'s ships once loaded', () => {
    const S = { ...initialState(), lens: 'chokepoints' as const, lang: 'en' as const };
    expect(tipFor({ kind: 'choke', id: 'hormuz' }, db, S)).not.toContain('Ships crossing');
    setTransits(T);
    expect(tipFor({ kind: 'choke', id: 'hormuz' }, db, S)).toContain('Ships crossing: ' + fmtNum(T.byId.get('hormuz')!.week[0], 'en', 1));
  });
  test('the chokepoint\'s file gives the week, the baseline, the change, the tankers, the months and the credit', () => {
    setTransits(T);
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('choke', 'danish-straits'); });
    withDb(<Dossier />);
    const x = T.byId.get('danish-straits')!;
    expect(document.querySelector('[data-k="tr-week"]')!.textContent).toBe(fmtNum(x.week[0], 'en', 1));
    expect(document.querySelector('[data-k="tr-base"]')!.textContent).toBe(fmtNum(x.base[0], 'en', 1));
    expect(document.querySelectorAll('#dossier .histo rect, .histo rect').length).toBeGreaterThanOrEqual(tr.months.length);
    expect(document.body.textContent).toContain(t('en', 'dz.tr2.oresund'));
    expect(document.body.textContent).toContain(tMeta.source.credit);
  });
  test('the Middle Corridor says the source does not track it', () => {
    setTransits(T);
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('choke', 'turkish-caspian'); });
    withDb(<Dossier />);
    expect(document.body.textContent).toContain(t('en', 'dz.tr2.noneCaspian'));
  });
});
