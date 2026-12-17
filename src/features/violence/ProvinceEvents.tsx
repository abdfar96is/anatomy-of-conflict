// The Organized violence card's part on the events UCDP knows only to a province: the key of the map's hatching while
// the provinces layer is on (or a button that switches it on), and a selected state's provinces with such events.
// The data comes through the map's provinces layer (features/map/provinces.ts), fetched here the way the map fetches
// it, so the two share one chunk and the first script names no other.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { atlas } from '../../app/store';
import type { ViolType } from '../../data/violence';
import { KeyRow, Keys, type Ctx } from '../map/Legend';

type Layer = typeof import('../map/provinces');
const SHOWN = 6;

interface Props extends Pick<Ctx, 'S' | 'T'> { year: number; yearLabel: string; placed: number; unplaced: number; picked: string | null; color: string; land: string }

export function ProvinceEvents(p: Props) {
  const { S, T: { t, fmt }, placed, unplaced, color, land } = p;
  const on = S.layers.provinces;
  const [layer, setLayer] = useState<Layer | null>(null);
  useEffect(() => { if (on && !layer) void import('../map/provinces').then(setLayer); }, [on, layer]);
  if (!on) {
    return (
      <p className="lc-note" data-k="vi-prov-off">
        {t('map.vi.pv.off', { n: fmt.num(placed) })}{' '}
        <button type="button" className="btn ghost" data-act="vi-prov-on" onClick={() => atlas.setLayer('provinces', true)}>{t('map.vi.pv.show')}</button>
      </p>
    );
  }
  return (
    <div data-k="vi-prov-on">
      <Keys><KeyRow lead={<span className="sw sw-land" aria-hidden="true" style={{ backgroundColor: land, backgroundImage: `repeating-linear-gradient(-45deg, ${color} 0 1.4px, transparent 1.4px 4.4px)` }} />} label={t('map.vi.pv.key')} /></Keys>
      <p className="lc-note">{t('map.vi.pv.note', { n: fmt.num(placed), u: fmt.num(unplaced) })}</p>
      {layer && p.picked ? <Listed {...p} layer={layer} picked={p.picked} /> : null}
    </div>
  );
}

/** The selected state's provinces with such events in the year, the most deaths first. */
function Listed({ S, T: { t, fmt, lang }, year, yearLabel, picked, layer: L }: Props & { layer: Layer; picked: string }) {
  const V = useSyncExternalStore(L.subscribeViolProvinces, L.getViolProvinces, L.getViolProvinces);
  // the list reads the same two files of the state as the map; a change in either re-renders
  const names = useSyncExternalStore(L.subscribeProvinces, () => L.getProvinces(picked, false), () => null);
  const areas = useSyncExternalStore(L.subscribeProvinces, () => L.getProvinceAreas(picked, false), () => null);
  useEffect(() => { L.loadViolProvinces(); }, [L]);
  useEffect(() => { if (!areas) L.getProvinceAreas(picked); }, [L, picked, names, areas]);
  if (!V || !names || !areas) return null;
  const rows = [...L.provinceFigures(V, picked, year, S.filters.violType as ViolType)]
    .map(([code, f]) => ({ code, f, name: names.names[areas.ids.indexOf(code)] }))
    .filter((r) => r.name)
    .sort((a, b) => b.f.deaths - a.f.deaths || b.f.events - a.f.events);
  if (!rows.length) return null;
  return (
    <>
      <p className="lc-note lc-picked">{t('map.vi.pv.in', { n: fmt.num(rows.length), y: yearLabel })}</p>
      <ol className="lc-src" data-k="vi-prov-list">
        {rows.slice(0, SHOWN).map((r) => <li key={r.code}>{t('map.vi.pv.row', { name: (lang === 'ar' && r.name!.ar) || r.name!.en, n: fmt.num(r.f.events), v: fmt.num(r.f.deaths) })}</li>)}
      </ol>
    </>
  );
}
