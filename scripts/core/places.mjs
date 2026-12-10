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

/** The Darkstar System Map's API, when the map is active. */
export const mapApi = () => {
  const m = globalThis.game?.modules?.get?.("darkstar-system-map");
  return m?.active ? m.api ?? null : null;
};

/** Where the map should look for a place ({ label, body, site }): its site when this user's map knows it, else its world. */
export function mapTarget(place) {
  const api = mapApi();
  if (!api || !place) return null;
  if (place.site) {
    try { if ((api.sites?.() ?? []).some((s) => s.id === place.site)) return place.site; } catch { /* fall back to the world */ }
  }
  const body = BODY_SITE[place.body] ?? place.body; // a "body" that is really a map site
  return body && body !== "sun" ? body : null;
}
const BODY_SITE = { helios: "helios-habitat" };

/**
 * Signal delay between a place and the party's place. With the map active it uses the map's exact orbits (sites
 * among the planets included); otherwise `fallback(body, partyBody, date)`, the circular-orbit estimate.
 */
export function placeLag(place, party, date, fallback) {
  const api = mapApi();
  if (api?.lag) {
    const a = mapTarget(place), b = mapTarget(party);
    if (a && b) {
      try { const r = api.lag(a, b, date); if (r) return { oneWay: r.seconds, roundTrip: 2 * r.seconds }; } catch { /* use the estimate */ }
    }
  }
  return place?.body && party?.body ? fallback(place.body, party.body, date) : null;
}
