// The lens gallery (#gallery): every lens as a card in the rail's five categories. A card says what the lens answers,
// opens it, offers its named views, and can put the lens over the open one as a layer. It lists what the rail lists and
// adds no lens and no data: shortcuts appear as views of their lens, and entries not built sit apart at the foot.

import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { atlas, useAtlas } from '../../app/store';
import { useT } from '../../app/useT';
import type { LensId } from '../../config';
import { Icon } from '../../ui/Icon';
import { OVERLAYS } from '../map/overlays';
import { newTab, setLens } from './actions';
import { LENS_ASK, LENS_SWATCH, LENS_VIEWS, RAIL_GROUPS, lensDef, runShortcut, shortcutLine, type RailGroup, type RailShortcut } from './rail';
import './strings';
import { closeGallery, trapTab, usePhone, useShellUi } from './ui';

/** The layer that draws a lens over another one (none for the lenses that only colour states). */
const layerOf = (id: LensId) => OVERLAYS.find((o) => o.lens === id);
const fold = (s: string) => s.toLocaleLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا');

function Swatch({ tokens }: { tokens: readonly string[] }) {
  // a two-stop sequential ramp is drawn as a ramp, the rest as equal steps
  const ramp = tokens.length === 2 && tokens.every((x) => x.startsWith('--seq'));
  return (
    <span className="gal-strip" aria-hidden="true">
      {ramp ? <i style={{ background: `linear-gradient(to left, var(${tokens[0]}), var(${tokens[1]}))` }} /> : tokens.map((x) => <i key={x} style={{ background: `var(${x})` }} />)}
    </span>
  );
}

/** Scroll the gallery's own list (and nothing around it) so a category starts at its top. */
function toTop(col: HTMLElement | null | undefined): void {
  const body = col?.closest<HTMLElement>('.gal-body');
  if (col && body) body.scrollTop += col.getBoundingClientRect().top - body.getBoundingClientRect().top;
}

function GalleryBox() {
  const { t, pick: L } = useT();
  const lens = useAtlas((s) => s.lens), layers = useAtlas((s) => s.layers);
  const [q, setQ] = useState('');
  const phone = usePhone();
  const boxRef = useRef<HTMLDivElement>(null);

  // focus starts on the open lens's card, so the reader sees where they are
  useLayoutEffect(() => {
    const on = boxRef.current?.querySelector<HTMLElement>('.gal-card[data-on] .gal-open');
    on?.focus({ preventScroll: true });
    // in a long list (a phone's one column) the open lens's category is brought to the top
    toTop(on?.closest<HTMLElement>('.gal-col'));
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); closeGallery(); }
    else if (e.key === 'Tab') trapTab(boxRef.current, e);
  };

  const open = (id: LensId) => { setLens(id); closeGallery(); };
  const go = (v: RailShortcut) => { runShortcut(v); closeGallery(); };

  const needle = fold(q.trim());
  const groups = useMemo(() => RAIL_GROUPS.map((g) => ({
    g,
    ids: g.items.flatMap((it) => (it.kind === 'lens' ? [it.id] : [])).filter((id) => {
      if (!needle) return true;
      const l = lensDef(id), views = LENS_VIEWS[id] ?? [];
      return [l.ar, l.en, l.sub.ar, l.sub.en, LENS_ASK[id].ar, LENS_ASK[id].en, ...views.flatMap((v) => [v.ar, v.en])].some((x) => fold(x).includes(needle));
    }),
  })), [needle]);
  const shown = groups.reduce((n, x) => n + x.ids.length, 0);
  const total = RAIL_GROUPS.reduce((n, g) => n + g.items.filter((it) => it.kind === 'lens').length, 0);
  const soon = RAIL_GROUPS.flatMap((g) => g.items.flatMap((it) => (it.kind === 'soon' ? [it] : [])));
  const jump = (g: RailGroup) => toTop(boxRef.current?.querySelector<HTMLElement>(`.gal-col[data-g="${g.id}"]`));

  const card = (id: LensId) => {
    const l = lensDef(id), on = lens === id, o = layerOf(id), over = !!o && layers[o.id], views = LENS_VIEWS[id];
    return (
      <li key={id} className="gal-card" data-lens={id} data-on={on || undefined}>
        <a href={`#lens-${id}`} className="gal-open" data-k={`gal-${id}`} aria-current={on || undefined} aria-label={t('sh.gal.open', { lens: L(l) })} aria-describedby={`gal-q-${id}`} onClick={(e) => { if (!newTab(e)) { e.preventDefault(); open(id); } }}>
          <span className="gal-tile"><Icon name={l.icon} size={20} /></span>
          <span className="gal-tt"><b>{L(l)}</b><span className="gal-sub">{L(l.sub)}</span></span>
          <span className="gal-q" id={`gal-q-${id}`}>{L(LENS_ASK[id])}</span>
          <Swatch tokens={LENS_SWATCH[id]} />
        </a>
        {on ? <span className="gal-now">{t('sh.gal.now')}</span> : o ? (
          <button type="button" className="gal-add" data-k={`gal-add-${id}`} data-layer={o.id} aria-pressed={over} aria-label={`${t(over ? 'sh.gal.remove' : 'sh.gal.add')}: ${L(l)}`}
            title={t(over ? 'sh.gal.remove' : 'sh.gal.add')} onClick={() => atlas.setLayer(o.id, !over)}>
            <Icon name={over ? 'check' : 'layers'} size={14} /><span>{t(over ? 'sh.gal.over' : 'sh.gal.add')}</span>
          </button>
        ) : null}
        {/* the open lens and this one side by side: a page that frames the atlas twice (public/split.html) */}
        {on || phone ? null : (
          <a className="gal-add" style={{ insetInlineEnd: o ? 38 : 8 }} data-k={`gal-side-${id}`} href={`split.html#lens-${lens};lens-${id}`} aria-label={`${t('sh.gal.side')}: ${L(l)}`} title={t('sh.gal.side')}>
            <Icon name="compare" size={14} />
          </a>
        )}
        {views ? (
          <div className="gal-views" role="group" aria-label={`${t('sh.gal.views')}: ${L(l)}`}>
            <span className="gal-views-h">{t('sh.gal.views')}</span>
            {views.map((v) => <button key={v.id} type="button" className="gal-view" data-k={`gal-view-${v.id}`} title={shortcutLine(v, t, L)} onClick={() => go(v)}>{L(v)}</button>)}
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <>
      <div className="dlg-scrim" data-close="" onClick={() => closeGallery()} />
      <div ref={boxRef} className="gal-box" role="dialog" aria-modal="true" aria-labelledby="gal-h" onKeyDown={onKeyDown}>
        <header className="gal-head">
          <div className="gal-title"><h2 id="gal-h">{t('sh.gal.title')}</h2><p>{t('sh.gal.lead', { n: total, g: RAIL_GROUPS.length })}</p></div>
          <label className="gal-search"><Icon name="search" size={16} />
            <input type="search" data-k="gal-search" value={q} placeholder={t('sh.gal.search')} aria-label={t('sh.gal.search')} onChange={(e) => setQ(e.target.value)} />
          </label>
          <button type="button" className="btn ghost icon" data-close="" data-k="gal-close" aria-label={t('close')} onClick={() => closeGallery()}><Icon name="close" size={18} /></button>
        </header>
        <nav className="gal-tabs" aria-label={t('sh.gal.cats')}>
          {RAIL_GROUPS.map((g) => <button key={g.id} type="button" className="chip" data-k={`gal-tab-${g.id}`} onClick={() => jump(g)}><Icon name={g.icon} size={14} /><span>{L(g)}</span></button>)}
        </nav>
        <div className="gal-body">
          <div className="gal-cols">
            {groups.map(({ g, ids }) => (ids.length ? (
              <section key={g.id} className="gal-col" data-g={g.id} aria-labelledby={`gal-g-${g.id}`}>
                <h3 id={`gal-g-${g.id}`}><Icon name={g.icon} size={16} />{L(g)}</h3>
                <ul>{ids.map(card)}</ul>
              </section>
            ) : null))}
          </div>
          {shown ? null : <p className="gal-none" role="status" data-k="gal-none">{t('sh.gal.none')}</p>}
          {needle || !soon.length ? null : (
            <section className="gal-soon" data-k="gal-soon" aria-labelledby="gal-soon-h">
              <h3 id="gal-soon-h">{t('sh.soon')}</h3>
              <ul>{soon.map((s) => <li key={s.id} data-k={`gal-soon-${s.id}`} title={L(s.why)}><Icon name="lock" size={12} /><span>{L(s)}</span><span className="sr-only">: {L(s.why)}</span></li>)}</ul>
              <p>{t('sh.gal.soonNote')}</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

export function LensGallery() {
  const open = useShellUi((s) => s.gallery);
  return <div id="gallery" hidden={!open}>{open && <GalleryBox />}</div>;
}
