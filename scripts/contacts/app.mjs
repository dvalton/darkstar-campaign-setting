/**
 * DSC Contact Index: the window (ApplicationV2, no external templates).
 * Players read the published copy; the GM reads and edits the master list and can preview the player view.
 */
import {
  normalize, project, projectAll, search, lag, netStatus, canJoinNet, mergeSeed, fromActor, SECTIONS, FIELD_TIER, OFF_NET
} from "./model.mjs";
import { shell, dossier, editor, netView, esc } from "./view.mjs";
import {
  MOD, loadContacts, saveContacts, publishedIndex, publicJournal, myExtras, notesFor, saveNote, owners, partyPlace
} from "./store.mjs";
import { placePresets, presetIndex, placeLag, mapTarget, mapApi } from "../core/places.mjs";
import { importPack } from "./pack.mjs";
import { gameDate } from "../core/gamedate.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;
const t = (k, d) => (d ? game.i18n.format(`DCS.CI.${k}`, d) : game.i18n.localize(`DCS.CI.${k}`));
const SEED_URL = `modules/${MOD}/data/contacts-seed.json`;
const stripHTML = (h) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const visibleKeys = (p) => [
  ...Object.entries(p.fields).filter(([, v]) => !v.redacted && v.value != null).map(([k]) => k),
  ...p.secrets.filter((s) => s.text).map((s) => `secret:${s.id}`)
];

export class ContactIndex extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "dsc-contact-index",
    classes: ["dsc-contact-index"],
    window: { title: "DCS.CI.Title", icon: "fa-solid fa-address-book", resizable: true },
    position: { width: 1100, height: 720 }
  };

  static instance = null;

  static open(id, tab) {
    const app = ContactIndex.instance ?? new ContactIndex();
    ContactIndex.instance = app;
    if (id) { app.state.selected = id; app.state.tab = "index"; app.state.editing = false; }
    if (tab) app.state.tab = tab;
    return app.render({ force: true });
  }

  state = { tab: "index", selected: null, filters: { q: "", faction: "", tier: 0, net: false, status: "", sort: (() => { try { return game.settings.get(MOD, "contactsSort"); } catch { return "clearance"; } })() || "clearance" }, gmView: "gm", editing: false };
  contacts = [];
  draft = null;

  get isGM() { return game.user.isGM; }
  get gmMode() { return this.isGM && this.state.gmView !== "player"; }

  async _prepareContext() {
    if (this.isGM) this.contacts = await loadContacts();
    else if (!publicJournal() && !this._warned) { this._warned = true; ui.notifications.warn(t("NotReady")); }
    return {};
  }

  /* -------------------------------------------------------------- data for the views */

  /** What the current viewer sees: GM (everything), GM preview or a player (published copy + own extras). */
  projections() {
    if (this.gmMode) {
      return this.contacts.map((c) => ({ ...project(c, 4), tier: c.tier, gmHidden: c.tier === 0 }));
    }
    const base = this.isGM ? projectAll(this.contacts) : publishedIndex();
    const extras = this.isGM ? {} : myExtras();
    return base.map((p) => extras[p.id] ? { ...extras[p.id], updated: Math.max(extras[p.id].updated ?? 0, p.updated ?? 0) } : p);
  }

  seen() { return game.settings.get(MOD, "contactsSeen") ?? {}; }

  async markSeen(p) {
    if (!p || this.isGM) return;
    const mine = { u: p.updated ?? 0, v: visibleKeys(p) };
    if (JSON.stringify(this.seen()[p.id]) === JSON.stringify(mine)) return;
    const seen = { ...this.seen(), [p.id]: mine };
    await game.settings.set(MOD, "contactsSeen", seen);
  }

  async _renderHTML() {
    const all = this.projections();
    const seen = this.seen();
    if (!this.isGM && !Object.keys(seen).length && all.length) {
      // First visit: nothing is "new" yet.
      await game.settings.set(MOD, "contactsSeen", Object.fromEntries(all.map((p) => [p.id, { u: p.updated ?? 0, v: visibleKeys(p) }])));
    }
    const seenNow = this.seen();
    const isNew = new Set(this.isGM ? [] : all.filter((p) => (p.updated ?? 0) > (seenNow[p.id]?.u ?? 0)).map((p) => p.id));
    const list = search(all, this.state.filters);
    if (!this.state.selected || !all.some((p) => p.id === this.state.selected)) this.state.selected = list[0]?.id ?? null;
    const p = all.find((x) => x.id === this.state.selected) ?? null;
    const party = partyPlace();
    const date = gameDate();

    let dossierHtml;
    if (this.gmMode && this.state.editing && p) {
      this.draft ??= foundry.utils.deepClone(this.contacts.find((c) => c.id === p.id));
      dossierHtml = editor(this.draft, { t, places: placePresets(), characters: this.characters() });
    } else {
      const where = p?.fields.place?.value;
      dossierHtml = dossier(p, {
        t, gm: this.gmMode ? this.contacts.find((c) => c.id === p?.id) : null,
        lag: where ? placeLag(where, party, date, lag) : null, party: party.label, mapTo: mapTarget(where),
        notes: p && !this.gmMode ? notesFor(p.id) : {}, extras: p?.knownBy
      });
    }

    const html = shell({
      t, tab: this.state.tab, list, selected: this.state.selected, filters: this.state.filters, gm: this.isGM,
      gmView: this.state.gmView, isNew, meta: this.metaHtml(party, date), dossierHtml, netHtml: this.netHtml(all, party, date)
    });
    const div = document.createElement("div");
    div.className = "dci-root";
    div.innerHTML = html;
    this._decodeTargets = p && !this.gmMode ? visibleKeys(p).filter((k) => !(seenNow[p.id]?.v ?? visibleKeys(p)).includes(k)) : [];
    this._current = p;
    return div;
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  characters() {
    return (game.actors ?? []).filter((a) => a.type === "character").map((a) => ({ id: a.id, name: a.name }));
  }

  metaHtml(party, date) {
    const d = `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
    if (!this.gmMode) return `<span>${esc(t("PartyAt"))} <b>${esc(party.label)}</b></span><span>${d}</span>`;
    const presets = placePresets(), cur = presetIndex(presets, party);
    const opts = presets.map(([label], i) => `<option value="${i}" ${i === cur ? "selected" : ""}>${esc(label)}</option>`).join("")
      + (cur < 0 ? `<option value="" selected>${esc(party.label)}</option>` : "");
    return `<label title="${esc(t("Gm.partyLocation"))}">${esc(t("PartyAt"))} <select data-quick="partyPlace">${opts}</select></label><span>${d}</span>`;
  }

  netHtml(all, party, date) {
    const state = game.settings.get(MOD, "netState") ?? "active";
    const limit = game.settings.get(MOD, "netLimit") ?? 6;
    const ownersMap = owners();
    const team = (game.actors ?? []).filter((a) => a.type === "character" && (ownersMap[a.id] || this.isGM && a.hasPlayerOwner))
      .map((a) => ({ id: a.id, name: a.name, img: a.img, place: party.label, lag: 0, status: netStatus(0, state) }));
    const contacts = all.filter((p) => p.onNet).map((p) => {
      const where = p.fields.place?.value;
      const l = where ? placeLag(where, party, date, lag) : null;
      return { id: p.id, contact: true, name: p.name, img: p.img, place: p.fields.place?.value?.label ?? "",
        lag: l?.oneWay ?? null, status: netStatus(l?.oneWay ?? null, state, p.fields.status?.value) };
    });
    return netView({ t, state, limit, team, contacts, gm: this.gmMode });
  }

  /* -------------------------------------------------------------- wiring */

  _onRender() {
    const el = this.element;
    this.runDecode(el);
    if (this._current && !this.gmMode) this.markSeen(this._current);
    if (this._wired === el) return;
    this._wired = el;
    el.addEventListener("click", (ev) => this.onClick(ev));
    el.addEventListener("keydown", (ev) => {
      const card = ev.target.closest?.('.dci-card[role="button"]');
      if (card && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); card.click(); }
    });
    el.addEventListener("change", (ev) => this.onChange(ev));
    el.addEventListener("input", (ev) => this.onInput(ev));
    el.addEventListener("submit", (ev) => { ev.preventDefault(); this.saveEditor(); });
    el.addEventListener("focusout", (ev) => { if (ev.target.matches?.("[data-notes]")) this.flushNote(ev.target); });
    el.addEventListener("dragover", (ev) => { if (!this.gmMode) return; ev.preventDefault(); el.querySelector(".dci")?.classList.add("is-dragover"); });
    el.addEventListener("dragleave", () => el.querySelector(".dci")?.classList.remove("is-dragover"));
    el.addEventListener("drop", (ev) => this.onDrop(ev));
  }

  runDecode(el) {
    if (!this._decodeTargets?.length) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    for (const key of this._decodeTargets) {
      const sec = key.startsWith("secret:") ? el.querySelector(".dci-sec[data-sec='secrets']") : el.querySelector(`.dci-sec[data-sec='${key}']`);
      if (!sec) continue;
      sec.classList.add("dci-decode");
      if (reduce) continue;
      for (const p of sec.querySelectorAll(".dci-text p")) scramble(p);
    }
  }

  async onClick(ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn || btn.tagName === "INPUT") return;
    const a = btn.dataset.action;
    const id = btn.dataset.id;
    const cur = () => this.contacts.find((c) => c.id === this.state.selected);
    switch (a) {
      case "switch-tab": this.state.tab = btn.dataset.tab; return this.render();
      case "select": this.state.selected = id; this.state.tab = "index"; this.state.editing = false; this.draft = null; return this.render();
      case "toggle-view": this.state.gmView = this.state.gmView === "player" ? "gm" : "player"; this.state.editing = false; return this.render();
      case "new": return this.createContact();
      case "import-seed": return this.importSeed();
      case "export": return this.exportJSON();
      case "import": return this.importJSON();
      case "open-actor": { const a = await fromUuid(cur()?.actor ?? ""); if (a) a.sheet.render(true); else ui.notifications.warn(t("Gm.noSheet")); return; }
      case "edit": this.state.editing = true; this.draft = null; return this.render();
      case "cancel-edit": this.state.editing = false; this.draft = null; return this.render();
      case "delete": return this.deleteContact();
      case "set-tier": return this.mutate(cur(), (c) => { c.tier = Number(btn.dataset.tier); c.hidden = c.tier === 0; });
      case "reveal-field": return this.mutate(cur(), (c) => { c.reveal[btn.dataset.field] = !c.reveal[btn.dataset.field]; });
      case "toggle-net": return this.toggleNet(this.state.selected);
      case "net-remove": return this.toggleNet(id, false);
      case "add-secret": return this.editRows((d) => d.secrets.push({ id: foundry.utils.randomID(8), text: "", reveal: false }));
      case "add-knownby": return this.editRows((d) => { const ch = this.characters().find((x) => !(x.id in d.knownBy)); if (ch) d.knownBy[ch.id] = Math.min(4, d.tier + 1); });
      case "add-log": return this.editRows((d) => d.log.push({ t: new Date().toISOString().slice(0, 10), text: "", tier: d.tier }));
      case "remove-row": btn.closest(".dci-repeat")?.remove(); return;
      case "pick-img": return this.pickImage(btn);
      case "view-map": { const to = btn.dataset.to; const api = mapApi(); if (to && api?.focus) api.focus(to); return; }
    }
  }

  async onChange(ev) {
    const el = ev.target;
    if (el.dataset.filter) {
      this.state.filters[el.dataset.filter] = el.type === "checkbox" ? el.checked : el.value;
      if (el.dataset.filter === "sort") game.settings.set(MOD, "contactsSort", el.value);
      if (el.dataset.filter !== "q") return this.render();
      return;
    }
    if (el.dataset.action === "reveal-secret") {
      return this.mutate(this.contacts.find((c) => c.id === this.state.selected), (c) => {
        const s = c.secrets.find((x) => x.id === el.dataset.sid);
        if (s) s.reveal = el.checked;
      });
    }
    switch (el.dataset.quick) {
      case "attitude": return this.mutate(this.contacts.find((c) => c.id === this.state.selected), (c) => { c.attitude = el.value; });
      case "status": return this.mutate(this.contacts.find((c) => c.id === this.state.selected), (c) => setStatus(c, el.value));
      case "netState": await game.settings.set(MOD, "netState", el.value); return this.render();
      case "partyPlace": {
        const p = placePresets()[Number(el.value)];
        if (!p) return;
        const [label, body, site] = p;
        await game.settings.set(MOD, "partyPlace", { label, body: body || null, site: site ?? null, fromScene: false });
        return this.render();
      }
    }
    if (el.name === "placePreset") {
      const form = el.form;
      const pl = placePresets()[Number(el.value)];
      if (pl) { form.elements.placeLabel.value = pl[0]; form.elements.placeBody.value = pl[1] ?? ""; }
      if (form.elements.placeSite) form.elements.placeSite.value = pl?.[2] ?? "";
    }
  }

  onInput(ev) {
    const el = ev.target;
    if (el.dataset.filter === "q") {
      this.state.filters.q = el.value;
      clearTimeout(this._q);
      this._q = setTimeout(async () => {
        const pos = el.selectionStart;
        await this.render();
        const input = this.element.querySelector("[data-filter='q']");
        input?.focus(); input?.setSelectionRange(pos, pos);
      }, 220);
    }
    if (el.dataset.notes) {
      clearTimeout(this._n);
      this._n = setTimeout(() => this.flushNote(el), 900);
    }
  }

  async flushNote(el) {
    clearTimeout(this._n);
    if (!this.state.selected) return;
    const ok = await saveNote(el.dataset.notes, this.state.selected, el.value);
    if (!ok) ui.notifications.warn(t("NotReady"));
  }

  /* -------------------------------------------------------------- GM actions */

  async mutate(c, fn) {
    if (!c || !this.isGM) return;
    fn(c);
    c.updated = Date.now();
    this.contacts = this.contacts.map((x) => (x.id === c.id ? normalize(c) : x));
    await saveContacts(this.contacts);
    return this.render();
  }

  async toggleNet(id, on) {
    const c = this.contacts.find((x) => x.id === id);
    if (!c) return;
    const want = on ?? !c.onNet;
    const limit = game.settings.get(MOD, "netLimit") ?? 6;
    if (want && OFF_NET.has(c.status)) return ui.notifications.warn(t("Net.unavailable", { name: c.name, status: t(`Status.${c.status}`) }));
    if (want && !canJoinNet(this.contacts, id, limit)) return ui.notifications.warn(t("Net.full", { max: limit }));
    return this.mutate(c, (x) => { x.onNet = want; });
  }

  readEditor() {
    const form = this.element.querySelector("form.dci-editor");
    if (!form) return this.draft;
    const v = (n) => form.elements[n]?.value ?? "";
    const d = foundry.utils.deepClone(this.draft);
    d.name = v("name").trim() || d.name;
    d.callsign = v("callsign").trim() || null;
    d.role = v("role").trim();
    d.img = v("img").trim();
    d.faction = v("faction");
    d.status = v("status") || d.status;
    d.place = { label: v("placeLabel").trim() || null, body: v("placeBody") || null, site: v("placeSite") || null };
    for (const k of SECTIONS) d.sections[k] = v(`sections.${k}`);
    d.uses = {
      abilities: v("uses.abilities").split(",").map((s) => s.trim()).filter(Boolean),
      will: Number(v("uses.will")) || null, perception: Number(v("uses.perception")) || null
    };
    const rows = (legendIdx) => [...form.querySelectorAll(".dci-fs")][legendIdx]?.querySelectorAll(".dci-repeat") ?? [];
    d.secrets = [...rows(0)].map((r) => ({
      id: r.querySelector("[name$='.id']")?.value || foundry.utils.randomID(8),
      text: r.querySelector("textarea")?.value ?? "", reveal: !!r.querySelector("input[type='checkbox']")?.checked
    }));
    d.knownBy = Object.fromEntries([...rows(1)].map((r) => [r.querySelector("[name='knownBy.actor']").value, Number(r.querySelector("[name='knownBy.tier']").value)]));
    d.log = [...rows(2)].map((r) => ({
      t: r.querySelector("[name$='.t']").value, text: r.querySelector("[name$='.text']").value, tier: Number(r.querySelector("select").value)
    }));
    d.gmNotes = v("gmNotes");
    return d;
  }

  async editRows(fn) {
    this.draft = this.readEditor();
    fn(this.draft);
    return this.render();
  }

  async saveEditor() {
    const read = this.readEditor();
    const before = this.contacts.find((c) => c.id === read.id);
    if (before && read.status !== before.status) { read.status = before.status; setStatus(read, this.element.querySelector("form.dci-editor [name='status']").value); }
    const d = normalize({ ...read, updated: Date.now() });
    this.contacts = this.contacts.map((c) => (c.id === d.id ? d : c));
    await saveContacts(this.contacts);
    this.state.editing = false;
    this.draft = null;
    return this.render();
  }

  async createContact(data = {}) {
    const c = fromActor({ name: data.name ?? t("Unnamed"), img: data.img ?? "", uuid: data.uuid ?? null, role: data.role ?? "", bio: data.bio ?? "" },
      this.contacts.map((x) => x.id));
    this.contacts.push(c);
    await saveContacts(this.contacts, { announce: false });
    this.state.selected = c.id;
    this.state.tab = "index";
    this.state.editing = !data.uuid;
    this.draft = null;
    return this.render({ force: true });
  }

  async addActor(actor) {
    if (!actor) return;
    if (!this.contacts.length) this.contacts = await loadContacts();
    const dup = this.contacts.find((c) => c.actor === actor.uuid);
    if (dup) { ui.notifications.info(t("Exists", { name: actor.name })); return ContactIndex.open(dup.id); }
    const d = actor.system?.details ?? {};
    await this.createContact({ name: actor.name, img: actor.img, uuid: actor.uuid, role: d.blurb ?? "", bio: stripHTML(d.publicNotes) });
    ui.notifications.info(t("Added", { name: actor.name }));
  }

  async onDrop(ev) {
    this.element.querySelector(".dci")?.classList.remove("is-dragover");
    if (!this.gmMode) return;
    ev.preventDefault();
    const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    let data;
    try { data = TE?.getDragEventData ? TE.getDragEventData(ev) : JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
    if (data?.type !== "Actor") return;
    const actor = await fromUuid(data.uuid);
    return this.addActor(actor);
  }

  async deleteContact() {
    const c = this.contacts.find((x) => x.id === this.state.selected);
    if (!c) return;
    const ok = await DialogV2.confirm({ window: { title: t("Gm.delete") }, content: `<p>${esc(t("Gm.deleteConfirm", { name: c.name }))}</p>` });
    if (!ok) return;
    this.contacts = this.contacts.filter((x) => x.id !== c.id);
    await saveContacts(this.contacts, { announce: false });
    this.state.selected = null;
    this.state.editing = false;
    this.draft = null;
    return this.render();
  }

  async importSeed({ quiet = false, after = 0 } = {}) {
    const seed = await (await fetch(SEED_URL)).json();
    if (!this.contacts.length) this.contacts = await loadContacts();
    const { contacts, added } = mergeSeed(this.contacts, seed.contacts, { tier: 1, after });
    this.contacts = contacts;
    await saveContacts(this.contacts, { announce: false });
    if (!quiet) ui.notifications.info(t("Imported", { n: added }));
    return added;
  }

  exportJSON() {
    const save = foundry.utils.saveDataToFile ?? globalThis.saveDataToFile;
    save(JSON.stringify({ version: 1, contacts: this.contacts }, null, 1), "application/json", "dsc-contact-index.json");
  }

  importJSON() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const { contacts, counts } = await importPack(data, this.contacts);
        this.contacts = contacts;
        await saveContacts(this.contacts, { announce: false });
        ui.notifications.info(t(counts.actors || counts.images ? "ImportedPack" : "Imported", { n: counts.contacts, a: counts.actors, i: counts.images }));
        this.render();
      } catch (err) { ui.notifications.error(String(err)); }
    });
    input.click();
  }

  pickImage(btn) {
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const input = btn.closest(".dci-inline")?.querySelector("input");
    new FP({ type: "image", current: input?.value, callback: (path) => { if (input) input.value = path; } }).render(true);
  }
}

/** Change a contact's status, add a record line the party can read, and take them off the net if needed. */
function setStatus(c, status) {
  if (c.status === status) return;
  c.status = status;
  if (OFF_NET.has(status)) c.onNet = false;
  c.log = [...(c.log ?? []), { t: new Date().toISOString().slice(0, 10), text: `${t("Lab.sts")}: ${t(`Status.${status}`)}`, tier: 1 }];
}

/** Scramble text into place, a short "decrypt" effect for newly revealed lines. */
function scramble(p) {
  const target = p.textContent;
  const glyphs = "▚▞░▒▓#%&/\\<>01";
  const start = performance.now();
  const dur = 650;
  const step = (now) => {
    const k = Math.min(1, (now - start) / dur);
    const n = Math.floor(target.length * k);
    p.textContent = target.slice(0, n) + [...target.slice(n)].map((ch) => (ch === " " ? " " : glyphs[(Math.random() * glyphs.length) | 0])).join("");
    if (k < 1) requestAnimationFrame(step);
    else p.textContent = target;
  };
  requestAnimationFrame(step);
}

export { FIELD_TIER };
