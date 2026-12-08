// Share links: one plain token in the URL hash, e.g. #country-SAU, #conflict-sudan, #lens-religion,
// #view-network, #compare-SAU-IRN, #tour-energy. Same tokens as v2, so old links keep working. A lens with views of
// its own adds the view after a slash: #lens-religion/share/hindu, #lens-religion/branches/islam, #lens-religion/sect,
// #lens-religion/change/christianity; #lens-powers/align, #lens-powers/spend/gdp, #lens-powers/bloc/nato/sco/w4.

import { KINDS, LENSES, RELIGION_FAMILIES, VIEWS, type LensId, type ViewId } from '../config';
import { SHARE_OPTIONS, familyOfShare, shareId } from '../data/religion';
import type { DB, Kind } from '../data/types';
import { emit } from './events';
import { atlas, useAtlas, type AtlasState } from './store';

export type ParsedHash = { patch?: Partial<AtlasState>; fly?: { kind: Kind; id: string }; tour?: string };

export function hashToken(s: AtlasState): string {
  if (s.tour) return `tour-${s.tour.id}`;
  if (s.view === 'compare' && s.compare[0] && s.compare[1]) return `compare-${s.compare[0]}-${s.compare[1]}`;
  if (s.selection) return `${s.selection.kind}-${s.selection.id}`;
  if (s.view) return `view-${s.view}`;
  return `lens-${s.lens}${lensView(s)}`;
}

type Filters = AtlasState['filters'];
/** The lens's own view as a link suffix ('' for its default view). */
function lensView(s: AtlasState): string {
  if (s.lens === 'powers') return powersView(s.filters);
  if (s.lens !== 'religion') return '';
  const f = s.filters;
  if (f.religionMode === 'share') return `/share/${shareId(f.religionTradition)}${f.religionMeasure === 'count' ? '/count' : ''}`;
  if (f.religionMode === 'majority') return f.religionBranches ? `/branches/${f.religionBranches}` : '';
  if (f.religionMode === 'change') return `/change/${familyOfShare(shareId(f.religionTradition))}`;
  return `/${f.religionMode}`;
}
/** The powers map's view: its mode, or in the network the bloc picked, the one compared and the weakest tie drawn. */
function powersView(f: Filters): string {
  if (f.powersMode === 'align') return '/align';
  if (f.powersMode === 'spend') return f.milMeasure === 'gdp' ? '/spend/gdp' : '/spend';
  return `${f.bloc ? `/bloc/${f.bloc}${f.bloc2 ? `/${f.bloc2}` : ''}` : ''}${f.relWeight > 2 ? `/w${f.relWeight}` : ''}`;
}
function parsePowersView(parts: string[], db: DB): Partial<Filters> {
  const out: Partial<Filters> = { powersMode: 'network', milMeasure: 'usd', bloc: null, bloc2: null, relWeight: 2 };
  if (parts[0] === 'align' && parts.length === 1) return { ...out, powersMode: 'align' };
  if (parts[0] === 'spend' && parts.length <= 2 && (!parts[1] || parts[1] === 'gdp')) return { ...out, powersMode: 'spend', milMeasure: parts[1] === 'gdp' ? 'gdp' : 'usd' };
  const rest = [...parts], w = /^w([3-5])$/.exec(rest.at(-1) ?? '');
  if (w) { out.relWeight = Number(w[1]); rest.pop(); }
  const has = (id?: string) => !!id && db.relations.blocById.has(id);
  if (rest[0] === 'bloc' && has(rest[1])) { out.bloc = rest[1]!; if (has(rest[2]) && rest[2] !== rest[1]) out.bloc2 = rest[2]!; }
  return out;
}
/** The filters a link's view suffix sets; an unknown suffix falls back to the lens's default view. */
function parseLensView(lens: LensId, parts: string[], db: DB): Partial<Filters> | null {
  if (lens === 'powers') return parsePowersView(parts, db);
  if (lens !== 'religion') return null;
  const [mode, arg, measure] = parts;
  if (mode === 'share' && arg && SHARE_OPTIONS.some((o) => o.id === arg)) return { religionMode: 'share', religionTradition: arg, religionMeasure: measure === 'count' ? 'count' : 'pct' };
  if (mode === 'branches' && (arg === 'islam' || arg === 'christianity')) return { religionMode: 'majority', religionBranches: arg };
  if (mode === 'change' && arg && RELIGION_FAMILIES.some((x) => x.id === arg)) return { religionMode: 'change', religionTradition: arg };
  if ((mode === 'sect' || mode === 'diversity' || mode === 'second' || mode === 'communities' || mode === 'disagree') && !arg) return { religionMode: mode };
  return { religionMode: 'majority', religionBranches: '' };
}

export function parseHash(token: string, db: DB): ParsedHash | null {
  const cut = token.indexOf('-');
  if (cut < 0) return null;
  const head = token.slice(0, cut), rest = token.slice(cut + 1);
  if (head === 'lens') {
    const [id, ...parts] = rest.split('/');
    if (!LENSES.some((l) => l.id === id)) return null;
    const fp = parseLensView(id as LensId, parts, db);
    return { patch: { lens: id as LensId, view: null, selection: null, ...(fp ? { filters: { ...atlas.get().filters, ...fp } } : {}) } };
  }
  if (head === 'view' && VIEWS.some((v) => v.id === rest)) return { patch: { view: rest as ViewId } };
  if (head === 'compare') {
    const [a, b] = rest.split('-');
    if (a && b && db.countries.has(a) && db.countries.has(b)) return { patch: { view: 'compare', compare: [a, b] } };
    return null;
  }
  if (head === 'tour') return rest ? { tour: rest } : null;
  // Historical units load with their lens, so their links are accepted before the data is in.
  if (head === 'border' && /^\d+$/.test(rest)) {
    const sel = { kind: 'border' as Kind, id: rest };
    return { patch: { lens: 'borders', selection: sel, view: null } };
  }
  // Pipelines and LNG terminals load with their lens too; the map flies to them once the data is in.
  if ((head === 'pipeline' && /^P\d+$/.test(rest)) || (head === 'lng' && /^T\d+-[ie]$/.test(rest)) || (head === 'field' && /^L\d+$/.test(rest))) {
    const sel = { kind: head as Kind, id: rest };
    // once the data is in, the map flies there now; before that, the lens flies when the data arrives
    return { patch: { lens: 'pipelines', selection: sel, view: null }, ...(db.exists(sel.kind, rest) ? { fly: sel } : {}) };
  }
  // Power plants likewise load with their lens.
  if ((head === 'station' && /^L\d{12}$/.test(rest)) || (head === 'facility' && /^(M\d+|T\d+|P\d{12})$/.test(rest))) {
    const sel = { kind: head as Kind, id: rest };
    return { patch: { lens: 'industry', selection: sel, view: null }, ...(db.exists(sel.kind, rest) ? { fly: sel } : {}) };
  }
  // A selection link shows that record on the map, so it closes any open view.
  if ((KINDS as readonly string[]).includes(head) && db.exists(head as Kind, rest)) {
    const sel = { kind: head as Kind, id: rest };
    return { patch: { selection: sel, view: null }, fly: sel };
  }
  return null;
}

function currentToken(): string {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return ''; // a malformed escape (e.g. #%E0%A4%A) is treated as no link
  }
}

// The start link's map flight waits for the first frame; stop() must be able to cancel it.
let flyTimer: ReturnType<typeof setTimeout> | undefined;

/** Apply the current hash. Returns false when there is no valid token. */
export function applyHash(db: DB): boolean {
  const parsed = parseHash(currentToken(), db);
  if (!parsed) return false;
  if (parsed.tour) { emit('starttour', parsed.tour); return true; }
  if (parsed.patch) atlas.set(parsed.patch);
  const fly = parsed.fly;
  if (fly) { clearTimeout(flyTimer); flyTimer = setTimeout(() => emit('flyto', fly), 50); }
  return true;
}

/** Apply the hash now and on every hashchange; keep the hash in step with state. Returns a stop function. */
export function startHashSync(db: DB): () => void {
  let writing = false;
  applyHash(db);
  const onHash = () => { if (!writing) applyHash(db); };
  addEventListener('hashchange', onHash);
  const unsub = useAtlas.subscribe((s, prev) => {
    if (s.selection === prev.selection && s.view === prev.view && s.lens === prev.lens && s.compare === prev.compare && s.tour === prev.tour && s.filters === prev.filters) return;
    const token = hashToken(s);
    if (currentToken() === token) return;
    writing = true;
    try {
      history.replaceState(null, '', '#' + token);
    } catch {
      location.hash = token; // history blocked (sandboxed frame): fall back to a plain hash write
    }
    setTimeout(() => { writing = false; }, 0);
  });
  return () => { removeEventListener('hashchange', onHash); unsub(); clearTimeout(flyTimer); };
}
