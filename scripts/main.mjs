/**
 * Darkstar Campaign Setting — world setup, scene gravity, light-lag, mission retrieval, ancestry migration.
 */
import { BODIES, PLACES, PROFILES, AU_KM, report, fmtDuration } from "./core/orbits.mjs";
import { budget, eligibility, credits } from "./core/retrieval.mjs";
import { gameDate } from "./core/gamedate.mjs";
import { placePresets, presetIndex, mapApi, mapTarget } from "./core/places.mjs";
import { ContactIndex } from "./contacts/app.mjs";
import { SEED_BATCH } from "./contacts/model.mjs";
import { sharedCards } from "./contacts/share.mjs";
import { registerSettings as registerContactSettings, ensurePublic, loadContacts, publishedIndex, myExtras, partyPlace, setPartyPlace } from "./contacts/store.mjs";

const MOD = "darkstar-campaign-setting";
const SYS = () => game.system.id;
const HIDDEN_PACKS = ["ancestries", "heritages"];
const GRAVITY = {
  standard: "Environment: Standard Gravity",
  low: "Environment: Low Gravity",
  zero: "Environment: Zero Gravity",
  high: "Environment: High Gravity"
};
const ZERO_G_EXEMPT = new Set(["float-fighter", "child-of-the-void", "void-racer", "zero-g-mastery", "mu-void", "hull-walker"]);
const LANG = {
  common: ["huoxinghua", "jamaa-lugha", "ummah-rim", "beltere", "orbitali", "hindiri"],
  uncommon: ["nusantara-lingua", "turkaz", "lusofonia-nova", "rus-kas", "maghrebiyya", "swahili-plus", "nihongo-sora",
    "hausa-net", "francite-orbite", "tagluma", "voidkesh", "kulshaan", "sabihaat", "lingua-swadesh"],
  rare: ["ulnaari-len", "deutech", "hanguk-void", "polarny-jezyk", "viet-luu", "helenikos-neo", "finnvoid"]
};
const DARKSTAR_LANGS = new Set(["kesuun", ...LANG.common, ...LANG.uncommon, ...LANG.rare]);

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const isLeadGM = () => game.user.isGM && (game.users.activeGM?.isSelf ?? true);
const packOf = (name) => game.packs.get(`${MOD}.${name}`);

async function fromPack(pack, name) {
  const p = packOf(pack);
  const entry = p?.index.find((e) => e.name === name);
  return entry ? p.getDocument(entry._id) : null;
}

/* ====================================================================== settings & setup */

Hooks.once("init", () => {
  registerContactSettings();
  game.keybindings?.register(MOD, "openContacts", {
    name: "DCS.CI.Key.open", editable: [{ key: "KeyC", modifiers: ["Shift"] }],
    onDown: () => { if (game.ready) ContactIndex.open(); return true; }
  });
  game.settings.register(MOD, "setupOffered", { scope: "world", config: false, type: Boolean, default: false });
  game.settings.register(MOD, "humansOnly", {
    name: "Humans only",
    hint: "Players can't add non-human ancestries or heritages; the system's ancestry and heritage compendiums are hidden from players.",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: (v) => applyPackVisibility(v)
  });
  game.settings.registerMenu(MOD, "setupMenu", {
    name: "Darkstar Setup", label: "Open setup", hint: "Apply or undo the Darkstar languages and humans-only options.",
    icon: "fa-solid fa-satellite", type: SetupMenu, restricted: true
  });
});

class SetupMenu extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "darkstar-setup-menu", window: { title: "Darkstar Setup" } };
  async _renderHTML() { setup(); return document.createElement("div"); }
  _replaceHTML() {}
  _onRender() { this.close({ animate: false }); }
}

async function setup() {
  const humans = game.settings.get(MOD, "humansOnly");
  const langs = game.settings.get(SYS(), "homebrew.languageRarities")?.commonLanguage === "kesuun";
  const content = `
    <p>The Darkstar setup changes these world settings. You can come back here to undo them.</p>
    <label class="checkbox"><input type="checkbox" name="langs" ${langs ? "" : "checked"} ${langs ? "disabled" : ""}/>
      <strong>Languages of 2526</strong>: Kesuun becomes the common tongue, the other 27 languages get their rarities, alien languages become unavailable${langs ? " <em>(already applied)</em>" : ""}.</label>
    <label class="checkbox"><input type="checkbox" name="humans" checked/>
      <strong>Humans only</strong>: hide the system's ancestry and heritage compendiums from players and refuse non-Darkstar ancestries on player characters.</label>
    <hr/><label class="checkbox"><input type="checkbox" name="undo"/> <strong>Undo</strong>: restore the system's default languages and show every ancestry.</label>`;
  const result = await DialogV2.wait({
    window: { title: "Darkstar Campaign Setting — World Setup" },
    content,
    buttons: [
      { action: "apply", label: "Apply", default: true, callback: (_e, button) => {
        const f = button.form.elements;
        return { langs: f.langs.checked && !f.langs.disabled, humans: f.humans.checked, undo: f.undo.checked };
      } },
      { action: "later", label: "Not now" }
    ],
    rejectClose: false
  });
  await game.settings.set(MOD, "setupOffered", true);
  if (!result || result === "later") return;
  if (result.undo) {
    await game.settings.set(SYS(), "homebrew.languageRarities", {});
    await game.settings.set(MOD, "humansOnly", false);
    ui.notifications.info("Darkstar setup undone.");
    return;
  }
  if (result.langs) await applyLanguages();
  await game.settings.set(MOD, "humansOnly", result.humans);
  ui.notifications.info("Darkstar setup applied.");
}

async function applyLanguages() {
  const all = Object.keys(CONFIG.PF2E.languages).filter((l) => l !== "common");
  const unavailable = all.filter((l) => !DARKSTAR_LANGS.has(l));
  await game.settings.set(SYS(), "homebrew.languageRarities", {
    commonLanguage: "kesuun",
    uncommon: LANG.uncommon,
    rare: LANG.rare,
    secret: [],
    unavailable
  });
}

async function applyPackVisibility(hide) {
  if (!isLeadGM()) return;
  const config = game.settings.get("core", "compendiumConfiguration") ?? {};
  for (const name of HIDDEN_PACKS) {
    const pack = game.packs.get(`${SYS()}.${name}`);
    if (!pack) continue;
    const hidden = config[pack.collection]?.ownership?.PLAYER === "NONE";
    if (hidden === hide) continue;
    const ownership = hide
      ? { PLAYER: "NONE", TRUSTED: "NONE", ASSISTANT: "OWNER" }
      : { PLAYER: "OBSERVER", TRUSTED: "OBSERVER", ASSISTANT: "OWNER" };
    await pack.configure({ ownership });
  }
}

/** Players can't add non-Darkstar ancestries/heritages while humans-only is on. */
Hooks.on("preCreateItem", (item, data) => {
  if (!["ancestry", "heritage"].includes(item.type)) return;
  if (game.user.isGM || !game.settings.get(MOD, "humansOnly")) return;
  const source = item._stats?.compendiumSource ?? data?._stats?.compendiumSource ?? data?.flags?.core?.sourceId ?? "";
  if (String(source).startsWith(`Compendium.${MOD}.`)) return;
  ui.notifications.warn("In the Darkstar setting every character is human: choose a Darkstar ancestry or heritage.");
  return false;
});

/* ====================================================================== gravity */

async function setGravity(scene, key) {
  await scene.setFlag(MOD, "gravity", key ?? "none");
  for (const token of scene.tokens) await applyGravity(token.actor, key);
}

async function applyGravity(actor, key) {
  if (!actor || !["character", "npc"].includes(actor.type)) return;
  const stale = actor.items.filter((i) => i.type === "effect" && i.flags?.[MOD]?.gravity && i.flags[MOD].gravity !== key);
  if (stale.length) await actor.deleteEmbeddedDocuments("Item", stale.map((i) => i.id));
  const has = actor.items.some((i) => i.type === "effect" && i.flags?.[MOD]?.gravity === key);
  if (key && key !== "none" && !has) {
    const eff = await fromPack("darkstar-effects", GRAVITY[key]);
    if (eff) await actor.createEmbeddedDocuments("Item", [eff.toObject()]);
  }
  const untethered = actor.hasCondition?.("untethered");
  const needs = key === "zero" && !zeroGExempt(actor);
  if (needs && !untethered) await actor.increaseCondition?.("untethered");
  if (!needs && untethered && actor.getFlag(MOD, "autoUntethered")) {
    await actor.decreaseCondition?.("untethered", { forceRemove: true });
  }
  if (needs !== Boolean(actor.getFlag(MOD, "autoUntethered"))) await actor.setFlag(MOD, "autoUntethered", needs);
}

function zeroGExempt(actor) {
  const speeds = actor.system?.attributes?.speed?.otherSpeeds ?? [];
  if (speeds.some((s) => s.type === "fly" && (s.value ?? s.total) > 0)) return true;
  if (actor.rollOptions?.all?.magboots) return true;
  return actor.items.some((i) => ZERO_G_EXEMPT.has(i.slug ?? i.system?.slug));
}

async function gravityDialog(scene = canvas.scene) {
  if (!game.user.isGM || !scene) return;
  const cur = scene.getFlag(MOD, "gravity") ?? "none";
  const opt = (k, label) => `<label class="checkbox"><input type="radio" name="g" value="${k}" ${cur === k ? "checked" : ""}/> ${label}</label>`;
  const key = await DialogV2.wait({
    window: { title: `Gravity — ${scene.name}` },
    content: `<p>Applies the matching Environment effect to every creature in the scene (and to tokens added later).</p>
      ${opt("none", "No gravity effect")}${opt("standard", "Standard (1 g: Earth, thrust, large spin)")}
      ${opt("low", "Low (Mars, Moon, small spin)")}${opt("zero", "Zero (on the float)")}${opt("high", "High (2 g or more)")}`,
    buttons: [{ action: "ok", label: "Apply", default: true, callback: (_e, b) => b.form.elements.g.value }],
    rejectClose: false
  });
  if (key && key !== "ok") await setGravity(scene, key);
}

Hooks.on("createToken", (token) => {
  if (!isLeadGM()) return;
  const key = token.parent?.getFlag(MOD, "gravity");
  if (key && key !== "none") applyGravity(token.actor, key);
});

Hooks.on("getSceneControlButtons", (controls) => {
  const tokenGroup = controls.tokens ?? controls.find?.((c) => c.name === "token");
  if (tokenGroup) {
    const ci = { name: "dsc-contact-index", title: "DCS.CI.Title", icon: "fa-solid fa-address-book", button: true, order: 98,
      visible: true, onChange: () => ContactIndex.open(), onClick: () => ContactIndex.open() };
    if (Array.isArray(tokenGroup.tools)) tokenGroup.tools.push(ci);
    else tokenGroup.tools[ci.name] = ci;
  }
  if (!game.user.isGM) return;
  const tokens = controls.tokens ?? controls.find?.((c) => c.name === "token");
  if (!tokens) return;
  const tool = { name: "darkstar-gravity", title: "Darkstar: scene gravity", icon: "fa-solid fa-arrows-down-to-line",
    button: true, order: 99, visible: true, onChange: () => gravityDialog(), onClick: () => gravityDialog() };
  if (Array.isArray(tokens.tools)) tokens.tools.push(tool);
  else tokens.tools[tool.name] = tool;
});

/* ====================================================================== light-lag */

class LightLag extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "darkstar-light-lag", classes: ["darkstar-app"], tag: "form",
    window: { title: "Light-Lag Calculator", icon: "fa-solid fa-satellite-dish", resizable: true },
    position: { width: 520, height: "auto" }
  };

  state = (() => {
    const list = placePresets(), at = presetIndex(list, partyPlace());
    const from = list[at >= 0 ? at : 0]?.[0] ?? "Earth";
    return { from, to: list.find(([l, b]) => b === "mars" && l !== from)?.[0] ?? "Mars", profile: "liner", date: gameDate() };
  })();

  /** The places on offer: the System Map's sites first when it is active, then the calculator's own list. */
  places() { return placePresets(); }
  place(label) { const list = this.places(); return list.find(([l]) => l === label) ?? list[0]; }

  /** Exact (System Map orbits, sites included) when the map is active, otherwise the circular-orbit estimate. */
  compute() {
    const s = this.state, A = this.place(s.from), B = this.place(s.to);
    const where = ([label, body, site]) => ({ label, body: body || null, site: site ?? null });
    const api = mapApi(), ta = mapTarget(where(A)), tb = mapTarget(where(B));
    if (api?.lag && api?.travel && ta && tb) {
      try {
        const l = api.lag(ta, tb, s.date), tr = api.travel(ta, tb, PROFILES[s.profile].g, s.date);
        if (l && tr) return { au: l.au, km: l.au * AU_KM, oneWay: l.seconds, roundTrip: 2 * l.seconds, travel: tr.seconds, exact: true, ta, tb, A, B };
      } catch { /* fall back to the estimate */ }
    }
    const r = A[1] && B[1] ? report(A[1], B[1], s.date, s.profile) : null;
    return r ? { ...r, exact: false, A, B } : { au: 0, km: 0, oneWay: NaN, roundTrip: NaN, travel: NaN, exact: false, A, B };
  }

  _html() {
    const s = this.state, list = this.places();
    const sel = (name, v) => `<select name="${name}">${list.map(([n]) => `<option value="${esc(n)}" ${n === v ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
    const prof = Object.entries(PROFILES).map(([k, p]) => `<option value="${k}" ${k === s.profile ? "selected" : ""}>${esc(p.label)}</option>`).join("");
    const r = this.compute();
    const d = s.date;
    return `<div class="darkstar-grid">
      <label>From ${sel("from", s.from)}</label><label>To ${sel("to", s.to)}</label>
      <label>Date <span class="darkstar-date"><input type="number" name="year" value="${d.year}"/>-<input type="number" name="month" min="1" max="12" value="${d.month}"/>-<input type="number" name="day" min="1" max="31" value="${d.day}"/></span>
        <button type="button" data-action="today">Game date</button></label>
      <label>Travel <select name="profile">${prof}</select></label></div>
      <table class="darkstar-table"><tbody>
        <tr><th>Distance</th><td>${r.au.toFixed(3)} AU (${Math.round(r.km).toLocaleString()} km)</td></tr>
        <tr><th>Signal, one way</th><td><strong>${fmtDuration(r.oneWay)}</strong></td></tr>
        <tr><th>Signal, round trip</th><td>${fmtDuration(r.roundTrip)}</td></tr>
        <tr><th>Travel (flip and burn)</th><td><strong>${fmtDuration(r.travel)}</strong></td></tr></tbody></table>
      <p class="hint">${r.exact ? "Exact orbits from the Darkstar System Map; travel aims at where the target will be on arrival."
        : "Circular orbits from J2000 positions; good to a few percent. Places share the orbit of their body."}</p>
      <footer>${r.exact ? `<button type="button" data-action="view-map"><i class="fa-solid fa-satellite"></i> View on map</button>` : ""}
        <button type="button" data-action="chat-gm"><i class="fa-solid fa-user-secret"></i> Post to GM</button>
        <button type="button" data-action="chat-all"><i class="fa-solid fa-comment"></i> Post to everyone</button></footer>`;
  }

  async _renderHTML() { const div = document.createElement("div"); div.innerHTML = this._html(); return div; }
  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender() {
    const el = this.element;
    if (this._wired === el) return;
    this._wired = el;
    el.addEventListener("change", () => {
      const v = (n) => el.querySelector(`[name="${n}"]`)?.value;
      this.state.from = v("from");
      this.state.to = v("to");
      this.state.profile = v("profile");
      this.state.date = { year: Number(v("year")), month: Number(v("month")), day: Number(v("day")), hour: 12 };
      this.render();
    });
    el.addEventListener("click", (ev) => {
      const a = ev.target.closest("[data-action]")?.dataset.action;
      if (a === "today") { this.state.date = gameDate(); this.render(); }
      if (a === "chat-gm" || a === "chat-all") this.post(a === "chat-gm");
      if (a === "view-map") { const r = this.compute(); if (r.exact) mapApi()?.measure?.(r.ta, r.tb, { tool: "ruler", when: this.state.date }); }
    });
  }

  post(gmOnly) {
    const s = this.state;
    const r = this.compute();
    const content = `<h3>${esc(r.A[0])} → ${esc(r.B[0])}</h3>
      <p>Signal: <strong>${fmtDuration(r.oneWay)}</strong> one way (${fmtDuration(r.roundTrip)} round trip).<br/>
      Travel: <strong>${fmtDuration(r.travel)}</strong> (${esc(PROFILES[s.profile].label)}).</p>`;
    ChatMessage.create({ content, whisper: gmOnly ? ChatMessage.getWhisperRecipients("GM").map((u) => u.id) : [] });
  }
}

/* ====================================================================== mission retrieval */

class Retrieval extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "darkstar-retrieval", classes: ["darkstar-app"],
    window: { title: "Mission Retrieval", icon: "fa-solid fa-box-open", resizable: true },
    position: { width: 520, height: "auto" }
  };

  state = (() => {
    const pcs = game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner);
    const level = Math.max(1, ...pcs.map((a) => a.level ?? 1));
    return { level, pcs: Math.max(1, pcs.length), spent: 0, uncommon: false, last: null };
  })();

  _html() {
    const s = this.state;
    const b = budget(s.level, s.pcs);
    const remaining = b.cell - s.spent;
    let check = `<div class="darkstar-drop">Drop an item here to check it.</div>`;
    if (s.last) {
      const r = eligibility(s.last, { partyLevel: b.level, remaining, uncommonAccess: s.uncommon });
      check = `<div class="darkstar-drop ${r.ok ? "ok" : "bad"}"><strong>${esc(s.last.name)}</strong> — ${r.ok ? "eligible" : "not eligible"}
        <ul>${r.checks.map((c) => `<li class="${c.ok ? "ok" : "bad"}">${c.ok ? "✔" : "✘"} ${esc(c.label)}: ${esc(c.detail)}</li>`).join("")}</ul>
        ${r.ok ? `<button type="button" data-action="spend">Record ${s.last.price.toLocaleString()} credits as retrieved</button>` : ""}</div>`;
    }
    return `<div class="darkstar-grid">
      <label>Party level <input type="number" name="level" min="1" max="20" value="${s.level}"/></label>
      <label>PCs <input type="number" name="pcs" min="1" max="10" value="${s.pcs}"/></label>
      <label>Spent this mission <input type="number" name="spent" min="0" value="${s.spent}"/></label>
      <label class="checkbox"><input type="checkbox" name="uncommon" ${s.uncommon ? "checked" : ""}/> Mission grants uncommon gear</label></div>
      <table class="darkstar-table"><tbody>
        <tr><th>Per PC</th><td>${b.perPc.toLocaleString()} credits</td></tr>
        <tr><th>Cell budget</th><td><strong>${b.cell.toLocaleString()} credits</strong></td></tr>
        <tr><th>Remaining</th><td><strong>${remaining.toLocaleString()} credits</strong></td></tr></tbody></table>
      ${check}
      <p class="hint">Soft limits: 1 permanent item per PC; at most 2 items of the highest allowed level per mission; consumables at most half the budget; one mission-critical find is free but turned in at debrief.</p>`;
  }

  async _renderHTML() { const div = document.createElement("div"); div.innerHTML = this._html(); return div; }
  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender() {
    const el = this.element;
    if (this._wired === el) return;
    this._wired = el;
    el.addEventListener("change", () => {
      const v = (n) => el.querySelector(`[name="${n}"]`);
      Object.assign(this.state, { level: Number(v("level").value), pcs: Number(v("pcs").value),
        spent: Number(v("spent").value), uncommon: v("uncommon").checked });
      this.render();
    });
    el.addEventListener("dragover", (ev) => ev.preventDefault());
    el.addEventListener("drop", async (ev) => {
      ev.preventDefault();
      const TE = foundry.applications.ux?.TextEditor?.implementation ?? TextEditor;
      const data = TE.getDragEventData(ev);
      const item = data?.uuid ? await fromUuid(data.uuid) : null;
      if (!item || !item.system?.price) return ui.notifications.warn("Drop a physical item.");
      this.state.last = { name: item.name, level: item.level ?? item.system.level?.value ?? 0,
        price: credits(item.system.price), rarity: item.rarity ?? item.system.traits?.rarity ?? "common",
        consumable: item.type === "consumable" || item.system?.traits?.value?.includes("consumable") };
      this.render();
    });
    el.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-action=spend]") && this.state.last) {
        this.state.spent += this.state.last.price;
        this.state.last = null;
        this.render();
      }
    });
  }
}

/* ====================================================================== ancestry migration */

async function migration() {
  if (!game.user.isGM) return ui.notifications.warn("Only a GM can migrate characters.");
  const actors = game.actors.filter((a) => a.type === "character");
  if (!actors.length) return ui.notifications.info("There are no characters to migrate.");
  const ancPack = packOf("darkstar-ancestries");
  const index = await ancPack.getIndex({ fields: ["system.ancestry", "type"] });
  const ancestries = index.filter((e) => e.type === "ancestry");
  const actorId = await DialogV2.wait({
    window: { title: "Ancestry Migration — choose a character" },
    content: `<label>Character <select name="actor">${actors.map((a) => `<option value="${a.id}">${esc(a.name)} (level ${a.level}, ${esc(a.ancestry?.name ?? "no ancestry")})</option>`).join("")}</select></label>`,
    buttons: [{ action: "ok", label: "Next", default: true, callback: (_e, b) => b.form.elements.actor.value }],
    rejectClose: false
  });
  const actor = game.actors.get(actorId);
  if (!actor) return;

  const featsPack = packOf("darkstar-feats");
  const featIndex = await featsPack.getIndex({ fields: ["system.level.value", "system.traits.value", "system.category"] });
  const ancestryFeats = actor.itemTypes.feat.filter((f) => f.category === "ancestry");
  const ancOptions = ancestries.map((e) => `<option value="${e._id}">${esc(e.name)}</option>`).join("");
  const heritages = index.filter((e) => e.type === "heritage");
  const herOptions = heritages.map((e) => `<option value="${e._id}" data-anc="${esc(e.system?.ancestry?.slug)}">${esc(e.name)}</option>`).join("");
  const candidates = featIndex.filter((e) => e.system?.category === "ancestry");
  const rows = ancestryFeats.map((f) => {
    const opts = candidates.filter((c) => (c.system?.level?.value ?? 0) <= f.level)
      .map((c) => `<option value="${c._id}">${esc(c.name)} (${c.system.level.value}; ${esc(c.system.traits.value.join(", "))})</option>`).join("");
    return `<tr><td>${esc(f.name)} (${f.level})</td><td><select name="feat-${f.id}"><option value="keep">Keep</option><option value="remove">Remove</option>${opts}</select></td></tr>`;
  }).join("");

  const plan = await DialogV2.wait({
    window: { title: `Ancestry Migration — ${actor.name}` },
    position: { width: 620 },
    content: `<p>Current: <strong>${esc(actor.ancestry?.name ?? "—")}</strong> / ${esc(actor.heritage?.name ?? "—")}. Level, class, skills, equipment and other feats are kept. Attribute boosts from the ancestry may need to be chosen again on the sheet.</p>
      <label>New ancestry <select name="anc">${ancOptions}</select></label>
      <label>New heritage <select name="her">${herOptions}</select></label>
      <table class="darkstar-table"><thead><tr><th>Current ancestry feat</th><th>Replacement</th></tr></thead><tbody>${rows || `<tr><td colspan="2">No ancestry feats.</td></tr>`}</tbody></table>`,
    buttons: [{ action: "ok", label: "Migrate", default: true, callback: (_e, b) => {
      const f = b.form.elements;
      const feats = {};
      for (const el of b.form.querySelectorAll("select[name^=feat-]")) feats[el.name.slice(5)] = el.value;
      return { anc: f.anc.value, her: f.her.value, feats };
    } }, { action: "cancel", label: "Cancel" }],
    rejectClose: false
  });
  if (!plan || plan === "cancel") return;

  const anc = await ancPack.getDocument(plan.anc);
  const her = await ancPack.getDocument(plan.her);
  if (her?.system?.ancestry?.slug && her.system.ancestry.slug !== anc.slug) {
    return ui.notifications.error(`${her.name} belongs to ${her.system.ancestry.name}, not ${anc.name}.`);
  }
  const toDelete = [actor.ancestry?.id, actor.heritage?.id].filter(Boolean);
  const toCreate = [];
  for (const [id, choice] of Object.entries(plan.feats)) {
    if (choice === "keep") continue;
    const old = actor.items.get(id);
    toDelete.push(id);
    if (choice !== "remove") {
      const doc = await featsPack.getDocument(choice);
      const data = doc.toObject();
      data.system.location = old?.system?.location ?? null;
      toCreate.push(data);
    }
  }
  await actor.deleteEmbeddedDocuments("Item", toDelete);
  await actor.createEmbeddedDocuments("Item", [anc.toObject()]);
  if (her) await actor.createEmbeddedDocuments("Item", [her.toObject()]);
  if (toCreate.length) await actor.createEmbeddedDocuments("Item", toCreate);
  ui.notifications.info(`${actor.name} is now ${anc.name} (${her?.name ?? "no heritage"}). Check ancestry boosts and languages on the sheet.`);
}

/* ====================================================================== ready */

Hooks.once("ready", async () => {
  const mod = game.modules.get(MOD);
  mod.api = {
    setup,
    gravityDialog,
    setGravity,
    lightLag: () => new LightLag().render({ force: true }),
    contacts: contactsAPI(),
    /** The party's place, shared with the Darkstar System Map and the Solar Line: { label, body, site, fromScene }. */
    party: Object.freeze({ get: () => partyPlace(), set: (p) => setPartyPlace(p) }),
    retrieval: () => new Retrieval().render({ force: true }),
    migration
  };
  if (!["sf2e", "pf2e"].includes(game.system.id)) return;
  if (isLeadGM()) {
    await applyPackVisibility(game.settings.get(MOD, "humansOnly"));
    if (!game.settings.get(MOD, "setupOffered")) setup();
    await initContacts();
  }
});

/* ====================================================================== contact index */

function contactsAPI() {
  return Object.freeze({
    open: (id) => ContactIndex.open(id),
    openNet: () => ContactIndex.open(null, "net"),
    /** GM: the full contact; players: what they can see. */
    get: async (id) => (game.user.isGM ? (await loadContacts()).find((c) => c.id === id)
      : (myExtras()[id] ?? publishedIndex().find((p) => p.id === id))) ?? null,
    list: async () => (game.user.isGM ? loadContacts() : publishedIndex()),
    /**
     * The Contact Index's cards as this user sees them, for other windows: [{ id, name, role, img, status, place, html, face }].
     * Wrap the html in an element with the class "dci-embed"; a card's data-action="open-contact" carries its id.
     */
    cards: () => sharedCards(),
    addActor: async (actor) => {
      if (!game.user.isGM) return null;
      const app = ContactIndex.instance ?? new ContactIndex();
      ContactIndex.instance = app;
      return app.addActor(typeof actor === "string" ? await fromUuid(actor) : actor);
    }
  });
}

async function initContacts() {
  try {
    await ensurePublic();
    // Seed contacts come in batches; a module update adds the new batches without touching existing contacts.
    const seeded = game.settings.get(MOD, "contactsSeeded");
    const done = seeded ? Math.max(1, game.settings.get(MOD, "contactsSeedBatch")) : 0;
    if (done < SEED_BATCH) {
      const app = new ContactIndex();
      await app.importSeed({ quiet: true, after: done });
      await game.settings.set(MOD, "contactsSeeded", true);
      await game.settings.set(MOD, "contactsSeedBatch", SEED_BATCH);
    }
  } catch (err) {
    console.error(`${MOD} | Contact Index setup failed`, err);
  }
}

Hooks.on("createUser", () => { if (isLeadGM()) ensurePublic(); });

// The party can move from the System Map: the Contact Index's lag and net follow.
Hooks.on("updateSetting", (setting) => {
  if (setting.key !== `${MOD}.partyPlace`) return;
  const app = ContactIndex.instance;
  if (app?.rendered) app.render();
});

let contactsRender;
Hooks.on("updateJournalEntryPage", (page) => {
  if (!page.parent?.getFlag?.(MOD, "contactIndex")) return;
  const app = ContactIndex.instance;
  if (!app?.rendered || game.user.isGM) return;
  clearTimeout(contactsRender);
  contactsRender = setTimeout(() => {
    if (document.activeElement?.matches?.("[data-notes]")) return; // don't interrupt typing
    app.render();
  }, 250);
});

Hooks.on("renderJournalDirectory", (app, html) => {
  const root = html instanceof HTMLElement ? html : html?.[0];
  const bar = root?.querySelector(".header-actions");
  if (!bar || bar.querySelector(".dci-open")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "dci-open";
  b.innerHTML = `<i class="fa-solid fa-address-book"></i> ${game.i18n.localize("DCS.CI.Title")}`;
  b.addEventListener("click", () => ContactIndex.open());
  bar.append(b);
});

const addToIndex = {
  name: "DCS.CI.AddToIndex", icon: '<i class="fa-solid fa-address-book"></i>',
  condition: () => game.user.isGM,
  callback: (li) => {
    const el = li instanceof HTMLElement ? li : li?.[0];
    const id = el?.dataset.entryId ?? el?.dataset.documentId;
    const actor = game.actors.get(id);
    if (actor) game.modules.get(MOD).api?.contacts?.addActor(actor);
  }
};
Hooks.on("getActorContextOptions", (_app, options) => { options.push(addToIndex); });
Hooks.on("getActorDirectoryEntryContext", (_html, options) => { options.push(addToIndex); });
Hooks.on("getActorSheetHeaderButtons", (sheet, buttons) => {
  if (!game.user.isGM) return;
  buttons.unshift({ label: game.i18n.localize("DCS.CI.AddToIndex"), class: "dci-add", icon: "fa-solid fa-address-book",
    onclick: () => game.modules.get(MOD).api?.contacts?.addActor(sheet.actor ?? sheet.document) });
});
Hooks.on("getHeaderControlsActorSheetV2", (sheet, controls) => {
  if (!game.user.isGM) return;
  controls.push({ icon: "fa-solid fa-address-book", label: "DCS.CI.AddToIndex",
    onClick: () => game.modules.get(MOD).api?.contacts?.addActor(sheet.document) });
});

function wireChatLink(_msg, html) {
  const root = html instanceof HTMLElement ? html : html?.[0];
  root?.querySelector(".dci-chat-open")?.addEventListener("click", (ev) => { ev.preventDefault(); ContactIndex.open(ev.currentTarget.dataset.contact); });
}
Hooks.on("renderChatMessageHTML", wireChatLink);
Hooks.on("renderChatMessage", wireChatLink);
