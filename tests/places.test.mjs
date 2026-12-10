/* Places shared with the Darkstar System Map: contact whereabouts and the party's place can name a map site. */
import { test } from "node:test";
import assert from "node:assert/strict";

const settings = new Map();
globalThis.game = {
  user: { isGM: true },
  modules: new Map(),
  settings: { get: (m, k) => settings.get(`${m}.${k}`), set: async (m, k, v) => settings.set(`${m}.${k}`, v) },
  scenes: null
};
const { placePresets, presetIndex } = await import("../scripts/core/places.mjs");
const { normalize, project } = await import("../scripts/contacts/model.mjs");
const { partyPlace, setPartyPlace } = await import("../scripts/contacts/store.mjs");
const { PLACES } = await import("../scripts/core/orbits.mjs");

test("without the map, the presets are the light-lag places", () => {
  const p = placePresets();
  assert.equal(p.length, PLACES.length);
  assert.ok(p.every((x) => x[2] === null));
});

test("with the map active, its sites come first, carrying their site id and lag planet", () => {
  game.modules.set("darkstar-system-map", { active: true, api: { sites: () => [
    { id: "luna-one", name: "Luna One", body: "earth" }, { id: "helious-habitat", name: "Helious O'Neill Habitat", body: null }] } });
  const p = placePresets();
  assert.deepEqual(p[0], ["Luna One", "earth", "luna-one"]);
  assert.deepEqual(p[1], ["Helious O'Neill Habitat", "", "helious-habitat"]);
  assert.ok(p.length > 2);
  assert.equal(presetIndex(p, { label: "Something else", site: "luna-one" }), 0, "matched by site first");
  assert.equal(presetIndex(p, { label: "Mars" }), p.findIndex(([l]) => l === "Mars"));
  game.modules.set("darkstar-system-map", { active: true, api: { sites: () => { throw new Error("not ready"); } } });
  assert.equal(placePresets().length, PLACES.length, "a map that isn't ready changes nothing");
  game.modules.delete("darkstar-system-map");
});

test("a contact's whereabouts keep the map site, and players see it only with the place", () => {
  const c = normalize({ name: "Holt", tier: 2, place: { label: "Andromeda Station", body: "earth", site: "andromeda-station" } });
  assert.equal(c.place.site, "andromeda-station");
  assert.equal(project(c, 2).fields.place.value.site, "andromeda-station");
  assert.ok(!JSON.stringify(project(c, 1)).includes("andromeda-station"), "redacted below Known");
  assert.equal(normalize({ name: "X" }).place.site, null);
});

test("the party's place carries the site; the GM can set it, players can't", async () => {
  settings.set("darkstar-campaign-setting.partyPlace", { label: "Earth", body: "earth", fromScene: false });
  assert.equal(partyPlace().site, null);
  await setPartyPlace({ label: "DSC Mars Orbit Base", body: "mars", site: "dsc-mars-orbit-base" });
  assert.deepEqual(partyPlace(), { label: "DSC Mars Orbit Base", body: "mars", site: "dsc-mars-orbit-base", fromScene: false });
  await setPartyPlace({ label: "Helious O'Neill Habitat", site: "helious-habitat" });
  assert.equal(partyPlace().body, null, "among the planets: no single world");
  game.user.isGM = false;
  await setPartyPlace({ label: "Earth", body: "earth" });
  assert.equal(partyPlace().site, "helious-habitat");
  game.user.isGM = true;
});

test("signal delay goes through the map's exact orbits when it is active, sites among the planets included", async () => {
  const { placeLag, mapTarget } = await import("../scripts/core/places.mjs");
  const { lag } = await import("../scripts/contacts/model.mjs");
  const date = { year: 2527, month: 12, day: 10, hour: 12 };
  const helios = { label: "Helios O'Neill Habitat", body: null, site: "helios-habitat" };
  const party = { label: "DSC Mars Orbit Base", body: "mars", site: "dsc-mars-orbit-base" };
  assert.equal(placeLag(helios, party, date, lag), null, "no map: a site among the planets has no estimate");
  assert.ok(placeLag({ body: "earth" }, party, date, lag).oneWay > 0, "no map: the circular estimate");
  assert.ok(placeLag({ label: "Helios", body: "helios" }, party, date, lag).oneWay > 0, "Helios has its own orbit in the estimate");
  const asked = [];
  game.modules.set("darkstar-system-map", { active: true, api: {
    sites: () => [{ id: "helios-habitat" }, { id: "dsc-mars-orbit-base" }],
    lag: (a, b) => (asked.push([a, b]), { seconds: 321, au: 0.6 })
  } });
  try {
    assert.deepEqual(placeLag(helios, party, date, lag), { oneWay: 321, roundTrip: 642 });
    assert.deepEqual(asked[0], ["helios-habitat", "dsc-mars-orbit-base"]);
    assert.equal(mapTarget({ site: "prophets-cathedral", body: "earth" }), "earth", "a site this user's map doesn't know: its world");
    assert.equal(mapTarget({ body: "helios" }), "helios-habitat");
    assert.equal(mapTarget({ body: "sun" }), null);
  } finally { game.modules.delete("darkstar-system-map"); }
});
