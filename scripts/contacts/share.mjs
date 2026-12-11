/**
 * The Contact Index's own cards for other Darkstar windows (the System Map's site dossiers): exactly what this user
 * sees in the Contact Index, so a contact looks the same everywhere: portrait and attitude ring, name, callsign, role,
 * status (missing, deceased, detained, compromised, turned), faction, tactical net and trust level.
 * GM: every contact that isn't hidden, at full detail. Players: the published copy plus their own notes' reveals.
 */
import { project } from "./model.mjs";
import { card, portraitHtml } from "./view.mjs";
import { loadContacts, publishedIndex, myExtras } from "./store.mjs";

const t = (k, d) => (d ? game.i18n.format(`DCS.CI.${k}`, d) : game.i18n.localize(`DCS.CI.${k}`));

export async function viewerProjections() {
  if (game.user.isGM) return (await loadContacts()).filter((c) => c.tier >= 1).map((c) => ({ ...project(c, 4), tier: c.tier }));
  const extras = myExtras();
  return publishedIndex().map((p) => extras[p.id] ?? p);
}

/** [{ id, name, role, img, status, place, html, face }]: place is null when this user doesn't know where they are. */
export async function sharedCards() {
  return (await viewerProjections()).map((p) => ({
    id: p.id, name: p.name, role: p.fields.role?.value ?? "", img: p.img ?? "",
    status: p.fields.status?.value ?? "active",
    place: p.fields.place?.value ?? null,
    html: card(p, { t, embed: true }),
    face: portraitHtml(p)
  }));
}
