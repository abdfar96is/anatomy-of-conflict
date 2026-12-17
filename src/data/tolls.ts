// A war's toll since it began, as a named body reports it (curated/tolls.json): the Gaza war since 7 October 2023 as the
// Ministry of Health in Gaza and the Israeli authorities report it, carried by UN OCHA. The atlas's yearly series (the
// World Bank's battle deaths, UCDP's events) never add a war up into one figure, and UCDP counts only deaths it can tie
// to an event, so the reported toll is shown beside them with its date and source. The file is small and is built into
// the file panel's script, which is not part of the first load: opening a file fetches nothing for it.

import file from '../../public/data/curated/tolls.json';
import type { Bi } from '../i18n/format';

export interface TollFigure { id: string; value: number; atLeast?: boolean; label: Bi; by: Bi; asOf: string }
export interface Toll {
  id: string; since: string; name: Bi; countries: string[]; disputed: string[]; conflicts: string[]; figures: TollFigure[];
  /** The state and first year of the atlas's own UCDP count to show beside the reported figures. */
  ucdp?: { iso3: string; from: number };
  caveat: Bi; sources: string[]; lastChecked: string;
}
export type TollKind = 'countries' | 'disputed' | 'conflicts';

export const TOLLS: readonly Toll[] = file.tolls;
/** The tolls a file of this kind shows. */
export const tollsOf = (kind: TollKind, id: string) => TOLLS.filter((w) => w[kind].includes(id));
