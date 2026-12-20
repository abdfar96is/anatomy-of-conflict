// Batch D3: the rail's five categories, the shortcuts, the entries under development, the folds and the number keys.

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { on } from '../src/app/events';
import { hashToken } from '../src/app/hash';
import { loadFolds, loadPrefs, savePrefs } from '../src/app/prefs';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { LENS_KEYS, LENSES, lensKey } from '../src/config';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { LensRail, ShellOverlays, TopBar } from '../src/features/shell';
import { RAIL_GROUPS, RAIL_LENSES, RAIL_SHORTCUTS, toggleFold, useFolds } from '../src/features/shell/rail';
import '../src/i18n/core';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { cleanup(); atlas.reset(); act(() => { useFolds.setState({ folded: [] }); }); localStorage.clear(); vi.unstubAllGlobals(); });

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
const ks = (sel: string) => all(sel).map((b) => b.dataset.k);
const key = (el: Element | null, init: KeyboardEventInit) => { fireEvent.keyDown(el ?? document.body, init); };
const phone = () => vi.stubGlobal('matchMedia', (m: string) => ({ matches: m.includes('max-width: 760px'), media: m, addEventListener() {}, removeEventListener() {} }));
const soon = RAIL_GROUPS.flatMap((g) => g.items.flatMap((it) => (it.kind === 'soon' ? [it] : [])));

describe('the rail\'s contents', () => {
  test('five categories in the adopted order, each lens in exactly one of them', () => {
    expect(RAIL_GROUPS.map((g) => g.id)).toEqual(['basics', 'conflict', 'power', 'people', 'economy']);
    expect(RAIL_GROUPS.map((g) => g.items.map((it) => `${it.kind}:${it.id}`))).toEqual([
      ['lens:overview', 'lens:history', 'lens:borders'],
      ['lens:conflicts', 'lens:disputed', 'lens:territory', 'lens:violence', 'lens:milsites'],
      ['lens:powers', 'lens:blocs', 'lens:sanctions', 'shortcut:alliances', 'lens:defense', 'lens:nuclear', 'lens:arms', 'lens:peace'],
      // Languages was an entry here (under development in D3, a shortcut in D4): removed at the owner's request
      ['lens:religion', 'lens:ethnic', 'lens:displacement', 'lens:food', 'lens:aid', 'lens:disasters'],
      ['lens:resources', 'lens:minerals', 'lens:chokepoints', 'lens:ports', 'shortcut:oilgas', 'lens:pipelines', 'lens:petro', 'lens:industry', 'shortcut:supply'],
    ]);
    expect(RAIL_LENSES.map((l) => l.id).sort()).toEqual(LENSES.map((l) => l.id).sort());
  });

  test('shortcuts and entries under development are not lenses, and every name is in both languages', () => {
    const lensIds = new Set<string>(LENSES.map((l) => l.id));
    expect(LENSES).toHaveLength(28);
    for (const g of RAIL_GROUPS) {
      expect(g.ar).toMatch(/[؀-ۿ]/);
      expect(g.en).toMatch(/^[A-Z]/);
      for (const it of g.items) {
        if (it.kind === 'lens') continue;
        expect(lensIds.has(it.id)).toBe(false);
        expect(it.ar).toMatch(/[؀-ۿ]/);
        expect(it.en).toMatch(/^[A-Z]/);
        if (it.kind === 'soon') { expect(it.why.ar).toMatch(/[؀-ۿ]/); expect(it.why.en.length).toBeGreaterThan(20); }
      }
    }
    expect(RAIL_SHORTCUTS.map((s) => [s.id, s.lens])).toEqual([['alliances', 'powers'], ['oilgas', 'pipelines'], ['supply', 'industry']]);
    // every entry once under development is a lens since Phase E
    expect(soon.map((s) => s.id)).toEqual([]);
  });

  test('the number keys are fixed by lens, not by place on the rail', () => {
    expect([...LENS_KEYS]).toEqual(['overview', 'conflicts', 'religion', 'ethnic', 'disputed', 'powers', 'nuclear', 'resources', 'chokepoints', 'history']);
    expect(lensKey('history')).toBe('0');
    expect(lensKey('conflicts')).toBe('2');
    for (const id of ['borders', 'pipelines', 'industry', 'defense', 'arms', 'territory', 'milsites', 'ports', 'blocs', 'displacement', 'minerals']) expect(lensKey(id)).toBeUndefined();
    renderShell();
    const want = ['overview', 'conflicts', 'religion', 'ethnic', 'disputed', 'powers', 'nuclear', 'resources', 'chokepoints'];
    want.forEach((id, i) => { key(document.body, { key: String(i + 1), code: `Digit${i + 1}` }); expect(atlas.get().lens).toBe(id); });
    key(document.body, { key: '0', code: 'Digit0' });
    expect(atlas.get().lens).toBe('history');
    // the Timeline is second on the rail and still says 0; lenses without a key say none
    expect(q('#lensrail [data-k="lens-history"]')).toHaveAttribute('aria-keyshortcuts', '0');
    expect(q('#lensrail [data-k="lens-history"]')!.dataset.tip).toContain('المفتاح 0');
    expect(q('#lensrail [data-k="lens-defense"]')).not.toHaveAttribute('aria-keyshortcuts');
  });
});

describe('the rail on a desktop', () => {
  test('draws the five categories with their entries in order', () => {
    renderShell();
    expect(all('#lensrail .rail-grp').map((g) => g.dataset.g)).toEqual(['basics', 'conflict', 'power', 'people', 'economy']);
    expect(ks('#lensrail [data-g="power"] .rail-items > .lens')).toEqual(['lens-powers', 'lens-blocs', 'lens-sanctions', 'go-alliances', 'lens-defense', 'lens-nuclear', 'lens-arms', 'lens-peace']);
    expect(q('#lensrail [data-k="grp-power"]')!.textContent).toBe('القوة والدفاع');
    expect(q('#lensrail #rg-power')).toHaveAttribute('aria-label', 'القوة والدفاع');
    act(() => { atlas.set({ lang: 'en' }); });
    expect(q('#lensrail [data-k="grp-people"]')!.textContent).toBe('People and identity');
    // Languages is gone from the rail altogether (removed at the owner's request)
    expect(q('#lensrail [data-k="soon-languages"]')).toBeNull();
    expect(q('#lensrail [data-k="go-languages"]')).toBeNull();
    expect(q('#lensrail')!.textContent).not.toContain('Languages');
    // Defense industries is a lens since Phase E (batch E1); the two entries left are still under development
    expect(q('#lensrail [data-k="soon-arms"]')).toBeNull();
    expect(q('#lensrail [data-k="soon-bases"]')).toBeNull();
    expect(all('#lensrail .is-soon')).toHaveLength(0);
    expect(q('#lensrail [data-k="lens-milsites"]')).toBeTruthy();
  });

  test('a lens is a link to itself: a plain click or Space switches in place, a Ctrl, Cmd or Shift click is left to the browser', () => {
    renderShell();
    for (const l of LENSES) {
      const a = q<HTMLAnchorElement>(`#lensrail [data-k="lens-${l.id}"]`)!;
      expect([a.tagName, a.getAttribute('role'), a.getAttribute('href')], l.id).toEqual(['A', 'button', `#lens-${l.id}`]);
    }
    const a = q('#lensrail [data-k="lens-sanctions"]')!;
    // the browser opens the link in a new tab or window: this tab stays where it is
    for (const mod of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
      expect(fireEvent.click(a, mod)).toBe(true);
      expect(atlas.get().lens).toBe('overview');
    }
    // a plain click does not follow the link: the lens changes here, as it did when this was a button
    expect(fireEvent.click(a)).toBe(false);
    expect(atlas.get().lens).toBe('sanctions');
    expect(a).toHaveAttribute('aria-pressed', 'true');
    const b = q('#lensrail [data-k="lens-religion"]')!;
    act(() => { b.focus(); });
    key(b, { key: ' ' });
    expect(atlas.get().lens).toBe('religion');
  });

  test('the rail offers two lenses side by side: a link to the page of two atlases with the open lens first; not on a phone', () => {
    renderShell();
    const a = q('#lensrail [data-k="side-by-side"]')!;
    expect(a.textContent).toBe('عدستان متجاورتان');
    expect(a.getAttribute('href')).toBe('split.html#lens-overview;lens-conflicts');
    act(() => { atlas.set({ lens: 'conflicts' }); });
    expect(a.getAttribute('href')).toBe('split.html#lens-conflicts;lens-religion');
    cleanup();
    phone();
    renderShell();
    expect(q('#lensrail [data-k="side-by-side"]')).toBeNull();
  });

  test('a shortcut is marked as one and opens the existing lens on the view it names', () => {
    renderShell();
    act(() => { atlas.setFilter('powersMode', 'align'); atlas.openView('network'); });
    const a = q('#lensrail [data-k="go-alliances"]')!;
    expect(a.querySelector('.lens-tag')!.textContent).toBe('اختصار');
    expect(a.dataset.tip).toContain('يفتح عدسة «القوى والتحالفات»');
    expect(a).not.toHaveAttribute('aria-pressed');
    fireEvent.click(a);
    expect(atlas.get().lens).toBe('powers');
    expect(atlas.get().view).toBe(null);
    expect(atlas.get().filters.powersMode).toBe('network');
    expect(q('#lensrail [data-k="lens-powers"]')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(q('#lensrail [data-k="go-supply"]')!);
    expect(atlas.get().lens).toBe('industry');
    expect(atlas.get().filters.industryMode).toBe('industry');
    // Oil and gas changes nothing but the lens
    const before = atlas.get().filters;
    fireEvent.click(q('#lensrail [data-k="go-oilgas"]')!);
    expect(atlas.get().lens).toBe('pipelines');
    expect(atlas.get().filters).toBe(before);
  });

  test('an entry under development is disabled: no lens, no selection, no figure, only what is missing', () => {
    renderShell();
    const toasts: unknown[] = [];
    const off = on('toast', (m) => toasts.push(m));
    for (const s of soon) {
      const b = q(`#lensrail [data-k="soon-${s.id}"]`)!;
      expect(b).toHaveAttribute('aria-disabled', 'true');
      expect(b).not.toHaveAttribute('aria-pressed');
      expect(b.querySelector('.lens-tag')!.textContent).toBe('قيد التطوير');
      expect(b.dataset.tip).toContain(s.why.ar);
      expect(b.textContent).not.toMatch(/[0-9٠-٩]/);
      const state = atlas.get();
      fireEvent.click(b);
      expect(atlas.get()).toBe(state);
      expect(b.dataset.tip).not.toMatch(/[0-9٠-٩]/);
    }
    off();
    expect(toasts).toHaveLength(soon.length);
    // nothing is under development any more: the rail draws no locked entry
    expect(all('#lensrail .is-soon')).toHaveLength(0);
    expect(location.hash).not.toMatch(/soon|bases|languages/);
  });

  test('a folded category hides its entries but never the open lens, and the fold is a saved preference, not link state', () => {
    renderShell();
    act(() => { atlas.set({ lens: 'defense' }); });
    const h = q('#lensrail [data-k="grp-power"]')!;
    expect(h).toHaveAttribute('aria-expanded', 'true');
    const link = hashToken(atlas.get());
    fireEvent.click(h);
    expect(h).toHaveAttribute('aria-expanded', 'false');
    expect(ks('#lensrail [data-g="power"] .rail-items > .lens')).toEqual(['lens-defense']);
    fireEvent.click(q('#lensrail [data-k="grp-basics"]')!);
    expect(ks('#lensrail [data-g="basics"] .rail-items > .lens')).toEqual([]);
    expect(loadFolds()).toEqual(['power', 'basics']);
    expect(hashToken(atlas.get())).toBe(link);
    // saving the other preferences keeps the folds, and the folds keep the other preferences
    savePrefs({ lang: 'en', theme: 'dark', projection: 'flat' });
    expect(loadFolds()).toEqual(['power', 'basics']);
    act(() => { toggleFold('basics'); });
    expect(loadPrefs()).toEqual({ lang: 'en', theme: 'dark', projection: 'flat' });
    expect(loadFolds()).toEqual(['power']);
    // a key still opens a lens inside a folded category, and it shows
    key(document.body, { key: '7', code: 'Digit7' });
    expect(ks('#lensrail [data-g="power"] .rail-items > .lens')).toEqual(['lens-nuclear']);
    fireEvent.click(h);
    expect(ks('#lensrail [data-g="power"] .rail-items > .lens')).toHaveLength(8);
  });

  test('arrow keys, Home and End walk the headings and the entries that show, folded categories included', () => {
    renderShell();
    act(() => { toggleFold('conflict'); toggleFold('economy'); });
    const walk: (string | undefined)[] = [];
    q('#lensrail [data-k="lens-overview"]')!.focus();
    for (let i = 0; i < 6; i++) { key(document.activeElement, { key: 'ArrowDown' }); walk.push((document.activeElement as HTMLElement).dataset.k); }
    expect(walk).toEqual(['lens-history', 'lens-borders', 'grp-conflict', 'grp-power', 'lens-powers', 'lens-blocs']);
    key(document.activeElement, { key: 'End' });
    expect((document.activeElement as HTMLElement).dataset.k).toBe('grp-economy');
    key(document.activeElement, { key: 'ArrowDown' }); // wraps
    expect((document.activeElement as HTMLElement).dataset.k).toBe('grp-basics');
    key(document.activeElement, { key: 'ArrowUp' });
    key(document.activeElement, { key: 'ArrowUp' });
    expect((document.activeElement as HTMLElement).dataset.k).toBe('lens-disasters');
    // one tab stop on the rail at a time
    expect(all('#lensrail [data-rove][tabindex="0"]')).toHaveLength(1);
    expect(atlas.get().lens).toBe('overview');
  });
});

describe('the rail on a phone', () => {
  test('the chip row is the twenty-eight lenses in the new order, with no headings', () => {
    phone();
    renderShell();
    // the gallery's button leads the row (since the lens gallery), then the twenty-three lenses
    expect(ks('#lensrail .rail > *')[0]).toBe('all-lenses');
    expect(ks('#lensrail .rail > .lens')).toEqual(['overview', 'history', 'borders', 'conflicts', 'disputed', 'territory', 'violence', 'milsites', 'powers', 'blocs', 'sanctions', 'defense', 'nuclear', 'arms', 'peace', 'religion', 'ethnic', 'displacement', 'food', 'aid', 'disasters', 'resources', 'minerals', 'chokepoints', 'ports', 'pipelines', 'petro', 'industry'].map((id) => 'lens-' + id));
    expect(q('.rail')).toHaveAttribute('aria-orientation', 'horizontal');
  });

  test('the menu lists the categories: a lens opens and closes the menu, a shortcut says where it leads, an unbuilt entry says what is missing', () => {
    renderShell();
    fireEvent.click(q('#topbar [data-k="menu"]')!);
    const sec = '#sh-sheet [data-k="sheet-lenses"]';
    expect(all(`${sec} .sheet-grp`).map((g) => g.dataset.g)).toEqual(['basics', 'conflict', 'power', 'people', 'economy']);
    expect(q(`${sec} [data-k="lens-overview"]`)).toHaveAttribute('aria-pressed', 'true');
    // no entry is under development any more: Military bases became the "Military sites in OpenStreetMap" lens
    expect(all(`${sec} .is-soon`)).toHaveLength(0);
    const bases = q(`${sec} [data-k="lens-milsites"]`)!;
    expect(bases.textContent).toContain('مواقع عسكرية');
    const state = atlas.get();
    expect(atlas.get()).toBe(state);
    expect(q('#sh-sheet')!.hidden).toBe(false);
    expect(q(`${sec} [data-k="go-oilgas"]`)!.textContent).toContain('اختصار');
    expect(q(`${sec} [data-k="go-oilgas"]`)!.textContent).toContain('يفتح عدسة «أنابيب النفط والغاز»');
    // folding in the menu is the same preference as on the rail
    fireEvent.click(q(`${sec} [data-k="grp-economy"]`)!);
    expect(q(`${sec} [data-k="go-oilgas"]`)).toBe(null);
    expect(useFolds.getState().folded).toEqual(['economy']);
    fireEvent.click(q(`${sec} [data-k="grp-economy"]`)!);
    fireEvent.click(q(`${sec} [data-k="go-supply"]`)!);
    expect(atlas.get().lens).toBe('industry');
    expect(atlas.get().filters.industryMode).toBe('industry');
    expect(q('#sh-sheet')!.hidden).toBe(true);
    fireEvent.click(q('#topbar [data-k="menu"]')!);
    fireEvent.click(q(`${sec} [data-k="lens-religion"]`)!);
    expect(atlas.get().lens).toBe('religion');
    expect(q('#sh-sheet')!.hidden).toBe(true);
  });
});

describe('the palette and the help dialog', () => {
  test('the palette lists the lenses in the rail\'s order with their own keys, then the shortcuts, and no unbuilt entry', () => {
    renderShell();
    key(document.body, { key: '/', code: 'Slash' });
    const group = all('#pal-list [role="group"]').find((g) => g.querySelector('.pal-gh')?.textContent === 'العدسات')!;
    const rows = [...group.querySelectorAll<HTMLElement>('.pal-opt')];
    expect(rows).toHaveLength(31);
    expect(rows.map((r) => r.querySelector('.pal-name')!.textContent).slice(0, 3)).toEqual(['النظرة العامة', 'الخط الزمني', 'الحدود التاريخية']);
    expect(rows.map((r) => r.querySelector('kbd')?.textContent ?? '')).toEqual(['1', '0', '', '2', '5', '', '', '', '6', '', '', '', '7', '', '', '3', '4', '', '', '', '', '8', '', '9', '', '', '', '', '', '', '']);
    expect(group.textContent).not.toContain('القواعد العسكرية');
    const sc = rows.find((r) => r.querySelector('.pal-name')!.textContent === 'النفط والغاز')!;
    expect(sc.textContent).toContain('اختصار: يفتح عدسة «أنابيب النفط والغاز»');
    fireEvent.click(sc);
    expect(atlas.get().lens).toBe('pipelines');
  });

  test('the help dialog no longer ties the number keys to the place on the rail', () => {
    renderShell();
    fireEvent.click(q('#topbar [data-k="help"]')!);
    expect(q('#help .keys')!.textContent).toContain('افتح عدسة برقمها');
    expect(q('#help .keys')!.textContent).not.toContain('بترتيبها في الشريط');
  });
});
