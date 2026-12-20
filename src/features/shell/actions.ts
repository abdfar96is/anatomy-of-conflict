// Commands the top bar, palette, phone menu and keyboard share.

import { emit } from '../../app/events';
import type { Prefs } from '../../app/prefs';
import { atlas } from '../../app/store';
import type { LensId, ViewId } from '../../config';
import type { Kind } from '../../data/types';
import { translate } from '../../i18n/strings';
import { copyText, shareLink } from '../../ui/dom';
import './strings';

type Theme = Prefs['theme'];

// Lens a selection kind belongs to (country keeps the current lens).
export const KIND_LENS: Partial<Record<Kind, LensId>> = { conflict: 'conflicts', group: 'ethnic', epr: 'ethnic', ucdp: 'territory', milsite: 'milsites', port: 'ports', pwport: 'ports', religion: 'religion', choke: 'chokepoints', disputed: 'disputed', event: 'history', bloc: 'powers', site: 'resources', plant: 'nuclear', border: 'borders', pipeline: 'pipelines', lng: 'pipelines', field: 'pipelines', station: 'industry', facility: 'industry', nsite: 'nuclear' };
export const KIND_ICON: Record<Kind, string> = { country: 'globe', conflict: 'flame', group: 'people', religion: 'pie', choke: 'anchor', disputed: 'hatch', event: 'clock', bloc: 'network', site: 'gem', plant: 'atom', border: 'borders', pipeline: 'pipeline', lng: 'lng', field: 'derrick', station: 'bolt', facility: 'factory', nsite: 'atom', actor: 'people', epr: 'people', ucdp: 'flag', milsite: 'shield', port: 'anchor', pwport: 'anchor' };
const THEMES: readonly Theme[] = ['system', 'dark', 'light'];
export const THEME_ICON: Record<Theme, string> = { system: 'auto', dark: 'moon', light: 'sun' };

/** The modifier key as the platform names it. */
export const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '') ? '⌘' : 'Ctrl';

const tr = (key: string, vars?: Record<string, string | number>) => translate(atlas.get().lang, key, vars);

export const nextTheme = (theme: Theme = atlas.get().theme): Theme => THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]!;

export const setLens = (id: LensId) => { atlas.set({ lens: id, view: null }); };
/** A click the browser should keep for itself: it opens the link in a new tab or window. */
export const newTab = (e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => e.ctrlKey || e.metaKey || e.shiftKey;
export const toggleView = (id: ViewId) => (atlas.get().view === id ? atlas.closeView() : atlas.openView(id));
export const toggleLang = () => { atlas.set({ lang: atlas.get().lang === 'ar' ? 'en' : 'ar' }); };
// Started from a menu: the tour card takes focus (v2 sent the same {id, focus} payload).
export const startTour = (id: string) => { emit('starttour', { id, focus: true }); };

export function cycleTheme(): void {
  const next = nextTheme();
  atlas.set({ theme: next });
  emit('toast', tr('sh.themeNow', { mode: tr('sh.theme.' + next) }));
}

export function toggleProjection(): void {
  const next = atlas.get().projection === 'globe' ? 'flat' : 'globe';
  atlas.set({ projection: next });
  emit('toast', tr(next === 'globe' ? 'sh.projGlobe' : 'sh.projFlat'));
}

export async function copyLink(): Promise<void> {
  const ok = await copyText(shareLink());
  emit('toast', tr(ok ? 'sh.linkCopied' : 'sh.linkFailed'));
}

/** Open a search result: switch to the lens its kind belongs to, then select it (the map flies there). */
export function pickRecord(kind: Kind, id: string): void {
  const lens = KIND_LENS[kind];
  if (lens && lens !== atlas.get().lens) atlas.set({ lens });
  atlas.select(kind, id);
}
