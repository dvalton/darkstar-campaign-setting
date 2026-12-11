/* Smoke test: the Contact Index window renders for the GM and for a player. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import fs from "node:fs";

const dom = new JSDOM("<!doctype html><body></body>");
globalThis.document = dom.window.document;
globalThis.window = dom.window;
const MOD = "darkstar-campaign-setting";
const seed = JSON.parse(fs.readFileSync(new URL("../data/contacts-seed.json", import.meta.url))).contacts;
const settings = new Map();
const published = { contacts: [] };
class AppV2 { constructor() { this.options = {}; } render() { return this; } }
globalThis.foundry = {
  applications: { api: { ApplicationV2: AppV2, DialogV2: {} } },
  utils: { escapeHTML: (s) => s, deepClone: (x) => structuredClone(x), randomID: () => "r" }
};
globalThis.ui = { notifications: { warn: () => {}, info: () => {} } };
const indexPage = { getFlag: (s, k) => (k === "page" ? "index" : k === "data" ? published : undefined) };
const pubJournal = { getFlag: () => "public", pages: Object.assign([indexPage], { get: () => null }) };
globalThis.game = {
  user: { id: "gm", isGM: true }, users: Object.assign([], { activeGM: { isSelf: true }, filter: () => [] }),
  journal: [pubJournal], actors: [], scenes: null, time: { worldTime: 0, calendar: null },
  i18n: { localize: (k) => k.replace("DCS.CI.", ""), format: (k) => k.replace("DCS.CI.", "") },
  settings: { get: (m, k) => settings.get(k), set: async (m, k, v) => settings.set(k, v) }
};
settings.set("contactsSeen", {}); settings.set("netState", "active"); settings.set("netLimit", 6);
settings.set("partyPlace", { label: "Earth", body: "earth", fromScene: false });

const { normalize, projectAll } = await import("../scripts/contacts/model.mjs");
const { ContactIndex } = await import("../scripts/contacts/app.mjs");

test("GM sees every contact with full detail and edit controls", async () => {
  const app = new ContactIndex();
  app.contacts = seed.map((s) => normalize({ ...s, tier: 1 }));
  app.state.selected = "maya-torres";
  const html = (await app._renderHTML()).innerHTML;
  assert.ok(html.includes("Maya Torres"));
  assert.ok(html.includes("Secretly funds both"), "GM reads secrets");
  assert.ok(html.includes('data-action="edit"'));
  assert.equal((html.match(/class="dci-card /g) ?? []).length, seed.length);
});

test("GM editor round-trips through the form", async () => {
  const app = new ContactIndex();
  app.contacts = seed.map((s) => normalize({ ...s, tier: 1 }));
  app.state.selected = "holt";
  app.state.editing = true;
  const root = await app._renderHTML();
  app.element = root;
  const d = app.readEditor();
  assert.equal(d.name, "Holt");
  assert.equal(d.place.body, "earth");
  assert.equal(d.place.site, null, "no map site until one is chosen");
  assert.ok(root.innerHTML.includes('name="placeSite"'));
  assert.equal(d.secrets.length, 1);
  assert.equal(d.sections.channel, seed.find((s) => s.id === "holt").sections.channel);
});

test("a player sees only the published copy, with redactions", async () => {
  game.user = { id: "u1", isGM: false };
  published.contacts = projectAll(seed.map((s) => ({ ...s, tier: 1 })));
  const app = new ContactIndex();
  app.state.selected = "maya-torres";
  await app._prepareContext();
  const html = (await app._renderHTML()).innerHTML;
  assert.ok(html.includes("Maya Torres"));
  assert.ok(!html.includes("Secretly funds both"), "secrets stay redacted");
  assert.ok(html.includes("dci-redact"));
  assert.ok(!html.includes('data-action="edit"'));
  assert.ok(html.includes('data-notes="private"'));
});

test("cards for other windows: the Contact Index's own card, as this user sees it (player: published copy)", async () => {
  game.user = { id: "u1", isGM: false };
  published.contacts = projectAll(seed.map((s) => ({ ...s, tier: s.id === "maya-torres" ? 2 : 1, status: s.id === "maya-torres" ? "missing" : s.status })));
  const { sharedCards } = await import("../scripts/contacts/share.mjs");
  const cards = await sharedCards();
  assert.equal(cards.length, seed.length);
  const maya = cards.find((c) => c.id === "maya-torres");
  assert.equal(maya.status, "missing");
  assert.match(maya.html, /class="dci-card[^"]* is-embed"[^>]*data-action="open-contact"[^>]*data-id="maya-torres"[^>]*data-status="missing"/);
  assert.match(maya.face, /class="dci-ph dci-ph-face[^"]*"[^>]*data-status="missing"/);
  assert.ok(!cards.some((c) => /Secretly funds both/.test(c.html)), "nothing a player can't see");
  const low = cards.find((c) => c.id !== "maya-torres");
  assert.equal(low.place, null, "a place below the trust level is unknown");
});
