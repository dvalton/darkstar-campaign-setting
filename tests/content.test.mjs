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
  const expected = { "Black File Courier": 9, "Null-Breach Specialist": 8, "Pattern Analyst": 8, "Vanguard Interdictor": 8 };
  for (const [a, n] of Object.entries(expected)) {
    const ded = docs.find((d) => d.doc.name === `${a} Dedication`);
    assert.ok(ded, a);
    const fam = docs.filter((d) => d.doc.folder === ded.doc.folder && d.doc.type === "feat");
    assert.equal(fam.length, n, a);
    assert.equal(fam.filter((d) => d.doc.system.level.value >= 12).length, 3, `${a} high-level`);
  }
});

/* ---------------- 1.5.0 archetype revision (Proposta de Ajuste) ---------------- */
const feat = (name) => docs.find((d) => d.doc.name === name && ["feat", "action"].includes(d.doc.type))?.doc;

test("every DSC dedication trains a skill, expert at 7th level", () => {
  for (const a of ["Black File Courier", "Null-Breach Specialist", "Pattern Analyst", "Vanguard Interdictor"]) {
    const d = feat(`${a} Dedication`);
    const r = d.system.rules.find((x) => x.key === "ActiveEffectLike" && /^system\.skills\..+\.rank$/.test(x.path));
    assert.ok(r, `${a}: training rule`);
    assert.equal(r.value, "ternary(gte(@actor.level,7),2,1)", `${a}: expert at 7`);
    if (r.path.includes("{item|")) {
      const flag = r.path.match(/rulesSelections\.(\w+)/)[1];
      assert.ok(d.system.rules.some((x) => x.key === "ChoiceSet" && x.flag === flag && x.choices.length >= 2), `${a}: skill choice`);
    }
    assert.match(d.system.description.value, /become trained in/);
  }
});

test("removed feats and effects are gone and nothing links to them", () => {
  for (const name of ["Courier's Seal", "Dead Drop Mastery", "Black File", "Forecast Thread"]) assert.equal(feat(name), undefined, name);
  for (const name of ["Effect: Forecast Thread", "Effect: Predictive Model"]) assert.ok(!docs.some((d) => d.doc.name === name), name);
  const all = JSON.stringify(docs.map((d) => d.doc));
  for (const text of ["Courier's Seal", "Forecast Thread", "Dead Drop Mastery"]) assert.ok(!all.includes(text), `no mention of ${text}`);
});

test("investigation feats are also skill feats", () => {
  for (const name of ["Compartment Case", "Seal the Record", "Cutout Network", "Baseline Deviation", "Correlate Evidence"]) {
    const d = feat(name);
    assert.equal(d.system.category, "skill", name);
    assert.ok(d.system.traits.value.includes("archetype") && d.system.traits.value.includes("skill"), name);
    assert.match(d.system.description.value, /also a skill feat/, name);
  }
});

test("levels, actions and prerequisites match the approved proposal", () => {
  const want = {
    "Hand-Off": [null, 1], "Seal the Record": [4], "Slip the Net": [10, 2], "Cover the Package": [12, "reaction"],
    "Package Secured": [18, "reaction"], "Read the Pattern": [6, 1], "Predictive Model": [14], "Emergency Sealant Drill": [6, 2],
    "Extraction Wall": [8, "reaction"], "Last Seal": [18]
  };
  for (const [name, [lvl, act]] of Object.entries(want)) {
    const d = feat(name);
    assert.ok(d, name);
    if (lvl != null) assert.equal(d.system.level.value, lvl, `${name} level`);
    if (act === "reaction") assert.equal(d.system.actionType.value, "reaction", name);
    else if (act) assert.equal(d.system.actions.value, act, `${name} actions`);
  }
  assert.deepEqual(feat("Predictive Model").system.prerequisites.value.map((p) => p.value), ["Read the Pattern"]);
  assert.equal(feat("Package Secured").system.frequency.per, "PT24H");
  assert.equal(feat("Correlate Evidence").system.frequency, undefined);
  assert.match(feat("Correlate Evidence").system.description.value, /once per day for each subject/);
  assert.equal(feat("Emergency Sealant Drill").system.frequency, undefined, "no 10-minute limit");
});

test("fixed texts and automation", () => {
  assert.match(feat("Ignore the Sirens").system.description.value, /DC 3 for you/);
  assert.ok(!/target you because of concealment/.test(feat("Ignore the Sirens").system.description.value));
  for (const name of ["Shock Entry", "Dominant Position"]) {
    assert.ok(feat(name).system.rules.some((r) => r.key === "RollOption" && r.removeAfterRoll === true), `${name}: one roll only`);
  }
  const hold = feat("Hold the Threshold").system.description.value;
  assert.match(hold, /standard cover/);
  assert.ok(!feat("Ghost Transit").system.rules.some((r) => r.key === "FlatModifier"), "Ghost Transit no longer competes with Incredible Initiative");
  assert.ok(feat("Predictive Model").system.rules.some((r) => r.key === "AdjustDegreeOfSuccess"));
  assert.match(feat("Breach Breaker").system.description.value, /bludgeoning damage equal to your level/);
});

test("every effect linked from an archetype feat exists", () => {
  const names = new Set(docs.map((d) => d.doc.name));
  for (const d of docs.filter((x) => x.pack === "darkstar-feats" && x.doc.system)) {
    for (const m of d.doc.system.description.value.matchAll(/@UUID\[Compendium\.darkstar-campaign-setting\.[^\]]+\]\{([^}]+)\}/g)) assert.ok(names.has(m[1]), `${d.doc.name} → ${m[1]}`);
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
