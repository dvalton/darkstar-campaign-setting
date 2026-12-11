import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  normalize, project, projectAll, projectExtras, mergeSeed, fromActor, canJoinNet, netStatus, lag, revealed, fmtLag,
  search, FIELD_TIER, SECTIONS, SEED_BATCH, RETIRED, retireSeed, sortContacts
} from "../scripts/contacts/model.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const seed = JSON.parse(fs.readFileSync(path.join(ROOT, "data/contacts-seed.json"), "utf8")).contacts;

const SECRET = "The Admiral answers to no one";
const sample = () => normalize({
  id: "x", name: "Test Person", role: "Role text", faction: "military", tier: 1, attitude: "hostile",
  place: { label: "Mars", body: "mars" },
  sections: { profile: "Public profile", affiliations: "Affiliation text", channel: "Channel text",
    services: "Services text", motives: "Motive text that is private" },
  uses: { abilities: ["Request"], will: 30, perception: 28 },
  secrets: [{ id: "s1", text: SECRET }, { id: "s2", text: "Second secret", reveal: true }],
  log: [{ t: "1", text: "public log", tier: 1 }, { t: "2", text: "close log", tier: 3 }],
  gmNotes: "GM ONLY NOTE", knownBy: { a1: 3 }
});

test("a projection never contains text above the party's tier", () => {
  const c = sample();
  for (let tier = 1; tier <= 4; tier++) {
    const p = project(c, tier);
    const json = JSON.stringify(p);
    assert.ok(!json.includes("GM ONLY NOTE"), "GM notes never published");
    for (const k of SECTIONS) {
      const visible = FIELD_TIER[k] <= tier;
      assert.equal(json.includes(c.sections[k]), visible, `${k} at tier ${tier}`);
      if (!visible) assert.ok(p.fields[k].redacted, `${k} is redacted at tier ${tier}`);
    }
    assert.equal(json.includes(SECRET), tier >= 4);
    assert.ok(json.includes("Second secret"), "a secret revealed early is visible at any tier");
    assert.equal(json.includes("close log"), tier >= 3);
    assert.equal(json.includes("mars"), tier >= 2, "whereabouts are Known-tier");
    assert.equal(json.includes("hostile"), tier >= 2);
  }
});

test("early reveals publish one field without raising the tier", () => {
  const c = normalize({ ...sample(), reveal: { motives: true } });
  const p = project(c, 1);
  assert.equal(p.fields.motives.value, "Motive text that is private");
  assert.ok(p.fields.channel.redacted);
});

test("hidden contacts are not published; extras go only to the owner of the character who knows more", () => {
  const list = [sample(), normalize({ id: "h", name: "Hidden", hidden: true, sections: { profile: "nope" } })];
  const pub = projectAll(list);
  assert.deepEqual(pub.map((p) => p.id), ["x"]);
  const extras = projectExtras(list, { a1: { name: "Syn", users: ["u1"] }, a2: { name: "Other", users: ["u2"] } });
  assert.deepEqual(Object.keys(extras), ["u1"]);
  assert.equal(extras.u1.x.tier, 3);
  assert.equal(extras.u1.x.knownBy, "Syn");
  assert.ok(!JSON.stringify(extras).includes(SECRET));
});

test("redaction size depends only on length classes", () => {
  const p = project(normalize({ name: "a", sections: { motives: "x".repeat(300) } }), 1);
  assert.equal(p.fields.motives.redacted, "l");
  assert.ok(!JSON.stringify(p).includes("xxxx"));
});

test("revealed() lists fields and secrets that became visible", () => {
  const c = sample();
  assert.deepEqual(revealed(project(c, 1), project(c, 2)).sort(), ["affiliations", "attitude", "place"]);
  assert.ok(revealed(project(c, 3), project(c, 4)).includes("secret:s1"));
});

test("tactical net limit and status", () => {
  const list = [normalize({ id: "a", name: "A", onNet: true }), normalize({ id: "b", name: "B" }), normalize({ id: "c", name: "C" })];
  assert.equal(canJoinNet(list, "b", 2), true);
  assert.equal(canJoinNet(list, "b", 1), false);
  assert.equal(canJoinNet(list, "a", 1), true, "already on the net");
  assert.equal(netStatus(0.5, "active"), "live");
  assert.equal(netStatus(120, "active"), "delayed");
  assert.equal(netStatus(0.5, "compromised"), "down");
  assert.equal(netStatus(null, "active"), "unknown");
});

test("light-lag between Earth and Mars is minutes, and unknown places give no number", () => {
  const l = lag("mars", "earth", { year: 2526, month: 3, day: 14 });
  assert.ok(l.oneWay > 180 && l.oneWay < 1400, String(l.oneWay));
  assert.equal(lag(null, "earth", { year: 2526, month: 1, day: 1 }), null);
  assert.equal(fmtLag(754), "12 min 34 s");
});

test("seed merge adds missing contacts at Heard of and never overwrites", () => {
  const mine = normalize({ id: seed[0].id, name: "Edited", tier: 3 });
  const { contacts, added } = mergeSeed([mine], seed);
  assert.equal(added, seed.length - 1);
  assert.equal(contacts.find((c) => c.id === seed[0].id).name, "Edited");
  const setting = contacts.filter((c) => c.id !== seed[0].id && (seed.find((s) => s.id === c.id).batch ?? 1) === 1);
  assert.equal(setting.length, 32);
  assert.ok(setting.every((c) => c.tier === 1 && !c.hidden));
});

test("seed batches: an update adds only the new batch, and adventure NPCs start Unknown", () => {
  assert.equal(Math.max(...seed.map((s) => s.batch ?? 1)), SEED_BATCH);
  const first = mergeSeed([], seed.filter((s) => (s.batch ?? 1) === 1)).contacts;
  first.find((c) => c.id === "rook").tier = 3;
  const { contacts, added } = mergeSeed(first.filter((c) => c.id !== "vale"), seed, { after: 1 });
  assert.equal(added, seed.filter((s) => s.batch === 2).length, "deleted setting contacts don't come back");
  assert.ok(!contacts.some((c) => c.id === "vale"));
  assert.equal(contacts.find((c) => c.id === "rook").tier, 3);
  const adv = contacts.filter((c) => seed.find((s) => s.id === c.id)?.batch === 2);
  assert.ok(adv.length >= 5 && adv.every((c) => c.tier === 0));
  assert.equal(projectAll(contacts).filter((p) => adv.some((c) => c.id === p.id)).length, 0, "players never see Unknown contacts");
  assert.ok(!seed.some((s) => s.id === "james"), "the placeholder James is gone from the seed");
});

test("the withdrawn placeholder James is removed only if it is still the seeded one", () => {
  const seeded = normalize({ id: "james", name: "James", role: RETIRED[0].role, tier: 0 });
  const mine = normalize({ id: "james", name: "James", role: "Pilot, my own contact" });
  assert.equal(retireSeed([seeded, normalize({ id: "rook", name: "Rook" })]).contacts.length, 1);
  assert.equal(retireSeed([mine]).removed, 0);
});

test("sorting: clearance (default), name, recently updated, faction, status", () => {
  const p = projectAll([
    { id: "b", name: "Bea", tier: 1, faction: "media", status: "missing", updated: 5 },
    { id: "a", name: "Abe", tier: 3, faction: "dsc", status: "active", updated: 1 },
    { id: "c", name: "Cy", tier: 3, faction: "dsc", status: "deceased", updated: 9 }
  ].map((x) => normalize(x)));
  const ids = (by) => sortContacts(p, by).map((x) => x.id).join("");
  assert.equal(ids("clearance"), "acb");
  assert.equal(ids("name"), "abc");
  assert.equal(ids("updated"), "cba");
  assert.equal(ids("faction"), "acb");
  assert.equal(ids("status"), "abc");
  assert.equal(ids("bogus"), "acb");
  assert.equal(search(p, { faction: "dsc", sort: "name" }).map((x) => x.id).join(""), "ac");
});

test("tier 0 Unknown: hidden from the players' list, shown once raised to Heard of; old hidden flag maps to 0", () => {
  const c = normalize({ id: "x", name: "X", tier: 0, sections: { profile: "p" } });
  assert.equal(c.tier, 0);
  assert.equal(c.hidden, true);
  assert.equal(projectAll([c]).length, 0);
  assert.equal(projectAll([{ ...c, tier: 1, hidden: false }]).length, 1);
  assert.equal(normalize({ id: "y", name: "Y", tier: 3, hidden: true }).tier, 0);
  assert.equal(normalize({ id: "z", name: "Z" }).tier, 1, "missing tier defaults to Heard of");
  assert.equal(normalize({ id: "k", name: "K", knownBy: { a1: 0 } }).knownBy.a1, 1);
});

test("contacts made from actors get unique ids", () => {
  const c = fromActor({ name: "Rook", uuid: "Actor.1" }, ["rook"]);
  assert.equal(c.id, "rook-2");
  assert.equal(c.tier, 1);
});

test("search filters by text, faction, tier and net", () => {
  const p = projectAll(seed.filter((s) => (s.batch ?? 1) === 1).map((s) => ({ ...s, tier: 1 })));
  assert.equal(search(p, { q: "okoye" }).length, 1);
  assert.ok(search(p, { faction: "dsc" }).length === 5);
});

test("seed: all 33 setting NPCs and the adventure NPCs, fully filled, linked to their actors and portraits", () => {
  assert.equal(seed.filter((s) => (s.batch ?? 1) === 1).length, 33);
  const actorIds = new Set(["darkstar-npcs", "darkstar-adventure-npcs"].flatMap((p) => {
    const dir = path.join(ROOT, "packs-src", p);
    return fs.readdirSync(dir).filter((f) => !f.startsWith("folder-")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))._id);
  }));
  const ids = new Set();
  for (const s of seed.filter((x) => x.actor)) {
    const c = normalize(s);
    assert.ok(!ids.has(c.id), `unique id ${c.id}`); ids.add(c.id);
    for (const k of SECTIONS) assert.ok(c.sections[k].length > 10, `${c.name}: ${k}`);
    assert.ok(c.role, `${c.name}: role`);
    assert.ok(c.secrets.length >= 1, `${c.name}: secrets`);
    assert.ok(c.uses.will > 10 && c.uses.perception > 10, `${c.name}: DCs`);
    assert.ok(actorIds.has(c.actor.split(".").pop()), `${c.name}: actor link`);
    assert.ok(fs.existsSync(path.join(ROOT, c.img.replace("modules/darkstar-campaign-setting/", ""))), `${c.name}: portrait`);
  }
});

test("status: visible from Heard of, filterable, and missing/deceased/detained contacts leave the net", () => {
  const list = [normalize({ id: "a", name: "A", status: "deceased", onNet: true }), normalize({ id: "b", name: "B", status: "missing" }),
    normalize({ id: "c", name: "C" }), normalize({ id: "d", name: "D", status: "nonsense" })];
  assert.equal(list[0].onNet, false, "the dead don't stay on the net");
  assert.equal(list[3].status, "active");
  assert.equal(project(list[1], 1).fields.status.value, "missing");
  assert.equal(canJoinNet(list, "b", 6), false);
  assert.equal(canJoinNet(list, "c", 6), true);
  assert.deepEqual(search(projectAll(list), { status: "missing" }).map((p) => p.id), ["b"]);
  assert.equal(netStatus(0.5, "active", "detained"), "down");
  assert.equal(netStatus(0.5, "active", "compromised"), "live", "compromised contacts can still talk");
});
