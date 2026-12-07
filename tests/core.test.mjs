import { test } from "node:test";
import assert from "node:assert/strict";
import { report, distanceAU, daysSinceJ2000, fmtDuration, lightSeconds } from "../scripts/core/orbits.mjs";
import { budget, eligibility, credits, LUMP_SUM } from "../scripts/core/retrieval.mjs";

test("Earth–Mars distance and light-lag stay in the guide's range over a synodic period", () => {
  let min = Infinity, max = 0;
  const d0 = daysSinceJ2000({ year: 2526, month: 1, day: 1 });
  for (let d = 0; d < 800; d += 2) {
    const au = distanceAU("earth", "mars", d0 + d);
    min = Math.min(min, au); max = Math.max(max, au);
  }
  assert.ok(min > 0.35 && min < 0.6, `min ${min}`);
  assert.ok(max > 2.4 && max < 2.7, `max ${max}`);
  const minLag = lightSeconds(min) / 60, maxLag = lightSeconds(max) / 60;
  assert.ok(minLag > 2.5 && minLag < 5, `min lag ${minLag}`);
  assert.ok(maxLag > 19 && maxLag < 23, `max lag ${maxLag}`);
});

test("liner travel Earth–Mars is 2–5 weeks; Earth–Jupiter lag 33–53 minutes", () => {
  const d0 = { year: 2526, month: 3, day: 1 };
  for (let m = 1; m <= 12; m++) {
    const r = report("earth", "mars", { ...d0, month: m }, "liner");
    const days = r.travel / 86400;
    assert.ok(days > 12 && days < 36, `month ${m}: ${days}`);
    const j = report("earth", "jupiter", { ...d0, month: m });
    assert.ok(j.oneWay / 60 > 33 && j.oneWay / 60 < 53, `jupiter ${j.oneWay / 60}`);
  }
  assert.equal(fmtDuration(30), "30 s");
  assert.match(fmtDuration(3 * 86400), /days/);
});

test("retrieval budget matches the guide for levels 6–10 and extends to 20", () => {
  assert.deepEqual([6, 7, 8, 9, 10].map((l) => budget(l, 4).perPc), [450, 720, 1100, 1600, 2300]);
  assert.equal(budget(10, 4).cell, 9200);
  assert.equal(budget(8, 6).cell, 6600);
  assert.equal(Object.keys(LUMP_SUM).length, 20);
  for (let l = 2; l <= 20; l++) assert.ok(LUMP_SUM[l] > LUMP_SUM[l - 1]);
});

test("eligibility enforces rarity, level and budget", () => {
  const ctx = { partyLevel: 11, remaining: 3000 };
  assert.ok(eligibility({ name: "a", level: 10, price: 2000, rarity: "common", consumable: false }, ctx).ok);
  assert.ok(!eligibility({ name: "b", level: 11, price: 2000, rarity: "common", consumable: false }, ctx).ok);
  assert.ok(eligibility({ name: "c", level: 11, price: 200, rarity: "common", consumable: true }, ctx).ok);
  assert.ok(!eligibility({ name: "d", level: 5, price: 200, rarity: "uncommon", consumable: true }, ctx).ok);
  assert.ok(eligibility({ name: "d", level: 5, price: 200, rarity: "uncommon", consumable: true }, { ...ctx, uncommonAccess: true }).ok);
  assert.ok(!eligibility({ name: "e", level: 5, price: 5000, rarity: "common", consumable: true }, ctx).ok);
  assert.equal(credits({ value: { sp: 350 } }), 350);
  assert.equal(credits({ value: { gp: 2, sp: 5 } }), 25);
});
