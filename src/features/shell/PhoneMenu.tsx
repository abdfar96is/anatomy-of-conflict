// The phone menu sheet (#sh-sheet): the lens categories, and the views, tours and settings that the top bar hides at
// phone width.

import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { atlas, useAtlas } from '../../app/store';
import { useT } from '../../app/useT';
import { BAR_VIEWS } from '../../config';
import { Icon } from '../../ui/Icon';
import { copyLink, cycleTheme, setLens, startTour, THEME_ICON, toggleLang, toggleView } from './actions';
import { HelpIcon, Mark } from './marks';
import { lensDef, RAIL_GROUPS, railKey, runShortcut, shownItems, toggleFold, useFolds, type RailItem } from './rail';
import { TourRows } from './ToursMenu';
import { closeSheet, openHelp, sheetReturnTo, trapTab, useShellUi } from './ui';

interface RowProps { k: string; ic: ReactNode; label: string; value?: ReactNode; pressed?: boolean; onClick: () => void }

function SheetRow({ k, ic, label, value, pressed, onClick }: RowProps) {
  return (
    <button type="button" className="sheet-row" data-k={k} aria-pressed={pressed} onClick={onClick}>
      <span className="sr-ic">{ic}</span><span className="sr-label">{label}</span>{value ? <span className="sr-val">{value}</span> : null}
    </button>
  );
}

/** The rail's five categories: on a phone the rail is a chip row of the lenses, so the categories, the shortcuts and
 *  the entries not built are listed here. */
function LensList() {
  const { t, pick: L } = useT();
  const lens = useAtlas((s) => s.lens);
  const folded = useFolds((s) => s.folded);
  const ic = (name: string) => <Icon name={name} size={17} />;

  const row = (it: RailItem) => {
    const k = railKey(it);
    if (it.kind === 'lens') {
      const l = lensDef(it.id);
      return <SheetRow key={k} k={k} ic={ic(l.icon)} label={L(l)} pressed={lens === it.id} onClick={() => { setLens(it.id); closeSheet(); }} />;
    }
    if (it.kind === 'shortcut') {
      return (
        <button key={k} type="button" className="sheet-row is-shortcut" data-k={k} onClick={() => { runShortcut(it); closeSheet(); }}>
          <span className="sr-ic">{ic(it.icon)}</span>
          <span className="sr-label">{L(it)}<span className="sr-note">{t('sh.goTo', { lens: L(lensDef(it.lens)) })}</span></span>
          <span className="sr-tag"><Icon name="external" size={11} />{t('sh.shortcut')}</span>
        </button>
      );
    }
    // not built: no map and no figure, only the data the atlas lacks
    return (
      <button key={k} type="button" className="sheet-row is-soon" data-k={k} aria-disabled="true">
        <span className="sr-ic">{ic('lock')}</span>
        <span className="sr-label">{L(it)}<span className="sr-note">{L(it.why)}</span></span>
        <span className="sr-tag">{t('sh.soon')}</span>
      </button>
    );
  };

  return (
    <section className="sheet-sec" data-k="sheet-lenses">
      <h3 className="eyebrow">{t('sh.lenses')}</h3>
      {RAIL_GROUPS.map((g) => {
        const shut = folded.includes(g.id);
        return (
          <div key={g.id} className="sheet-grp" data-g={g.id}>
            <button type="button" className="sheet-grp-h" data-k={`grp-${g.id}`} aria-expanded={!shut} aria-controls={`sg-${g.id}`} onClick={() => toggleFold(g.id)}>
              <span>{L(g)}</span><Icon name="chevron" size={14} />
            </button>
            <div id={`sg-${g.id}`} role="group" aria-label={L(g)}>{shownItems(g, shut, lens).map(row)}</div>
          </div>
        );
      })}
    </section>
  );
}

function Sheet() {
  const { t, pick: L, lang } = useT();
  const view = useAtlas((s) => s.view);
  const theme = useAtlas((s) => s.theme);
  const askReady = useAtlas((s) => s.askReady);
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => { closeRef.current?.focus(); }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
    else if (e.key === 'Tab') trapTab(boxRef.current, e);
  };

  const ic = (name: string) => <Icon name={name} size={17} />;

  return (
    <>
      <div className="dlg-scrim" data-close="" onClick={() => closeSheet()} />
      <div ref={boxRef} className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-h" onKeyDown={onKeyDown}>
        <div className="sheet-head">
          <Mark /><h2 id="sheet-h">{t('appName')}</h2>
          <button ref={closeRef} type="button" className="btn ghost icon" data-close="" data-k="sheet-close" aria-label={t('close')} onClick={() => closeSheet()}>
            <Icon name="close" size={19} />
          </button>
        </div>
        {askReady && (
          <section className="sheet-sec">
            <SheetRow k="ask" ic={ic('spark')} label={t('sh.ask')} onClick={() => { closeSheet({ restore: false }); atlas.set({ ask: true }); }} />
          </section>
        )}
        <LensList />
        <section className="sheet-sec">
          <h3 className="eyebrow">{t('sh.views')}</h3>
          {BAR_VIEWS.map((v) => (
            <SheetRow key={v.id} k={'view-' + v.id} ic={ic(v.icon)} label={L(v)} pressed={view === v.id} onClick={() => { toggleView(v.id); closeSheet(); }} />
          ))}
        </section>
        <section className="sheet-sec">
          <h3 className="eyebrow">{t('sh.toursTitle')}</h3>
          <TourRows prefix="st-" onPick={(id) => { closeSheet({ restore: false }); startTour(id); }} />
        </section>
        <section className="sheet-sec">
          <h3 className="eyebrow">{t('sh.settings')}</h3>
          <SheetRow k="lang" ic={ic('lang')} label={t('sh.language')} value={<span lang={lang === 'ar' ? 'en' : 'ar'}>{t('sh.langOther')}</span>} onClick={toggleLang} />
          <SheetRow k="theme" ic={ic(THEME_ICON[theme])} label={t('sh.themeLbl')} value={t('sh.theme.' + theme)} onClick={cycleTheme} />
          <SheetRow k="link" ic={ic('link')} label={t('sh.actLink')} onClick={() => { void copyLink(); closeSheet(); }} />
          <SheetRow k="help" ic={<HelpIcon />} label={t('sh.helpTitle')} onClick={() => { const ret = sheetReturnTo(); closeSheet({ restore: false }); openHelp(ret); }} />
        </section>
      </div>
    </>
  );
}

export function PhoneMenu() {
  const open = useShellUi((s) => s.sheet);
  return <div id="sh-sheet" className="sh-sheet" hidden={!open}>{open && <Sheet />}</div>;
}
