/* Quartermaster request flow against a small fake of Foundry: permissions, item re-reads, signature, delivery. */
import { test } from "node:test";
import assert from "node:assert/strict";

const MOD = "darkstar-campaign-setting";
const settings = new Map();
const chat = [];
const created = {};
const sent = [];
const users = [
  { id: "gm", name: "GM", isGM: true, active: true },
  { id: "u-mac", name: "Ana", isGM: false, active: true },
  { id: "u-syn", name: "Thiago", isGM: false, active: true }
];
const actor = (id, name, owner, level = 11) => ({
  id, name, img: `${id}.webp`, type: "character", hasPlayerOwner: true, level,
  testUserPermission: (u) => u.isGM || u.id === owner,
  createEmbeddedDocuments: async (_t, docs) => { (created[id] ??= []).push(...docs); return docs; }
});
const actors = [actor("mac", "Mac", "u-mac"), actor("syn", "Syn", "u-syn"), actor("nova", "Nova", "u-x")];
const items = {
  "Compendium.sf2e.equipment.Item.rifle": { name: "Rifle", type: "weapon", level: 8, system: { price: { value: { gp: 250 } }, traits: { rarity: "common", value: [] } } },
  "Compendium.sf2e.equipment.Item.big": { name: "Big Gun", type: "weapon", level: 10, system: { price: { value: { gp: 520 } }, traits: { rarity: "common", value: [] } } },
  "Compendium.sf2e.equipment.Item.proto": { name: "Prototype", type: "weapon", level: 10, system: { price: { value: { gp: 100 } }, traits: { rarity: "rare", value: [] } } },
  "Compendium.sf2e.equipment.Item.rounds": { name: "Rounds", type: "ammo", level: 1, system: { price: { value: { sp: 10 }, per: 10 }, traits: { rarity: "common", value: [] } } },
  "Compendium.sf2e.spells.Item.zap": { name: "Zap", type: "spell", level: 1, system: { traits: { rarity: "common", value: [] } } }
};
globalThis.fromUuid = async (uuid) => {
  if (uuid === "Actor.mac.Item.x") return { name: "Owned", documentName: "Item", parent: actors[0], type: "weapon", system: {} };
  const d = items[uuid];
  return d ? { ...structuredClone(d), img: "i.webp", documentName: "Item", parent: null, pack: "sf2e.equipment", rarity: d.system.traits.rarity,
    toObject() { return { _id: "x", name: d.name, type: d.type, system: structuredClone(d.system) }; } } : null;
};
globalThis.ChatMessage = { create: async (m) => chat.push(m) };
globalThis.foundry = { utils: { randomID: () => Math.random().toString(36).slice(2, 10), escapeHTML: (s) => s } };
globalThis.game = {
  user: users[0], users: Object.assign(users, { activeGM: users[0], get: (id) => users.find((u) => u.id === id) }),
  actors: Object.assign(actors, { get: (id) => actors.find((a) => a.id === id) }),
  socket: { emit: (...a) => sent.push(a), on: () => {} },
  settings: {
    register: (m, k, o) => settings.set(`${m}.${k}`, structuredClone(o.default)),
    get: (m, k) => structuredClone(settings.get(`${m}.${k}`)),
    set: async (m, k, v) => settings.set(`${m}.${k}`, structuredClone(v))
  }
};

const svc = await import("../scripts/quartermaster/service.mjs");
svc.registerSettings();
const [gm, ana, thiago] = users;
const M = () => svc.mission();

test("only the GM can open a mission; the leader defaults to Mac", async () => {
  assert.equal((await svc.handle(thiago, "open", { name: "Dry Wells" })).result, "denied");
  assert.equal(M().status, "none");
  assert.equal((await svc.handle(gm, "open", { name: "Dry Wells", codename: "SILT", intel: "Vacuum, heavy resistance.", level: 11, pct: 200 })).result, "ok");
  assert.equal(M().status, "open");
  assert.equal(M().leader, "mac");
  assert.equal(M().members.length, 3);
});

test("players add items only for their own characters, re-read from the source", async () => {
  assert.equal((await svc.handle(thiago, "add", { actor: "mac", uuid: "Compendium.sf2e.equipment.Item.rifle" })).result, "denied");
  assert.equal((await svc.handle(thiago, "add", { actor: "syn", uuid: "Actor.mac.Item.x" })).reason, "item", "no items from sheets");
  assert.equal((await svc.handle(thiago, "add", { actor: "syn", uuid: "Compendium.sf2e.spells.Item.zap" })).reason, "rules");
  assert.equal((await svc.handle(thiago, "add", { actor: "syn", uuid: "Compendium.sf2e.equipment.Item.proto" })).reason, "rules");
  const o = await svc.handle(thiago, "add", { actor: "syn", uuid: "Compendium.sf2e.equipment.Item.rifle" });
  assert.equal(o.result, "ok");
  assert.equal(M().lines[0].unit, 2500);
});

test("an overrun waits for the leader; only the leader (or the GM) authorises it", async () => {
  const o = await svc.handle(thiago, "add", { actor: "syn", uuid: "Compendium.sf2e.equipment.Item.big" });
  assert.equal(o.result, "pending");
  assert.equal((await svc.handle(thiago, "approve", { line: o.line })).result, "denied");
  assert.equal((await svc.handle(thiago, "sign")).result, "denied");
  assert.equal((await svc.handle(ana, "sign")).reason, "unsigned", "can't sign with a pending request");
  assert.equal((await svc.handle(ana, "approve", { line: o.line })).result, "approved");
});

test("the leader's own overrun needs no request", async () => {
  assert.equal((await svc.handle(ana, "add", { actor: "mac", uuid: "Compendium.sf2e.equipment.Item.big" })).result, "ok");
  const o = await svc.handle(ana, "add", { actor: "mac", uuid: "Compendium.sf2e.equipment.Item.big" });
  assert.equal(o.result, "approved");
});

test("GM grants clear an item past rarity; ammo is priced per batch", async () => {
  assert.equal((await svc.handle(thiago, "grant", { uuid: "Compendium.sf2e.equipment.Item.proto" })).result, "denied");
  await svc.handle(gm, "grant", { uuid: "Compendium.sf2e.equipment.Item.proto" });
  assert.equal(M().grantInfo["Compendium.sf2e.equipment.Item.proto"], "Prototype");
  const o = await svc.handle(gm, "add", { actor: "nova", uuid: "Compendium.sf2e.equipment.Item.proto" });
  assert.equal(o.result, "ok");
  await svc.handle(gm, "add", { actor: "nova", uuid: "Compendium.sf2e.equipment.Item.rounds", qty: 2 });
  const r = M().lines.find((l) => l.name === "Rounds");
  assert.equal(r.unit, 10);
  assert.equal(r.per, 10);
});

test("players can't strike others' items; Command can", async () => {
  const l = M().lines.find((x) => x.actor === "nova" && x.name === "Prototype");
  assert.equal((await svc.handle(thiago, "remove", { line: l.id })).result, "denied");
  assert.equal((await svc.handle(thiago, "veto", { line: l.id })).result, "denied");
  assert.equal((await svc.handle(gm, "veto", { line: l.id })).result, "removed");
});

test("the leader signs: items reach each sheet, an order is posted, the mission is archived", async () => {
  const o = await svc.handle(ana, "sign");
  assert.equal(o.result, "signed");
  assert.equal(o.order, "RQ-0001");
  assert.equal(M().status, "signed");
  assert.equal(M().signedBy, "Mac");
  assert.deepEqual(created.syn.map((d) => d.name), ["Rifle", "Big Gun"]);
  assert.equal(created.nova[0].system.quantity, 20, "2 batches of 10 rounds");
  assert.equal(created.mac[0].flags[MOD].requisition.order, "RQ-0001");
  assert.ok(!("_id" in created.syn[0]));
  assert.equal(chat.length, 1);
  assert.ok(chat[0].content.includes("RQ-0001") && chat[0].content.includes("Mac"));
  assert.equal(game.settings.get(MOD, "qmArchive").length, 1);
  assert.equal((await svc.handle(thiago, "add", { actor: "syn", uuid: "Compendium.sf2e.equipment.Item.rifle" })).reason, "closed");
  await svc.handle(gm, "close");
  assert.equal(M().status, "none");
});

test("a player's request goes over the socket to the GM; with no GM it reports offline", async () => {
  game.user = thiago;
  const p = svc.request("add", { actor: "syn", uuid: "x" });
  assert.equal(sent.at(-1)[0], `module.${MOD}`);
  assert.equal(sent.at(-1)[1].action, "add");
  users.activeGM = null;
  users[0].active = false;
  assert.equal((await svc.request("add", {})).result, "offline");
  users.activeGM = users[0]; users[0].active = true;
  game.user = gm;
  void p;
});
