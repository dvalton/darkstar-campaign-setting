/* Quartermaster rules: shares, validation, overruns split among the others, Command refusals, refunds. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  openMission, shareOf, allocate, split, rules, place, addItem, approve, decline, removeItem, softNotes, canSign, sign, issue
} from "../scripts/quartermaster/model.mjs";

const members = [{ id: "mac", name: "Mac" }, { id: "syn", name: "Syn" }, { id: "nova", name: "Nova" }, { id: "duch", name: "Duchess" }];
const mission = (o = {}) => openMission({ id: "m1", name: "Dry Wells", level: 11, leader: "mac", members, ...o });
const item = (o = {}) => ({ uuid: `Compendium.sf2e.equipment.Item.${o.name ?? "x"}`, name: "Item", type: "equipment", level: 5, rarity: "common",
  consumable: false, unit: 1000, ...o });

test("each member's share is the per-PC Retrieval Budget, scaled by the mission's budget percentage", () => {
  assert.equal(shareOf(mission()), 3200);
  assert.equal(shareOf(mission({ pct: 75 })), 2400);
  assert.equal(allocate(mission()).cell, 12800);
});

test("hard rules: physical items, rarity (uncommon access or a grant), consumable ≤ level, permanent ≤ level − 1", () => {
  const m = mission();
  assert.ok(rules(item({ type: "spell" }), m).some((c) => c.rule === "type" && !c.ok));
  assert.ok(!rules(item({ rarity: "uncommon" }), m).find((c) => c.rule === "rarity").ok);
  assert.ok(rules(item({ rarity: "uncommon" }), mission({ uncommon: true })).find((c) => c.rule === "rarity").ok);
  assert.ok(!rules(item({ level: 11 }), m).find((c) => c.rule === "level").ok);
  assert.ok(rules(item({ level: 11, consumable: true, type: "consumable" }), m).every((c) => c.ok));
  const g = item({ level: 14, rarity: "rare", name: "proto" });
  assert.ok(rules(g, mission({ grants: [g.uuid] })).every((c) => c.ok), "a GM grant overrides rarity and level");
  assert.equal(place(m, "syn", item({ level: 12 })).result, "refused");
});

test("an item within the owner's share is approved and charged to that share", () => {
  const { mission: m, outcome } = addItem(mission(), { actor: "syn", item: item({ unit: 2000 }) });
  assert.equal(outcome.result, "ok");
  const a = allocate(m);
  assert.equal(a.members.syn.remaining, 1200);
  assert.equal(a.members.mac.remaining, 3200);
});

test("an over-share item waits for the leader, then the excess comes equally from the others", () => {
  let { mission: m, outcome } = addItem(mission(), { actor: "syn", item: item({ unit: 5600 }) });
  assert.equal(outcome.result, "pending");
  assert.equal(outcome.excess, 2400);
  assert.equal(allocate(m).members.mac.remaining, 3200, "a pending request takes nothing yet");
  assert.equal(canSign(m), false, "can't sign with a request pending");
  ({ mission: m, outcome } = approve(m, outcome.line));
  assert.equal(outcome.result, "approved");
  const a = allocate(m);
  assert.equal(a.members.syn.remaining, 0);
  for (const id of ["mac", "nova", "duch"]) assert.equal(a.members[id].remaining, 2400);
  assert.equal(a.members.syn.covered, 2400);
  assert.equal(a.members.mac.given, 800);
  assert.equal(a.total, 5600);
});

test("whoever runs short gives what they have; the rest is spread over those who still have credits", () => {
  const { take, short } = split(900, "syn", { syn: 0, mac: 100, nova: 1000, duch: 1000 });
  assert.deepEqual(take, { mac: 100, nova: 400, duch: 400 });
  assert.equal(short, 0);
  assert.equal(split(5000, "a", { a: 0, b: 1000, c: 1000 }).short, 3000);
});

test("Command refuses an item the cell can't pay, outright", () => {
  const p = place(mission(), "syn", item({ unit: 13000, level: 10 }));
  assert.equal(p.result, "refused");
  assert.equal(p.reason, "budget");
  const r = addItem(mission(), { actor: "syn", item: item({ unit: 13000 }) });
  assert.equal(r.outcome.result, "refused");
  assert.equal(r.mission.lines.length, 0);
});

test("if the others spent their shares before the leader approves, Command refuses and the request is removed", () => {
  let m = mission();
  let o;
  ({ mission: m, outcome: o } = addItem(m, { actor: "syn", item: item({ unit: 9000 }) }));
  const req = o.line;
  for (const id of ["mac", "nova", "duch"]) ({ mission: m } = addItem(m, { actor: id, item: item({ unit: 3000, name: id }) }));
  ({ mission: m, outcome: o } = approve(m, req));
  assert.equal(o.result, "refused");
  assert.ok(!m.lines.some((l) => l.id === req));
  assert.equal(m.log.at(-1).kind, "command-refused");
});

test("the leader's own overrun is authorised at once; declining a request removes it", () => {
  let { mission: m, outcome } = addItem(mission(), { actor: "mac", item: item({ unit: 4000 }), autoApprove: true });
  assert.equal(outcome.result, "approved");
  const a = allocate(m);
  assert.equal(Math.round((a.members.syn.remaining + a.members.nova.remaining + a.members.duch.remaining) * 10) / 10, 3 * 3200 - 800);
  assert.ok(Math.abs(a.members.syn.remaining - a.members.duch.remaining) <= 1, "split evenly to the credit");
  assert.ok([a.members.syn, a.members.nova, a.members.duch].every((x) => Number.isInteger(x.remaining)), "whole credits");
  ({ mission: m, outcome } = addItem(m, { actor: "nova", item: item({ unit: 5000 }) }));
  ({ mission: m } = decline(m, outcome.line));
  assert.equal(m.lines.length, 1);
});

test("removing an item refunds its owner and everyone who covered it", () => {
  let { mission: m, outcome } = addItem(mission(), { actor: "syn", item: item({ unit: 5600 }) });
  ({ mission: m } = approve(m, outcome.line));
  ({ mission: m } = removeItem(m, m.lines[0].id));
  const a = allocate(m);
  for (const id of ["mac", "syn", "nova", "duch"]) assert.equal(a.members[id].remaining, 3200);
});

test("consumables stack, and one unit can be returned", () => {
  const potion = item({ name: "serum", type: "consumable", consumable: true, unit: 300, level: 8 });
  let { mission: m } = addItem(mission(), { actor: "nova", item: potion });
  ({ mission: m } = addItem(m, { actor: "nova", item: potion, qty: 2 }));
  assert.equal(m.lines.length, 1);
  assert.equal(m.lines[0].qty, 3);
  assert.equal(allocate(m).members.nova.remaining, 2300);
  ({ mission: m } = removeItem(m, m.lines[0].id, { one: true }));
  assert.equal(m.lines[0].qty, 2);
});

test("an earlier stack can't grow into money a later approved overrun relies on", () => {
  const potion = item({ name: "serum", type: "consumable", consumable: true, unit: 500, level: 8 });
  let m = mission({ members: members.slice(0, 2) });
  ({ mission: m } = addItem(m, { actor: "mac", item: potion }));
  let o;
  ({ mission: m, outcome: o } = addItem(m, { actor: "syn", item: item({ unit: 5900 }) }));
  ({ mission: m } = approve(m, o.line));
  assert.equal(allocate(m).members.mac.remaining, 0);
  const r = addItem(m, { actor: "mac", item: potion });
  assert.equal(r.outcome.result, "refused");
});

test("soft limits are notes, not blocks", () => {
  let m = mission();
  for (const n of ["a", "b"]) ({ mission: m } = addItem(m, { actor: "syn", item: item({ name: n, unit: 100 }) }));
  assert.equal(m.lines.length, 2);
  assert.deepEqual(softNotes(m).map((n) => n.note), ["permanent"]);
});

test("signing closes the requisition and lists what each character receives", () => {
  let m = mission();
  assert.equal(sign(m, { by: "u1" }).outcome.result, "refused", "nothing to sign");
  ({ mission: m } = addItem(m, { actor: "syn", item: item({ unit: 100, per: 10, type: "ammo", consumable: true, name: "rounds" }), qty: 2 }));
  ({ mission: m } = addItem(m, { actor: "mac", item: item({ unit: 900 }) }));
  const s = sign(m, { by: "u1", now: 5, order: "RQ-0001" });
  assert.equal(s.mission.status, "signed");
  assert.equal(s.mission.order, "RQ-0001");
  const out = issue(s.mission);
  assert.equal(out.syn[0].qty, 2);
  assert.equal(out.syn[0].per, 10);
  assert.equal(out.mac.length, 1);
  assert.equal(addItem(s.mission, { actor: "syn", item: item() }).outcome.reason, "closed");
});
