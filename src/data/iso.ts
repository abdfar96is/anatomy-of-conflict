// Country codes. The atlas uses Natural Earth's ISO3 codes; some sources spell a few differently.
// Curated files hold the atlas's code only (check-data enforces it); files generated from a source keep the
// source's spelling and are mapped here when they load.

/** A source's code → the atlas's code. Kosovo: the World Bank and Global Energy Monitor use XKX, Natural Earth KOS. */
export const SOURCE_ISO_ALIAS: Record<string, string> = { XKX: 'KOS' };
export const atlasIso = (iso: string): string => SOURCE_ISO_ALIAS[iso] ?? iso;
/** The atlas's code → the code a source file is keyed by (for files named after the source's code). */
const BACK = Object.fromEntries(Object.entries(SOURCE_ISO_ALIAS).map(([k, v]) => [v, k]));
export const sourceIso = (iso: string): string => BACK[iso] ?? iso;
