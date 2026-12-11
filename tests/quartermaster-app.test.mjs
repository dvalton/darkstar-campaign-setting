/* Smoke test: the Quartermaster window renders each state for the GM, the leader and another player. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { openMission, addItem } from "../scripts/quartermaster/model.mjs";

const dom = new JSDOM("<!doctype html><body></body>");
globalThis.document = dom.window.document;
const settings = new Map();
class AppV2 { constructor() { this.options = {}; } render() { return this; } }
globalThis.foundry = { applications: { api: { ApplicationV2: AppV2, DialogV2: {} } }, utils: { escapeHTML: (s) => s, randomID: () => "r" } };
globalThis.ui = { notifications: { warn: () => {}, info: () => {} } };
const users = [{ id: "gm", isGM: true, active: true }, { id: "u-mac", isGM: false, active: true }, { id: "u-syn", isGM: false, active: true }];
const actor = (id, name, owner) => ({ id, name, img: "", type: "character", hasPlayerOwner: true, level: 11, testUserPermission: (u) => u.isGM || u.id === owner });
const actors = [actor("mac", "Mac", "u-mac"), actor("syn", "Syn", "u-syn")];
globalThis.game = {
  user: users[0], users: Object.assign(users, { activeGM: users[0] }),
  actors: Object.assign(actors, { get: (id) => actors.find((a) => a.id === id) }),
  settings: { get: (m, k) => settings.get(k), set: async (m, k, v) => settings.set(k, v) }
};
settings.set("cellLeader", "");
settings.set("qmMission", { status: "none" });

const { Quartermaster } = await import("../scripts/quartermaster/app.mjs");
const html = async (user) => { game.user = user; return (await new Quartermaster()._renderHTML()).innerHTML; };
const item = (o) => ({ uuid: "Compendium.x.y.Item.a", name: "Rifle <b>", type: "weapon", level: 8, rarity: "common", consumable: false, unit: 2500, img: "", ...o });

test("before a mission players see only that none is authorised; the GM can authorise one", async () => {
  const p = await html(users[2]);
  assert.ok(p.includes("No authorised mission"));
  assert.ok(!p.includes('data-action="edit"'));
  assert.ok((await html(users[0])).includes('data-action="edit"'));
  const app = new Quartermaster();
  app.editing = true;
  game.user = users[0];
  const f = (await app._renderHTML()).innerHTML;
  assert.ok(f.includes('name="intel"') && f.includes('value="mac" selected'), "Mac is the default leader");
});

test("the shared board: intel, shares, a pending request the leader can authorise, escaped names", async () => {
  let m = openMission({ id: "m", name: "Dry Wells", codename: "SILT", intel: "Vacuum.\nHeavy resistance.", level: 11, leader: "mac", members: actors });
  ({ mission: m } = addItem(m, { actor: "syn", item: item() }));
  ({ mission: m } = addItem(m, { actor: "syn", item: item({ uuid: "Compendium.x.y.Item.b", name: "Big Gun", unit: 2000 }) }));
  settings.set("qmMission", m);
  const syn = await html(users[2]);
  assert.ok(syn.includes("DSC Intelligence") && syn.includes("Heavy resistance."));
  assert.ok(syn.includes("Rifle &lt;b&gt;"), "item names are escaped");
  assert.ok(syn.includes("Awaiting authorisation"));
  assert.ok(!syn.includes('data-action="approve"'), "only the leader authorises");
  assert.ok(syn.includes("Awaiting Mac"));
  assert.ok(syn.includes("Drop items here"));
  const mac = await html(users[1]);
  assert.ok(mac.includes('data-action="approve"'));
  assert.ok(mac.includes('data-action="sign"') && /data-action="sign"[^>]*disabled/.test(mac), "can't sign with a request pending");
  const gm = await html(users[0]);
  assert.ok(gm.includes('data-action="veto"') && gm.includes("data-grant-drop"));
});

test("after signing everyone sees the order with the leader's signature", async () => {
  const m = { ...settings.get("qmMission"), lines: settings.get("qmMission").lines.filter((l) => l.status === "ok"), status: "signed", order: "RQ-0007", signedBy: "Mac" };
  settings.set("qmMission", m);
  const p = await html(users[2]);
  assert.ok(p.includes("RQ-0007") && p.includes("Authorised") && p.includes("Mac"));
  assert.ok((await html(users[0])).includes('data-action="close"'));
});
