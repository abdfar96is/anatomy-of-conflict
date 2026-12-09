// The lens rail's contents: five categories, each holding lenses, shortcuts to a lens, and entries that are not built.
// A shortcut opens an existing lens and says so. An entry under development has no map and no figure: it only names
// the data the atlas lacks. Neither is a lens, so neither is in LENSES. The rail, the phone menu and the palette read this.

import { create } from 'zustand';
import { loadFolds, saveFolds } from '../../app/prefs';
import { atlas, type Filters } from '../../app/store';
import { LENSES, type LensId } from '../../config';

type Names = { ar: string; en: string };
export type RailLens = { kind: 'lens'; id: LensId };
/** `on` names the view the shortcut opens the lens on, where saying the lens alone would mislead. */
export type RailShortcut = { kind: 'shortcut'; id: string; icon: string; lens: LensId; set?: Partial<Filters>; on?: Names } & Names;
export type RailSoon = { kind: 'soon'; id: string; why: Names } & Names;
export type RailItem = RailLens | RailShortcut | RailSoon;
export type RailGroup = { id: string; items: RailItem[] } & Names;

const lens = (id: LensId): RailLens => ({ kind: 'lens', id });

export const RAIL_GROUPS: readonly RailGroup[] = [
  { id: 'basics', ar: 'الأساسيات', en: 'Basics', items: [lens('overview'), lens('history'), lens('borders')] },
  { id: 'conflict', ar: 'النزاع والأمن', en: 'Conflict and security', items: [
    lens('conflicts'), lens('disputed'),
    { kind: 'soon', id: 'separatist', ar: 'الحركات الانفصالية', en: 'Separatist movements',
      why: { ar: 'لا يضم الأطلس بعد بيانات موثّقة المصدر عن الحركات الانفصالية ومناطقها.', en: 'The atlas holds no sourced data yet on separatist movements and their areas.' } },
    { kind: 'soon', id: 'bases', ar: 'القواعد العسكرية', en: 'Military bases',
      why: { ar: 'لا يضم الأطلس بعد قائمة موثّقة المصدر بالقواعد العسكرية ومواقعها.', en: 'The atlas holds no sourced list yet of military bases and their locations.' } },
  ] },
  { id: 'power', ar: 'القوة والدفاع', en: 'Power and defense', items: [
    lens('powers'),
    // the blocs and the relations web, not the alignment view
    { kind: 'shortcut', id: 'alliances', ar: 'التحالفات الأمنية', en: 'Security alliances', icon: 'network', lens: 'powers', set: { powersMode: 'network' } },
    lens('defense'), lens('nuclear'),
    { kind: 'soon', id: 'arms', ar: 'الصناعات الدفاعية', en: 'Defense industries',
      why: { ar: 'لا يضم الأطلس بعد بيانات موثّقة المصدر عن شركات السلاح ومصانعه.', en: 'The atlas holds no sourced data yet on arms producers and their plants.' } },
  ] },
  { id: 'people', ar: 'الناس والهوية', en: 'People and identity', items: [
    lens('religion'), lens('ethnic'),
    // the lens labelling its extents by each group's recorded language (not a language map); it needs the atlas's own
    // extents, so it leaves the GeoEPR trial, which carries no languages
    { kind: 'shortcut', id: 'languages', ar: 'اللغات', en: 'Languages', icon: 'lang', lens: 'ethnic', set: { ethnicSource: 'atlas', ethnicLabel: 'language' },
      on: { ar: 'النطاقات مسمّاة بلغة كل مجموعة', en: 'extents labelled by each group\'s language' } },
  ] },
  { id: 'economy', ar: 'الطاقة والاقتصاد', en: 'Energy and economy', items: [
    lens('resources'), lens('chokepoints'),
    { kind: 'shortcut', id: 'oilgas', ar: 'النفط والغاز', en: 'Oil and gas', icon: 'derrick', lens: 'pipelines' },
    lens('pipelines'), lens('industry'),
    // the mines and heavy industry, not the power plants
    { kind: 'shortcut', id: 'supply', ar: 'سلاسل الإمداد الصناعية', en: 'Industrial supply chains', icon: 'factory', lens: 'industry', set: { industryMode: 'industry' } },
  ] },
];

const BY_ID = new Map(LENSES.map((l) => [l.id as LensId, l]));
export const lensDef = (id: LensId) => BY_ID.get(id)!;
/** The lenses in the rail's order: the phone's chip row and the palette list them this way. */
export const RAIL_LENSES = RAIL_GROUPS.flatMap((g) => g.items.flatMap((it) => (it.kind === 'lens' ? [lensDef(it.id)] : [])));
export const RAIL_SHORTCUTS = RAIL_GROUPS.flatMap((g) => g.items.filter((it): it is RailShortcut => it.kind === 'shortcut'));

/** Open the lens a shortcut leads to, on the view the shortcut names (if it names one). */
export function runShortcut(sc: RailShortcut): void {
  atlas.set({ lens: sc.lens, view: null });
  for (const [k, v] of Object.entries(sc.set ?? {})) atlas.setFilter(k as keyof Filters, v as never);
}

/** What a shortcut says it does: the lens it opens, and the view where it names one. */
export const shortcutLine = (sc: RailShortcut, t: (k: string, v?: Record<string, string>) => string, L: (n: Names) => string) =>
  (sc.on ? t('sh.goToOn', { lens: L(lensDef(sc.lens)), on: L(sc.on) }) : t('sh.goTo', { lens: L(lensDef(sc.lens)) }));

/** The data-k of an item's control. */
export const railKey = (it: RailItem) => (it.kind === 'lens' ? 'lens-' : it.kind === 'shortcut' ? 'go-' : 'soon-') + it.id;

/** A folded category still shows the lens that is open. */
export const shownItems = (g: RailGroup, folded: boolean, active: LensId) =>
  folded ? g.items.filter((it) => it.kind === 'lens' && it.id === active) : g.items;

// Which categories are folded: a reader preference, not link state.
const known = new Set(RAIL_GROUPS.map((g) => g.id));
export const useFolds = create<{ folded: string[] }>()(() => ({ folded: loadFolds().filter((id) => known.has(id)) }));
export function toggleFold(id: string): void {
  const f = useFolds.getState().folded;
  const folded = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
  useFolds.setState({ folded });
  saveFolds(folded);
}
