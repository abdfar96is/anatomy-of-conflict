// The app skeleton: the same ids and grid areas as v2, so the legacy stylesheets apply unchanged.
// Each feature renders its own area inside an error boundary, so one failing area cannot blank the page
// (v2 wrapped each module's mount in try/catch). Features never import each other.

import { useEffect, useSyncExternalStore } from 'react';
import { chunk } from '../../app/chunk';
import { trackOpener } from '../../app/opener';
import { atlas, subscribeHold, useAtlas } from '../../app/store';
import { useT } from '../../app/useT';
import { ErrorBoundary } from '../../ui/ErrorBoundary';
import { initTips } from '../../ui/tooltip';
import { MapStage } from '../map';
import { LensRail, ShellOverlays, TopBar } from '../shell';
import { TourPlayer } from '../tours/TourPlayer';
import { Scrubber } from '../views/timeline';
import { BordersScrubber } from '../borders/BordersScrubber';
import { Hold } from './Hold';

// The file panel and the views are the largest parts of the code and nothing of them shows at rest: each is fetched
// the first time one is asked for (with the data, when the state that asks is held for it), and stays from then on.
const dossierCode = chunk('file panel', () => import('../dossier').then((m) => m.Dossier));
const viewsCode = chunk('views', () => import('../views').then((m) => m.ViewPanel));
/** Whether the state the reader has asked for (held for its data or not) has a selection, or an open view. */
const wantsDossier = () => !!atlas.get().selection;
const wantsView = () => !!atlas.get().view;
function useAsked(asked: () => boolean): boolean {
  const now = useAtlas(asked); // the state as drawn
  const held = useSyncExternalStore(subscribeHold, asked, asked); // and the one waiting for its data
  return now || held;
}

// The dossier retries on the next selection, so one bad record does not disable the panel for the visit.
function DossierArea() {
  const selection = useAtlas((s) => s.selection);
  const key = selection ? `${selection.kind}-${selection.id}` : '';
  const asked = useAsked(wantsDossier);
  useEffect(() => { if (asked) dossierCode.want(); }, [asked, key]);
  const closed = <aside id="dossier" hidden />;
  return <ErrorBoundary name="dossier" resetKey={key} fallback={closed}><dossierCode.View fallback={closed} /></ErrorBoundary>;
}

// The Historical borders lens brings its own timeline (1886–2019, border changes per year) in place of the shared one.
function ScrubberArea() {
  const borders = useAtlas((s) => s.lens === 'borders');
  return <ErrorBoundary name="scrubber" resetKey={String(borders)} fallback={<footer id="scrubber" />}>{borders ? <BordersScrubber /> : <Scrubber />}</ErrorBoundary>;
}

function ViewArea() {
  const view = useAtlas((s) => s.view);
  const asked = useAsked(wantsView);
  useEffect(() => { if (asked) viewsCode.want(); }, [asked, view]);
  const closed = <section id="viewpanel" hidden />;
  return <ErrorBoundary name="views" resetKey={view} fallback={closed}><viewsCode.View fallback={closed} /></ErrorBoundary>;
}

// The first Tab stop: a keyboard reader goes straight to the map, past the top bar and the lenses. A button, not a
// link: the address's hash is the share link.
const toMap = () => document.getElementById('map')?.focus();

export function Layout() {
  const { t } = useT();
  useEffect(() => initTips(), []);
  useEffect(() => trackOpener(), []);
  return (
    <>
      <button type="button" className="skip" data-k="skip-map" onClick={toMap}>{t('skipMap')}</button>
      <div id="app">
        <header id="topbar"><ErrorBoundary name="top bar" fallback={null}><TopBar /></ErrorBoundary></header>
        <nav id="lensrail"><ErrorBoundary name="lens rail" fallback={null}><LensRail /></ErrorBoundary></nav>
        <main id="stage">
          <ErrorBoundary name="map" fallback={<div id="map" />}><MapStage /></ErrorBoundary>
          <ViewArea />
        </main>
        <ScrubberArea />
        <DossierArea />
      </div>
      <div id="tooltip" role="tooltip" hidden />
      <ErrorBoundary name="tour" fallback={<div id="tour" hidden />}><TourPlayer /></ErrorBoundary>
      <div id="ask" hidden />
      <Hold />
      <ErrorBoundary name="overlays" fallback={null}><ShellOverlays /></ErrorBoundary>
    </>
  );
}
