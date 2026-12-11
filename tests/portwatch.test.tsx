// The ship traffic view of the Ports lens: the ports table of IMF PortWatch, used with the IMF's permission and loaded
// on demand. Every figure is the source's estimate from ship signals and is never called an official statistic; the
// link to a port of the World Port Index always names its basis (the same UN/LOCODE, or the nearest by position).
import { act, render, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { KINDS } from '../src/config';
import { atlas, initialState } from '../src/app/store';
import { hashToken, parseHash } from '../src/app/hash';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { FILES } from '../src/data/files';
import { buildPorts, setPorts, type PortMeta, type Ports, type RawPorts } from '../src/data/ports';
import { PW_INDUSTRY_LABEL, PW_SHIPS, PW_SHIP_LABEL, buildTraffic, getTraffic, pwClass, setTraffic, visibleTraffic, type PwMeta, type RawTraffic, type Traffic } from '../src/data/portwatch';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { Legend } from '../src/features/map/Legend';
import { TRAFFIC_R, buildScene, shipColor, tipFor } from '../src/features/map/engine/scene';
import { sourcesFor } from '../src/features/map/saveImage';
import '../src/i18n/core';
import { fmtNum } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { esc } from '../src/ui/dom';
import { pal } from '../src/ui/palette';
import { DATA_DIR, readRaw } from './helpers/readRaw';

let db: DB, raw: RawTraffic, meta: PwMeta, T: Traffic, W: Ports;
beforeAll(() => {
  db = build(readRaw());
  raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ports/traffic.json'), 'utf8')) as RawTraffic;
  meta = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ports/traffic-meta.json'), 'utf8')) as PwMeta;
  T = buildTraffic(raw, meta);
  W = buildPorts(JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ports/ports.json'), 'utf8')) as RawPorts, JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ports/meta.json'), 'utf8')) as PortMeta);
});
afterEach(() => { atlas.reset(); setTraffic(null); setPorts(null); localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);
const en = (key: string, vars?: Record<string, string | number>) => tr('en', key, vars);
const lens = (over: Partial<ReturnType<typeof initialState>> = {}) => { const s = initialState(); return { ...s, lens: 'ports' as const, lang: 'en' as const, filters: { ...s.filters, portView: 'traffic' as const }, ...over }; };
const q = (sel: string) => [...document.querySelectorAll<HTMLElement>('#legend ' + sel)].filter((x) => !x.closest('.lc-layers'));
const card = () => document.querySelector<HTMLElement>('#legend [data-k="tr-state"]')!;
const AR = /[؀-ۿ]/;

describe('the file: the table as the source publishes it', () => {
  test('columns of one length, unique ids, a total that is the sum of the five ship types, counts that match', () => {
    const n = raw.id.length;
    expect(n).toBe(meta.counts.ports);
    expect(n).toBeGreaterThan(1000);
    expect(raw.ships).toEqual([...PW_SHIPS]);
    expect(raw.industries.length).toBe(PW_INDUSTRY_LABEL.length);
    for (const l of [...PW_INDUSTRY_LABEL, ...Object.values(PW_SHIP_LABEL)]) expect(l.ar).toMatch(AR);
    expect(new Set(raw.id).size).toBe(n);
    for (const p of T.ports) {
      if (!/^[a-z]+\d+$/.test(p.id) || !p.name || !p.land || Math.abs(p.coords[1]) > 90 || Math.abs(p.coords[0]) > 180) throw new Error(`bad port ${p.id}`);
      if (p.calls.total !== p.calls.container + p.calls.dryBulk + p.calls.general + p.calls.roro + p.calls.tanker) throw new Error(`total of ${p.id}`);
      for (const v of [p.shareImport, p.shareExport]) if (v != null && !(v >= 0 && v <= 100)) throw new Error(`share of ${p.id}`);
    }
    expect(T.ports.reduce((a, p) => a + p.calls.total, 0)).toBe(meta.counts.callsTotal);
  });

  test('the link to the World Port Index: one port each way, a real port of the index, and always with its basis', () => {
    const linked = T.ports.filter((p) => p.wpi);
    expect(linked.filter((p) => p.wpi!.basis === 'locode').length).toBe(meta.counts.matchedByLocode);
    expect(linked.filter((p) => p.wpi!.basis === 'near').length).toBe(meta.counts.matchedByPosition);
    expect(T.ports.length - linked.length).toBe(meta.counts.unmatched);
    expect(T.byWpi.size).toBe(linked.length);
    for (const p of linked) {
      const w = W.byId.get(p.wpi!.id);
      if (!w) throw new Error(`${p.id} links to no port of the index`);
      // by position: within 15 km and under the same state; by code: the same UN/LOCODE (spaces aside)
      if (p.wpi!.basis === 'near' && (p.wpi!.km > 15 || (w.iso3 ?? '') !== (db.countries.has(p.iso3) ? p.iso3 : (w.iso3 ?? '')))) throw new Error(`${p.id} linked by position too far or across states`);
      if (p.wpi!.basis === 'locode' && w.locode.replace(/\s/g, '') !== p.locode.replace(/\s/g, '')) throw new Error(`${p.id} linked by a code that differs`);
    }
  });

  test('the source is named with the credit it asks for, the dataset says estimates and permission, and it is not in the first load', () => {
    expect(meta.source.credit).toBe('Sources: UN Global Platform; IMF PortWatch (portwatch.imf.org).');
    expect(meta.source.publisher).toContain('International Monetary Fund');
    expect(meta.source.license).toMatch(/permission/);
    expect(meta.source.termsUrl).toMatch(/^https:\/\/www\.imf\.org\//);
    const d = db.datasetById.get('imf-portwatch')!;
    expect(d).toBeTruthy();
    expect(JSON.stringify(d)).toContain('not official statistics');
    expect(JSON.stringify(d)).toContain('as the atlas\'s owner reported it');
    expect(sourcesFor(db, lens()).join(' | ')).toContain('International Monetary Fund');
    expect(sourcesFor(db, lens()).join(' | ')).not.toContain('National Geospatial-Intelligence Agency');
    expect(Object.values(FILES).some((f) => f.includes('ports/'))).toBe(false);
  });
});

describe('the view in the atlas', () => {
  test('links: the view and the ship type travel in the link, and a PortWatch port brings the lens and the view with it', () => {
    expect(KINDS).toContain('pwport');
    const token = hashToken(lens(), db);
    expect(token).toMatch(/^lens-ports\?/);
    expect(parseHash(token, db)!.patch!.filters!.portView).toBe('traffic');
    const s = initialState();
    const tank = hashToken({ ...lens(), filters: { ...s.filters, portView: 'traffic', portShip: 'tanker' } }, db);
    expect(parseHash(tank, db)!.patch!.filters!.portShip).toBe('tanker');
    // a ship type the source does not have falls back to all ships
    expect(parseHash('lens-ports?portView=traffic&portShip=submarine', db)!.patch!.filters!.portShip).toBe('total');
    expect(parseHash('port19'.replace(/^/, 'pwport-'), db)?.patch).toMatchObject({ lens: 'ports', selection: { kind: 'pwport', id: 'port19' } });
    expect(parseHash('pwport-port19', db)!.patch!.filters!.portView).toBe('traffic');
    expect(parseHash('pwport-19', db)?.patch?.selection ?? null).toBeNull();
    setTraffic(T);
    expect(db.nameOf('pwport', 'port19', 'ar')).toBe(T.byId.get('port19')!.name);
  });

  test('before the data loads nothing is drawn; loaded, a dot per port with ships, sized by the calls, never a filled state', () => {
    expect(buildScene(db, lens(), pal()).points).toEqual([]);
    expect(tipFor({ kind: 'country', id: 'USA' }, db, lens())).toContain(esc(en('map.shp.loading')));
    setTraffic(T);
    setPorts(W);
    const P = pal(), sc = buildScene(db, lens(), P), shown = visibleTraffic(T, 'total');
    expect(sc.points.length).toBe(shown.length);
    expect(sc.points.every((p) => p.kind === 'pwport')).toBe(true);
    expect(sc.fill.size).toBe(0);
    const top = shown[0]!, pt = sc.points.find((p) => p.id === top.id)!, c = pwClass(top.calls.total);
    expect(pt).toMatchObject({ r: TRAFFIC_R[c], color: shipColor(P, 'total'), bubble: true });
    // a ship type narrows to the ports it calls at; a year changes nothing; the index view draws the index
    const s = initialState();
    const tank = buildScene(db, { ...lens(), filters: { ...s.filters, portView: 'traffic', portShip: 'tanker' } }, P);
    expect(tank.points.length).toBe(T.ports.filter((p) => p.calls.tanker > 0).length);
    expect(buildScene(db, lens({ year: 1980, yearFilter: true }), P).points.length).toBe(sc.points.length);
    expect(buildScene(db, { ...lens(), filters: s.filters }, P).points.every((p) => p.kind === 'port')).toBe(true);
  });

  test('the pointer: a port by its name, country, and its calls as an estimated average with the source', () => {
    setTraffic(T);
    const p = T.byId.get('port19')!;
    const tip = tipFor({ kind: 'pwport', id: p.id }, db, lens());
    expect(tip).toContain(esc(p.name));
    expect(tip).toContain(esc(en('map.shp.tipCalls', { v: fmtNum(p.calls.total, 'en'), s: PW_SHIP_LABEL.total.en })));
    expect(tip).toContain('IMF PortWatch');
    const mine = (T.byState.get(p.iso3) ?? []).filter((x) => x.calls.total > 0);
    expect(tipFor({ kind: 'country', id: p.iso3 }, db, lens())).toContain(esc(en('map.shp.tip', { n: fmtNum(mine.length, 'en'), v: fmtNum(mine.reduce((a, x) => a + x.calls.total, 0), 'en') })));
  });
});

describe('the card', () => {
  test('the index view is the default and fetches no traffic; the traffic view fetches its two files once', async () => {
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(String(url).includes('meta') ? meta : raw) } as Response));
    vi.stubGlobal('fetch', fetchMock);
    setPorts(W);
    atlas.set({ ...initialState(), lens: 'ports', lang: 'en' });
    withDb(<Legend />);
    expect(q('[data-key="portView"]').map((c) => [c.dataset.val, c.getAttribute('aria-pressed')])).toEqual([['index', 'true'], ['traffic', 'false'], ['containers', 'false']]);
    expect(fetchMock).not.toHaveBeenCalled();
    act(() => { q('[data-key="portView"]')[1]!.click(); });
    expect(atlas.get().filters.portView).toBe('traffic');
    expect(card().dataset.state).toBe('loading');
    await waitFor(() => expect(card().dataset.state).toBe('ready'));
    expect(fetchMock.mock.calls.map((c) => String(c[0]).replace(/^.*data\//, '')).sort()).toEqual(['ports/traffic-meta.json', 'ports/traffic.json']);
    expect(getTraffic()!.ports.length).toBe(raw.id.length);
  });

  test.each(['en', 'ar'] as const)('(%s) "estimates, not official statistics" comes first; ship types; the key; the ports with most ships; the credit', (lang) => {
    setTraffic(T);
    atlas.set({ ...lens(), lang });
    withDb(<Legend />);
    expect(card().firstElementChild!.textContent).toBe(tr(lang, 'map.shp.scope', { period: meta.source.period }));
    expect(card().firstElementChild!.textContent).toMatch(lang === 'ar' ? /لا إحصاءات رسمية/ : /not official statistics/);
    const ships = q('[data-key="portShip"]');
    expect(ships.map((c) => c.dataset.val)).toEqual([...PW_SHIPS]);
    const shown = visibleTraffic(T, 'total');
    expect(q('[data-k="tr-count"]')[0]!.textContent).toBe(tr(lang, 'map.shp.count', { n: fmtNum(shown.length, lang), all: fmtNum(T.ports.length, lang) }));
    const rows = q('[data-k="tr-top"] [data-pwport]');
    expect(rows.map((r) => r.dataset.pwport)).toEqual(shown.slice(0, 10).map((p) => p.id));
    expect(rows[0]!.textContent).toContain(fmtNum(shown[0]!.calls.total, lang));
    act(() => { rows[0]!.click(); });
    expect(atlas.get().selection).toMatchObject({ kind: 'pwport', id: shown[0]!.id });
    act(() => { ships.find((c) => c.dataset.val === 'container')!.click(); });
    expect(atlas.get().filters.portShip).toBe('container');
    expect(q('[data-k="tr-top"] [data-pwport]')[0]!.dataset.pwport).toBe(visibleTraffic(T, 'container')[0]!.id);
    const src = q('[data-k="tr-source"]')[0]!, links = [...src.querySelectorAll('a')];
    expect(links[0]!.textContent).toBe('Sources: UN Global Platform; IMF PortWatch (portwatch.imf.org).');
    expect(links[1]!.getAttribute('href')).toBe(meta.source.termsUrl);
    expect(card().textContent).toContain(tr(lang, 'map.shp.what'));
    act(() => { atlas.set({ year: 1990, yearFilter: true }); });
    expect(q('[data-k="tr-today"]')[0]!.textContent).toBe(tr(lang, 'map.shp.today', { period: meta.source.period }));
  });

  test('no string of the view calls the figures official or a measure of cargo, and none calls a port the most important', () => {
    for (const lang of ['ar', 'en'] as const) {
      for (const key of ['map.shp.scope', 'map.shp.top', 'map.shp.topNote', 'map.shp.in', 'map.shp.what', 'map.shp.calls', 'map.shp.tip', 'map.shp.tipCalls', 'map.ly.n.traffic', 'dz.pw.what', 'dz.pw.callsTip', 'dz.pw.tradeNote', 'dz.pt.trafficByNear', 'dz.pt.trafficByLocode']) {
        const text = tr(lang, key, { n: 1, v: 1, name: 'X', period: 'P', km: 1, s: 'S' });
        expect(text, key).not.toMatch(/most important|busiest|الأهم|الأكثر ازدحاماً/i);
        // "official" appears only to be denied
        expect(text.replace(/not (an |based on )?official/gi, '').replace(/(لا|ليست|لا تستند إلى) إحصاء(ات)? رسمي(ة)?/g, ''), key).not.toMatch(/official|رسمي/i);
      }
      expect(tr(lang, 'dz.pt.trafficByNear', { km: 1 })).toMatch(lang === 'ar' ? /قد لا يكونان الميناء نفسه/ : /may not be the same port/);
    }
  });
});

describe('the files', () => {
  const panel = () => document.getElementById('dossier')!;

  test.each(['en', 'ar'] as const)('(%s) a PortWatch port: the caveat, its calls by ship type, its trade estimates, the credit, and its link to the index with the basis', (lang) => {
    setTraffic(T);
    setPorts(W);
    const p = T.byId.get('port19')!;
    atlas.set({ ...lens(), lang });
    withDb(<Dossier />);
    act(() => { atlas.select('pwport', p.id, { fly: false }); });
    const text = panel().textContent!;
    expect(text).toContain(p.name);
    expect(text).toContain(tr(lang, 'dz.pw.what', { period: meta.source.period }));
    for (const s of PW_SHIPS) expect(panel().querySelector(`[data-ship="${s}"]`)!.textContent).toBe(fmtNum(p.calls[s], lang));
    expect(text).toContain(PW_INDUSTRY_LABEL[p.industries[0]!]![lang]);
    expect(text).toContain(tr(lang, 'dz.pw.tradeNote'));
    expect(text).toContain(meta.source.credit);
    const link = panel().querySelector<HTMLElement>('[data-k="pw-wpi"]')!;
    expect(link.dataset.basis).toBe(p.wpi!.basis);
    expect(link.textContent).toContain(W.byId.get(p.wpi!.id)!.name);
    expect(text).toContain(tr(lang, p.wpi!.basis === 'locode' ? 'dz.pw.byLocode' : 'dz.pw.byNear', { km: fmtNum(p.wpi!.km, lang, 1) }));
  });

  test('a PortWatch port with no counterpart says so', () => {
    setTraffic(T);
    const p = T.ports.find((x) => !x.wpi)!;
    atlas.set(lens());
    withDb(<Dossier />);
    act(() => { atlas.select('pwport', p.id, { fly: false }); });
    expect(panel().querySelector<HTMLElement>('[data-k="pw-wpi"]')!.dataset.basis).toBe('none');
    expect(panel().textContent).toContain(en('dz.pw.wpiNone'));
  });

  test('a port of the index shows PortWatch\'s estimate for the port linked to it, with the basis; unlinked or unloaded, it says so and shows no figure', () => {
    setPorts(W);
    const near = T.ports.find((x) => x.wpi?.basis === 'near')!, lonely = W.ports.find((w) => !T.byWpi.has(w.id))!;
    atlas.set({ ...initialState(), lens: 'ports', lang: 'en' });
    withDb(<Dossier />);
    act(() => { atlas.select('port', near.wpi!.id, { fly: false }); });
    const cell = () => panel().querySelector<HTMLElement>('[data-k="pt-traffic"]')!;
    expect(cell().dataset.state).toBe('loading');
    act(() => { setTraffic(T); });
    expect(cell().dataset.state).toBe('ready');
    expect(cell().textContent).toBe(fmtNum(near.calls.total, 'en'));
    expect(panel().textContent).toContain(en('dz.pt.trafficByNear', { km: fmtNum(near.wpi!.km, 'en', 1) }));
    act(() => { atlas.select('port', lonely.id, { fly: false }); });
    expect(cell().dataset.state).toBe('none');
    expect(cell().textContent).toBe(en('dz.pt.trafficNone'));
  });
});
