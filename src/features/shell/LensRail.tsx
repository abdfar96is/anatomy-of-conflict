// The lens rail: a vertical toolbar of five foldable categories on desktop, a scrolling chip row of the lenses on
// phones (the categories are in the phone menu there). Roving tabindex with arrow keys.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useAtlas } from '../../app/store';
import { useT } from '../../app/useT';
import { emit } from '../../app/events';
import { lensKey, type LensId } from '../../config';
import { esc, reducedMotion } from '../../ui/dom';
import { Icon } from '../../ui/Icon';
import { newTab, setLens } from './actions';
import { lensDef, RAIL_GROUPS, RAIL_LENSES, railKey, runShortcut, shortcutLine, shownItems, toggleFold, useFolds, type RailItem } from './rail';
import './strings';
import { openGallery, usePhone } from './ui';

/** Scroll the phone chip row (only the row) so the active lens is in view. */
function revealActiveLens(row: HTMLElement | null | undefined): void {
  const b = row?.querySelector('[aria-pressed="true"]');
  if (!row || !b) return;
  const r = b.getBoundingClientRect(), c = row.getBoundingClientRect();
  if (!c.width) return; // not laid out: nothing to bring into view
  // the gallery's button stays pinned at the row's start: the active lens is brought clear of it
  const pin = (row.querySelector<HTMLElement>('.rail-all')?.getBoundingClientRect().width ?? 0) + 8;
  const rtl = getComputedStyle(row).direction === 'rtl';
  const left = c.left + (rtl ? 0 : pin), right = c.right - (rtl ? pin : 0);
  const dx = r.left < left ? r.left - left - 16 : r.right > right ? r.right - right + 16 : 0;
  if (dx) row.scrollBy({ left: dx, behavior: reducedMotion() ? 'auto' : 'smooth' });
}

export function LensRail() {
  const { t, pick: L, lang } = useT();
  const lens = useAtlas((s) => s.lens);
  const folded = useFolds((s) => s.folded);
  const phone = usePhone();
  const railRef = useRef<HTMLDivElement>(null);
  // The control that arrow keys moved focus to; it holds the tab stop until the lens changes.
  const [roving, setRoving] = useState<{ lens: LensId; k: string } | null>(null);
  const tabStop = roving?.lens === lens ? roving.k : `lens-${lens}`;
  const tab = (k: string) => (tabStop === k ? 0 : -1);

  // #lensrail is Layout's <nav>; it carries the same label as the toolbar.
  useEffect(() => { railRef.current?.parentElement?.setAttribute('aria-label', t('sh.lenses')); }, [t]);
  useEffect(() => { if (phone) revealActiveLens(railRef.current?.parentElement); }, [phone, lens, lang]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // every control on the rail in its order: category headings, lenses, shortcuts and the entries not built
    const btns = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-rove]')];
    const i = btns.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    let n: number;
    // a lens is a link with a button's role: Space presses it as it does a button
    if (e.key === ' ' && btns[i]!.tagName === 'A') { e.preventDefault(); btns[i]!.click(); return; }
    if (e.key === 'ArrowDown') n = i + 1;
    else if (e.key === 'ArrowUp') n = i - 1;
    else if (phone && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) n = i + ((e.key === 'ArrowRight') !== (lang === 'ar') ? 1 : -1);
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = btns.length - 1;
    else return;
    e.preventDefault();
    n = (n + btns.length) % btns.length;
    const to = btns[n];
    if (to?.dataset.k) setRoving({ lens, k: to.dataset.k });
    to?.focus();
  };

  const lensBtn = (id: LensId) => {
    const l = lensDef(id), k = `lens-${id}`;
    // the number keys are fixed by lens (LENS_KEYS), not by place on the rail; later lenses have no key
    const hot = lensKey(id);
    const tip = phone ? undefined : `<b>${esc(L(l))}</b><span class="tip-sub">${esc(L(l.sub))}${hot ? ` · ${esc(t('sh.key'))} ${hot}` : ''}</span>`;
    return (
      // a real link, so the browser's own "open in new tab" (right click, Ctrl or middle click) opens the lens there;
      // a plain click switches the lens in place as a button does
      <a key={k} role="button" href={`#lens-${id}`} className="lens" data-rove="" data-k={k} aria-pressed={lens === id} tabIndex={tab(k)}
        aria-keyshortcuts={hot} data-tip={tip} onClick={(e) => { if (!newTab(e)) { e.preventDefault(); setLens(id); } }}>
        <span className="lens-tile"><Icon name={l.icon} size={phone ? 16 : 20} /></span><span className="lens-lbl">{L(l)}</span>
      </a>
    );
  };

  const item = (it: RailItem) => {
    if (it.kind === 'lens') return lensBtn(it.id);
    const k = railKey(it);
    if (it.kind === 'shortcut') {
      const to = shortcutLine(it, t, L);
      return (
        <button key={k} type="button" className="lens is-shortcut" data-rove="" data-k={k} tabIndex={tab(k)} aria-label={`${L(it)}: ${to}`}
          data-tip={`<b>${esc(L(it))}</b><span class="tip-sub">${esc(to)}</span>`} onClick={() => runShortcut(it)}>
          <span className="lens-tile"><Icon name={it.icon} size={16} /><span className="lens-go"><Icon name="external" size={10} /></span></span>
          <span className="lens-lbl">{L(it)}</span><span className="lens-tag">{t('sh.shortcut')}</span>
        </button>
      );
    }
    // not built: it can be focused and read, and does nothing but say what is missing
    return (
      <button key={k} type="button" className="lens is-soon" data-rove="" data-k={k} tabIndex={tab(k)} aria-disabled="true" aria-label={`${L(it)}: ${t('sh.soon')}. ${L(it.why)}`}
        data-tip={`<b>${esc(L(it))}</b><span class="tip-sub">${esc(t('sh.soon'))}. ${esc(L(it.why))}</span>`} onClick={() => emit('toast', `${L(it)}: ${t('sh.soon')}. ${L(it.why)}`)}>
        <span className="lens-tile"><Icon name="lock" size={14} /></span>
        <span className="lens-lbl">{L(it)}</span><span className="lens-tag">{t('sh.soon')}</span>
      </button>
    );
  };

  return (
    <div ref={railRef} className="rail" role="toolbar" aria-orientation={phone ? 'horizontal' : 'vertical'} aria-label={t('sh.lenses')} onKeyDown={onKeyDown}>
      {/* the gallery: every lens as a card. Its own tab stop, outside the arrow-key walk */}
      <button type="button" className="rail-all" data-k="all-lenses" aria-haspopup="dialog" aria-label={t('sh.gal.all')}
        data-tip={phone ? undefined : `<b>${esc(t('sh.gal.all'))}</b><span class="tip-sub">${esc(t('sh.gal.allTip'))}</span>`} onClick={(e) => openGallery(e.currentTarget)}>
        <Icon name="layers" size={phone ? 16 : 20} /><span>{t('sh.gal.all')}</span>
      </button>
      {/* two lenses side by side (public/split.html): the open lens and a second one, which the reader changes there */}
      {phone ? null : (
        <a className="lens" data-k="side-by-side" href={`split.html#lens-${lens};lens-${lens === 'conflicts' ? 'religion' : 'conflicts'}`} style={{ marginBlockEnd: 6 }}
          data-tip={`<b>${esc(t('sh.side'))}</b><span class="tip-sub">${esc(t('sh.sideTip'))}</span>`}>
          <span className="lens-tile"><Icon name="compare" size={20} /></span><span className="lens-lbl">{t('sh.side')}</span>
        </a>
      )}
      {phone ? RAIL_LENSES.map((l) => lensBtn(l.id)) : RAIL_GROUPS.map((g) => {
        const shut = folded.includes(g.id), k = `grp-${g.id}`;
        return (
          <div key={g.id} className="rail-grp" data-g={g.id} data-folded={shut || undefined}>
            <button type="button" className="rail-h" data-rove="" data-k={k} tabIndex={tab(k)} aria-expanded={!shut} aria-controls={`rg-${g.id}`}
              data-tip={`<b>${esc(L(g))}</b><span class="tip-sub">${esc(t(shut ? 'sh.unfold' : 'sh.fold'))}</span>`} onClick={() => toggleFold(g.id)}>
              <span className="rail-h-ic"><Icon name={g.icon} size={18} /></span><span className="rail-h-lbl">{L(g)}</span><Icon name="chevron" size={12} className="ic rail-h-chev" />
            </button>
            <div className="rail-items" id={`rg-${g.id}`} role="group" aria-label={L(g)}>{shownItems(g, shut, lens).map(item)}</div>
          </div>
        );
      })}
    </div>
  );
}
