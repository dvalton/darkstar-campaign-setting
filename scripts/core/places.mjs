/**
 * Places a contact or the party can be at: [label, body, site]. When the Darkstar System Map is active its sites come
 * first (site = the map's site id; body = the planet light lag is measured from, or "" among the planets), followed by
 * the light-lag calculator's places.
 */
import { PLACES } from "./orbits.mjs";

export function placePresets() {
  const map = globalThis.game?.modules?.get?.("darkstar-system-map");
  let sites = [];
  try { sites = map?.active ? map.api?.sites?.() ?? [] : []; } catch { sites = []; }
  const out = sites.map((s) => [s.name, s.body ?? "", s.id]);
  for (const [label, body] of PLACES) if (!out.some(([l]) => l === label)) out.push([label, body, null]);
  return out;
}

/** The preset that matches a place: by map site first, then by label. */
export const presetIndex = (presets, place) => {
  const bySite = place?.site ? presets.findIndex((p) => p[2] === place.site) : -1;
  return bySite >= 0 ? bySite : presets.findIndex(([label]) => label === place?.label);
};
