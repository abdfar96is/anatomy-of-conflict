// A war's toll since it began (curated/tolls.json): the Gaza war since 7 October 2023 as the Ministry of Health in Gaza
// and the Israeli authorities report it, carried by UN OCHA. It shows in Palestine's file, the Gaza Strip's and the
// Israel–Palestine conflict's, with the atlas's own UCDP count beside it; and Palestine's empty "battle deaths" (the
// World Bank's series records Gaza under Israel) takes the atlas's count of UCDP's events for the same year.
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { TOLLS, tollsOf, type Toll } from '../src/data/tolls';
import type { DB } from '../src/data/types';
import { buildViolence, getViolence, setViolence, violFigure, type RawViolence, type Violence, type ViolMeta } from '../src/data/violence';
import { Dossier } from '../src/features/dossier';
import { ucdpSince } from '../src/features/dossier/kinds/toll';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { checkData } from '../scripts/check-data';
import { formatJson } from '../scripts/format-json';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, tolls: Toll[], M: Violence, gaza: Toll;
beforeAll(() => {
  db = build(readRaw(DATA_DIR, { live: true }));
  tolls = read<{ tolls: Toll[] }>('curated/tolls.json').tolls;
  M = buildViolence(read<RawViolence>('violence/violence.json'), read<ViolMeta>('violence/meta.json'));
  gaza = tolls.find((w) => w.id === 'gaza-war-2023')!;
});
afterEach(() => { atlas.reset(); setViolence(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const q = (k: string) => document.querySelector<HTMLElement>(`[data-k="${k}"]`);
const open = (kind: 'country' | 'disputed' | 'conflict', id: string, lang: 'ar' | 'en' = 'en') => {
  atlas.set({ ...initialState(), lang });
  act(() => { atlas.select(kind, id); });
  withDb(<Dossier />);
};

describe('the file: the Gaza war\'s toll', () => {
  test('the reported dead are far above 50,000, and above UCDP\'s count for the same years', () => {
    const killed = gaza.figures.find((g) => g.id === 'killed')!;
    expect(gaza.since).toBe('2023-10-07');
    expect(killed.value).toBeGreaterThan(50_000);
    const u = ucdpSince(M, gaza)!;
    expect(u.from).toBe(2023);
    expect(u.to).toBe(M.years[M.years.length - 1]);
    expect(u.deaths).toBe(M.years.reduce((n, y, j) => (y >= 2023 ? n + M.byIso.get('PSE')!.v.best[j]! : n), 0));
    expect(killed.value).toBeGreaterThan(u.deaths);
  });

  test('it names Palestine, the Gaza Strip and the Israel–Palestine conflict, and nothing else', () => {
    expect(TOLLS).toEqual(tolls); // the panel's script carries the curated file as it is
    expect(tollsOf('countries', 'PSE')).toEqual([gaza]);
    expect(tollsOf('disputed', 'gaza')).toEqual([gaza]);
    expect(tollsOf('conflicts', 'israel-palestine')).toEqual([gaza]);
    expect(tollsOf('countries', 'JOR')).toEqual([]);
  });
});

describe('the files that show it', () => {
  const fromDisk = () => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const f = String(url).replace(/^.*\/data\//, '');
    return { ok: true, status: 200, json: async () => read<unknown>(f) };
  }));

  test('Palestine\'s file shows the toll at once, fetches the UCDP figures by itself, and gives both with their source and date', async () => {
    fromDisk();
    open('country', 'PSE');
    expect(q('toll-killed')!.textContent).toBe(fmtNum(74808, 'en'));
    expect(q('toll-injured')!.textContent).toBe(fmtNum(176416, 'en'));
    expect(q('toll-israelis')!.textContent).toBe(translate('en', 'dz.tl.atLeast', { n: fmtNum(1200, 'en') }));
    const sec = document.querySelector('#dz-a-toll')!;
    expect(sec.querySelector('h3')!.textContent).toContain('Toll since 7 October 2023');
    expect(sec.textContent).toContain('Ministry of Health in Gaza');
    expect(sec.querySelector('a[href*="ochaopt.org"]')).not.toBeNull();
    await waitFor(() => expect(q('toll-ucdp')).not.toBeNull());
    expect(getViolence()).not.toBeNull();
    expect(q('toll-ucdp')!.textContent).toBe(fmtNum(ucdpSince(M, gaza)!.deaths, 'en'));
    expect(sec.textContent).toContain(translate('en', 'dz.tl.ucdpNote', { y: 2023 }));
  });

  test('Palestine\'s empty "battle deaths" takes the atlas\'s UCDP count for the series\' year once the figures are in', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))); // the figures have not arrived yet
    open('country', 'PSE', 'ar');
    const hum = () => document.querySelector('#dz-a-humanitarian')!;
    expect(db.countries.get('PSE')!.stats.battleDeaths).toBeUndefined();
    expect(hum().textContent).toContain(translate('ar', 'dz.hu.bdPse'));
    act(() => { setViolence(M); });
    const y = db.live!.indicators.battleDeaths.latestYear!;
    const f = violFigure(M, 'PSE', y)!;
    expect(f.sb).toBeGreaterThan(1000);
    await waitFor(() => expect(hum().textContent).toContain(translate('ar', 'dz.hu.bdOwn')));
    expect(hum().textContent).toContain(translate('ar', 'dz.hu.bdOwnSrc'));
    expect(hum().textContent).not.toContain(translate('ar', 'dz.hu.bdPse'));
  });

  test('Israel\'s file keeps the World Bank\'s figure and its warning, shows no toll and fetches nothing', () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error('no fetch expected')));
    vi.stubGlobal('fetch', fetchMock);
    open('country', 'ISR');
    expect(document.querySelector('#dz-a-toll')).toBeNull();
    expect(document.querySelector('#dz-a-humanitarian')!.textContent).toContain(translate('en', 'dz.hu.bdPse'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('the Gaza Strip\'s file and the conflict\'s file show it too', async () => {
    setViolence(M);
    open('disputed', db.disputed.find((d) => d.rec?.id === 'gaza')!.id, 'ar');
    await waitFor(() => expect(q('toll-killed')).not.toBeNull());
    expect(document.querySelector('#dz-a-toll h3')!.textContent).toContain('الحصيلة منذ 7 أكتوبر 2023');
    expect(q('toll-killed')!.textContent).toBe(fmtNum(74808, 'ar'));
    document.body.innerHTML = '';
    open('conflict', 'israel-palestine', 'ar');
    await waitFor(() => expect(q('toll-killed')).not.toBeNull());
    expect(q('toll-ucdp')).not.toBeNull();
  });
});

describe('check-data on the tolls', () => {
  let dir: string;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-tolls-'));
    fs.cpSync(DATA_DIR, dir, { recursive: true });
    const f = path.join(dir, 'curated/tolls.json');
    const file = JSON.parse(fs.readFileSync(f, 'utf8'));
    const w = file.tolls[0];
    w.countries = ['PSX']; w.disputed = ['gazza']; w.conflicts = ['no-such-war'];
    w.figures[0].asOf = '2023-10-01'; w.figures[1].asOf = '2999-01-01'; w.lastChecked = '2999-01-01';
    fs.writeFileSync(f, formatJson(file));
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('reports unknown states, areas and conflicts, and dates outside the war or in the future', () => {
    expect(checkData(dir).map((p) => `${p.file} › ${p.path} › ${p.message}`)).toEqual([
      'tolls.json › tolls[0].countries[0] › unknown country code',
      'tolls.json › tolls[0].disputed[0] › unknown disputed area',
      'tolls.json › tolls[0].conflicts[0] › unknown conflict',
      'tolls.json › tolls[0].figures[0].asOf › a figure cannot be dated before the war began',
      'tolls.json › tolls[0].figures[1].asOf › date is in the future',
      'tolls.json › tolls[0].lastChecked › date is in the future',
    ]);
  });
});
