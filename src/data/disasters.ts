// Natural disasters the Global Disaster Alert and Coordination System (GDACS, a framework of the United Nations and the
// European Commission) rated Orange or Red: earthquakes, tropical cyclones, floods, volcanic eruptions, droughts and
// forest fires. Built from GDACS's event API by scripts/build-disasters.py and loaded on demand
// (disasters/disasters.json, disasters/meta.json). CC BY 4.0 (the Commission's reuse notice; CC BY on HDX).
//
// What this is, and is not. An alert level is GDACS's estimate, mostly automatic, that an event may need international
// help; it is not a count of deaths or damage, and it is no official warning. The states of an event are those GDACS
// lists as affected.
//
// Only the loader lives here, in the first load. What reads the file (a state's events, its class and colour, the
// map's fill, points and tip) is features/disasters/model.ts, fetched with the data, so the first load does not carry it.

import type { PointItem } from '../features/map/engine/scene';

/** What the lens shows: every kind, or one of GDACS's six (its own codes). */
export const DIS_TYPES = ['all', 'EQ', 'TC', 'FL', 'VO', 'DR', 'WF'] as const;
export type DisType = (typeof DIS_TYPES)[number];

export interface DisSource { name: string; publisher: string; url: string; site: string; license: string; licenseUrl: string; credit: string }
export interface DisMeta { source: DisSource; retrieved: string; counts: { events: number; red: number; states: number; all: number } }
/** An event of the window: kind (index into RawDisasters.types), level (1 Orange, 2 Red), start, end, [lon, lat], the
 *  storm's or volcano's name ('' for the other kinds), the states GDACS lists as affected, and the source's size figure
 *  in the kind's unit (0 when it gives none). */
export type DisEvent = [number, 1 | 2, string, string, [number, number], string, string[], number];
export interface RawDisasters {
  /** The window's first day: every event still running on or after it is in `events`, newest first. */
  since: string; first: number; types: string[]; units: Record<string, string>; events: DisEvent[];
  /** Per state: [year, events that started that year per kind], the years with none left out. */
  states: Record<string, [number, number[]][]>;
  world: [number, number[]][];
}
export interface Disasters extends RawDisasters { meta: DisMeta }

export const buildDisasters = (raw: RawDisasters, meta: DisMeta): Disasters => ({ ...raw, meta });

// ---- on-demand loading, shared by the map, the lens card and the state's file

let state: Disasters | null = null;
let loading: Promise<Disasters> | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => { for (const l of listeners) l(); };

export const getDisasters = () => state;

/** What the map needs from the lens's model (features/disasters/model.ts), which registers itself when it loads. */
export interface DisMap {
  /** Fill each state with an event of the kind shown, and add a point where a point-like event was placed. */
  paint: (sc: { fill: Map<string, string>; points: PointItem[] }, has: (iso3: string) => boolean, type: DisType, P: { seq: (t: number) => string; status: { warn: string; critical: string } }) => void;
  /** The lines of a state's tip. */
  tip: (iso3: string, type: DisType, lang: 'ar' | 'en') => string[];
}
let part: DisMap | null = null;
export function setDisMap(p: DisMap) { part = p; }
/** The model's part for the map, once both it and the data are here. */
export const disMap = () => (state ? part : null);
export const disastersFailed = () => failed;
export function subscribeDisasters(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** For tests: install an already-built model. */
export function setDisasters(m: Disasters | null) { state = m; loading = null; failed = false; notify(); }

export function loadDisasters(base = import.meta.env.BASE_URL + 'data/'): Promise<Disasters> {
  if (state) return Promise.resolve(state);
  if (!loading) {
    failed = false;
    const get = <T>(f: string) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json() as Promise<T>; });
    // the lens's strings and model come with the data, for the map and the state's file
    loading = Promise.all([get<RawDisasters>('disasters/disasters.json'), get<DisMeta>('disasters/meta.json'), import('../features/disasters/strings'), import('../features/disasters/model')])
      .then(([raw, meta]) => { state = buildDisasters(raw, meta); notify(); return state; })
      .catch((err) => { loading = null; failed = true; notify(); throw err; });
  }
  return loading;
}
