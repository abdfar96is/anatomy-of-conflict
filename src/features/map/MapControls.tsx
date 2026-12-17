// The map controls (#mapctl): zoom, reset, projection, the layers popover and saving the map as an image. They sit
// inside #stage at the inline-end bottom corner; zoom and reset go to the engine, projection and layers go through the
// store.

import { useContext, useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { atlas, useAtlas } from '../../app/store';
import { DbContext, useT } from '../../app/useT';
import { esc } from '../../ui/dom';
import { Icon } from '../../ui/Icon';
import { OVERLAYS, canOverlay, overlayData } from './overlays';
import { saveMapImage } from './saveImage';
import './strings';

/** What the controls need from the map engine. */
export interface MapControlsApi { zoom(f: number): void; reset(): void }

/** The base map's own layers: names, lines and the Natural Earth extras. */
const BASE_LAYERS = ['labels', 'graticule', 'boundaries', 'provinces', 'seas', 'rivers', 'cities'] as const;
const stop = (e: SyntheticEvent) => e.stopPropagation();

export function MapControls({ api }: { api: MapControlsApi }) {
  const { t } = useT();
  const globe = useAtlas((s) => s.projection) === 'globe';
  const layers = useAtlas((s) => s.layers);
  const lens = useAtlas((s) => s.lens);
  const filters = useAtlas((s) => s.filters);
  const [open, setOpenState] = useState(false);
  const [saving, setSaving] = useState(false);
  const db = useContext(DbContext);
  const box = useRef<HTMLDivElement>(null);
  const layersBtn = useRef<HTMLButtonElement>(null);
  // where focus goes once the popover has opened or closed
  const focusNext = useRef<'pop' | 'btn' | null>(null);

  const setOpen = (v: boolean, focusBtn = false) => {
    focusNext.current = v ? 'pop' : focusBtn ? 'btn' : null;
    setOpenState(v);
  };

  useEffect(() => {
    const want = focusNext.current;
    focusNext.current = null;
    if (want === 'pop') box.current?.querySelector<HTMLInputElement>('#mapctl-layers input')?.focus({ preventScroll: true });
    else if (want === 'btn') layersBtn.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node && box.current?.contains(e.target))) { focusNext.current = null; setOpenState(false); }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const btn = (ctl: string, ic: string, label: string, onClick: () => void) => (
    <button className="btn icon ctl" type="button" data-ctl={ctl} aria-label={label} data-tip={esc(label)} onClick={onClick}><Icon name={ic} size={18} /></button>
  );

  return (
    <div id="mapctl" ref={box} role="group" aria-label={t('map.ctl')}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false, true); } }}
      onPointerDown={stop} onWheel={stop} onDoubleClick={stop}>
      <div className="ctl-stack">
        {btn('zin', 'plus', t('map.zoomIn'), () => api.zoom(1.6))}
        {btn('zout', 'minus', t('map.zoomOut'), () => api.zoom(1 / 1.6))}
        {btn('reset', 'home', t('map.reset'), () => api.reset())}
      </div>
      <div className="ctl-stack">
        {btn('proj', globe ? 'flat' : 'globe', globe ? t('map.toFlat') : t('map.toGlobe'), () => atlas.set({ projection: globe ? 'flat' : 'globe' }))}
        <button ref={layersBtn} className="btn icon ctl" type="button" data-ctl="layers" aria-label={t('map.layers')} data-tip={esc(t('map.layers'))}
          aria-expanded={open} aria-pressed={open} aria-controls="mapctl-layers" onClick={() => setOpen(!open)}>
          <Icon name="layers" size={18} />
        </button>
        <button className="btn icon ctl" type="button" data-ctl="image" aria-label={t('map.img')} data-tip={esc(t('map.img'))} disabled={saving}
          onClick={() => { setSaving(true); void saveMapImage(db).finally(() => setSaving(false)); }}>
          <Icon name="download" size={18} />
        </button>
      </div>
      <div className="ctl-pop" id="mapctl-layers" role="group" aria-label={t('map.layers')} hidden={!open}>
        <p className="lc-label">{t('map.ly.base')}</p>
        {BASE_LAYERS.map((k) => (
          <label className="ctl-check" key={k}>
            <input type="checkbox" data-layer={k} checked={layers[k]} onChange={(e) => atlas.setLayer(k, e.target.checked)} />
            <span>{t('map.lyr.' + k)}</span>
          </label>
        ))}
        {/* the lenses that can draw over the active one; the active lens's own layer is on the map already */}
        <p className="lc-label ctl-sub" id="mapctl-lens-layers">{t('map.ly.lenses')}</p>
        <p className="ctl-hint">{t('map.ly.lensesHint')}</p>
        <div role="group" aria-labelledby="mapctl-lens-layers" className="ctl-group">
          {OVERLAYS.map((o) => {
            const own = !canOverlay(o, lens), on = own || layers[o.id];
            const state = on && !own ? overlayData(o, { lens, layers, filters }) : 'ready';
            return (
              <label className="ctl-check" key={o.id} data-own={own || undefined}>
                <input type="checkbox" data-layer={o.id} checked={on} disabled={own} onChange={(e) => atlas.setLayer(o.id, e.target.checked)} />
                <span>{t('map.lyr.' + o.id)}</span>
                {own ? <span className="ctl-tag">{t('map.ly.isBase')}</span> : state !== 'ready' ? <span className="ctl-tag" data-state={state}>{t(state === 'failed' ? 'map.ly.tagFailed' : 'map.ly.tagLoading')}</span> : null}
              </label>
            );
          })}
        </div>
        <p className="ctl-hint">{t('map.ly.baseOnly')}</p>
      </div>
    </div>
  );
}
