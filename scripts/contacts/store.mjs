/**
 * DSC Contact Index: where the data lives in a Foundry world.
 *
 * - Master (GM only): a JournalEntry inside a world compendium whose ownership is GM-only. Compendium documents are
 *   fetched on demand and only for users who may see the pack. If the compendium can't be created, a GM-only world
 *   journal is used instead (weaker: world documents reach every client).
 * - Published copy: a world JournalEntry everyone can observe. Page "index" holds the projections; page "group" holds
 *   the party's shared notes (players own it); one page per player holds that player's private notes and the extra
 *   knowledge of the characters they own.
 */
import { normalize, projectAll, projectExtras, project, revealed, SCHEMA } from "./model.mjs";

export const MOD = "darkstar-campaign-setting";
const PACK_NAME = "dsc-contact-index";
const FLAG = "contactIndex";
const OBS = 2, OWN = 3, NONE = 0, INHERIT = -1;

const isLeadGM = () => game.user.isGM && (game.users.activeGM?.isSelf ?? true);
const marker = (doc) => doc?.getFlag?.(MOD, FLAG);

/* ------------------------------------------------------------------ master (GM) */

async function masterPack() {
  let pack = game.packs.get(`world.${PACK_NAME}`);
  if (pack || !game.user.isGM) return pack ?? null;
  const CC = foundry.documents?.collections?.CompendiumCollection ?? globalThis.CompendiumCollection;
  try {
    pack = await CC.createCompendium({ name: PACK_NAME, label: "DSC Contact Index (GM)", type: "JournalEntry", package: "world" });
    await pack.configure({ ownership: { PLAYER: "NONE", TRUSTED: "NONE", ASSISTANT: "OWNER" }, locked: false });
    return pack;
  } catch (err) {
    console.warn(`${MOD} | Contact Index: compendium not available`, err);
    return null;
  }
}

let masterDoc = null, masterLoading = null;

/**
 * The master list's document. Only one lookup runs at a time: two at once (the first-run setup and a hook reacting to
 * it) could create two "Master" documents, and a reload could then pick the wrong one.
 */
export function master() {
  if (!game.user.isGM) return Promise.resolve(null);
  if (masterDoc && !masterDoc._destroyed) return Promise.resolve(masterDoc);
  masterLoading ??= findMaster().finally(() => { masterLoading = null; });
  return masterLoading;
}

/** Where saves went last: the Master with contacts, most recently modified. */
export function pickMaster(docs) {
  const n = (d) => (d.getFlag(MOD, "contacts") ?? []).length;
  const t = (d) => d._stats?.modifiedTime ?? d._stats?.createdTime ?? 0;
  return [...docs].sort((a, b) => (n(b) > 0) - (n(a) > 0) || t(b) - t(a) || n(b) - n(a))[0] ?? null;
}

async function findMaster() {
  const pack = await masterPack();
  if (pack) {
    await pack.getIndex();
    const entries = pack.index.filter((e) => e.name === "Master");
    const docs = (await Promise.all(entries.map((e) => pack.getDocument(e._id)))).filter(Boolean);
    if (docs.length > 1) console.warn(`${MOD} | ${docs.length} "Master" documents in the Contact Index (GM) compendium; using the one with the latest contacts`);
    masterDoc = pickMaster(docs)
      ?? await JournalEntry.create({ name: "Master", flags: { [MOD]: { [FLAG]: "master", contacts: [], schema: SCHEMA } } }, { pack: pack.collection });
    return masterDoc;
  }
  ui.notifications?.warn(game.i18n.localize("DCS.CI.Storage.weak"));
  masterDoc = pickMaster(game.journal.filter((j) => marker(j) === "master-fallback"))
    ?? await JournalEntry.create({ name: "DSC Contact Index (GM)", ownership: { default: NONE },
      flags: { [MOD]: { [FLAG]: "master-fallback", contacts: [], schema: SCHEMA } } });
  return masterDoc;
}

export async function loadContacts() {
  const doc = await master();
  return (doc?.getFlag(MOD, "contacts") ?? []).map(normalize);
}

/* ------------------------------------------------------------------ published copy */

export function publicJournal() {
  return game.journal.find((j) => marker(j) === "public") ?? null;
}

const page = (name) => publicJournal()?.pages.find((p) => p.getFlag(MOD, "page") === name) ?? null;
export const indexPage = () => page("index");
export const groupPage = () => page("group");
export const userPage = (userId = game.user.id) => page(`user:${userId}`);

/** Lead GM: make sure the public journal and every page exist, with the right ownership. */
export async function ensurePublic() {
  if (!isLeadGM()) return publicJournal();
  let j = publicJournal();
  if (!j) {
    j = await JournalEntry.create({ name: "DSC Contact Index", ownership: { default: OBS },
      flags: { [MOD]: { [FLAG]: "public" } } });
  }
  const want = [
    { flag: "index", name: "Index", ownership: { default: INHERIT } },
    { flag: "group", name: "Group notes", ownership: { default: OWN } },
    ...game.users.filter((u) => !u.isGM).map((u) => ({ flag: `user:${u.id}`, name: `Notes: ${u.name}`,
      ownership: { default: NONE, [u.id]: OWN } }))
  ];
  const create = want.filter((w) => !j.pages.find((p) => p.getFlag(MOD, "page") === w.flag)).map((w) => ({
    name: w.name, type: "text", text: { content: "" }, ownership: w.ownership,
    flags: { [MOD]: { page: w.flag, data: {} } }
  }));
  if (create.length) await j.createEmbeddedDocuments("JournalEntryPage", create);
  return j;
}

/** Characters with a player owner: { actorId: { name, users: [userId] } } */
export function owners() {
  const out = {};
  for (const a of game.actors ?? []) {
    if (a.type !== "character") continue;
    const users = game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.id);
    if (users.length) out[a.id] = { name: a.name, users };
  }
  return out;
}

/** GM: save the master list and republish. Returns the list of contacts with something newly revealed. */
export async function saveContacts(contacts, { announce = true } = {}) {
  const list = contacts.map((c) => normalize(c));
  const doc = await master();
  const before = publishedIndex();
  await doc.update({ [`flags.${MOD}.contacts`]: list, [`flags.${MOD}.schema`]: SCHEMA });
  const changed = await publish(list);
  if (announce && game.settings.get(MOD, "contactsNotify")) {
    const prev = new Map(before.map((p) => [p.id, p]));
    for (const p of projectAll(list)) {
      const was = prev.get(p.id);
      if (!was || revealed(was, p).length) await announceIntel(p, !was);
    }
  }
  return changed;
}

async function announceIntel(p, isNew) {
  const name = foundry.utils.escapeHTML(p.name);
  await ChatMessage.create({
    speaker: { alias: game.i18n.localize("DCS.CI.Title") },
    content: `<div class="dci-chat"><img src="${p.img}" alt=""><div><strong>${game.i18n.format("DCS.CI.NewIntel", { name })}</strong>
      <p>${game.i18n.localize("DCS.CI.NewIntelBody")}</p>
      <a class="dci-chat-open" data-contact="${p.id}">${game.i18n.localize("DCS.CI.Title")}</a></div></div>`,
    flags: { [MOD]: { contact: p.id, isNew } }
  });
}

export async function publish(list) {
  const j = await ensurePublic();
  if (!j) return [];
  const idx = j.pages.find((p) => p.getFlag(MOD, "page") === "index");
  const now = Date.now();
  const prev = new Map((idx?.getFlag(MOD, "data")?.contacts ?? []).map((p) => [p.id, p]));
  const pub = projectAll(list).map((p) => {
    const old = prev.get(p.id);
    const same = old && JSON.stringify({ ...old, updated: 0 }) === JSON.stringify({ ...p, updated: 0 });
    return { ...p, updated: same ? old.updated : now };
  });
  await idx.update({ [`flags.${MOD}.data`]: { contacts: pub } });
  const extras = projectExtras(list, owners());
  const updates = j.pages.filter((p) => String(p.getFlag(MOD, "page")).startsWith("user:")).map((p) => {
    const uid = p.getFlag(MOD, "page").slice(5);
    return { _id: p.id, [`flags.${MOD}.extras`]: extras[uid] ?? {} };
  });
  // Replace the extras wholesale so knowledge the GM takes back disappears.
  for (const u of updates) await j.pages.get(u._id).unsetFlag(MOD, "extras");
  if (updates.length) await j.updateEmbeddedDocuments("JournalEntryPage", updates);
  return pub.filter((p) => p.updated === now).map((p) => p.id);
}

export function publishedIndex() {
  return indexPage()?.getFlag(MOD, "data")?.contacts ?? [];
}

export function myExtras() {
  return userPage()?.getFlag(MOD, "extras") ?? {};
}

export function notesFor(id) {
  return {
    private: userPage()?.getFlag(MOD, "data")?.notes?.[id] ?? "",
    group: groupPage()?.getFlag(MOD, "data")?.notes?.[id] ?? ""
  };
}

export async function saveNote(kind, id, text) {
  const p = kind === "group" ? groupPage() : userPage();
  if (!p?.isOwner) return false;
  await p.update({ [`flags.${MOD}.data.notes.${id}`]: text });
  return true;
}

/* ------------------------------------------------------------------ settings */

export function registerSettings() {
  game.settings.register(MOD, "contactsNotify", {
    name: "DCS.CI.Setting.notify", hint: "DCS.CI.Setting.notifyHint", scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MOD, "netLimit", {
    name: "DCS.CI.Gm.netLimit", hint: "DCS.CI.Setting.limitHint", scope: "world", config: true, type: Number, default: 6,
    range: { min: 0, max: 20, step: 1 }
  });
  game.settings.register(MOD, "netState", { scope: "world", config: false, type: String, default: "active" });
  game.settings.register(MOD, "partyPlace", { scope: "world", config: false, type: Object, default: { label: "Earth", body: "earth", fromScene: true } });
  game.settings.register(MOD, "contactsSeeded", { scope: "world", config: false, type: Boolean, default: false });
  game.settings.register(MOD, "contactsRetired", { scope: "world", config: false, type: Array, default: [] });
  game.settings.register(MOD, "contactsSort", { scope: "client", config: false, type: String, default: "clearance" });
  game.settings.register(MOD, "contactsSeedBatch", { scope: "world", config: false, type: Number, default: 0 });
  game.settings.register(MOD, "contactsSeen", { scope: "client", config: false, type: Object, default: {} });
}

/** Party location: a scene flag wins when "from the scene" is on. */
export function partyPlace() {
  const s = game.settings.get(MOD, "partyPlace") ?? {};
  const scene = game.scenes?.viewed ?? globalThis.canvas?.scene;
  const fromScene = scene?.getFlag?.(MOD, "place");
  if (s.fromScene !== false && fromScene?.body) return { site: null, ...fromScene, fromScene: true };
  return { label: s.label ?? "Earth", body: s.body === undefined ? "earth" : s.body, site: s.site ?? null, fromScene: s.fromScene !== false };
}

/** GM: move the party (the System Map does this too). body: the planet lag is measured from, or null. */
export async function setPartyPlace({ label, body = null, site = null }) {
  if (!game.user.isGM) return;
  await game.settings.set(MOD, "partyPlace", { label: label ?? "Earth", body: body ?? null, site: site ?? null, fromScene: false });
}

export { project };
