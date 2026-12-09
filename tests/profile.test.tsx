// Phase D batch 1: the country profile's defense spending section and its Actors tab, from data the atlas already holds.
import { act, fireEvent, render, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { atlas } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import type { DB } from '../src/data/types';
import { Dossier } from '../src/features/dossier';
import { milRank } from '../src/features/dossier/kinds/country';
import '../src/i18n/core';
import { fmtGdp, fmtPct } from '../src/i18n/format';
import { translate } from '../src/i18n/strings';
import { readRaw } from './helpers/readRaw';

let db: DB;
beforeAll(() => { db = build(readRaw()); });
afterEach(() => { atlas.reset(); localStorage.clear(); });

const withDb = (ui: ReactNode) => render(<DbContext.Provider value={db}>{ui}</DbContext.Provider>);
const open = (iso: string, lang: 'ar' | 'en' = 'en') => { atlas.set({ lang }); withDb(<Dossier />); act(() => { atlas.select('country', iso, { fly: false }); }); };
const tab = (id: string) => act(() => { fireEvent.click(document.getElementById(`dz-tab-${id}`)!); });
const panel = () => document.getElementById('dz-panel')!;
const tr = (lang: 'ar' | 'en', key: string, vars?: Record<string, string | number>) => translate(lang, key, vars);

describe('Defense spending in the country profile', () => {
  test('the rank counts only states with a published figure, the largest first', () => {
    const withFigure = [...db.countries.values()].filter((c) => c.military);
    expect(withFigure.length).toBe(Object.keys(db.raw.military.values).length);
    const top = withFigure.reduce((a, b) => (b.military!.usd > a.military!.usd ? b : a));
    expect(milRank(db, top.iso3)).toEqual({ rank: 1, of: withFigure.length });
    const none = [...db.countries.values()].find((c) => !c.military)!;
    expect(milRank(db, none.iso3)).toBeNull();
    // every rank from 1 to n is used once
    const ranks = withFigure.map((c) => milRank(db, c.iso3)!.rank).sort((a, b) => a - b);
    expect(ranks).toEqual(withFigure.map((_, i) => i + 1));
  });

  test.each(['en', 'ar'] as const)('a state with a figure shows the record\'s own numbers and names SIPRI (%s)', (lang) => {
    open('SAU', lang);
    const m = db.countries.get('SAU')!.military!;
    const text = panel().textContent!;
    expect(text).toContain(tr(lang, 'dz.df.title'));
    expect(text).toContain(fmtGdp(m.usd / 1e6, lang));
    expect(text).toContain(fmtPct(m.gdp!, lang, 1));
    expect(text).toContain(tr(lang, 'dz.df.note'));
    const links = [...panel().querySelectorAll<HTMLAnchorElement>('a')].map((a) => a.href);
    expect(links).toContain(db.military.url);
    expect(links).toContain(db.military.urlGdp);
  });

  test('the share of the world total is shown only for a figure of the world total\'s year', () => {
    const other = [...db.countries.values()].find((c) => c.military && c.military.y !== db.military.world.y)!;
    expect(other).toBeTruthy();
    open(other.iso3);
    expect(panel().textContent).toContain(tr('en', 'dz.df.rank'));
    expect(panel().textContent).not.toContain(tr('en', 'dz.df.share'));
  });

  test('a state SIPRI publishes nothing for says so and shows no number', () => {
    const none = [...db.countries.values()].find((c) => !c.military && c.iso3 === 'PRK') ?? [...db.countries.values()].find((c) => !c.military)!;
    open(none.iso3);
    const text = panel().textContent!;
    expect(text).toContain(tr('en', 'dz.df.none'));
    expect(text).not.toContain(tr('en', 'dz.df.rank'));
    expect(text).not.toContain(tr('en', 'dz.df.usd'));
  });

  test('with a year chosen the section says the figure is the latest one, not that year\'s', () => {
    atlas.set({ year: 1980, yearFilter: true });
    open('SAU');
    expect(panel().textContent).toContain(tr('en', 'dz.df.today', { y: db.countries.get('SAU')!.military!.y }));
  });

  test('the map button opens the powers lens on military spending', () => {
    open('SAU');
    act(() => { fireEvent.click(panel().querySelector('[data-act="defense-map"]')!); });
    expect(atlas.get().lens).toBe('powers');
    expect(atlas.get().filters.powersMode).toBe('spend');
    expect(atlas.get().selection).toEqual({ kind: 'country', id: 'SAU' });
  });
});

describe('Actors in the country profile', () => {
  test('the tab counts the actors recorded in the state and lists each under its type', () => {
    open('SYR');
    const here = db.graph.actors.filter((a) => a.countries.includes('SYR'));
    expect(here.length).toBeGreaterThan(0);
    expect(document.getElementById('dz-tab-actors')!.textContent).toContain(String(here.length));
    tab('actors');
    expect(panel().querySelectorAll('.dz-ca-g button').length).toBe(here.length);
    for (const a of here) expect(panel().textContent).toContain(a.en);
    for (const g of panel().querySelectorAll<HTMLElement>('.dz-ca-g')) {
      const ty = g.dataset.type!;
      expect(g.textContent).toContain(db.graph.actorTypes.get(ty)!.en);
      expect(within(g).getAllByRole('button').length).toBe(here.filter((a) => a.type === ty).length);
    }
  });

  test('an actor chip opens the actor\'s own file', () => {
    open('SYR');
    tab('actors');
    act(() => { fireEvent.click(within(panel().querySelector<HTMLElement>('.dz-ca-g')!).getAllByRole('button')[0]!); });
    expect(atlas.get().selection?.kind).toBe('actor');
    expect(db.graph.actorById.get(atlas.get().selection!.id)!.countries).toContain('SYR');
  });

  test('the state\'s links are the records that name it, each with its basis and evidence', () => {
    open('IRN');
    tab('actors');
    // with no year chosen every record shows, an ended link with its period (as the actor's own file does)
    const pool = db.graph.linksFor('state:IRN');
    expect(pool.length).toBeGreaterThan(0);
    const rows = panel().querySelectorAll('.dz-kg-link');
    expect(rows.length).toBe(pool.length);
    for (const r of rows) expect(r.querySelector('.pill')).not.toBeNull();
    expect(panel().textContent).toContain(tr('en', 'dz.kg.linksNote'));
  });

  test('with a year chosen only the links in force that year show, and the undated ones are counted', () => {
    atlas.set({ year: 1985, yearFilter: true });
    open('IRN');
    tab('actors');
    const pool = db.graph.linksFor('state:IRN');
    const inForce = pool.filter((l) => l.validFrom && +l.validFrom.slice(0, 4) <= 1985 && (!l.validTo || +l.validTo.slice(0, 4) >= 1985));
    expect(panel().querySelectorAll('.dz-kg-link').length).toBe(inForce.length);
    expect(panel().textContent).toContain(tr('en', 'dz.ca.hereNoteYear'));
  });

  test('a state no actor record names says so in both languages and lists nothing', () => {
    const named = new Set(db.graph.actors.flatMap((a) => a.countries));
    const linked = new Set(db.graph.links.flatMap((l) => [l.from, l.to]));
    const none = [...db.countries.values()].find((c) => !named.has(c.iso3) && !linked.has(`state:${c.iso3}`))!;
    for (const lang of ['en', 'ar'] as const) {
      open(none.iso3, lang);
      tab('actors');
      expect(panel().textContent).toContain(tr(lang, 'dz.ca.none', { n: db.graph.actors.length }));
      expect(panel().querySelectorAll('.dz-ca-g, .dz-kg-link').length).toBe(0);
      document.body.innerHTML = '';
      atlas.reset();
    }
  });
});
