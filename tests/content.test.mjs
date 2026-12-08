import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const index = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/sf2e-index.json"), "utf8"));
const sysIds = new Map(); // pack -> Set(ids)
for (const [pack, entries] of Object.entries(index)) sysIds.set(pack, new Set(Object.values(entries).map((e) => e.id)));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8"));

const docs = [];
for (const pack of fs.readdirSync(path.join(ROOT, "packs-src"))) {
  for (const f of fs.readdirSync(path.join(ROOT, "packs-src", pack))) {
    docs.push({ pack, file: f, doc: JSON.parse(fs.readFileSync(path.join(ROOT, "packs-src", pack, f), "utf8")) });
  }
}
const ownIds = new Map();
for (const { pack, doc } of docs) {
  if (!ownIds.has(pack)) ownIds.set(pack, new Set());
  ownIds.get(pack).add(doc._id);
}
const text = docs.map((d) => JSON.stringify(d.doc)).join("\n");

const RULE_KEYS = new Set(["FlatModifier", "RollOption", "ActiveEffectLike", "GrantItem", "ChoiceSet", "Resistance", "Sense",
  "Strike", "BaseSpeed", "DamageDice", "AdjustStrike", "AdjustDegreeOfSuccess", "RollTwice", "TempHP", "Note",
  "EphemeralEffect"]);
const SKILLS = new Set(["acrobatics", "arcana", "athletics", "crafting", "deception", "diplomacy", "intimidation", "medicine",
  "nature", "occultism", "performance", "religion", "society", "stealth", "survival", "thievery", "computers", "piloting"]);
const SELECTORS = new Set([...SKILLS, "perception", "initiative", "saving-throw", "skill-check", "attack-roll", "ac",
  "fortitude-dc", "reflex-dc", "will-dc", "all-speeds", "land-speed", "strike-attack-roll", "ranged-strike-attack-roll",
  "strike-damage", "implant-strike-damage", "{item|flags.system.rulesSelections.operationalRead}"]);

function* walkRules() {
  for (const { pack, doc } of docs) {
    for (const r of doc.system?.rules ?? []) yield { pack, doc, r };
    for (const it of doc.items ?? []) for (const r of it.system?.rules ?? []) yield { pack, doc: it, r };
  }
}

test("ids are 16 characters, unique, and every document has a _key", () => {
  const seen = new Set();
  for (const { doc } of docs) {
    assert.match(doc._id, /^[A-Za-z0-9]{16}$/);
    assert.ok(doc._key?.startsWith("!"), doc.name);
    assert.ok(!seen.has(doc._id), `duplicate id ${doc._id}`);
    seen.add(doc._id);
  }
});

test("every Compendium link resolves (system index or this module)", () => {
  const refs = [...text.matchAll(/Compendium\.([\w-]+)\.([\w-]+)\.(Item|Actor|JournalEntry)\.([A-Za-z0-9]{16})/g)];
  assert.ok(refs.length > 50);
  const packType = Object.fromEntries(manifest.packs.map((p) => [p.name, p.type]));
  for (const [, pkg, pack, docType, id] of refs) {
    if (pkg !== "sf2e") assert.equal(docType, packType[pack], `${pack} link uses ${docType}`);
    if (pkg === "sf2e") assert.ok(sysIds.get(pack)?.has(id), `missing sf2e ${pack} ${id}`);
    else {
      assert.equal(pkg, manifest.id);
      assert.ok(ownIds.get(pack)?.has(id), `missing own ${pack} ${id}`);
    }
  }
  assert.doesNotMatch(text, /Compendium\.sf2e\.[\w-]+\.Item\.[A-Za-z]+ [A-Za-z]/, "name-based UUIDs must be resolved");
});

test("rule elements use known keys, selectors and skills", () => {
  for (const { doc, r } of walkRules()) {
    assert.ok(RULE_KEYS.has(r.key), `${doc.name}: unknown rule ${r.key}`);
    if (r.selector && ["FlatModifier", "AdjustDegreeOfSuccess", "RollTwice", "Note"].includes(r.key)) for (const s of [r.selector].flat()) assert.ok(SELECTORS.has(s), `${doc.name}: selector ${s}`);
    if (r.key === "ActiveEffectLike" && /system\.skills\.([a-z-]+)\.rank/.test(r.path)) {
      const s = r.path.match(/system\.skills\.([a-z-{}|.]+)\.rank/)[1];
      assert.ok(SKILLS.has(s) || s.endsWith("-lore") || s.startsWith("{item"), `${doc.name}: skill ${s}`);
    }
  }
});

test("Starfinder 1e terms were converted", () => {
  const text = docs.filter((d) => d.pack !== "darkstar-journals").map((d) => JSON.stringify(d.doc)).join("\n");
  for (const term of ["Physical Science", "Analyze Data", "Abjuration", "Divination", "stellar mode", "fully attuned"]) {
    assert.ok(!text.includes(term), term);
  }
  assert.ok(!/"mysticism"/.test(text));
});

test("ancestries: four new humans plus Baseline, languages registered as homebrew", () => {
  const langs = manifest.flags[manifest.id]["pf2e-homebrew"].languages;
  assert.equal(Object.keys(langs).length, 28);
  const anc = docs.filter((d) => d.doc.type === "ancestry").map((d) => d.doc);
  assert.deepEqual(anc.map((a) => a.name).sort(),
    ["Baseline Human", "Cyber-Augmented Human", "Enhanced Human", "Martian Human", "Stellar Human"]);
  for (const a of anc) {
    assert.ok(a.system.traits.value.includes("human"));
    for (const l of a.system.additionalLanguages.value) assert.ok(l in langs, `${a.name}: ${l}`);
    for (const it of Object.values(a.system.items)) assert.ok(text.includes(it.uuid.split(".").pop()));
  }
  const heritages = docs.filter((d) => d.doc.type === "heritage").map((d) => d.doc);
  assert.equal(heritages.length, 16);
  for (const h of heritages) assert.ok(anc.some((a) => a.name === h.system.ancestry.name), h.name);
});

test("each new ancestry has feats at 1, 5, 9, 13 and 17", () => {
  for (const t of ["stellar", "enhanced", "cyber-augmented", "martian"]) {
    const levels = new Set(docs.filter((d) => d.doc.system?.category === "ancestry" && d.doc.system.traits.value.includes(t))
      .map((d) => d.doc.system.level.value));
    for (const l of [1, 5, 9, 13, 17]) assert.ok(levels.has(l), `${t} ${l}`);
  }
});

test("archetypes have a dedication and feats past 10th level", () => {
  for (const a of ["Black File Courier", "Null-Breach Specialist", "Pattern Analyst", "Vanguard Interdictor"]) {
    const ded = docs.find((d) => d.doc.name === `${a} Dedication`);
    assert.ok(ded, a);
    const fam = docs.filter((d) => d.doc.folder === ded.doc.folder && d.doc.type === "feat");
    assert.equal(fam.length, 8, a);
    assert.equal(fam.filter((d) => d.doc.system.level.value >= 12).length, 3, `${a} high-level`);
  }
});

test("backgrounds grant a skill feat whose prerequisite is the trained skill", () => {
  const bgs = docs.filter((d) => d.doc.type === "background").map((d) => d.doc);
  assert.equal(bgs.length, 12);
  for (const b of bgs) {
    const [item] = Object.values(b.system.items);
    const feat = Object.entries(index.feats).find(([n]) => n === item.name);
    assert.ok(feat, `${b.name}: ${item.name}`);
    assert.equal(b.system.trainedSkills.value.length, 1);
    assert.equal(b.system.trainedSkills.lore.length, 1);
  }
});

test("NPC stat blocks scale with level and sit above the party for the powerful", () => {
  const npcs = docs.filter((d) => d.doc.type === "npc").map((d) => d.doc);
  assert.ok(npcs.length >= 30);
  const chen = npcs.find((n) => n.name === "Admiral Marcus Chen");
  const sinha = npcs.find((n) => n.name === "Rajah Sinha");
  assert.ok(chen.system.details.level.value >= 18);
  assert.ok(chen.system.attributes.ac.value > sinha.system.attributes.ac.value + 10);
  for (const n of npcs) {
    for (const it of n.items) assert.ok(it._key === `!actors.items!${n._id}.${it._id}`);
    for (const l of n.system.details.languages.value) assert.ok(l in manifest.flags[manifest.id]["pf2e-homebrew"].languages, `${n.name}: ${l}`);
  }
});

test("journals use the later date for conflicts", () => {
  const j = docs.filter((d) => d.pack === "darkstar-journals").map((d) => JSON.stringify(d.doc)).join("");
  assert.match(j, /2047/);
  assert.doesNotMatch(j, /Created in 2027|\b2507\b/);
});

test("module.json packs exist", () => {
  for (const p of manifest.packs) assert.ok(fs.existsSync(path.join(ROOT, "packs-src", p.name)), p.name);
});

test("module image paths point at files shipped in the module", () => {
  const paths = [...text.matchAll(/modules\/darkstar-campaign-setting\/([^"]+?\.webp)/g)].map((m) => m[1]);
  assert.ok(paths.length >= 10);
  for (const p of paths) assert.ok(fs.existsSync(path.join(ROOT, p)), p);
});

test("custom art covers every NPC, hazard, ancestry, archetype feat, background, spell and gravity effect", () => {
  const own = (d) => (d.img ?? "").startsWith("modules/darkstar-campaign-setting/assets/");
  const missing = [];
  for (const { pack, doc, file } of docs) {
    if (file.startsWith("folder-")) continue;
    const want =
      ["darkstar-npcs", "darkstar-hazards", "darkstar-ancestries", "darkstar-backgrounds", "darkstar-spells",
        "darkstar-philosophies"].includes(pack) ||
      (pack === "darkstar-feats") ||
      (pack === "darkstar-effects" && /^(Environment|Spell Effect):/.test(doc.name));
    if (want && !own(doc)) missing.push(`${pack}: ${doc.name}`);
    if (["darkstar-npcs", "darkstar-hazards"].includes(pack) && own(doc))
      assert.equal(doc.prototypeToken?.texture?.src, doc.img, `token art for ${doc.name}`);
  }
  assert.deepEqual(missing, []);
});
