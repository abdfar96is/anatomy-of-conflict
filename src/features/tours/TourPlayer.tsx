// The guided-tour card (#tour): a low bar along the foot of the map, so the stop it tells of stays in sight.
// 'starttour' starts a tour (a plain id from the hash, or {id, focus, step} from the shell or a link to a stop);
// each step sets the lens, selects one entity (the map flies to it) and says in a written sentence why the tour stops
// there; the entity's own text, trimmed, opens under it. After the last stop the card offers the tour again or the
// next one. The tour ends when state.tour goes null: the card's own buttons, or Esc through the shell's Esc order.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { emit, on } from '../../app/events';
import { atlas, useAtlas, type AtlasState } from '../../app/store';
import { usePart } from '../../app/parts';
import { useDb, useT } from '../../app/useT';
import { reducedMotion } from '../../ui/dom';
import { autoMs, availableTours, stepIndex, tourCard, whenTourCard, type Tour } from './tours';

type CardCode = typeof import('./TourCard');

const setTourH = (root: HTMLElement) =>
  document.documentElement.style.setProperty('--tour-h', root.hidden ? '0px' : `${Math.ceil(root.offsetHeight) + 10}px`);

interface Session {
  saved: { year: number; yearFilter: boolean } | null; // year + yearFilter before a tour that moves the timeline
  touchedYear: boolean;
  wantFocus: boolean;
  focusK: string | null; // the card control that had focus when a step changed
  hovered: boolean;
  focused: boolean;
  clock: { key: string; timer: number; tStart: number; remaining: number }; // autoplay
}
const left = (c: Session['clock']) => (c.timer ? c.remaining - (performance.now() - c.tStart) : c.remaining);

export function TourPlayer() {
  const db = useDb();
  const tx = useT();
  const { t, pick: L, lang } = tx;
  const tour = useAtlas((s) => s.tour);
  const byId = useMemo(() => new Map(availableTours(db).map((tr) => [tr.id, tr])), [db]);
  const rootRef = useRef<HTMLDivElement>(null);
  const ses = useRef<Session>({
    saved: null, touchedYear: false, wantFocus: false, focusK: null, hovered: false, focused: false,
    clock: { key: '', timer: 0, tStart: 0, remaining: 0 },
  });
  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [fill, setFill] = useState({ key: '', ms: 0 }); // how far the step's progress bar had run when autoplay resumed
  const [done, setDone] = useState(false); // past the last stop: the card offers the tour again, or the next one
  // the card's markup and texts come with the file panel's code, which the first stop asks for: the card shows then
  const [mod, setMod] = useState(() => tourCard<CardCode>());
  useEffect(() => (mod ? undefined : whenTourCard(() => setMod(tourCard<CardCode>()))), [mod]);

  const tr = tour ? byId.get(tour.id) ?? null : null;
  const i = tr && tour ? stepIndex(tr, tour.step) : 0;
  const key = tr ? `${tr.id}:${i}` : '';
  const rm = reducedMotion();
  const step = tr?.steps[i];
  const why = mod && tr && step ? L(mod.TOUR_NOTES[tr.id]?.[step.id]) : '';
  // a conflict's caption is its status, which comes with the conflicts' reading text (the `graph` part)
  usePart('graph', !!tour);
  const cap = mod && step ? mod.captionOf(db, step, tx) : '';
  const ms = autoMs(why.length + cap.length); // autoplay's stay on this stop

  // `also` goes in with the stop, as one change of state: the address is written after each change, and a state in
  // between (the view closed, the tour not yet set) would put a link there that is not the tour's.
  const go = useCallback((t: Tour, j: number, also?: Partial<AtlasState>) => {
    const s = t.steps[j];
    if (!s) return;
    const x = ses.current, root = rootRef.current, a = document.activeElement;
    x.focusK = root && a && root.contains(a) ? a.closest<HTMLElement>('[data-k]')?.dataset.k ?? null : null;
    const patch: Partial<AtlasState> = { ...also, lens: s.lens, tour: { id: t.id, step: j } };
    // the stop's view of the lens; a key pick from before would dim the states the stop is about
    if (s.filters) patch.filters = { ...atlas.get().filters, ...s.filters, religionPick: '', religionConflicts: true };
    if (s.year != null) { patch.year = s.year; patch.yearFilter = true; x.touchedYear = true; }
    setDone(false);
    atlas.set(patch);
    atlas.select(s.kind, s.id);
  }, []);

  const end = () => { atlas.set({ tour: null }); };

  // 'starttour' comes from the hash (a plain id, or {id, step} for a link to a stop) or from the shell ({id, focus}).
  useEffect(() => {
    const start = (p: string | { id: string; focus?: boolean; step?: number }) => {
      const t = byId.get(typeof p === 'string' ? p : p.id);
      if (!t) return;
      const s = atlas.get(), x = ses.current;
      // a tour starts over the map: an open view closes with the first stop
      const also: Partial<AtlasState> = { view: null };
      if (!s.tour) x.saved = { year: s.year, yearFilter: s.yearFilter };
      // one tour started from another: the year the first one moved goes back before the next one reads it
      else if (x.touchedYear && x.saved) { also.year = x.saved.year; also.yearFilter = x.saved.yearFilter; x.touchedYear = false; }
      setPlaying(false);
      setExpandedKey(null);
      x.clock.key = ''; // the first stop always starts a fresh clock
      x.wantFocus = typeof p === 'object' && !!p.focus;
      go(t, stepIndex(t, typeof p === 'object' ? p.step ?? 0 : 0), also);
    };
    return on('starttour', start);
  }, [byId, go]);

  // The tour ended (exit, finish, Esc): hand focus back to the top bar, stop autoplay, give the timeline year back.
  useEffect(() => useAtlas.subscribe((s, prev) => {
    if (s.tour || !prev.tour) return;
    const x = ses.current;
    if (rootRef.current?.contains(document.activeElement)) {
      [...document.querySelectorAll<HTMLElement>('#topbar [data-k="tours"], #topbar [data-k="menu"]')].find((b) => b.getClientRects().length)?.focus();
    }
    x.hovered = x.focused = false;
    x.focusK = null;
    clearTimeout(x.clock.timer);
    x.clock.timer = 0;
    x.clock.key = '';
    setPlaying(false);
    setHeld(false);
    setDone(false);
    setExpandedKey(null);
    if (x.touchedYear && x.saved) atlas.set({ year: x.saved.year, yearFilter: x.saved.yearFilter });
    x.touchedYear = false;
    x.saved = null;
  }), []);

  // Autoplay clock: a new stop starts its full stay (longer for a longer text); holding (pointer over the card, focus
  // inside it) keeps what is left. Past the last stop it rests on the end of the tour.
  const tick = useCallback(() => {
    ses.current.clock.timer = 0;
    const s = atlas.get().tour, t = s ? byId.get(s.id) : undefined;
    if (!s || !t) return;
    const j = stepIndex(t, s.step);
    if (j < t.steps.length - 1) go(t, j + 1);
    else { setPlaying(false); setDone(true); }
  }, [byId, go]);

  const active = !!tr;
  useEffect(() => {
    const c = ses.current.clock;
    if (c.key !== key) { c.key = key; c.remaining = ms; }
    if (!active || !playing || held || rm || done) return;
    c.tStart = performance.now();
    c.timer = window.setTimeout(tick, Math.max(0, c.remaining));
    return () => { c.remaining = left(c); clearTimeout(c.timer); c.timer = 0; };
  }, [key, ms, active, playing, held, rm, done, tick]);

  // ←/→ step through the tour when nothing else owns the arrows (page focus or focus on the card).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = atlas.get();
      if (!s.tour || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const a = document.activeElement;
      if (!(a == null || a === document.body || a === document.documentElement || rootRef.current?.contains(a))) return;
      if (document.querySelector('#palette:not([hidden]), #help:not([hidden])')) return;
      const t = byId.get(s.tour.id);
      if (!t) return;
      e.preventDefault();
      const j = stepIndex(t, s.tour.step);
      const forward = (e.key === 'ArrowRight') !== (s.lang === 'ar');
      if (forward && j < t.steps.length - 1) go(t, j + 1);
      else if (!forward && j > 0) go(t, j - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [byId, go]);

  // Focus after a step change: into the card when the shell asked for it, else back onto the control that had it
  // (Previous turns disabled on the first stop, so focus moves to Next).
  useLayoutEffect(() => {
    const root = rootRef.current, x = ses.current;
    if (!root || root.hidden) return;
    const next = root.querySelector<HTMLElement>('[data-k="tour-next"]');
    if (x.wantFocus) { x.wantFocus = false; x.focusK = null; next?.focus(); return; }
    const k = x.focusK;
    if (!k) return;
    x.focusK = null;
    (root.querySelector<HTMLElement>(`[data-k="${k}"]:not([disabled])`) ?? next ?? root.querySelector<HTMLElement>('[data-k="tour-onward"], [data-k="tour-close"]'))?.focus();
  });

  // The page knows a tour is running: the lens card folds and, on a phone, the file's sheet makes way for the card.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-touring', active);
    return () => { document.documentElement.removeAttribute('data-touring'); };
  }, [active]);

  // --tour-h lets the toasts sit above the card.
  useLayoutEffect(() => { if (rootRef.current) setTourH(rootRef.current); });
  useEffect(() => {
    const root = rootRef.current;
    const ro = root && typeof ResizeObserver === 'function' ? new ResizeObserver(() => setTourH(root)) : null;
    if (root) ro?.observe(root);
    return () => { ro?.disconnect(); document.documentElement.style.removeProperty('--tour-h'); };
  }, []);

  // Autoplay pauses while the pointer is over the card or focus is inside it (except on the play toggle itself).
  const syncHeld = () => setHeld(ses.current.hovered || ses.current.focused);
  const onFocusIn = (e: FocusEvent<HTMLDivElement>) => {
    ses.current.focused = !(e.target as Element).closest('[data-k="tour-play"]');
    syncHeld();
  };
  const onFocusOut = (e: FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    ses.current.focused = false;
    syncHeld();
  };

  const togglePlay = () => {
    if (rm) return;
    const x = ses.current;
    if (!playing) setFill({ key, ms: Math.round(ms - left(x.clock)) });
    x.hovered = false;
    setPlaying(!playing);
    syncHeld();
  };

  // Past the last stop: Finish (or autoplay's last stay) shows the end of the tour; focus follows to its first button.
  const finish = () => {
    const x = ses.current, root = rootRef.current;
    if (root?.contains(document.activeElement)) x.focusK = 'tour-onward';
    setPlaying(false);
    setDone(true);
  };

  let card: ReactNode = null, liveText = '';
  if (tr && step && mod) {
    const n = tr.steps.length, all = [...byId.values()];
    liveText = done ? t('tr.done') : `${t('tr.stepOf', { i: i + 1, n })}: ${db.nameOf(step.kind, step.id, lang)}`;
    card = (
      <mod.TourCard db={db} tx={tx} tour={tr} i={i} why={why} cap={cap} ms={ms} fillMs={fill.key === key ? fill.ms : 0}
        done={done} playing={playing && !rm} still={rm} expanded={expandedKey === key}
        onward={all.length > 1 ? all[(all.indexOf(tr) + 1) % all.length] : undefined}
        onGo={(j) => go(tr, j)} onEnd={end} onFinish={finish} onPlay={togglePlay} onMore={(open) => setExpandedKey(open ? key : null)}
        onStart={(id) => emit('starttour', { id, focus: true })} />
    );
  }

  return (
    <div id="tour" ref={rootRef} hidden={!tr || !mod} role={tr ? 'region' : undefined} aria-label={tr ? t('tr.region', { title: L(tr) }) : undefined}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') { ses.current.hovered = true; syncHeld(); } }}
      onPointerLeave={() => { if (ses.current.hovered) { ses.current.hovered = false; syncHeld(); } }}
      onFocus={onFocusIn} onBlur={onFocusOut}>
      <div className={`tour-card${tr && playing && !rm ? ' is-playing' : ''}${tr && held ? ' is-held' : ''}`}>{card}</div>
      <p className="vh tour-live" aria-live="polite">{liveText}</p>
    </div>
  );
}
