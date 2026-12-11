/* Private contact packs: validation, actor preparation, merging and the Foundry import against fakes. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePack, remap, worldActor, mergeContacts, importPack, PACK_FOLDER } from "../scripts/contacts/pack.mjs";
import { normalize } from "../scripts/contacts/model.mjs";

const PNG = Buffer.from("fake-image").toString("base64");
const actor = (id, extra = {}) => ({ _id: id, _key: `!actors!${id}`, name: "Adaeze Brandt", type: "npc", img: "pack:portraits/adaeze-brandt.webp",
  items: [{ _id: "i".repeat(16), _key: "x", name: "Sidearm", type: "melee" }], system: { details: { level: { value: 11 } } }, ...extra });

test("parsePack keeps valid entries and rejects unsafe image paths and malformed actors", () => {
  const p = parsePack({
    contacts: [{ id: "brandt", name: "Adaeze Brandt", hidden: true }],
    actors: [actor("A".repeat(16)), { _id: "short", name: "x", type: "npc" }, { name: "no id", type: "npc" }],
    images: [{ path: "portraits/ok.webp", data: PNG }, { path: "../../evil.webp", data: PNG }, { path: "/abs.png", data: PNG },
      { path: "x.svg", data: PNG }, { path: "portraits/nodata.webp" }]
  });
  assert.equal(p.contacts.length, 1);
  assert.equal(p.contacts[0].hidden, true);
  assert.equal(p.actors.length, 1);
  assert.deepEqual(p.images.map((i) => i.path), ["portraits/ok.webp"]);
  assert.throws(() => parsePack(null));
});

test("remap only rewrites pack: paths", () => {
  const map = { "portraits/a.webp": "worlds/w/darkstar-private/portraits/a.webp" };
  assert.equal(remap("pack:portraits/a.webp", map), map["portraits/a.webp"]);
  assert.equal(remap("pack:portraits/missing.webp", map), "");
  assert.equal(remap("modules/x/y.webp", map), "modules/x/y.webp");
});

test("worldActor makes a GM-only actor with remapped art and no CLI keys", () => {
  const map = { "portraits/adaeze-brandt.webp": "worlds/w/darkstar-private/portraits/adaeze-brandt.webp" };
  const a = worldActor(actor("A".repeat(16)), { folder: "F1", map, packId: "act3" });
  assert.deepEqual(a.ownership, { default: 0 });
  assert.equal(a.folder, "F1");
  assert.equal(a.img, map["portraits/adaeze-brandt.webp"]);
  assert.equal(a.prototypeToken.texture.src, map["portraits/adaeze-brandt.webp"]);
  assert.equal(a._key, undefined);
  assert.equal(a.items[0]._key, undefined);
  assert.equal(a.flags["darkstar-campaign-setting"].packId, "act3");
});

test("mergeContacts replaces pack fields but keeps what the table built up", () => {
  const prev = normalize({ id: "brandt", name: "Old", knownBy: { a1: 3 }, log: [{ t: "2527-01-01", text: "Met at the market", tier: 1 }] });
  const other = normalize({ id: "vasquez", name: "Vasquez" });
  const inc = normalize({ id: "brandt", name: "Adaeze Brandt", img: "pack:portraits/adaeze-brandt.webp", knownBy: { a2: 2 } });
  const out = mergeContacts([prev, other], [inc], { "portraits/adaeze-brandt.webp": "worlds/w/p/adaeze-brandt.webp" });
  const b = out.find((c) => c.id === "brandt");
  assert.equal(out.length, 2);
  assert.equal(b.name, "Adaeze Brandt");
  assert.equal(b.img, "worlds/w/p/adaeze-brandt.webp");
  assert.deepEqual(b.knownBy, { a2: 2, a1: 3 });
  assert.equal(b.log.length, 1);
});

test("importPack uploads images, replaces actors by id in a GM folder and refuses players", async () => {
  const uploads = [];
  const created = [];
  const deleted = [];
  const folders = [];
  const existing = { id: "A".repeat(16), delete: async () => deleted.push("A".repeat(16)) };
  globalThis.atob = (s) => Buffer.from(s, "base64").toString("binary");
  globalThis.foundry = { applications: { apps: { FilePicker: { implementation: {
    createDirectory: async () => {},
    upload: async (src, dir, file) => uploads.push(`${dir}/${file.name}`)
  } } } } };
  globalThis.Folder = { create: async (d) => { const f = { id: "F1", ...d }; folders.push(f); return f; } };
  globalThis.Actor = { create: async (d, o) => created.push({ d, o }) };
  globalThis.game = {
    user: { isGM: true }, world: { id: "darkstar" }, folders,
    actors: { get: (id) => (id === existing.id ? existing : null) }
  };
  const data = {
    id: "act3-adv1", contacts: [{ id: "brandt", name: "Adaeze Brandt", img: "pack:portraits/adaeze-brandt.webp", actor: `Actor.${"A".repeat(16)}`, hidden: true }],
    actors: [actor("A".repeat(16)), actor("B".repeat(16), { name: "Corvo Operative", img: "" })],
    images: [{ path: "portraits/adaeze-brandt.webp", data: PNG }]
  };
  const r = await importPack(data, []);
  assert.deepEqual(uploads, ["worlds/darkstar/darkstar-private/portraits/adaeze-brandt.webp"]);
  assert.deepEqual(deleted, ["A".repeat(16)]);
  assert.equal(created.length, 2);
  assert.ok(created.every((c) => c.o.keepId && c.d.folder === "F1" && c.d.ownership.default === 0));
  assert.equal(folders[0].name, PACK_FOLDER);
  assert.equal(created[1].d.img, "icons/svg/mystery-man.svg");
  assert.equal(r.contacts[0].img, uploads[0]);
  assert.equal(r.contacts[0].hidden, true);
  assert.deepEqual(r.counts, { contacts: 1, actors: 2, images: 1 });

  game.user.isGM = false;
  await assert.rejects(() => importPack(data, []));
});
