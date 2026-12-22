import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { VIEWS, type ViewId } from '../src/config';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { ViewPanel } from '../src/features/views';
import '../src/i18n/core';
import { fmtPct, fmtPctRange, fmtSigned } from '../src/i18n/format';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
// Unmount first so resetting the store does not re-render a mounted panel outside act().
afterEach(() => { cleanup(); atlas.reset(); vi.unstubAllGlobals(); });

/** The panel inside #stage as Layout mounts it, with a focusable opener outside and the global tooltip. */
function renderPanel() {
  return render(
    <DbContext.Provider value={db}>
      <button id="opener" type="button">open</button>
      <main id="stage"><ViewPanel /></main>
      <div id="tooltip" role="tooltip" hidden />
    </DbContext.Provider>,
  );
}

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const panel = () => q<HTMLElement>('#viewpanel')!;
const open = (id: ViewId) => act(() => { atlas.openView(id); });
const viewName = (id: ViewId, lang: 'ar' | 'en' = 'ar') => VIEWS.find((v) => v.id === id)![lang];
const country = (iso: string, lang: 'ar' | 'en' = 'ar') => db.nameOf('country', iso, lang);

/** Every media query matches: a phone with reduced motion. */
const phone = () => vi.stubGlobal('matchMedia', (media: string) => ({
  matches: true, media, onchange: null,
  addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
}));

describe('view host', () => {
  test('is hidden until a view is set', () => {
    renderPanel();
    expect(panel()).toHaveAttribute('hidden');
    expect(q('#viewpanel .vp-card')).toHaveAttribute('role', 'dialog');
    expect(q('#viewpanel .vp-card')).toHaveAttribute('aria-labelledby', 'vp-title');
  });

  test.each(['network', 'compare', 'sources'] as const)('opening %s renders its title, subtitle and close button', (id) => {
    renderPanel();
    open(id);
    expect(panel()).not.toHaveAttribute('hidden');
    expect(panel()).toHaveAttribute('data-view', id);
    expect(panel()).toHaveClass('is-open');
    expect(q('#vp-title')).toHaveTextContent(viewName(id));
    expect(q('#vp-title')).toHaveAttribute('tabindex', '-1');
    expect(q('.vp-sub')?.textContent).toBeTruthy();
    expect(q('.vp-close')).toHaveAttribute('aria-label', 'إغلاق');
    expect(document.activeElement).toBe(q('#vp-title'));
  });

  test('the network subtitle counts the ties', () => {
    renderPanel();
    open('network');
    expect(q('.vp-sub')).toHaveTextContent(`— ${db.relations.edges.length} علاقة`);
  });

  test('the timeline view gets the host frame', () => {
    renderPanel();
    open('timeline');
    expect(panel()).toHaveAttribute('data-view', 'timeline');
    expect(q('#vp-title')).toHaveTextContent(viewName('timeline'));
  });

  test('switching language re-renders the open view in place', () => {
    renderPanel();
    open('sources');
    act(() => { atlas.set({ lang: 'en' }); });
    expect(q('#vp-title')).toHaveTextContent(viewName('sources', 'en'));
    expect(q('#src-ds-h')).toHaveTextContent('Datasets');
    expect(q('.vp-close')).toHaveAttribute('aria-label', 'Close');
  });

  test('closing returns focus to the element that opened it, then hides the panel', async () => {
    renderPanel();
    q('#opener')!.focus();
    open('network');
    expect(document.activeElement).toBe(q('#vp-title'));
    fireEvent.click(q('.vp-close')!);
    expect(atlas.get().view).toBe(null);
    expect(document.activeElement).toBe(q('#opener'));
    expect(panel()).not.toHaveClass('is-open');
    await waitFor(() => expect(panel()).toHaveAttribute('hidden'));
    expect(panel()).not.toHaveAttribute('data-view');
  });

  test('the scrim closes the view', () => {
    renderPanel();
    open('sources');
    fireEvent.click(q('.vp-scrim')!);
    expect(atlas.get().view).toBe(null);
  });

  test('on a phone, selecting a record while a view is open closes the view', async () => {
    phone();
    renderPanel();
    open('network');
    act(() => { atlas.select('country', 'SAU'); });
    expect(atlas.get().view).toBe(null);
    expect(atlas.get().selection).toEqual({ kind: 'country', id: 'SAU' });
    await waitFor(() => expect(panel()).toHaveAttribute('hidden'));
  });
});

describe('network', () => {
  test('lists every tie, strongest first, with filter chips for each type, kind and bloc', () => {
    renderPanel();
    open('network');
    const n = db.relations.edges.length;
    expect(qa('.net-li')).toHaveLength(n);
    expect(q('#nw-list-h .n')).toHaveTextContent(String(n));
    expect(qa('[data-g=type] .chip')).toHaveLength(db.relations.edgeTypes.length);
    expect(qa('[data-g=kind] .chip')).toHaveLength(2);
    expect(qa('[data-g=bloc] .chip')).toHaveLength(db.relations.blocs.length);
    const weights = qa('.net-li').map((li) => db.edgeById.get(li.dataset.edge!)!.weight as number);
    expect(weights).toEqual([...weights].sort((a, b) => b - a));
    expect(q('.net-svg')).toHaveAttribute('aria-label', expect.stringContaining(String(n)));
    expect(qa('.net-svg .net-n')).toHaveLength(new Set(db.relations.edges.flatMap((e) => [e.a, e.b])).size);
  });

  test('turning a type off drops its ties from the list and the graph', () => {
    renderPanel();
    open('network');
    const rivalry = db.relations.edges.filter((e) => e.type === 'rivalry').length;
    fireEvent.click(q('[data-g=type] [data-type="rivalry"]')!);
    expect(atlas.get().filters.relTypes.has('rivalry')).toBe(false);
    expect(q('[data-g=type] [data-type="rivalry"]')).toHaveAttribute('aria-pressed', 'false');
    expect(qa('.net-li')).toHaveLength(db.relations.edges.length - rivalry);
    expect(qa('.net-svg .net-e.is-off')).toHaveLength(rivalry);
  });

  test('no ties left shows the empty line', () => {
    renderPanel();
    open('network');
    fireEvent.click(q('[data-g=kind] [data-kind="treaty"]')!);
    fireEvent.click(q('[data-g=kind] [data-kind="assessed"]')!);
    expect(qa('.net-li')).toHaveLength(0);
    expect(q('.net-list .empty')).toHaveTextContent('لا روابط تطابق الفلاتر الحالية.');
  });

  test('a bloc chip outlines the bloc and the caption counts its members', () => {
    renderPanel();
    open('network');
    expect(q('.net-caption')).toHaveAttribute('hidden');
    fireEvent.click(q('[data-g=bloc] [data-bloc="nato"]')!);
    expect(atlas.get().filters.bloc).toBe('nato');
    expect(q('.net-caption')).not.toHaveAttribute('hidden');
    expect(q('.net-caption')).toHaveTextContent('حلف شمال الأطلسي');
    expect(qa('.net-svg .net-n.is-member').length).toBeGreaterThan(0);
    fireEvent.click(q('[data-g=bloc] [data-bloc="nato"]')!);
    expect(atlas.get().filters.bloc).toBe(null);
  });

  test('a row opens its details; their buttons select a state or compare the pair', () => {
    renderPanel();
    open('network');
    const li = qa('.net-li')[0]!;
    const e = db.edgeById.get(li.dataset.edge!)!;
    fireEvent.click(li.querySelector('.net-row')!);
    expect(li.querySelector('.net-row')).toHaveAttribute('aria-expanded', 'true');
    expect(li).toHaveClass('is-open');
    expect(li.querySelector('.net-more')).not.toHaveAttribute('hidden');
    fireEvent.click(li.querySelector(`[data-sel="${e.b}"]`)!);
    expect(atlas.get().selection).toEqual({ kind: 'country', id: e.b });
    // the selection turns the chart to that state's own network; the whole network is one click back
    fireEvent.click(q('.net-scope [data-scope="full"]')!);
    fireEvent.click(q(`.net-li[data-edge="${e.id}"] .net-row`)!);
    fireEvent.click(q(`.net-li[data-edge="${e.id}"] [data-cmp]`)!);
    expect(atlas.get().view).toBe('compare');
    expect(atlas.get().compare).toEqual([e.a, e.b]);
  });

  test('a selected state outside the network is named in the caption', () => {
    renderPanel();
    open('network');
    const iso = [...db.countries.keys()].find((k) => !db.countries.get(k)!.edges.length)!;
    act(() => { atlas.select('country', iso, { fly: false }); });
    expect(q('.net-caption')).toHaveTextContent(country(iso));
  });
});

describe('compare', () => {
  test('SAU and IRN: both names head the comparison', () => {
    renderPanel();
    act(() => { atlas.set({ view: 'compare', compare: ['SAU', 'IRN'] }); });
    const names = qa('.cmp-name-t').map((n) => n.textContent);
    expect(names).toEqual([country('SAU'), country('IRN')]);
    expect(q<HTMLInputElement>('#cmp-in-0')!.value).toBe(country('SAU'));
    expect(q<HTMLInputElement>('#cmp-in-1')!.value).toBe(country('IRN'));
    expect(qa('.cmp-fig')).toHaveLength(5);
    expect(qa('.cmp-sec h3').map((h) => h.textContent)).toContain('العلاقة المباشرة');
  });

  test('religion: diversity as a chance, the three largest written as the map writes them, ranges hatched', () => {
    renderPanel();
    act(() => { atlas.set({ view: 'compare', compare: ['LBN', 'IRQ'] }); });
    const lbn = db.countries.get('LBN')!.religion!;
    // the chance two people differ, in percent, as on the map and in the country file
    expect(qa('.cmp-rel-d b')[0]!.textContent).toBe(fmtPct(lbn.diversity * 100, 'ar'));
    const top = qa('.cmp-rel')[0]!.querySelectorAll('.cmp-rel-top > span');
    expect(top).toHaveLength(3);
    // a share the sources disagree on is written as its range and hatched in the bar
    const ranged = lbn.sorted.filter(([tid]) => lbn.ranges[tid]);
    expect(ranged.length).toBeGreaterThan(0);
    expect(qa('.cmp-rel')[0]!.querySelectorAll('.stackbar .is-range')).toHaveLength(ranged.length);
    const [lo, hi] = lbn.ranges[ranged[0]![0]]!;
    expect(qa('.cmp-rel')[0]!.querySelector('.stackbar .is-range')!.getAttribute('data-tip')).toContain(fmtPctRange(lo, hi, 'ar'));
    expect(document.body.textContent).toContain('المقاطع المخطّطة');
  });

  test('opening without a valid pair picks the default pair', () => {
    renderPanel();
    open('compare');
    expect(atlas.get().compare).toEqual(['USA', 'CHN']);
    expect(qa('.cmp-name-t').map((n) => n.textContent)).toEqual([country('USA'), country('CHN')]);
  });

  test('the swap button swaps the two states', () => {
    renderPanel();
    act(() => { atlas.set({ view: 'compare', compare: ['SAU', 'IRN'] }); });
    fireEvent.click(q('.cmp-swap')!);
    expect(atlas.get().compare).toEqual(['IRN', 'SAU']);
    expect(q<HTMLInputElement>('#cmp-in-0')!.value).toBe(country('IRN'));
  });

  test('the picker searches states and Enter chooses the active option', () => {
    renderPanel();
    act(() => { atlas.set({ view: 'compare', compare: ['SAU', 'IRN'], lang: 'en' }); });
    const input = q<HTMLInputElement>('#cmp-in-1')!;
    fireEvent.change(input, { target: { value: 'Turk' } });
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(q('#cmp-lb-1')).not.toHaveAttribute('hidden');
    expect(input).toHaveAttribute('aria-activedescendant', 'cmp-o-1-0');
    expect(q('#cmp-o-1-0')).toHaveAttribute('aria-selected', 'true');
    const first = q('#cmp-o-1-0')!.dataset.iso!;
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(atlas.get().compare).toEqual(['SAU', first]);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input.value).toBe(country(first, 'en'));
  });

  test('a name with no match says so; Escape closes the list and restores the name', () => {
    renderPanel();
    act(() => { atlas.set({ view: 'compare', compare: ['SAU', 'IRN'] }); });
    const input = q<HTMLInputElement>('#cmp-in-0')!;
    fireEvent.change(input, { target: { value: 'zzzz' } });
    expect(q('#cmp-lb-0 .cmp-o-none')).toHaveTextContent('لا دولة بهذا الاسم');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(q('#cmp-lb-0')).toHaveAttribute('hidden');
    expect(input.value).toBe(country('SAU'));
  });

  test('a record button in the body selects it', () => {
    renderPanel();
    act(() => { atlas.set({ view: 'compare', compare: ['SAU', 'IRN'] }); });
    fireEvent.click(q('.cmp-name[data-id="IRN"]')!);
    expect(atlas.get().selection).toEqual({ kind: 'country', id: 'IRN' });
  });
});

describe('sources', () => {
  test('lists 95 corrections, all applied', () => {
    renderPanel();
    open('sources');
    expect(q('#src-er-h .n')).toHaveTextContent('95');
    const items = qa('#src-er-h ~ .src-derived > div');
    expect(items).toHaveLength(95);
    expect(items[0]?.querySelector('dt')).toHaveTextContent(db.corrections[0]!.where.ar);
    expect(items[0]?.querySelector('dd')).toHaveTextContent(db.corrections[0]!.what.ar);
  });

  test('datasets, references, credit link and the unverified counts', () => {
    renderPanel();
    open('sources');
    expect(qa('.src-card')).toHaveLength(db.sources.datasets.length);
    expect(qa('.src-refs > li')).toHaveLength(db.sources.references.length);
    expect(q('.src-credit a')).toHaveAttribute('href', 'https://claude.ai/artifact/7Y8KPakRKzrUtZYxjCwJai');
    // the counts follow the records' own `verified: false`
    // a kind with nothing left to check is left out of the list
    const kinds = [['مواقع موارد', 'site', [...db.siteById.keys()]], ['مواقع نووية', 'nsite', [...db.nsiteById.keys()]], ['تكتّلات', 'bloc', [...db.relations.blocById.keys()]], ['دول', 'country', [...db.countries.keys()]]] as const;
    const list = kinds.map(([label, kind, ids]) => [label, ids.filter((id) => db.isUnverified(kind, id)).length] as const)
      .filter(([, count]) => count > 0).map(([label, count]) => `${label} ${count}`).join('، ');
    expect(list).toMatch(/^مواقع موارد \d+، مواقع نووية \d+، تكتّلات \d+$/);
    expect(q('.src-uv p')).toHaveTextContent(list);
  });
});

describe('the religion table', () => {
  const rows = () => qa('#viewpanel .rt-table tbody tr').map((r) => r.dataset.iso);
  const sortBy = (col: string) => act(() => { q<HTMLButtonElement>(`.rt-sort[data-col="${col}"]`)!.click(); });

  test('a lens view: in the palette and by link, not among the top bar views', async () => {
    const { BAR_VIEWS } = await import('../src/config');
    const { parseHash } = await import('../src/app/hash');
    expect(BAR_VIEWS.map((v) => v.id)).toEqual(['network', 'timeline', 'compare', 'sources']);
    expect(parseHash('view-religion', db)?.patch).toEqual({ view: 'religion' });
  });

  test('every state, sorted by name, then by any column either way; the states without a figure stay last', () => {
    renderPanel();
    open('religion');
    expect(q('#vp-title')).toHaveTextContent(viewName('religion'));
    const all = Object.keys(db.religion.countries).length;
    expect(rows()).toHaveLength(all);
    sortBy('shia');
    expect(q('th[aria-sort="descending"] .rt-sort')).toHaveAttribute('data-col', 'shia');
    expect(rows()[0]).toBe('IRN');
    sortBy('shia');
    const withShia = Object.values(db.religion.countries).filter((r) => r.groups.shia !== undefined).length;
    const asc = rows();
    const shia = (iso: string) => db.religion.countries[iso]!.groups.shia;
    expect(asc.slice(0, withShia).every((iso) => shia(iso!) !== undefined)).toBe(true);
    expect(shia(asc[0]!)! <= shia(asc[withShia - 1]!)!).toBe(true);
    expect(asc.slice(withShia).every((iso) => shia(iso!) === undefined)).toBe(true);
    sortBy('islam');
    const islam = rows().map((iso) => db.religion.countries[iso!]!.families.find(([f]) => f === 'islam')?.[1] ?? 0);
    expect(islam).toEqual([...islam].sort((a, b) => b - a));
    // the widest gap between sources: the widest first, its range in the tooltip, a dash where the atlas holds one figure
    sortBy('spread');
    expect(rows().slice(0, 2)).toEqual(['URY', 'BHR']);
    const cell = (iso: string) => q(`#viewpanel tr[data-iso="${iso}"] td:nth-last-child(2)`)!;
    expect(cell('URY').textContent).toBe('21.7');
    expect(cell('URY').getAttribute('data-tip')).toContain(fmtPctRange(11.3, 33, 'ar'));
    expect(cell('SWE').textContent).toBe('—');
  });

  test('a range where the sources differ; a filter by name in either language; a state opens on the map', () => {
    renderPanel();
    open('religion');
    act(() => { fireEvent.change(q<HTMLInputElement>('.rt-filter input')!, { target: { value: 'saudi' } }); });
    expect(rows()).toEqual(['SAU']);
    const sau = db.religion.countries.SAU!;
    const cells = qa('#viewpanel .rt-table tbody td').map((c) => c.textContent);
    expect(cells).toContain(fmtPctRange(sau.ranges.sunni![0], sau.ranges.sunni![1], 'ar'));
    act(() => { fireEvent.change(q<HTMLInputElement>('.rt-filter input')!, { target: { value: 'العراق' } }); });
    expect(rows()).toEqual(['IRQ']);
    act(() => { q<HTMLButtonElement>('.rt-state')!.click(); });
    expect(atlas.get().view).toBeNull();
    expect(atlas.get().selection).toEqual({ kind: 'country', id: 'IRQ' });
  });

  test('Pew\'s shares ten years before, or the change in points: the seven groups alone, sorted either way', () => {
    renderPanel();
    open('religion');
    const span = db.religion.change!;
    const ury = db.religion.countries.URY!;
    const heads = () => qa('#viewpanel .rt-table thead .rt-sort').map((b) => b.dataset.col);
    const cell = (iso: string, col: string) => q(`#viewpanel tr[data-iso="${iso}"] td:nth-child(${heads().indexOf(col) + 1})`)!.textContent;
    expect(heads()).toContain('sunni');
    // 2010: the seven groups only, to a tenth
    act(() => { q<HTMLButtonElement>('.rt-shown [data-shown="from"]')!.click(); });
    expect(heads()).toEqual(['state', 'islam', 'christianity', 'hindu', 'buddhist', 'jewish', 'other', 'none']);
    expect(q('.rt-shown [data-shown="from"]')).toHaveTextContent(String(span.from));
    expect(cell('URY', 'christianity')).toBe(fmtPct(ury.change!.christianity![0], 'ar', 1));
    // the change, signed and to a tenth; the largest rise first
    act(() => { q<HTMLButtonElement>('.rt-shown [data-shown="change"]')!.click(); });
    expect(cell('URY', 'none')).toBe(fmtSigned(ury.change!.none![1] - ury.change!.none![0], 'ar', 1, true));
    sortBy('none');
    const d = rows().map((iso) => { const c = db.religion.countries[iso!]!.change; return c ? (c.none?.[1] ?? 0) - (c.none?.[0] ?? 0) : null; });
    const known = d.filter((x) => x !== null) as number[];
    expect(known.map((x) => Math.round(x * 10) + 0)).toEqual([...known].sort((a, b) => b - a).map((x) => Math.round(x * 10) + 0));
    // back to the base year: a sort on a column it hides falls back to the name, and the other columns return
    act(() => { q<HTMLButtonElement>('.rt-shown [data-shown="to"]')!.click(); });
    expect(heads()).toContain('spread');
  });

  test('a pick on the map key keeps the table to its states, until asked for every state; a new pick applies again', () => {
    const f = atlas.get().filters;
    atlas.set({ lens: 'religion', filters: { ...f, religionMode: 'disagree', religionPick: 'disagree|c:4' } });
    renderPanel();
    open('religion');
    const all = Object.keys(db.religion.countries).length;
    expect(rows()).toHaveLength(13);
    expect(rows()).toContain('URY');
    expect(q('.rt-pick')).toHaveTextContent('13');
    act(() => { q<HTMLButtonElement>('.rt-pick [data-act="rtAll"]')!.click(); });
    expect(rows()).toHaveLength(all);
    act(() => { q<HTMLButtonElement>('.rt-pick [data-act="rtPicked"]')!.click(); });
    expect(rows()).toHaveLength(13);
    act(() => { q<HTMLButtonElement>('.rt-pick [data-act="rtAll"]')!.click(); });
    act(() => { atlas.setFilter('religionPick', 'disagree|none'); });
    expect(rows()).toHaveLength(all - 84);
    // the pick clears: every state, and no note
    act(() => { atlas.setFilter('religionPick', ''); });
    expect(rows()).toHaveLength(all);
    expect(q('.rt-pick')).toBeNull();
  });

  test('the CSV: a header, a row a state, the ranges and 2010 shares in their own columns, quoted where needed', async () => {
    const { religionCsv } = await import('../src/features/views/religionTable');
    const csv = religionCsv(db);
    expect(csv.startsWith('﻿iso3,name_ar,name_en,year,islam,christianity,')).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(Object.keys(db.religion.countries).length + 1);
    const head = lines[0]!.replace('﻿', '').split(',');
    expect(head).toEqual(expect.arrayContaining(['sunni_low', 'sunni_high', 'islam_2010', 'none_2010', 'widest_gap_points', 'widest_gap_group', 'sources', 'verified']));
    const ury = lines.find((l) => l.startsWith('URY,'))!.split(',');
    expect([ury[head.indexOf('widest_gap_points')], ury[head.indexOf('widest_gap_group')]]).toEqual(['21.7', 'catholic']);
    const sau = lines.find((l) => l.startsWith('SAU,'))!.split(',');
    const col = (name: string) => sau[head.indexOf(name)];
    expect([col('sunni_low'), col('sunni_high'), col('sect_basis')]).toEqual(['49.6', '52.6', 'citizens']);
    expect(Number(col('islam_2010'))).toBeCloseTo(db.religion.countries.SAU!.change!.islam![0], 2);
    // read with quoting, every line has the header's fields
    const fields = (line: string) => [...line.matchAll(/("([^"]|"")*"|[^,]*)(,|$)/g)].filter((m) => m[0] !== '' || m.index! < line.length).length;
    for (const l of lines) expect(fields(l)).toBe(head.length);
  });

  test('the religion card opens it, and the download hands the browser a CSV file', async () => {
    const { Legend } = await import('../src/features/map/Legend');
    const blobs: Blob[] = [];
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (b: Blob) => { blobs.push(b); return 'blob:x'; }, revokeObjectURL: () => {} }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    atlas.set({ lens: 'religion' });
    render(<DbContext.Provider value={db}><Legend /><main id="stage"><ViewPanel /></main></DbContext.Provider>);
    act(() => { q<HTMLButtonElement>('#legend [data-act="relTable"]')!.click(); });
    expect(atlas.get().view).toBe('religion');
    act(() => { q<HTMLButtonElement>('[data-act="csv"]')!.click(); });
    expect(click).toHaveBeenCalledTimes(1);
    expect(blobs[0]!.type).toBe('text/csv;charset=utf-8');
    click.mockRestore();
  });
});
