// The Sunni/Shia view colours only the states some source splits into Sunni and Shia, all between the Mediterranean and
// South Asia: entering the view frames them (unless a record is selected or a tour runs), and the card offers the way
// back to the whole world and to the frame again.

import { emit } from '../../app/events';
import { useAtlas, type AtlasState } from '../../app/store';
import { sectBalance } from '../../data/religion';
import type { DB } from '../../data/types';

/** The states the Sunni/Shia view colours. */
export const sectStates = (DB: DB) => [...DB.countries.values()].filter((c) => c.religion && sectBalance(c.religion)).map((c) => c.iso3);

/** Fly the map to the states the Sunni/Shia view colours. */
export function frameSect(DB: DB) {
  const isos = sectStates(DB);
  if (isos.length) emit('flyto', { iso3: isos });
}

const inSect = (s: AtlasState) => s.lens === 'religion' && s.filters.religionMode === 'sect';
const free = (s: AtlasState) => !s.selection && !s.tour && !s.view;

/** Frame the view whenever it is entered (and now, if the map opens on it); returns a stop function. */
export function startSectFrame(DB: DB): () => void {
  const first = useAtlas.getState();
  // the map lays itself out first, as for a start link's flight
  const timer = inSect(first) && free(first) ? setTimeout(() => frameSect(DB), 60) : undefined;
  const unsub = useAtlas.subscribe((s, prev) => { if (inSect(s) && !inSect(prev) && free(s)) frameSect(DB); });
  return () => { clearTimeout(timer); unsub(); };
}
