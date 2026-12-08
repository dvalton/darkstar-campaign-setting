/* The Contact Index storage against a small fake of Foundry's document API. */
import { test } from "node:test";
import assert from "node:assert/strict";

const MOD = "darkstar-campaign-setting";
const get = (o, path) => path.split(".").reduce((x, k) => x?.[k], o);
function setPath(o, path, v) {
  const ks = path.split(".");
  let x = o;
  for (const k of ks.slice(0, -1)) x = x[k] ??= {};
  const last = ks.at(-1);
  if (last.startsWith("-=")) delete x[last.slice(2)];
  else x[last] = structuredClone(v);
}
let nextId = 1;
class Doc {
  constructor(data, parent) { Object.assign(this, structuredClone(data)); this.id = this._id = data._id ?? `d${nextId++}`; this.parent = parent; this.flags ??= {}; }
  getFlag(scope, key) { return get(this.flags, `${scope}.${key}`); }
  async update(changes) { for (const [k, v] of Object.entries(changes)) setPath(this, k, v); return this; }
  async unsetFlag(scope, key) { delete this.flags?.[scope]?.[key]; }
  get isOwner() { const lvl = this.ownership?.[game.user.id] ?? this.ownership?.default; return game.user.isGM || lvl === 3; }
}
class Journal extends Doc {
  constructor(data) { super(data); this.pages = Object.assign([], { get: (id) => this.pages.find((p) => p.id === id) }); }
  async createEmbeddedDocuments(_t, arr) { for (const d of arr) this.pages.push(new Doc(d, this)); }
  async updateEmbeddedDocuments(_t, arr) { for (const u of arr) { const { _id, ...rest } = u; await this.pages.get(_id).update(rest); } }
}
const journals = [];
const chat = [];
const settings = new Map();
globalThis.JournalEntry = { create: async (data) => { const j = new Journal(data); journals.push(j); return j; } };
globalThis.ChatMessage = { create: async (m) => chat.push(m) };
globalThis.ui = { notifications: { warn: () => {}, info: () => {}, error: () => {} } };
globalThis.foundry = { utils: { escapeHTML: (s) => s }, documents: { collections: { CompendiumCollection: { createCompendium: async () => { throw new Error("no packs in tests"); } } } } };
const users = [{ id: "gm", name: "GM", isGM: true }, { id: "u1", name: "Thiago", isGM: false }, { id: "u2", name: "Ana", isGM: false }];
globalThis.game = {
  user: users[0], users: Object.assign(users, { activeGM: { isSelf: true } }),
  journal: journals, packs: { get: () => null },
  actors: [
    { id: "a1", name: "Syn", type: "character", testUserPermission: (u) => u.id === "u1" },
    { id: "a2", name: "Nova", type: "character", testUserPermission: (u) => u.id === "u2" }
  ],
  i18n: { localize: (k) => k, format: (k, d) => `${k} ${JSON.stringify(d)}` },
  settings: {
    register: (m, k, o) => settings.set(`${m}.${k}`, o.default),
    get: (m, k) => settings.get(`${m}.${k}`), set: async (m, k, v) => settings.set(`${m}.${k}`, v)
  }
};

const store = await import("../scripts/contacts/store.mjs");
store.registerSettings();

const contact = {
  id: "vasquez", name: "Dr. Elena Vasquez", tier: 1, sections: { profile: "Journalist", motives: "TOP SECRET MOTIVE" },
  secrets: [{ id: "s1", text: "SECRET ONE" }], knownBy: { a1: 3 }, gmNotes: "GM EYES ONLY"
};

test("first save creates the GM master and the public journal with per-player pages", async () => {
  await store.saveContacts([contact]);
  const master = journals.find((j) => j.getFlag(MOD, "contactIndex") === "master-fallback");
  assert.ok(master, "GM-only fallback journal (no compendium in tests)");
  assert.equal(master.ownership.default, 0);
  const pub = store.publicJournal();
  assert.equal(pub.ownership.default, 2);
  const flags = pub.pages.map((p) => p.getFlag(MOD, "page")).sort();
  assert.deepEqual(flags, ["group", "index", "user:u1", "user:u2"]);
  assert.equal(pub.pages.find((p) => p.getFlag(MOD, "page") === "user:u1").ownership.u1, 3);
});

test("the public copy holds only what the party's tier allows", () => {
  const pub = JSON.stringify(store.publicJournal().pages.map((p) => p.flags));
  assert.ok(pub.includes("Journalist"));
  assert.ok(!pub.includes("GM EYES ONLY"));
  assert.ok(!pub.includes("TOP SECRET MOTIVE"));
  assert.ok(!pub.includes("SECRET ONE"));
});

test("extra knowledge goes only to the page of the player whose character knows more", () => {
  const u1 = store.publicJournal().pages.find((p) => p.getFlag(MOD, "page") === "user:u1");
  const u2 = store.publicJournal().pages.find((p) => p.getFlag(MOD, "page") === "user:u2");
  assert.equal(u1.getFlag(MOD, "extras").vasquez.tier, 3);
  assert.equal(u1.getFlag(MOD, "extras").vasquez.knownBy, "Syn");
  assert.deepEqual(u2.getFlag(MOD, "extras"), {});
});

test("raising the tier republishes and announces the reveal; taking knowledge back clears extras", async () => {
  const before = chat.length;
  await store.saveContacts([{ ...contact, tier: 4, knownBy: {} }]);
  assert.ok(chat.length > before, "chat announcement");
  const pub = JSON.stringify(store.publicJournal().pages.find((p) => p.getFlag(MOD, "page") === "index").flags);
  assert.ok(pub.includes("TOP SECRET MOTIVE") && pub.includes("SECRET ONE"));
  const u1 = store.publicJournal().pages.find((p) => p.getFlag(MOD, "page") === "user:u1");
  assert.deepEqual(u1.getFlag(MOD, "extras"), {});
});

test("players write their own private notes and the group notes, not someone else's", async () => {
  game.user = users[1];
  assert.equal(await store.saveNote("private", "vasquez", "mine"), true);
  assert.equal(await store.saveNote("group", "vasquez", "ours"), true);
  assert.deepEqual(store.notesFor("vasquez"), { private: "mine", group: "ours" });
  game.user = users[2];
  assert.deepEqual(store.notesFor("vasquez"), { private: "", group: "ours" });
  game.user = users[0];
});
