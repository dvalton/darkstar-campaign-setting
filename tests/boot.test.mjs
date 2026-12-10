import { test } from "node:test";
import assert from "node:assert/strict";

const hooks = {};
const settings = new Map();
const registered = {};
globalThis.Hooks = {
  on: (n, f) => (hooks[n] ??= []).push(f),
  once: (n, f) => (hooks[n] ??= []).push(f),
  call: (n, ...a) => (hooks[n] ?? []).map((f) => f(...a))
};
class AppV2 { render() { return this; } close() {} }
globalThis.foundry = { applications: { api: { ApplicationV2: AppV2, DialogV2: { wait: async () => "later" } } },
  utils: { escapeHTML: (s) => s } };
const notes = [];
const effectDocs = { "Environment: Zero Gravity": { toObject: () => ({ name: "Environment: Zero Gravity", type: "effect", flags: { "darkstar-campaign-setting": { gravity: "zero" } } }) } };
globalThis.ui = { notifications: { warn: (m) => notes.push(m), info: (m) => notes.push(m), error: (m) => notes.push(m) } };
globalThis.CONFIG = { PF2E: { languages: { common: "", kesuun: "", vesk: "", "pact-common": "" } } };
const packs = new Map([
  ["darkstar-campaign-setting.darkstar-effects", {
    index: [{ _id: "z", name: "Environment: Zero Gravity" }], getDocument: async () => effectDocs["Environment: Zero Gravity"] }]
]);
globalThis.game = {
  system: { id: "sf2e" }, user: { isGM: true, id: "gm" }, users: { activeGM: { isSelf: true } },
  modules: new Map([["darkstar-campaign-setting", {}]]),
  packs: { get: (k) => packs.get(k) },
  settings: {
    register: (m, k, o) => { registered[`${m}.${k}`] = o; if (!settings.has(`${m}.${k}`)) settings.set(`${m}.${k}`, o.default); },
    registerMenu: () => {},
    get: (m, k) => settings.get(`${m}.${k}`) ?? {},
    set: async (m, k, v) => settings.set(`${m}.${k}`, v)
  },
  actors: [], time: { worldTime: 0 }
};

await import("../scripts/main.mjs");

test("init registers settings and ready exposes the API", async () => {
  hooks.init.forEach((f) => f());
  assert.ok(registered["darkstar-campaign-setting.humansOnly"]);
  settings.set("darkstar-campaign-setting.setupOffered", true);
  await Promise.all(hooks.ready.map((f) => f()));
  const api = game.modules.get("darkstar-campaign-setting").api;
  for (const k of ["setup", "gravityDialog", "setGravity", "lightLag", "retrieval", "migration"]) assert.equal(typeof api[k], "function");
  assert.equal(typeof api.party.get, "function"); assert.equal(typeof api.party.set, "function");
});

test("players can't add non-Darkstar ancestries while humans-only is on", () => {
  settings.set("darkstar-campaign-setting.humansOnly", true);
  game.user.isGM = false;
  const [guard] = hooks.preCreateItem;
  assert.equal(guard({ type: "ancestry", _stats: { compendiumSource: "Compendium.sf2e.ancestries.Item.x" } }, {}), false);
  assert.equal(guard({ type: "ancestry", _stats: { compendiumSource: "Compendium.darkstar-campaign-setting.darkstar-ancestries.Item.y" } }, {}), undefined);
  assert.equal(guard({ type: "feat" }, {}), undefined);
  game.user.isGM = true;
  assert.equal(guard({ type: "ancestry", _stats: { compendiumSource: "Compendium.sf2e.ancestries.Item.x" } }, {}), undefined);
});

function fakeActor({ fly = false, slugItems = [] } = {}) {
  const items = slugItems.map((s) => ({ slug: s, type: "feat", flags: {} }));
  const a = {
    type: "character", conditions: new Set(), flags: {},
    system: { attributes: { speed: { otherSpeeds: fly ? [{ type: "fly", value: 30 }] : [] } } },
    rollOptions: { all: {} },
    items: Object.assign(items, { filter: (...x) => Array.prototype.filter.apply(items, x), some: (...x) => Array.prototype.some.apply(items, x) }),
    hasCondition(c) { return this.conditions.has(c); },
    async increaseCondition(c) { this.conditions.add(c); },
    async decreaseCondition(c) { this.conditions.delete(c); },
    getFlag(_m, k) { return this.flags[k]; },
    async setFlag(_m, k, v) { this.flags[k] = v; },
    async createEmbeddedDocuments(_t, data) { for (const d of data) items.push({ ...d, id: String(items.length) }); },
    async deleteEmbeddedDocuments(_t, ids) { for (const id of ids) items.splice(items.findIndex((i) => i.id === id), 1); }
  };
  return a;
}

test("zero gravity applies the effect and untethered, except for fliers and Float Fighter", async () => {
  const api = game.modules.get("darkstar-campaign-setting").api;
  const walker = fakeActor();
  const flier = fakeActor({ fly: true });
  const floater = fakeActor({ slugItems: ["float-fighter"] });
  const scene = { tokens: [walker, flier, floater].map((actor) => ({ actor })), async setFlag() {} };
  await api.setGravity(scene, "zero");
  assert.ok(walker.conditions.has("untethered"));
  assert.ok(!flier.conditions.has("untethered"));
  assert.ok(!floater.conditions.has("untethered"));
  assert.ok(walker.items.some((i) => i.flags?.["darkstar-campaign-setting"]?.gravity === "zero"));
  await api.setGravity(scene, "none");
  assert.ok(!walker.conditions.has("untethered"));
  assert.ok(!walker.items.some((i) => i.flags?.["darkstar-campaign-setting"]?.gravity));
});

test("Photon Clock: circular estimate alone; exact orbits, map sites and View on map with the System Map", async () => {
  const api = game.modules.get("darkstar-campaign-setting").api;
  let app = api.lightLag();
  app.state.from = "Earth"; app.state.to = "Helios O'Neill Habitat";
  let r = app.compute();
  assert.equal(r.exact, false);
  assert.ok(r.au > 0.1 && r.au < 2.5, String(r.au));
  assert.ok(!app._html().includes("View on map"));
  const calls = [];
  game.modules.set("darkstar-system-map", { active: true, api: {
    sites: () => [{ id: "helios-habitat", name: "Helios O'Neill Habitat", body: null }, { id: "luna-one", name: "Luna One", body: "earth" }],
    lag: (a, b) => (calls.push(["lag", a, b]), { seconds: 500, au: 1.0027 }),
    travel: (a, b, g) => (calls.push(["travel", a, b, g]), { seconds: 86400 * 9 }),
    measure: (a, b, o) => calls.push(["measure", a, b, o.tool])
  } });
  try {
    app = api.lightLag();
    assert.equal(app.places()[0][0], "Helios O'Neill Habitat", "map sites first");
    assert.equal(app.places().filter(([l]) => l === "Helios O'Neill Habitat").length, 1, "no duplicate");
    app.state.from = "Earth"; app.state.to = "Helios O'Neill Habitat";
    r = app.compute();
    assert.equal(r.exact, true); assert.equal(r.oneWay, 500); assert.equal(r.travel, 86400 * 9);
    assert.deepEqual(calls.slice(0, 2), [["lag", "earth", "helios-habitat"], ["travel", "earth", "helios-habitat", 0.0185]]);
    assert.ok(app._html().includes("View on map"));
    app.state.to = "Luna One";
    assert.equal(app.compute().tb, "luna-one");
  } finally { game.modules.delete("darkstar-system-map"); }
});
