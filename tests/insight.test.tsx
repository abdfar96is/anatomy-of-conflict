// The two shared reading panels (batch C5): what each lens contributes to "Across lenses", the four categories of
// "Why here?" on real data, the evidence drawer, the shared year, the wording (overlap is never cause) and the link.

import fs from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { hashToken, parseHash } from '../src/app/hash';
import { atlas, initialState, type AtlasState } from '../src/app/store';
import { DbContext } from '../src/app/useT';
import { build } from '../src/data/build';
import { refName, refTarget } from '../src/data/entities';
import { buildEnergy, setEnergy, type Energy, type EnergyMeta } from '../src/data/energy';
import { setIndustry } from '../src/data/industry';
import { inYear, setPower } from '../src/data/power';
import { blocsOf, conflictsInTime, driversInTime, eventLinksInTime, eventsInTime, tiesAmong, tiesOf, type Clock } from '../src/data/time';
import type { Topology } from '../src/data/topo';
import type { DB, Kind } from '../src/data/types';
import { WHY_KINDS, driversFor, eventLinksFor, whyHere, whyRef } from '../src/data/why';
import { Dossier } from '../src/features/dossier';
import { CROSS_KINDS, crossLens, placeStates, sectionCount, type CrossItem, type CrossSection } from '../src/features/dossier/crosslens';
import { CROSS_CAP } from '../src/features/dossier/insight';
import '../src/features/dossier/strings';
import { unitsInYear } from '../src/features/map/engine/scene';
import { OVERLAYS, type OverlayId } from '../src/features/map/overlays';
import '../src/i18n/core';
import { translate } from '../src/i18n/strings';
import { DATA_DIR, readRaw } from './helpers/readRaw';

const read = (f: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
let db: DB, E: Energy;
beforeAll(() => {
  db = build(readRaw());
  E = buildEnergy(read('energy/pipelines.topo.json') as Topology, read('energy/lng.json'), read('energy/meta.json') as EnergyMeta, read('energy/fields.json'));
});
afterEach(() => { atlas.reset(); localStorage.clear(); setEnergy(null); setPower(null); setIndustry(null); vi.unstubAllGlobals(); history.replaceState(null, '', '#'); });

const OFF: Clock = { on: false, year: 0 }, Y = 1980, AT: Clock = { on: true, year: Y };
const en = (key: string, vars?: Record<string, string | number>) => translate('en', key, vars);
const ar = (key: string, vars?: Record<string, string | number>) => translate('ar', key, vars);
const sec = (x: { sections: CrossSection[] }, lens: OverlayId) => x.sections.find((s) => s.lens === lens)!;
const recs = (s: CrossSection, kind?: Kind, f: (i: CrossItem) => boolean = () => true) =>
  s.items.filter((i) => i.t === 'rec' && (!kind || i.kind === kind) && f(i)).map((i) => (i as { id: string }).id).sort();
const sorted = (xs: string[]) => [...xs].sort();

const withDb = () => render(<DbContext.Provider value={db}><Dossier /></DbContext.Provider>);
const pick = (kind: Kind, id: string) => act(() => { atlas.select(kind, id, { fly: false }); });
const tab = (id: string) => { fireEvent.click(document.getElementById(`dz-tab-${id}`)!); };
const body = () => document.getElementById('dz-panel')!;
const qa = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const q = (sel: string) => document.querySelector<HTMLElement>(sel);
const xl = (lens: OverlayId) => document.getElementById(`dz-a-xl-${lens}`)!;

// Words that state a cause. "Across lenses" may use none of them outside its one standing line, which denies cause.
const CAUSAL_EN = /\b(because|caus\w*|due to|leads? to|led to|results? in|resulting|driv\w*|trigger\w*|explain\w*|therefore|hence|thus|why|fuel\w*|provok\w*|spark\w*)\b/i;
const CAUSAL_AR = /سبب|يؤدّي|يؤدي|أدّى|أدى إلى|نتيجة|نتج|لأنّ|لأن |دافع|دوافع|يفسّر|لماذا|أشعل|مهّد|بفعل|جرّاء/;

describe('Across lenses: what each lens contributes', () => {
  test('every lens layer of the registry has one section, conflicts first; nothing else is added', () => {
    const x = crossLens(db, { kind: 'country', id: 'IRN' }, OFF);
    expect(x.sections[0]!.lens).toBe('conflicts');
    expect(sorted(x.sections.map((s) => s.lens))).toEqual(sorted(OVERLAYS.map((o) => o.id)));
    expect(x.states).toEqual(['IRN']);
  });

  test.each(['IRN', 'SAU', 'RUS', 'IND'])('a state (%s): each lens lists the state’s own records, all tied to it by the data', (iso) => {
    const c = db.countries.get(iso)!, x = crossLens(db, { kind: 'country', id: iso }, OFF);
    for (const s of x.sections) expect(s.items.every((i) => i.tier === 'linked')).toBe(true);
    const cf = sec(x, 'conflicts');
    expect(recs(cf, 'conflict', (i) => i.role === 'party')).toEqual(sorted(c.conflicts));
    expect(recs(cf, 'conflict', (i) => i.role === 'external')).toEqual(sorted(c.external.filter((id) => !c.conflicts.includes(id))));
    // rule 6: what a state holds and what it only claims are kept apart, as the data records them
    const d = sec(x, 'disputed');
    expect(recs(d, 'disputed', (i) => i.role === 'holds')).toEqual(sorted(c.disputed));
    expect(recs(d, 'disputed', (i) => i.role === 'claims')).toEqual(sorted(c.claims.filter((id) => !c.disputed.includes(id))));
    expect(recs(sec(x, 'ethnic'), 'group')).toEqual(sorted(c.groups));
    expect(recs(sec(x, 'chokepoints'), 'choke')).toEqual(sorted(c.chokepoints));
    expect(recs(sec(x, 'events'), 'event')).toEqual(sorted(c.events));
    const res = sec(x, 'resources');
    expect(recs(res, 'site')).toEqual(sorted(c.sites));
    expect(res.items.filter((i) => i.t === 'res').map((i) => (i as { entry: unknown }).entry)).toEqual(c.resources);
    const nuc = sec(x, 'nuclear');
    expect(recs(nuc, 'plant')).toEqual(sorted(db.nuclear.plants.filter((p) => p.iso3 === iso).map((p) => p.id)));
    expect(recs(nuc, 'nsite')).toEqual(sorted((db.nuclear.sites ?? []).filter((s) => s.iso3 === iso).map((s) => s.id)));
    const arcs = sec(x, 'arcs');
    expect(sorted(arcs.items.filter((i) => i.t === 'tie').map((i) => (i as { edge: { id: string } }).edge.id))).toEqual(sorted(tiesOf(db, iso, OFF).shown.map((e) => e.id)));
    expect(recs(arcs, 'bloc')).toEqual(sorted(blocsOf(db, iso, OFF).shown.map((b) => b.id)));
  });

  test('a conflict: records the data enters against it are `linked`, the rest of its states’ records are `place`, never both', () => {
    for (const cf of db.conflicts) {
      const x = crossLens(db, { kind: 'conflict', id: cf.id }, OFF), S = new Set(cf.countries);
      expect(x.states).toEqual([...new Set(cf.countries)].filter((i) => db.countries.has(i)));
      // the conflict itself is never one of its own neighbours
      expect(recs(sec(x, 'conflicts'))).not.toContain(cf.id);
      expect(recs(sec(x, 'chokepoints'), 'choke', (i) => i.tier === 'linked')).toEqual(sorted(db.chokepoints.filter((p) => p.conflictIds?.includes(cf.id)).map((p) => p.id)));
      expect(recs(sec(x, 'chokepoints'), 'choke', (i) => i.tier === 'place')).toEqual(sorted(db.chokepoints.filter((p) => !p.conflictIds?.includes(cf.id) && (p.borderStates ?? []).some((i) => S.has(i))).map((p) => p.id)));
      expect(recs(sec(x, 'disputed'), 'disputed', (i) => i.tier === 'linked')).toEqual(sorted(cf.disputed));
      expect(recs(sec(x, 'events'), 'event', (i) => i.tier === 'linked')).toEqual(sorted(db.timeline.events.filter((e) => e.conflictIds?.includes(cf.id)).map((e) => e.id)));
      expect(recs(sec(x, 'nuclear'), 'plant', (i) => i.tier === 'linked')).toEqual(sorted(db.nuclear.plants.filter((p) => p.conflictIds?.includes(cf.id)).map((p) => p.id)));
      // the other conflicts and the peoples carry no entry against this file: they only share its states
      expect(sec(x, 'conflicts').items.every((i) => i.tier === 'place')).toBe(true);
      expect(sec(x, 'ethnic').items.every((i) => i.tier === 'place')).toBe(true);
      const ties = sec(x, 'arcs').items;
      expect(ties.every((i) => i.tier === 'place')).toBe(true);
      if (x.states.length > 1) expect(ties).toHaveLength(tiesAmong(db, x.states, OFF).shown.length);
      for (const s of x.sections) {
        const keys = s.items.map((i) => (i.t === 'rec' ? `${i.kind}:${i.id}` : i.t === 'tie' ? i.edge.id : `${i.entry.iso3}:${i.entry.type}`));
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
  });

  test('a disputed area stands on the states that hold it and those party to it; other kinds on the states they name', () => {
    const d = db.disputed.find((x) => x.rec?.parties?.length && x.rec.control?.length)!;
    const states = placeStates(db, { kind: 'disputed', id: d.id });
    for (const iso of [...d.rec!.control!, ...d.rec!.parties!].filter((i) => db.countries.has(i))) expect(states).toContain(iso);
    const p = db.chokepoints.find((x) => x.conflictIds?.length)!;
    expect(placeStates(db, { kind: 'choke', id: p.id })).toEqual((p.borderStates ?? []).filter((i) => db.countries.has(i)));
    // a chokepoint's own conflicts are tied to it; the others only share its states
    const cfs = sec(crossLens(db, { kind: 'choke', id: p.id }, OFF), 'conflicts');
    expect(recs(cfs, 'conflict', (i) => i.tier === 'linked')).toEqual(sorted(p.conflictIds!));
    expect(recs(crossLens(db, { kind: 'choke', id: p.id }, OFF).sections.find((s) => s.lens === 'chokepoints')!)).not.toContain(p.id);
    for (const kind of CROSS_KINDS) expect(['country', 'conflict', 'disputed', 'choke', 'event', 'group', 'actor', 'site', 'plant', 'nsite']).toContain(kind);
  });

  test('data that loads on demand is reported as not loaded, never as zero, and nothing is fetched to fill the panel', () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('no fetch')));
    vi.stubGlobal('fetch', fetchSpy);
    const x = crossLens(db, { kind: 'country', id: 'RUS' }, OFF);
    for (const lens of ['pipelines', 'industry'] as const) {
      expect(sec(x, lens).data).toBe('unloaded');
      expect(sec(x, lens).items).toEqual([]);
      expect(sec(x, lens).counts).toEqual([]);
    }
    // a historical unit carries no recorded link to today's states
    expect(sec(x, 'borders').data).toBe('unlinked');
    expect(sec(x, 'borders').items).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();

    // once the reader has loaded the pipelines (by turning the layer on), the panel lists the systems through the state
    const y = sec(crossLens(db, { kind: 'country', id: 'RUS' }, OFF, { energy: E }), 'pipelines');
    const through = E.pipes.filter((p) => p.countries.includes('RUS'));
    expect(y.data).toBe('ready');
    expect(y.items).toHaveLength(new Set(through.map((p) => p.system)).size);
    expect(y.counts.find((c) => c.key === 'dz.xl.n.segments')!.n).toBe(through.length);
    expect(y.counts.find((c) => c.key === 'dz.xl.n.lng')!.n).toBe(E.lng.filter((t) => t.iso3 === 'RUS').length);
    expect(sectionCount(y)).toBe(y.items.length);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('the shared year: dated lenses follow batch C2’s rules and count what they leave out; undated ones say they show today', () => {
    const iso = 'RUS', c = db.countries.get(iso)!, x = crossLens(db, { kind: 'country', id: iso }, AT, { energy: E }), now = crossLens(db, { kind: 'country', id: iso }, OFF, { energy: E });
    const cfs = conflictsInTime([...new Set([...c.conflicts, ...c.external])].map((id) => db.conflictById.get(id)!), AT);
    expect(recs(sec(x, 'conflicts'))).toEqual(sorted(cfs.shown.map((f) => f.id)));
    expect(sec(x, 'conflicts').outside).toBe(cfs.outside);
    expect(cfs.outside).toBeGreaterThan(0);
    const evs = eventsInTime(c.events.map((id) => db.eventById.get(id)!), AT);
    expect(recs(sec(x, 'events'))).toEqual(sorted(evs.shown.map((e) => e.id)));
    expect(sec(x, 'events').outside).toBe(evs.outside);
    // ties and blocs in force in 1980, ended ones (the Warsaw Pact) among them
    const ties = tiesOf(db, iso, AT), blocs = blocsOf(db, iso, AT), arcs = sec(x, 'arcs');
    expect(sorted(arcs.items.filter((i) => i.t === 'tie').map((i) => (i as { edge: { id: string } }).edge.id))).toEqual(sorted(ties.shown.map((e) => e.id)));
    expect(recs(arcs, 'bloc')).toEqual(sorted(blocs.shown.map((b) => b.id)));
    expect(recs(arcs, 'bloc')).toContain('warsaw-pact');
    expect(arcs.undated).toBe(ties.undated + blocs.undated);
    expect(arcs.outside).toBe(ties.outside + blocs.outside);
    // reactors: only the plants with a unit in service that year, as the map draws them
    const plants = db.nuclear.plants.filter((p) => p.iso3 === iso);
    expect(recs(sec(x, 'nuclear'), 'plant')).toEqual(sorted(plants.filter((p) => unitsInYear(p, Y).length).map((p) => p.id)));
    expect(recs(sec(x, 'nuclear'), 'plant').length).toBeLessThan(plants.length);
    expect(sec(x, 'nuclear').outside + sec(x, 'nuclear').undated).toBeGreaterThan(0);
    // pipelines: the segments begun by the year, as the map draws them; the undated are counted
    const through = E.pipes.filter((p) => p.countries.includes(iso)), pipes = sec(x, 'pipelines');
    expect(pipes.counts.find((k) => k.key === 'dz.xl.n.segments')!.n).toBe(through.filter((p) => inYear({ yearFilter: true, year: Y }, p.year)).length);
    expect(pipes.undated).toBe(through.filter((p) => !p.year).length);
    expect(pipes.undated + pipes.outside + pipes.counts[0]!.n).toBe(through.length);
    // lenses whose records carry no dates are not filtered: the same records, flagged as today's
    for (const lens of ['disputed', 'ethnic', 'resources', 'chokepoints'] as const) {
      expect(sec(x, lens).asToday).toBe(true);
      expect(sec(x, lens).items).toEqual(sec(now, lens).items);
      expect(sec(now, lens).asToday).toBe(false);
    }
    for (const s of now.sections) expect(s.undated + s.outside).toBe(0);
  });
});

describe('Why here?: the four categories on real data', () => {
  test('the tabs are the data’s own four categories', () => {
    expect(db.graph.driverCats.map((c) => c.id)).toEqual(['historical', 'economic', 'political', 'strategic']);
    expect(db.raw.drivers!.categories.map((c) => c.id)).toEqual(db.graph.driverCats.map((c) => c.id));
    expect(initialState().filters.whyTab).toBe(db.graph.driverCats[0]!.id);
  });

  test('each of the 40 conflicts: its own drivers, split across the four categories, every one with evidence', () => {
    expect(db.conflicts).toHaveLength(40);
    for (const cf of db.conflicts) {
      const w = whyHere(db, { kind: 'conflict', id: cf.id }, OFF), own = db.graph.driversOf(cf.id);
      expect(w.byCategory.map((c) => c.id)).toEqual(db.graph.driverCats.map((c) => c.id));
      expect(w.pool).toBe(own.length);
      expect(w.pool).toBeGreaterThanOrEqual(8);
      expect(sorted(w.byCategory.flatMap((c) => c.drivers.map((d) => d.id)))).toEqual(sorted(own.map((d) => d.id)));
      for (const c of w.byCategory) {
        expect(c.drivers.length).toBeGreaterThan(0);
        for (const d of c.drivers) { expect(d.category).toBe(c.id); expect(d.evidence?.length).toBeGreaterThan(0); expect(['documented', 'assessed']).toContain(d.basis); }
      }
      // the links between its events: each touches one of its events, and each is sourced
      const evs = new Set(cf.events);
      for (const l of eventLinksFor(db, { kind: 'conflict', id: cf.id })) { expect(evs.has(l.from) || evs.has(l.to)).toBe(true); expect(l.evidence?.length).toBeGreaterThan(0); }
    }
    // the few sequence-only links with no evidence attached are left out of the panel and counted, never shown as reasons
    const bare = db.graph.eventLinks.filter((l) => !l.evidence?.length);
    expect(bare.every((l) => l.type === 'precededBy' && l.basis === 'assessed')).toBe(true);
    const cf = db.conflicts.find((c) => bare.some((l) => c.events.includes(l.from) || c.events.includes(l.to)));
    if (cf) {
      const w = whyHere(db, { kind: 'conflict', id: cf.id }, OFF);
      expect(w.unsourcedLinks).toBeGreaterThan(0);
      expect(w.eventLinks.shown.some((l) => !l.evidence?.length)).toBe(false);
    }
  });

  test('any other record: only the drivers that name it, and none where the data names none', () => {
    const named = (ref: string) => db.graph.drivers.filter((d) => d.entities.includes(ref));
    expect(driversFor(db, { kind: 'country', id: 'IRN' })).toEqual(named('state:IRN'));
    expect(named('state:IRN').length).toBeGreaterThan(0);
    expect(whyRef(db, { kind: 'country', id: 'IRN' })).toBe('state:IRN');
    // a disputed area matched to a Natural Earth polygon is named in the drivers by its record's id, and found by it
    const area = db.disputed.find((d) => d.rec && d.rec.id !== d.id && named(`disputed:${d.rec.id}`).length)!;
    expect(area).toBeTruthy();
    expect(whyRef(db, { kind: 'disputed', id: area.id })).toBe(`disputed:${area.rec!.id}`);
    expect(driversFor(db, { kind: 'disputed', id: area.id })).toEqual(named(`disputed:${area.rec!.id}`));
    expect(refTarget(db, `disputed:${area.rec!.id}`)).toEqual({ kind: 'disputed', id: area.id });
    expect(refName(db, `disputed:${area.rec!.id}`, 'en')).toBe(area.nameEn);
    // every disputed area a driver names resolves to a file
    for (const d of db.graph.drivers) for (const e of d.entities) if (e.startsWith('disputed:')) expect(refTarget(db, e), e).not.toBeNull();
    expect(driversFor(db, { kind: 'choke', id: 'hormuz' })).toEqual(named('choke:hormuz'));
    const actor = db.graph.actors.find((a) => named(`actor:${a.id}`).length)!;
    expect(driversFor(db, { kind: 'actor', id: actor.id })).toEqual(named(`actor:${actor.id}`));
    // a state no driver names has no reasons: nothing is inferred from what lies in it
    const bare = [...db.countries.values()].find((c) => !named(`state:${c.iso3}`).length && !c.events.length && (c.conflicts.length || c.chokepoints.length || c.groups.length))!;
    expect(bare).toBeTruthy();
    const w = whyHere(db, { kind: 'country', id: bare.iso3 }, OFF);
    expect(w.pool).toBe(0);
    expect(w.byCategory.every((c) => !c.drivers.length)).toBe(true);
    expect(w.eventLinks.shown).toEqual([]);
    for (const kind of WHY_KINDS) expect(CROSS_KINDS).toContain(kind);
  });

  test('the shared year: drivers from their start, event links once both events had happened, the undated counted', () => {
    for (const sel of [{ kind: 'country' as Kind, id: 'IRN' }, { kind: 'conflict' as Kind, id: 'israel-palestine' }]) {
      const w = whyHere(db, sel, AT), d = driversInTime(driversFor(db, sel), AT), l = eventLinksInTime(db, eventLinksFor(db, sel), AT);
      expect(w.drivers).toEqual(d);
      expect(w.eventLinks).toEqual(l);
      expect(d.shown.length).toBeLessThan(w.pool);
      expect(d.shown.length + d.undated + d.outside).toBe(w.pool);
      expect(w.byCategory.reduce((n, c) => n + c.drivers.length, 0)).toBe(d.shown.length);
      for (const x of d.shown) expect(Number((x.from ?? x.to)!.slice(0, 4))).toBeLessThanOrEqual(Y);
    }
    expect(whyHere(db, { kind: 'conflict', id: 'israel-palestine' }, AT).eventLinks.outside).toBeGreaterThan(0);
  });
});

describe('the panels in the dossier', () => {
  test('a conflict has "Why here?" where its Drivers tab was, and "Across lenses"; a kind with one panel gains tabs', () => {
    atlas.set({ lang: 'en' });
    withDb();
    pick('conflict', 'sudan');
    const ids = qa('#dossier .dz-tabs [role="tab"]').map((b) => b.dataset.tab);
    expect(ids).toEqual(['status', 'parties', 'roots', 'why', 'energy', 'related', 'cross']);
    expect(document.getElementById('dz-tab-why')).toHaveTextContent(en('dz.t.why'));
    expect(document.getElementById('dz-tab-cross')).toHaveTextContent(en('dz.t.cross'));
    pick('choke', 'hormuz');
    expect(qa('#dossier .dz-tabs [role="tab"]').map((b) => b.dataset.tab)).toEqual(['main', 'cross', 'why']);
    expect(document.getElementById('dz-tab-main')).toHaveTextContent(en('dz.t.main'));
    // a bloc stands on too many states to be a place: it keeps its single panel
    pick('bloc', 'gcc');
    expect(q('#dossier [role="tablist"]')).toBeNull();
  });

  test('four tabs with their counts; a tab shows its category’s drivers, each with its basis and a sources button', () => {
    atlas.set({ lang: 'en' });
    withDb();
    pick('conflict', 'sudan');
    tab('why');
    const w = whyHere(db, { kind: 'conflict', id: 'sudan' }, OFF);
    const tabs = qa('#dz-panel .dz-wy-tabs [role="tab"]');
    expect(tabs.map((b) => b.dataset.wy)).toEqual(['historical', 'economic', 'political', 'strategic']);
    expect(tabs.map((b) => Number(b.querySelector('.n')!.textContent))).toEqual(w.byCategory.map((c) => c.drivers.length));
    expect(Number(q('#dz-tab-why .n')!.textContent)).toBe(w.pool);
    for (const c of w.byCategory) {
      fireEvent.click(q(`#dz-panel [data-wy="${c.id}"]`)!);
      expect(atlas.get().filters.whyTab).toBe(c.id);
      expect(q(`#dz-panel [data-wy="${c.id}"]`)).toHaveAttribute('aria-selected', 'true');
      const rows = qa('#dz-panel .dz-kg-driver');
      expect(rows.map((r) => r.id.replace('dz-driver-', ''))).toEqual(c.drivers.map((d) => d.id));
      rows.forEach((r, i) => {
        const d = c.drivers[i]!;
        expect(r).toHaveTextContent(d.en);
        // rule 4: documented and assessed are never shown alike
        expect(r.querySelector('.dz-basis')).toHaveTextContent(en(d.basis === 'assessed' ? 'dz.kg.assessed' : 'dz.kg.doc'));
        expect(r.querySelector('.dz-basis')!.classList.contains('is-assessed')).toBe(d.basis === 'assessed');
        expect(r.querySelector('[data-act="evidence"]')).toHaveTextContent(en('dz.evd.open', { n: d.evidence!.length }));
      });
    }
    // the sourced links between its events sit under the historical tab, each with its type and basis
    fireEvent.click(q('#dz-panel [data-wy="historical"]')!);
    const links = qa('#dz-a-chain .dz-wy-link');
    expect(links).toHaveLength(w.eventLinks.shown.length);
    links.forEach((r, i) => {
      const l = w.eventLinks.shown[i]!;
      expect(r.dataset.type).toBe(l.type);
      expect(r).toHaveTextContent(en(`dz.kg.el.${l.type}.out`));
      expect(r.querySelector('.dz-basis')).toHaveTextContent(en(l.basis === 'assessed' ? 'dz.kg.assessed' : 'dz.kg.doc'));
    });
    if (links.length) expect(document.getElementById('dz-a-chain')).toHaveTextContent(en('dz.wy.chainNote'));
  });

  test('evidence is two clicks from any conflict: the tab, then an item’s sources, open its evidence with the quote', () => {
    atlas.set({ lang: 'en' });
    withDb();
    for (const cf of db.conflicts) {
      atlas.setFilter('dzPanel', null);
      pick('conflict', cf.id);
      expect(q('#dz-evd')).toBeNull();
      tab('why'); // click 1
      const first = whyHere(db, { kind: 'conflict', id: cf.id }, OFF).byCategory[0]!.drivers[0]!;
      fireEvent.click(q(`#dz-driver-${first.id} [data-act="evidence"]`)!); // click 2
      const drawer = q('#dz-evd')!;
      expect(drawer).toHaveAttribute('role', 'dialog');
      expect(drawer).toHaveTextContent(first.en);
      const hrefs = [...drawer.querySelectorAll<HTMLAnchorElement>('.dz-cite a')].map((a) => a.getAttribute('href'));
      expect(hrefs).toEqual(first.evidence!.map((e) => e.url));
      const quote = first.evidence!.find((e) => e.quote)?.quote;
      if (quote) expect(drawer).toHaveTextContent(quote);
    }
  });

  test('the drawer: an assessment is labelled as one, closing returns to the item, and one item is open at a time', () => {
    atlas.set({ lang: 'en' });
    withDb();
    const cf = db.conflicts.find((c) => { const w = whyHere(db, { kind: 'conflict', id: c.id }, OFF).byCategory[0]!.drivers; return w.some((d) => d.basis === 'assessed') && w.some((d) => d.basis === 'documented'); })!;
    const list = whyHere(db, { kind: 'conflict', id: cf.id }, OFF).byCategory[0]!.drivers;
    const assessed = list.find((d) => d.basis === 'assessed')!, documented = list.find((d) => d.basis === 'documented')!;
    pick('conflict', cf.id);
    tab('why');
    const btn = (id: string) => q(`#dz-driver-${id} [data-act="evidence"]`)!;
    fireEvent.click(btn(assessed.id));
    expect(q('#dz-evd .dz-basis')).toHaveTextContent(en('dz.kg.assessed'));
    expect(q('#dz-evd')).toHaveTextContent(en('dz.evd.assessed'));
    expect(btn(assessed.id)).toHaveAttribute('aria-expanded', 'true');
    expect(document.activeElement).toBe(q('#dz-evd [data-act="evd-close"]'));
    fireEvent.click(btn(documented.id));
    expect(qa('#dz-evd')).toHaveLength(1);
    expect(q('#dz-evd .dz-basis')).toHaveTextContent(en('dz.kg.doc'));
    expect(q('#dz-evd')).not.toHaveTextContent(en('dz.evd.assessed'));
    expect(btn(assessed.id)).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(q('#dz-evd')!, { key: 'Escape' });
    expect(q('#dz-evd')).toBeNull();
    expect(document.activeElement).toBe(btn(documented.id));
    // the file itself stays open
    expect(document.getElementById('dossier')).not.toHaveAttribute('hidden');
    fireEvent.click(btn(documented.id));
    fireEvent.click(q('#dz-evd [data-act="evd-close"]')!);
    expect(q('#dz-evd')).toBeNull();
  });

  test('a state: the drivers that name it, each with the file it belongs to; a state no driver names says so and shows nothing else', () => {
    atlas.set({ lang: 'en' });
    withDb();
    pick('country', 'IRN');
    tab('why');
    const w = whyHere(db, { kind: 'country', id: 'IRN' }, OFF);
    expect(body()).toHaveTextContent(en('dz.wy.lead', { name: 'Iran' }));
    const rows = qa('#dz-panel .dz-kg-driver');
    expect(rows.map((r) => r.id.replace('dz-driver-', ''))).toEqual(w.byCategory[0]!.drivers.map((d) => d.id));
    rows.forEach((r, i) => expect(r.querySelector('[data-sel-kind="conflict"]')!.getAttribute('data-sel-id')).toBe(w.byCategory[0]!.drivers[i]!.conflictId));

    const bare = [...db.countries.values()].find((c) => !driversFor(db, { kind: 'country', id: c.iso3 }).length && !c.events.length && (c.conflicts.length || c.chokepoints.length || c.groups.length))!;
    pick('country', bare.iso3);
    expect(q('#dz-tab-why')).toHaveAttribute('aria-selected', 'true');
    expect(body()).toHaveTextContent(en('dz.wy.none', { name: db.nameOf('country', bare.iso3, 'en') }));
    expect(qa('#dz-panel .dz-kg-driver, #dz-panel .dz-wy-link, #dz-panel .dz-wy-tabs, #dz-panel [data-act="evidence"]')).toEqual([]);
    expect(Number(q('#dz-tab-why .n')!.textContent)).toBe(0);
  });

  test('Across lenses on screen: a section per lens, unloaded data said to be unloaded, and a lens layer one press away', () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('no fetch')));
    vi.stubGlobal('fetch', fetchSpy);
    atlas.set({ lang: 'en', lens: 'conflicts' });
    withDb();
    pick('country', 'IRN');
    tab('cross');
    const x = crossLens(db, { kind: 'country', id: 'IRN' }, OFF);
    expect(qa('#dz-panel .dz-xl-sec').map((s) => s.dataset.lens)).toEqual(x.sections.map((s) => s.lens));
    expect(q('#dz-panel .dz-xl-rule')).toHaveTextContent(en('dz.xl.rule'));
    for (const lens of ['pipelines', 'industry'] as const) {
      expect(xl(lens)).toHaveAttribute('data-state', 'unloaded');
      expect(xl(lens)).toHaveTextContent(en('dz.xl.unloaded'));
      expect(xl(lens).querySelector('.dz-h .n')).toBeNull();
    }
    expect(xl('borders')).toHaveTextContent(en('dz.xl.unlinked'));
    expect(fetchSpy).not.toHaveBeenCalled();
    // every record listed opens its own file
    const c = db.countries.get('IRN')!;
    expect(sorted(qa('#dz-a-xl-chokepoints [data-sel-kind="choke"]').map((b) => b.dataset.selId!))).toEqual(sorted(c.chokepoints));
    expect(Number(xl('events').querySelector('.dz-h .n')!.textContent)).toBe(c.events.length);
    // rule 6: what the state holds and what it claims are captioned apart
    if (c.disputed.length) expect(q('#dz-a-xl-disputed [data-group="linked:holds"]')).toHaveTextContent(en('dz.xl.g.linked:holds'));
    // the active lens is on the map already; any other lens's layer is one press away, and the link carries it
    const layerBtn = (id: OverlayId) => q(`[data-xl-layer="${id}"]`)!;
    expect(layerBtn('conflicts')).toBeDisabled();
    expect(layerBtn('conflicts')).toHaveTextContent(en('dz.xl.layerBase'));
    expect(layerBtn('chokepoints')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(layerBtn('chokepoints'));
    expect(atlas.get().layers.chokepoints).toBe(true);
    expect(layerBtn('chokepoints')).toHaveAttribute('aria-pressed', 'true');
    expect(hashToken(atlas.get(), db)).toContain('ly=chokepoints');
    fireEvent.click(layerBtn('chokepoints'));
    expect(atlas.get().layers.chokepoints).toBe(false);
    // once the pipelines are in memory the section lists them
    act(() => { setEnergy(E); atlas.setLayer('pipelines', true); });
    expect(xl('pipelines')).toHaveAttribute('data-state', 'ready');
    expect(qa('#dz-a-xl-pipelines [data-sel-kind="pipeline"]').length).toBeGreaterThan(0);
  });

  test('a long list is cut at the cap until the reader asks for all of it; a tie says treaty or assessed and opens its sources', () => {
    atlas.set({ lang: 'en' });
    withDb();
    pick('country', 'USA');
    tab('cross');
    const ties = tiesOf(db, 'USA', OFF).shown;
    expect(ties.length).toBeGreaterThan(CROSS_CAP);
    const more = q('#dz-a-xl-arcs [data-act="x-more"]')!;
    expect(more).toHaveTextContent(en('dz.xl.more', { n: ties.length + blocsOf(db, 'USA', OFF).shown.length }));
    fireEvent.click(more);
    const rows = qa('#dz-a-xl-arcs .dz-xl-tie');
    expect(rows).toHaveLength(ties.length);
    // rule 4: each tie carries its kind, and the two kinds are worded apart
    const byWeight = [...ties].sort((a, b) => Number(b.weight ?? 0) - Number(a.weight ?? 0));
    rows.forEach((r, i) => expect(r.querySelector('.dz-pill')).toHaveTextContent(en(byWeight[i]!.kind === 'treaty' ? 'dz.kindTreaty' : 'dz.kindAssessed')));
    const e = byWeight[0]!;
    fireEvent.click(rows[0]!.querySelector('[data-act="evidence"]')!);
    expect(q('#dz-evd')).toHaveTextContent(String(e.en));
    expect([...q('#dz-evd')!.querySelectorAll<HTMLAnchorElement>('.dz-cite a')].map((a) => a.getAttribute('href'))).toEqual(e.evidence!.map((v) => v.url));
  });

  test('the shared year on screen: what each panel left out and why', () => {
    atlas.set({ lang: 'en', year: Y, yearFilter: true });
    withDb();
    pick('country', 'RUS');
    tab('cross');
    const x = crossLens(db, { kind: 'country', id: 'RUS' }, AT);
    expect(Number(xl('conflicts').querySelector('.dz-h .n')!.textContent)).toBe(sec(x, 'conflicts').items.length);
    expect(sec(x, 'arcs').outside).toBeGreaterThan(0);
    expect(xl('arcs')).toHaveTextContent(en('dz.tm.outside', { y: Y, n: sec(x, 'arcs').outside }));
    if (sec(x, 'arcs').undated) expect(xl('arcs')).toHaveTextContent(en('dz.tm.undated', { n: sec(x, 'arcs').undated }));
    expect(sec(x, 'nuclear').undated).toBeGreaterThan(0);
    expect(xl('nuclear')).toHaveTextContent(en('dz.tm.undated', { n: sec(x, 'nuclear').undated }));
    expect(xl('ethnic')).toHaveTextContent(en('dz.xl.asToday', { y: Y }));
    expect(xl('conflicts')).not.toHaveTextContent(en('dz.xl.asToday', { y: Y }));
    tab('why');
    const w = whyHere(db, { kind: 'country', id: 'RUS' }, AT);
    expect(Number(q('#dz-tab-why .n')!.textContent)).toBe(w.drivers.shown.length);
    expect(body()).toHaveTextContent(en('dz.tm.undated', { n: w.drivers.undated }));
    expect(qa('#dz-panel .dz-kg-driver')).toHaveLength(w.byCategory[0]!.drivers.length);
    act(() => { atlas.set({ yearFilter: false }); });
    expect(Number(q('#dz-tab-why .n')!.textContent)).toBe(w.pool);
    expect(body()).not.toHaveTextContent(en('dz.tm.undated', { n: w.drivers.undated }));
  });
});

describe('wording: overlap is overlap, never cause (rule 5)', () => {
  test('the "Across lenses" strings use no causal word, in either language, outside the one line that denies cause', () => {
    const keys = ['states', 'noStates', 'layerBase', 'layerOn', 'layerAdd', 'unlinked', 'unloaded', 'loading', 'failed', 'retry', 'none', 'asToday', 'more', 'less', 'noPower', 'noIndustry',
      'g.linked:party', 'g.linked:external', 'g.linked:holds', 'g.linked:claims', 'g.linked:', 'g.place:', 'n.segments', 'n.lng', 'n.fields', 'n.plants', 'n.facilities'];
    for (const k of keys) {
      const e = en(`dz.xl.${k}`, { n: 1, y: Y }), a = ar(`dz.xl.${k}`, { n: 1, y: Y });
      expect(e).not.toBe(`dz.xl.${k}`);
      expect(a).not.toBe(e);
      expect(e, k).not.toMatch(CAUSAL_EN);
      expect(a, k).not.toMatch(CAUSAL_AR);
    }
    // the standing line names cause only to deny it, in both languages
    expect(en('dz.xl.rule')).toContain('does not mean one is a cause of another');
    expect(ar('dz.xl.rule')).toContain('لا يعني أن أحدها سبب للآخر');
    expect(en('dz.t.cross')).not.toMatch(CAUSAL_EN);
  });

  test.each(['en', 'ar'] as const)('the panel’s own words on real places (%s): nothing causal beyond that line and the way to "Why here?"', (lang) => {
    atlas.set({ lang });
    setEnergy(E);
    withDb();
    const causal = lang === 'en' ? CAUSAL_EN : CAUSAL_AR;
    for (const [kind, id] of [['conflict', 'sudan'], ['conflict', 'russia-ukraine'], ['country', 'IRN'], ['choke', 'hormuz']] as [Kind, string][]) {
      pick(kind, id);
      tab('cross');
      const copy = body().cloneNode(true) as HTMLElement;
      // record names are data, not the panel's wording: what is checked is every word the panel itself adds
      copy.querySelectorAll('.dz-xl-rule, [data-act="x-why"], [data-sel-kind], .chip, .dz-kg-ty').forEach((n) => n.remove());
      expect(copy.textContent!.length).toBeGreaterThan(200);
      expect(copy.textContent, `${kind}:${id}`).not.toMatch(causal);
    }
  });

  test('a causal statement appears only as a sourced record: every item of "Why here?" carries a basis and at least one source', () => {
    atlas.set({ lang: 'en' });
    withDb();
    for (const [kind, id] of [['conflict', 'sudan'], ['conflict', 'israel-palestine'], ['country', 'IRN']] as [Kind, string][]) {
      pick(kind, id);
      tab('why');
      for (const b of qa('#dz-panel [data-wy]')) {
        fireEvent.click(b);
        for (const r of qa('#dz-panel .dz-kg-driver, #dz-panel .dz-wy-link')) {
          expect(r.querySelector('.dz-basis')).not.toBeNull();
          expect(r.dataset.basis === 'assessed').toBe(r.querySelector('.dz-basis')!.classList.contains('is-assessed'));
          expect(r.querySelector('[data-act="evidence"]')!.textContent).not.toBe(en('dz.evd.open', { n: 0 }));
        }
      }
    }
    // "preceded by" is sequence, and the panel says so beside the links
    expect(en('dz.wy.chainNote')).toContain('claims no causation');
    expect(ar('dz.wy.chainNote')).toContain('لا يدّعي سببية');
  });
});

describe('the share link', () => {
  const state = (patch: Partial<AtlasState>, filters: Partial<AtlasState['filters']> = {}): AtlasState => ({ ...initialState(), ...patch, filters: { ...initialState().filters, ...filters } });
  const sel = { kind: 'conflict' as Kind, id: 'sudan' };

  test('an open panel and its category are in the link and come back from it', () => {
    const token = hashToken(state({ selection: sel }, { dzPanel: 'why', whyTab: 'economic' }), db);
    expect(token).toBe('conflict-sudan?dzPanel=why&whyTab=economic');
    const back = parseHash(token, db)!.patch!;
    expect(back.selection).toEqual(sel);
    expect(back.filters!.dzPanel).toBe('why');
    expect(back.filters!.whyTab).toBe('economic');
    expect(hashToken(state({ selection: sel }, { dzPanel: 'cross' }), db)).toBe('conflict-sudan?dzPanel=cross');
    expect(parseHash('conflict-sudan?dzPanel=cross', db)!.patch!.filters!.dzPanel).toBe('cross');
  });

  test('the link leaves out what shows nowhere, and drops what it cannot read', () => {
    // the default category, a category with the panel closed, a panel with nothing selected
    expect(hashToken(state({ selection: sel }, { dzPanel: 'why' }), db)).toBe('conflict-sudan?dzPanel=why');
    expect(hashToken(state({ selection: sel }, { whyTab: 'strategic' }), db)).toBe('conflict-sudan');
    expect(hashToken(state({}, { dzPanel: 'why', whyTab: 'strategic' }), db)).toBe('lens-overview');
    const f = parseHash('conflict-sudan?dzPanel=nonsense&whyTab=geography', db)!.patch!.filters!;
    expect(f.dzPanel).toBeNull();
    expect(f.whyTab).toBe('historical');
    // a link with parameters sets what it does not mention back to its default
    atlas.setFilter('dzPanel', 'why');
    expect(parseHash('conflict-sudan?y=1990', db)!.patch!.filters!.dzPanel).toBeNull();
  });

  test('opening a panel writes it to the state, it follows the reader to the next record, and a record’s own tab closes it', () => {
    atlas.set({ lang: 'en' });
    withDb();
    pick('conflict', 'sudan');
    expect(atlas.get().filters.dzPanel).toBeNull();
    tab('cross');
    expect(atlas.get().filters.dzPanel).toBe('cross');
    expect(hashToken(atlas.get(), db)).toBe('conflict-sudan?dzPanel=cross');
    pick('country', 'IRN');
    expect(q('#dz-tab-cross')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(q('[data-act="x-why"]')!);
    expect(atlas.get().filters.dzPanel).toBe('why');
    expect(q('#dz-tab-why')).toHaveAttribute('aria-selected', 'true');
    tab('summary');
    expect(atlas.get().filters.dzPanel).toBeNull();
    expect(hashToken(atlas.get(), db)).toBe('country-IRN');
    // a link opens the panel directly
    act(() => { atlas.set(parseHash('conflict-israel-palestine?dzPanel=why&whyTab=political', db)!.patch!); });
    expect(q('#dz-tab-why')).toHaveAttribute('aria-selected', 'true');
    expect(q('#dz-panel [data-wy="political"]')).toHaveAttribute('aria-selected', 'true');
  });
});
