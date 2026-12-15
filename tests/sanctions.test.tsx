// The Sanctions lists lens: counts of the listings on three official lists (OFAC SDN, the EU's consolidated list, the
// UK Sanctions List) linked to each state by nationality or address. Counts only, no names; the lists never added
// together; the UN Security Council's list not read (its terms forbid redistribution), its designations counted apart
// where the EU and UK lists mark them. Loaded on demand.
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { LENSES, lensKey } from '../src/config';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import { SAN_BREAKS, SAN_LISTS, buildSanctions, getSanctions, sanClass, sanFigure, sanRanked, setSanctions, type RawSanctions, type SanMeta, type Sanctions } from '../src/data/sanctions';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { BASE_ONLY } from '../src/features/map/overlays';
import { buildScene, sanFill, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import { LENS_ASK, RAIL_GROUPS } from '../src/features/shell/rail';
import '../src/i18n/core';
import '../src/features/sanctions/strings';
import { fmtDate, fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8')) as T;
let db: DB, raw: RawSanctions, meta: SanMeta, M: Sanctions;
beforeAll(() => {
  db = build(readRaw());
  raw = read<RawSanctions>('sanctions/sanctions.json');
  meta = read<SanMeta>('sanctions/meta.json');
  M = buildSanctions(raw, meta);
});
afterEach(() => { atlas.reset(); setSanctions(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}, list: 'ofac' | 'eu' | 'uk' = 'ofac') => {
  const s = initialState();
  return { ...s, lens: 'sanctions' as const, lang: 'en' as const, ...over, filters: { ...s.filters, sanList: list } };
};
const card = () => document.querySelector<HTMLElement>('#legend [data-k="sn-state"]')!;

describe('the file: counts per state, never names', () => {
  test('the three lists in order, each state a known code, kinds that add up, counts that match the meta', () => {
    expect(Object.keys(raw)).toEqual([...SAN_LISTS]);
    for (const l of SAN_LISTS) {
      const states = Object.entries(raw[l]), head = meta.lists[l];
      expect(states.length).toBe(head.states);
      expect(head.linked + head.noLink).toBe(head.total);
      for (const [iso, f] of states) {
        expect(db.countries.has(iso) || iso.length === 3, iso).toBe(true);
        expect(f.p + f.e + f.v).toBe(f.n);
        expect(f.r.length).toBeLessThanOrEqual(3);
        if (l === 'ofac') expect(f.un).toBeNull(); else expect(f.un!).toBeLessThanOrEqual(f.n);
      }
    }
  });

  test('the file holds no names: only codes, counts and programme labels', () => {
    const text = fs.readFileSync(path.join(DATA_DIR, 'sanctions/sanctions.json'), 'utf8');
    expect(text.length).toBeLessThan(80_000);
    for (const l of SAN_LISTS) for (const f of Object.values(raw[l])) expect(Object.keys(f).sort()).toEqual(['e', 'n', 'p', 'r', 'un', 'v']);
  });

  test('each list keeps its publisher\'s licence, the UN list is left out, the datasets are recorded, and nothing is in the first load', () => {
    expect(meta.sources.ofac.license).toMatch(/^Public domain/);
    expect(meta.sources.eu.license).toBe('CC BY 4.0');
    expect(meta.sources.uk.license).toBe('Open Government Licence v3.0');
    expect(meta.left.un).toMatch(/^https:\/\//);
    for (const id of ['ofac-sdn', 'eu-fsf', 'uk-sanctions-list']) expect(db.datasetById.get(id), id).toBeDefined();
    expect(Object.values(FILES).some((f) => f.includes('sanctions/'))).toBe(false);
  });

  test('the classes: under the first bound is class 0, each bound opens the next; a state with no listing has no figure', () => {
    expect(sanClass(1)).toBe(0);
    SAN_BREAKS.forEach((b, i) => { expect(sanClass(b - 1)).toBe(i); expect(sanClass(b)).toBe(i + 1); });
    expect(sanFigure(M, 'XXX', 'ofac')).toBeNull();
    const r = sanRanked(M, 'uk');
    r.forEach((x, i) => { if (i) expect(x.f.n).toBeLessThanOrEqual(r[i - 1]!.f.n); });
  });
});

describe('the lens in the atlas', () => {
  test('the last lens but the violence and food lenses, in Power and defense after the blocs, base only, no number key, a question, and the list shown credited on a saved image', () => {
    expect(LENSES.map((l) => l.id as string).slice(-7)).toEqual(['sanctions', 'violence', 'food', 'aid', 'peace', 'disasters', 'petro']);
    expect(lensKey('sanctions')).toBeUndefined();
    expect(BASE_ONLY).toContain('sanctions');
    const power = RAIL_GROUPS.find((g) => g.id === 'power')!.items.map((it) => it.id);
    expect(power.indexOf('sanctions')).toBe(power.indexOf('blocs') + 1);
    expect(LENS_ASK.sanctions.ar).toMatch(/؟$/);
    expect(sourcesFor(db, lens()).join(' ')).toMatch(/OFAC.*Public domain/);
    expect(sourcesFor(db, lens({}, 'eu')).join(' ')).toMatch(/European Commission.*CC BY 4\.0/);
    expect(sourcesFor(db, lens({}, 'uk')).join(' ')).toMatch(/FCDO.*Open Government Licence/);
    expect(sourcesFor(db, lens({}, 'uk')).join(' ')).not.toMatch(/OFAC/);
  });

  test('the link keeps the list shown', () => {
    const S = lens({}, 'eu');
    expect(hashToken(S, db)).toContain('sanList=eu');
    expect(parseHash(hashToken(S, db), db)!.patch!.filters!.sanList).toBe('eu');
  });
});

describe('the map', () => {
  test('before the data arrives nothing is drawn; then each state with a listing linked is filled by its class, per list', () => {
    expect(buildScene(db, lens(), pal()).fill.size).toBe(0);
    setSanctions(M);
    const P = pal();
    for (const l of SAN_LISTS) {
      const sc = buildScene(db, lens({}, l), P);
      const want = sanRanked(M, l).filter((x) => db.countries.has(x.iso3));
      expect(sc.fill.size, l).toBe(want.length);
      for (const { iso3, f } of want) expect(sc.fill.get(iso3)).toBe(sanFill(P, sanClass(f.n)));
    }
  });

  test('the timeline does not move it: the year filter changes nothing', () => {
    setSanctions(M);
    expect(buildScene(db, lens({ year: 1990, yearFilter: true }), pal()).fill.size).toBe(buildScene(db, lens(), pal()).fill.size);
  });

  test('pointing at a state gives its count on the list with the list\'s date, and its kinds', () => {
    setSanctions(M);
    const f = sanFigure(M, 'RUS', 'uk')!;
    const tip = tipFor({ kind: 'country', id: 'RUS' }, db, lens({}, 'uk'));
    expect(tip).toContain(tr('en', 'map.sn.tip.uk', { n: fmtNum(f.n, 'en'), d: fmtDate(meta.lists.uk.date, 'en') }));
    const none = [...db.countries.keys()].find((iso) => !raw.eu[iso])!;
    expect(tipFor({ kind: 'country', id: none }, db, lens({}, 'eu'))).toContain(tr('en', 'map.sn.tip0.eu', { d: fmtDate(meta.lists.eu.date, 'en') }));
  });
});

describe('the card and the state\'s file', () => {
  test('opening the lens fetches its two files once; the card (its own chunk) shows the scope first, the three lists, the UN note and the licence', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    atlas.set({ ...lens(), lang: 'ar' });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['sanctions/meta.json', 'sanctions/sanctions.json']);
    expect(getSanctions()).not.toBeNull();
    expect(card().querySelector('.lc-caveat')!.textContent).toBe(tr('ar', 'map.sn.scope'));
    expect([...card().querySelectorAll('[data-key="sanList"]')].map((b) => b.textContent)).toEqual(['الأمريكية (OFAC)', 'الأوروبية', 'البريطانية']);
    expect(card().textContent).toContain(tr('ar', 'map.sn.unLeft'));
    expect(card().querySelector('[data-k="sn-source"]')!.textContent).toMatch(/Public domain/);
    act(() => { (card().querySelector('[data-val="uk"]') as HTMLElement).click(); });
    expect(atlas.get().filters.sanList).toBe('uk');
    expect(card().querySelector('[data-k="sn-source"]')!.textContent).toContain('Open Government Licence v3.0');
  });

  test('a selected state shows its kinds, the UN designations among them and its largest programmes', async () => {
    setSanctions(M);
    atlas.set(lens({}, 'uk'));
    act(() => { atlas.select('country', 'RUS'); });
    withDb(<Legend />);
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    const f = sanFigure(M, 'RUS', 'uk')!;
    const box = card().querySelector('[data-k="sn-in"]')!;
    expect(box.textContent).toContain(tr('en', 'map.sn.in', { name: 'Russia', n: fmtNum(f.n, 'en'), p: fmtNum(f.p, 'en'), e: fmtNum(f.e, 'en'), v: fmtNum(f.v, 'en') }));
    expect(box.textContent).toContain(tr('en', 'map.sn.un', { n: fmtNum(f.un!, 'en') }));
    expect(card().querySelectorAll('[data-k="sn-regimes"] li').length).toBe(f.r.length);
  });

  test('the state\'s file asks before loading, then gives the three lists apart with their dates, and opens the lens', async () => {
    atlas.set({ ...initialState(), lang: 'en' });
    act(() => { atlas.select('country', 'IRN'); });
    withDb(<Dossier />);
    expect(document.querySelector('[data-act="sanctions-load"]')).not.toBeNull();
    act(() => { setSanctions(M); });
    await waitFor(() => expect(document.querySelector('[data-k="sn-ofac"]')).not.toBeNull());
    for (const l of SAN_LISTS) {
      const f = sanFigure(M, 'IRN', l)!;
      expect(document.querySelector(`[data-k="sn-${l}"]`)!.textContent).toBe(fmtNum(f.n, 'en'));
    }
    expect(document.body.textContent).toContain(tr('en', 'dz.sn.what'));
    act(() => { (document.querySelector('[data-act="sanctions-map"]') as HTMLElement).click(); });
    expect(atlas.get().lens).toBe('sanctions');
    expect(atlas.get().filters.sanList).toBe('ofac');
  });
});
