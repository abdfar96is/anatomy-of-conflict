// The lens gallery: every lens as a card in the rail's five categories, with the question it answers, its views, a way
// to put it over the open lens, and the entries not built kept apart. It adds no lens and no data.

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { hashToken } from '../src/app/hash';
import { atlas, initialState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { LENSES, type LensId } from '../src/config';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { BASE_ONLY, OVERLAYS } from '../src/features/map/overlays';
import { LensRail, ShellOverlays, TopBar } from '../src/features/shell';
import { LENS_ASK, LENS_SWATCH, LENS_VIEWS, RAIL_GROUPS, RAIL_SHORTCUTS, useFolds } from '../src/features/shell/rail';
import { closeGallery, resetShellUi, useShellUi } from '../src/features/shell/ui';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { cleanup(); atlas.reset(); act(() => { resetShellUi(); useFolds.setState({ folded: [] }); }); localStorage.clear(); vi.unstubAllGlobals(); });

function renderShell() {
  return render(
    <DbContext.Provider value={db}>
      <div id="app"><header id="topbar"><TopBar /></header><nav id="lensrail"><LensRail /></nav><main id="stage" /></div>
      <div id="tour" hidden />
      <ShellOverlays />
    </DbContext.Provider>,
  );
}
const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const key = (el: Element | null, init: KeyboardEventInit) => { fireEvent.keyDown(el ?? document.body, init); };
const openIt = () => { fireEvent.click(q('#lensrail [data-k="all-lenses"]')!); };
const ids = LENSES.map((l) => l.id as LensId);

describe('the gallery’s contents', () => {
  test('every lens has a question in both languages and a colour strip of real tokens; nothing is a new lens', () => {
    expect(LENSES).toHaveLength(28);
    expect(Object.keys(LENS_ASK).sort()).toEqual([...ids].sort());
    expect(Object.keys(LENS_SWATCH).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      expect(LENS_ASK[id].ar, id).toMatch(/[؀-ۿ].*؟$/);
      expect(LENS_ASK[id].en, id).toMatch(/^[A-Z].*\?$/);
      expect(LENS_SWATCH[id].length).toBeGreaterThan(1);
      for (const tok of LENS_SWATCH[id]) expect(tok).toMatch(/^--(cat-[0-8]|sev-[a-z-]+|rel-[a-z-]+|seq-[01]|hatch)$/);
    }
    // the questions state no figure: numbers stay in the lens's own subtitle and card (1900 is the Timeline's start)
    for (const id of ids) if (id !== 'history') expect(LENS_ASK[id].en + LENS_ASK[id].ar, id).not.toMatch(/[0-9٠-٩]/);
  });

  test('the views of a lens are the rail’s shortcuts and the lens’s own named views, each on its own lens', () => {
    const viewIds = Object.values(LENS_VIEWS).flatMap((vs) => vs!.map((v) => v.id));
    // every shortcut of the rail is offered on its lens's card, and does there what it does on the rail
    for (const sc of RAIL_SHORTCUTS) {
      const v = LENS_VIEWS[sc.lens]!.find((x) => x.id === sc.id)!;
      expect(v, sc.id).toBeTruthy();
      expect(v.set).toEqual(sc.set);
    }
    expect(viewIds.sort()).toEqual(['align', 'alliances', 'atlas', 'geoepr', 'oilgas', 'plants', 'supply']);
    for (const [lens, vs] of Object.entries(LENS_VIEWS)) for (const v of vs!) {
      expect(v.lens).toBe(lens);
      expect(v.ar).toMatch(/[؀-ۿ]/);
      expect(v.en).toMatch(/^[A-Z]/);
      // a view only sets filters the store already has
      for (const k of Object.keys(v.set ?? {})) expect(k in initialState().filters, k).toBe(true);
    }
  });
});

describe('the rail', () => {
  test('a new reader’s rail is the gallery’s button, the five categories folded, and the open lens', () => {
    act(() => { useFolds.setState(useFolds.getInitialState()); });
    renderShell();
    expect(useFolds.getState().folded).toEqual(RAIL_GROUPS.map((g) => g.id));
    expect(q('#lensrail [data-k="all-lenses"]')).toHaveTextContent('كل العدسات');
    expect(all('#lensrail .rail-h').map((h) => h.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false', 'false', 'false']);
    expect(all('#lensrail .rail-items .lens').map((b) => b.dataset.k)).toEqual(['lens-overview']);
    // a category still opens in place, and the choice is kept
    fireEvent.click(q('#lensrail [data-k="grp-people"]')!);
    expect(all('#lensrail [data-g="people"] .lens').map((b) => b.dataset.k)).toEqual(['lens-religion', 'lens-ethnic', 'lens-displacement', 'lens-food', 'lens-aid', 'lens-disasters']);
    expect(JSON.parse(localStorage.getItem('atlas-v2-prefs')!).folded).toEqual(['basics', 'conflict', 'power', 'economy']);
  });
});

describe('the gallery', () => {
  test.each(['ar', 'en'] as const)('(%s) opens from the rail as a dialog: five categories in order, twenty-eight cards, each with its name, subtitle and question', (lang) => {
    act(() => { atlas.set({ lang, lens: 'conflicts' }); });
    renderShell();
    expect(q('#gallery')).not.toBeVisible();
    openIt();
    expect(useShellUi.getState().gallery).toBe(true);
    const box = q('#gallery .gal-box')!;
    expect(box).toHaveAttribute('role', 'dialog');
    expect(box).toHaveAttribute('aria-modal', 'true');
    expect(q('#app')).toHaveAttribute('inert');
    expect(q('#gal-h')).toHaveTextContent(translate(lang, 'sh.gal.title'));
    expect(all('#gallery .gal-col').map((c) => c.dataset.g)).toEqual(['basics', 'conflict', 'power', 'people', 'economy']);
    expect(all('#gallery .gal-col').map((c) => all(`#gallery .gal-col[data-g="${c.dataset.g}"] .gal-card`).map((x) => x.dataset.lens))).toEqual(
      RAIL_GROUPS.map((g) => g.items.flatMap((it) => (it.kind === 'lens' ? [it.id] : []))));
    expect(all('#gallery .gal-card')).toHaveLength(28);
    for (const l of LENSES) {
      const c = q(`#gallery .gal-card[data-lens="${l.id}"]`)!;
      expect(c.querySelector('b')).toHaveTextContent(l[lang]);
      expect(c.querySelector('.gal-sub')).toHaveTextContent(l.sub[lang]);
      expect(c.querySelector('.gal-q')).toHaveTextContent(LENS_ASK[l.id][lang]);
      expect(c.querySelector('.gal-strip')).toHaveAttribute('aria-hidden', 'true');
    }
    // the open lens is marked and holds the focus; it offers no layer of itself
    const on = q('#gallery .gal-card[data-on]')!;
    expect(on.dataset.lens).toBe('conflicts');
    expect(on.querySelector('.gal-now')).toHaveTextContent(translate(lang, 'sh.gal.now'));
    expect(on.querySelector('.gal-add')).toBeNull();
    expect(document.activeElement).toBe(on.querySelector('.gal-open'));
    expect(on.querySelector('.gal-open')).toHaveAttribute('aria-current', 'true');
  });

  test('a card opens its lens and closes the gallery; Escape closes it and returns focus to the rail’s button', () => {
    renderShell();
    act(() => { atlas.openView('network'); });
    openIt();
    // a card is a link to its lens: a Ctrl click is the browser's (a new tab), and the gallery stays as it is
    const rel = q<HTMLAnchorElement>('#gallery [data-k="gal-religion"]')!;
    expect(rel.getAttribute('href')).toBe('#lens-religion');
    expect(fireEvent.click(rel, { ctrlKey: true })).toBe(true);
    expect(atlas.get().lens).not.toBe('religion');
    expect(q('#gallery .gal-box')).toBeTruthy();
    expect(fireEvent.click(rel)).toBe(false);
    expect(atlas.get().lens).toBe('religion');
    expect(atlas.get().view).toBe(null);
    expect(useShellUi.getState().gallery).toBe(false);
    expect(q('#app')).not.toHaveAttribute('inert');
    openIt();
    const state = atlas.get();
    key(q('#gallery .gal-box'), { key: 'Escape' });
    expect(useShellUi.getState().gallery).toBe(false);
    expect(atlas.get()).toBe(state);
    expect(document.activeElement).toBe(q('#lensrail [data-k="all-lenses"]'));
    // the scrim closes it too, and the gallery is not link state
    openIt();
    fireEvent.click(q('#gallery .dlg-scrim')!);
    expect(useShellUi.getState().gallery).toBe(false);
    expect(hashToken(atlas.get(), db)).toBe('lens-religion');
  });

  test('views: the card’s views open the lens as the rail’s shortcuts do, and the lens’s other named views', () => {
    renderShell();
    act(() => { atlas.setFilter('ethnicSource', 'geoepr'); });
    openIt();
    const views = (lens: string) => all(`#gallery .gal-card[data-lens="${lens}"] .gal-view`).map((b) => b.dataset.k);
    // the Ethnic lens's views are its two sources; labelling by language was removed at the owner's request
    expect(views('ethnic')).toEqual(['gal-view-atlas', 'gal-view-geoepr']);
    expect(q('#gallery')!.textContent).not.toMatch(/لغات المجموعات|اللغات/);
    expect(views('powers')).toEqual(['gal-view-alliances', 'gal-view-align']);
    expect(views('pipelines')).toEqual(['gal-view-oilgas']);
    expect(views('industry')).toEqual(['gal-view-plants', 'gal-view-supply']);
    expect(views('conflicts')).toEqual([]);
    expect(q('#gallery .gal-card[data-lens="ethnic"] .gal-views-h')).toHaveTextContent('طرق العرض');
    fireEvent.click(q('#gallery [data-k="gal-view-atlas"]')!);
    expect(atlas.get().lens).toBe('ethnic');
    expect(atlas.get().filters.ethnicSource).toBe('atlas');
    expect(useShellUi.getState().gallery).toBe(false);
    openIt();
    fireEvent.click(q('#gallery [data-k="gal-view-align"]')!);
    expect(atlas.get().lens).toBe('powers');
    expect(atlas.get().filters.powersMode).toBe('align');
    openIt();
    fireEvent.click(q('#gallery [data-k="gal-view-supply"]')!);
    expect(atlas.get().lens).toBe('industry');
    expect(atlas.get().filters.industryMode).toBe('industry');
  });

  test('“add over the map” turns the lens’s layer on and off without leaving the open lens; lenses that only colour states offer none', () => {
    renderShell();
    openIt();
    for (const id of BASE_ONLY) expect(q(`#gallery [data-k="gal-add-${id}"]`), id).toBeNull();
    for (const o of OVERLAYS) if (o.lens !== 'overview') expect(q(`#gallery .gal-card[data-lens="${o.lens}"] .gal-add`), o.lens).not.toBeNull();
    const add = () => q('#gallery [data-k="gal-add-chokepoints"]')!;
    expect(add()).toHaveAttribute('aria-pressed', 'false');
    expect(add()).toHaveAttribute('aria-label', 'أضِف فوق الخريطة: المضائق والممرات');
    fireEvent.click(add());
    expect(atlas.get().layers.chokepoints).toBe(true);
    expect(atlas.get().lens).toBe('overview');
    expect(useShellUi.getState().gallery).toBe(true);
    expect(add()).toHaveAttribute('aria-pressed', 'true');
    expect(add()).toHaveAttribute('aria-label', 'أزِل من فوق الخريطة: المضائق والممرات');
    expect(hashToken(atlas.get(), db)).toBe('lens-overview?ly=chokepoints');
    fireEvent.click(add());
    expect(atlas.get().layers.chokepoints).toBe(false);
  });

  test('entries not built sit apart at the foot: named, with what is missing, and they open nothing', () => {
    renderShell();
    openIt();
    // since Phase E no entry is left unbuilt, so the gallery shows no "under development" section at all; the
    // model still supports such entries (kind `soon`), and the section returns with the first one
    expect(q('#gallery [data-k="gal-soon"]')).toBeNull();
    expect(all('#gallery [data-k^="gal-soon-"]')).toHaveLength(0);
    expect(q('#gallery .gal-card[data-lens="milsites"]')).toBeTruthy();
  });

  test('the search narrows the cards by name, question or view, in either language, and says when nothing matches', () => {
    renderShell();
    openIt();
    const type = (v: string) => fireEvent.change(q('#gallery [data-k="gal-search"]')!, { target: { value: v } });
    const shown = () => all('#gallery .gal-card').map((c) => c.dataset.lens);
    type('نفط');
    expect(shown().sort()).toEqual(['chokepoints', 'petro', 'pipelines']);
    expect(q('#gallery [data-k="gal-soon"]')).toBeNull();
    type('nuclear');
    expect(shown()).toEqual(['nuclear']);
    type('geoepr');
    expect(shown()).toEqual(['ethnic']);
    type('zzzz');
    expect(shown()).toEqual([]);
    expect(q('#gallery [data-k="gal-none"]')).toHaveTextContent('لا عدسة تطابق هذا البحث.');
    type('');
    expect(shown()).toHaveLength(28);
  });

  test('on a phone the row starts with the gallery’s button, and the gallery has the categories as tabs', () => {
    vi.stubGlobal('matchMedia', (m: string) => ({ matches: m.includes('max-width: 760px'), media: m, addEventListener() {}, removeEventListener() {} }));
    renderShell();
    expect(q('#lensrail .rail > :first-child')!.dataset.k).toBe('all-lenses');
    openIt();
    expect(all('#gallery .gal-tabs button').map((b) => b.dataset.k)).toEqual(RAIL_GROUPS.map((g) => `gal-tab-${g.id}`));
    expect(all('#gallery .gal-card')).toHaveLength(28);
  });

  test('a card offers its lens beside the open one: a link to the page of two atlases, not for the open lens and not on a phone', () => {
    renderShell();
    act(() => { atlas.set({ lens: 'conflicts' }); });
    openIt();
    for (const l of LENSES) {
      const a = q<HTMLAnchorElement>(`#gallery [data-k="gal-side-${l.id}"]`);
      if (l.id === 'conflicts') expect(a).toBeNull();
      else expect([a!.getAttribute('href'), a!.getAttribute('aria-label')], l.id).toEqual([`split.html#lens-conflicts;lens-${l.id}`, `${translate('ar', 'sh.gal.side')}: ${l.ar}`]);
    }
    act(() => { closeGallery(); });
    vi.stubGlobal('matchMedia', (m: string) => ({ matches: m.includes('max-width: 760px'), media: m, addEventListener() {}, removeEventListener() {} }));
    openIt();
    expect(all('#gallery [data-k^="gal-side-"]')).toHaveLength(0);
  });

  test('the palette opens it, and every string exists in both languages', () => {
    renderShell();
    key(document.body, { key: '/', code: 'Slash' });
    const row = all('#pal-list .pal-opt').find((r) => r.querySelector('.pal-name')!.textContent === 'كل العدسات')!;
    fireEvent.click(row);
    expect(useShellUi.getState().gallery).toBe(true);
    for (const k of ['all', 'allTip', 'title', 'lead', 'search', 'cats', 'open', 'now', 'add', 'over', 'remove', 'side', 'views', 'none', 'soonNote']) {
      expect(translate('en', `sh.gal.${k}`), k).not.toBe(`sh.gal.${k}`);
      expect(translate('ar', `sh.gal.${k}`), k).toMatch(/[؀-ۿ]/);
      expect(translate('en', `sh.gal.${k}`), k).not.toMatch(/[؀-ۿ]/);
    }
  });
});
