// The lens rail's contents: five categories, each holding lenses, shortcuts to a lens, and entries that are not built.
// A shortcut opens an existing lens and says so. An entry under development has no map and no figure: it only names
// the data the atlas lacks. Neither is a lens, so neither is in LENSES. The rail, the phone menu and the palette read this.

import { create } from 'zustand';
import { loadFolds, saveFolds } from '../../app/prefs';
import { atlas, type Filters } from '../../app/store';
import { LENSES, type LensId } from '../../config';

type Names = { ar: string; en: string };
export type RailLens = { kind: 'lens'; id: LensId };
export type RailShortcut = { kind: 'shortcut'; id: string; icon: string; lens: LensId; set?: Partial<Filters> } & Names;
export type RailSoon = { kind: 'soon'; id: string; why: Names } & Names;
export type RailItem = RailLens | RailShortcut | RailSoon;
export type RailGroup = { id: string; icon: string; items: RailItem[] } & Names;

const lens = (id: LensId): RailLens => ({ kind: 'lens', id });

export const RAIL_GROUPS: readonly RailGroup[] = [
  { id: 'basics', icon: 'globe', ar: 'الأساسيات', en: 'Basics', items: [lens('overview'), lens('history'), lens('borders')] },
  { id: 'conflict', icon: 'flame', ar: 'النزاع والأمن', en: 'Conflict and security', items: [
    lens('conflicts'), lens('disputed'),
    lens('territory'), lens('violence'),
    lens('milsites'),
  ] },
  { id: 'power', icon: 'network', ar: 'القوة والدفاع', en: 'Power and defense', items: [
    lens('powers'), lens('blocs'), lens('sanctions'),
    // the blocs and the relations web, not the alignment view
    { kind: 'shortcut', id: 'alliances', ar: 'التحالفات الأمنية', en: 'Security alliances', icon: 'network', lens: 'powers', set: { powersMode: 'network' } },
    lens('defense'), lens('nuclear'),
    lens('arms'), lens('peace'),
  ] },
  { id: 'people', icon: 'people', ar: 'الناس والهوية', en: 'People and identity', items: [
    lens('religion'), lens('ethnic'), lens('displacement'), lens('food'), lens('aid'), lens('disasters'),
  ] },
  { id: 'economy', icon: 'bolt', ar: 'الطاقة والاقتصاد', en: 'Energy and economy', items: [
    lens('resources'), lens('minerals'), lens('chokepoints'), lens('ports'),
    { kind: 'shortcut', id: 'oilgas', ar: 'النفط والغاز', en: 'Oil and gas', icon: 'derrick', lens: 'pipelines' },
    lens('pipelines'), lens('petro'), lens('industry'),
    // the mines and heavy industry, not the power plants
    { kind: 'shortcut', id: 'supply', ar: 'سلاسل الإمداد الصناعية', en: 'Industrial supply chains', icon: 'factory', lens: 'industry', set: { industryMode: 'industry' } },
  ] },
];

// ---- the lens gallery: every lens as a card, in the same five categories

/** The question a lens answers, shown on its card. Editorial wording of what the lens already shows: no fact is added. */
export const LENS_ASK: Record<LensId, Names> = {
  overview: { ar: 'كيف يتوزّع العالم دولاً وأقاليم واقتصاداً؟', en: 'How is the world divided into states, regions and economies?' },
  history: { ar: 'ماذا حدث، ومتى، منذ 1900؟', en: 'What happened, and when, since 1900?' },
  borders: { ar: 'كيف كانت حدود الدول والمستعمرات في سنة بعينها؟', en: 'Where did the borders of states and colonies run in a given year?' },
  conflicts: { ar: 'أين تدور النزاعات اليوم، وما حدّتها؟', en: 'Where are today\'s conflicts, and how severe are they?' },
  disputed: { ar: 'ما الأراضي المتنازع عليها، ومن يسيطر ومن يطالب؟', en: 'Which territories are disputed, who holds them and who claims them?' },
  powers: { ar: 'من يتحالف مع من، ومن ينافس من؟', en: 'Who is allied with whom, and who rivals whom?' },
  blocs: { ar: 'من ينتمي إلى أي تكتل دولي، ومنذ متى؟', en: 'Who belongs to which international bloc, and since when?' },
  displacement: { ar: 'من أين يفرّ الناس، وأين يلجؤون؟', en: 'Where do people flee from, and where do they find refuge?' },
  food: { ar: 'أين يواجه الناس جوعاً حاداً اليوم، وكم عددهم؟', en: 'Where do people face acute hunger today, and how many?' },
  aid: { ar: 'أين تطلب خطط الإغاثة مالاً، وكم وصلها منه؟', en: 'Where do relief plans ask for money, and how much of it arrived?' },
  peace: { ar: 'من يرسل الجنود والشرطة إلى بعثات الأمم المتحدة، وكم؟', en: 'Who sends troops and police to UN missions, and how many?' },
  disasters: { ar: 'أين وقعت الكوارث الطبيعية الكبرى في السنة الأخيرة؟', en: 'Where did the major natural disasters of the past year strike?' },
  petro: { ar: 'من ينتج النفط والغاز فعلاً، وكم ينتج اليوم؟', en: 'Who actually produces oil and gas, and how much today?' },
  violence: { ar: 'أين يقتل العنف المنظّم، وكم، سنة بعد سنة؟', en: 'Where does organized violence kill, and how many, year by year?' },
  sanctions: { ar: 'كم من المدرجين على قوائم العقوبات يرتبطون بكل دولة؟', en: 'How many of those on the sanctions lists are linked to each state?' },
  defense: { ar: 'كم تنفق كل دولة على جيشها؟', en: 'How much does each state spend on its military?' },
  territory: { ar: 'أين دارت نزاعات مسلحة على أرض داخل الدول، وفي أي سنة؟', en: 'Where were armed conflicts fought over territory inside states, and in which year?' },
  ports: { ar: 'أين موانئ العالم، وماذا يجد فيها الملّاح؟', en: 'Where are the world\'s ports, and what does a ship find there?' },
  milsites: { ar: 'أين رسم متطوعو OpenStreetMap مواقع عسكرية؟', en: 'Where have OpenStreetMap\'s volunteers mapped military sites?' },
  arms: { ar: 'في أي الدول مقارّ أكبر شركات السلاح؟', en: 'Which states are home to the largest arms companies?' },
  nuclear: { ar: 'من يملك السلاح النووي، ومن يستخدم الطاقة النووية؟', en: 'Who holds nuclear weapons, and who uses nuclear power?' },
  religion: { ar: 'ما التركيب الديني لكل دولة؟', en: 'What is each state\'s religious composition?' },
  ethnic: { ar: 'أين نطاقات المجموعات العرقية المسجّلة؟', en: 'Where are the recorded ethnic groups\' extents?' },
  resources: { ar: 'أين الطاقة والمعادن والغذاء؟', en: 'Where are the energy, minerals and food?' },
  minerals: { ar: 'من يستخرج المعادن التي تقوم عليها البطاريات والإلكترونيات والسلاح؟', en: 'Who mines the minerals that batteries, electronics and weapons depend on?' },
  chokepoints: { ar: 'عبر أي مضائق يمرّ النفط، وما المخاطر؟', en: 'Which straits does oil pass through, and at what risk?' },
  pipelines: { ar: 'أين تمرّ خطوط النفط والغاز؟', en: 'Where do the oil and gas lines run?' },
  industry: { ar: 'أين محطات الكهرباء والمناجم والمصانع؟', en: 'Where are the power plants, mines and heavy industry?' },
};

/** A card's colour strip: tokens from the lens's own palette. Decoration only (hidden from assistive tech): the key is in the lens card. */
export const LENS_SWATCH: Record<LensId, readonly string[]> = {
  overview: ['--cat-1', '--cat-2', '--cat-3', '--cat-4', '--cat-7'],
  history: ['--cat-0', '--cat-4', '--cat-2', '--cat-1'],
  borders: ['--cat-1', '--cat-4', '--cat-3', '--cat-5'],
  conflicts: ['--sev-war', '--sev-armed-conflict', '--sev-state-collapse', '--sev-high-tension', '--sev-repression', '--sev-frozen', '--sev-post-conflict'],
  disputed: ['--hatch', '--cat-2', '--cat-0'],
  powers: ['--cat-1', '--cat-3', '--cat-2', '--cat-7'],
  defense: ['--seq-0', '--seq-1'],
  blocs: ['--seq-0', '--seq-1'],
  displacement: ['--seq-0', '--seq-1'],
  violence: ['--seq-0', '--seq-1', '--cat-2'],
  minerals: ['--seq-0', '--seq-1', '--hatch'],
  sanctions: ['--seq-0', '--seq-1'],
  food: ['--seq-0', '--seq-1', '--hatch'],
  aid: ['--seq-0', '--seq-1'],
  peace: ['--seq-0', '--seq-1'],
  disasters: ['--seq-0', '--seq-1', '--sev-high-tension', '--sev-war'],
  petro: ['--seq-0', '--seq-1'],
  territory: ['--seq-0', '--seq-1', '--cat-2'],
  ports: ['--seq-1', '--seq-0'],
  milsites: ['--cat-2', '--cat-0', '--cat-1', '--cat-4', '--cat-6', '--cat-3', '--cat-7'],
  arms: ['--seq-0', '--seq-1'],
  nuclear: ['--cat-2', '--cat-4', '--cat-1', '--cat-0'],
  religion: ['--rel-islam', '--rel-christianity', '--rel-hindu', '--rel-buddhist', '--rel-jewish', '--rel-other', '--rel-none'],
  ethnic: ['--cat-3', '--cat-1', '--cat-2', '--cat-5', '--cat-8', '--cat-7', '--cat-6', '--cat-4'],
  resources: ['--cat-4', '--cat-0', '--cat-6'],
  chokepoints: ['--seq-0', '--seq-1'],
  pipelines: ['--cat-1', '--cat-4', '--cat-7'],
  industry: ['--cat-1', '--cat-4', '--cat-6', '--cat-0', '--cat-2'],
};

const BY_ID = new Map(LENSES.map((l) => [l.id as LensId, l]));
export const lensDef = (id: LensId) => BY_ID.get(id)!;
/** The lenses in the rail's order: the phone's chip row and the palette list them this way. */
export const RAIL_LENSES = RAIL_GROUPS.flatMap((g) => g.items.flatMap((it) => (it.kind === 'lens' ? [lensDef(it.id)] : [])));
export const RAIL_SHORTCUTS = RAIL_GROUPS.flatMap((g) => g.items.filter((it): it is RailShortcut => it.kind === 'shortcut'));

const view = (id: string, lens: LensId, ar: string, en: string, set: Partial<Filters>): RailShortcut => ({ kind: 'shortcut', id, icon: lensDef(lens).icon, lens, set, ar, en });
const sc = (id: string) => RAIL_SHORTCUTS.find((s) => s.id === id)!;
/**
 * The ways of opening a lens that its card offers: the rail's shortcuts (the same entries, so they do the same thing)
 * and the lens's other named views. Each sets filters the lens already has; none is a lens.
 */
export const LENS_VIEWS: Partial<Record<LensId, readonly RailShortcut[]>> = {
  powers: [sc('alliances'), view('align', 'powers', 'الاصطفاف', 'Alignment', { powersMode: 'align' })],
  ethnic: [
    view('atlas', 'ethnic', 'نطاقات الأطلس الإرشادية', 'The atlas\'s indicative extents', { ethnicSource: 'atlas' }),
    view('geoepr', 'ethnic', 'مصدر GeoEPR (تجربة)', 'GeoEPR source (trial)', { ethnicSource: 'geoepr' }),
  ],
  pipelines: [sc('oilgas')],
  industry: [view('plants', 'industry', 'محطات الكهرباء', 'Power plants', { industryMode: 'power' }), sc('supply')],
};

/** Open the lens a shortcut leads to, on the view the shortcut names (if it names one). */
export function runShortcut(sc: RailShortcut): void {
  atlas.set({ lens: sc.lens, view: null });
  for (const [k, v] of Object.entries(sc.set ?? {})) atlas.setFilter(k as keyof Filters, v as never);
}

/** What a shortcut says it does: the lens it opens. */
export const shortcutLine = (sc: RailShortcut, t: (k: string, v?: Record<string, string>) => string, L: (n: Names) => string) =>
  t('sh.goTo', { lens: L(lensDef(sc.lens)) });

/** The data-k of an item's control. */
export const railKey = (it: RailItem) => (it.kind === 'lens' ? 'lens-' : it.kind === 'shortcut' ? 'go-' : 'soon-') + it.id;

/** A folded category still shows the lens that is open. */
export const shownItems = (g: RailGroup, folded: boolean, active: LensId) =>
  folded ? g.items.filter((it) => it.kind === 'lens' && it.id === active) : g.items;

// Which categories are folded: a reader preference, not link state.
const known = new Set(RAIL_GROUPS.map((g) => g.id));
// A reader who has never folded or opened a category starts with all five folded: the rail is then the categories and
// the open lens, and the gallery lists everything.
export const useFolds = create<{ folded: string[] }>()(() => ({ folded: (loadFolds() ?? [...known]).filter((id) => known.has(id)) }));
export function toggleFold(id: string): void {
  const f = useFolds.getState().folded;
  const folded = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
  useFolds.setState({ folded });
  saveFolds(folded);
}
