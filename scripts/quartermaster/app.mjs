/* DSC Quartermaster window: one shared requisition for the whole cell. */
import { budget } from "../core/retrieval.mjs";
import { board, idle, signed, form, refusalText } from "./view.mjs";
import {
  MOD, mission, request, gmOnline, canLead, myMembers, partyCharacters, defaultLeader
} from "./service.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;

export class Quartermaster extends ApplicationV2 {
  static instance = null;

  static DEFAULT_OPTIONS = {
    id: "dsc-quartermaster", classes: ["dsc-quartermaster"],
    window: { title: "DSC Quartermaster", icon: "fa-solid fa-box-open", resizable: true },
    position: { width: 1120, height: 760 }
  };

  static open() {
    const app = Quartermaster.instance ?? new Quartermaster();
    Quartermaster.instance = app;
    app.render({ force: true });
    return app;
  }

  /** Re-render the open window (setting changed) and tell people what concerns them. */
  static changed(next, prev) {
    Quartermaster.instance?.rendered && Quartermaster.instance.render();
    notify(prev, next);
  }

  editing = false;

  ctx() {
    const m = mission();
    const chars = partyCharacters();
    return {
      gm: game.user.isGM, lead: canLead(game.user, m), mine: myMembers(game.user, m), offline: !gmOnline(),
      characters: chars, leader: defaultLeader(chars),
      level: Math.max(1, ...game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner).map((a) => a.level ?? 1)),
      editing: this.editing
    };
  }

  html() {
    const m = mission();
    const c = this.ctx();
    if (c.gm && this.editing) {
      c.preview = Math.floor(budget(m.status === "open" ? m.level : c.level, 1).perPc * (m.status === "open" ? m.pct : 100) / 100);
      return form(m, c);
    }
    if (m.status === "open") return board(m, c);
    if (m.status === "signed") return signed(m, c);
    return idle(c);
  }

  async _renderHTML() {
    const div = document.createElement("div");
    div.className = "qm-root";
    div.innerHTML = this.html();
    return div;
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender() {
    const el = this.element;
    if (this._wired === el) return;
    this._wired = el;
    el.addEventListener("click", (ev) => this.onClick(ev));
    el.addEventListener("submit", (ev) => { ev.preventDefault(); this.submit(ev.target); });
    el.addEventListener("input", (ev) => this.onInput(ev));
    el.addEventListener("dragover", (ev) => { ev.preventDefault(); this.hover(ev, true); });
    el.addEventListener("dragleave", (ev) => this.hover(ev, false));
    el.addEventListener("drop", (ev) => this.onDrop(ev));
  }

  _onClose(options) {
    super._onClose?.(options);
    if (Quartermaster.instance === this) Quartermaster.instance = null;
  }

  async send(action, payload) {
    const o = await request(action, payload);
    if (["refused", "denied", "offline", "error"].includes(o?.result)) ui.notifications.warn(o.message ?? refusalText(o));
    else if (o?.result === "pending") ui.notifications.info(`${o.name}: over your share. Authorisation requested from the cell leader.`);
    return o;
  }

  async onClick(ev) {
    const btn = ev.target.closest("[data-action]");
    if (!btn || btn.disabled) return;
    const { action, line, uuid } = btn.dataset;
    switch (action) {
      case "edit": this.editing = true; return this.render();
      case "back": this.editing = false; return this.render();
      case "remove": case "remove-one": case "veto": case "approve": case "decline": return this.send(action, { line });
      case "ungrant": return this.send("ungrant", { uuid });
      case "sign": {
        const ok = await DialogV2.confirm({ window: { title: "Sign the authorisation" },
          content: "<p>Sign the requisition? Every item goes to its character's sheet and unspent credits expire.</p>" });
        if (ok) { const o = await this.send("sign"); if (o?.result === "signed") ui.notifications.info(`Requisition ${o.order} signed.`); }
        return;
      }
      case "cancel": {
        const ok = await DialogV2.confirm({ window: { title: "Cancel the mission" },
          content: "<p>Cancel this mission's requisition? Nothing drawn is issued.</p>" });
        if (ok) await this.send("cancel");
        return;
      }
      case "close": return this.send("close");
    }
  }

  onInput(ev) {
    const f = ev.target.closest("form.qm-form");
    if (!f) return;
    const lvl = Number(f.elements.level.value) || 1;
    const pct = Number(f.elements.pct.value) || 0;
    const out = f.querySelector(".qm-sub");
    if (out) out.textContent = `Each character's share: ${Math.floor(budget(lvl, 1).perPc * pct / 100).toLocaleString("en-GB")} credits at the current level and budget.`;
  }

  async submit(f) {
    const members = [...f.querySelectorAll("input[name=members]:checked")].map((i) => i.value);
    if (!members.length) return ui.notifications.warn("Choose at least one character.");
    const o = await this.send("open", {
      name: f.elements.name.value.trim(), codename: f.elements.codename.value.trim(), intel: f.elements.intel.value.trim(),
      level: Number(f.elements.level.value), pct: Number(f.elements.pct.value), uncommon: f.elements.uncommon.checked,
      leader: f.elements.leader.value, members
    });
    if (o?.result === "ok") { this.editing = false; this.render(); }
  }

  hover(ev, on) {
    const t = ev.target.closest?.(".qm-mem, [data-grant-drop]");
    this.element.querySelectorAll(".is-over").forEach((x) => x !== t && x.classList.remove("is-over"));
    if (t) t.classList.toggle("is-over", on);
  }

  async onDrop(ev) {
    ev.preventDefault();
    this.hover(ev, false);
    const TE = foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    const data = TE.getDragEventData(ev);
    if (data?.type !== "Item" || !data.uuid) return ui.notifications.warn("Drop an item.");
    if (ev.target.closest("[data-grant-drop]") && game.user.isGM) return this.send("grant", { uuid: data.uuid });
    const m = mission();
    if (m.status !== "open") return;
    const card = ev.target.closest(".qm-mem")?.dataset.member;
    const mine = myMembers(game.user, m);
    const actor = game.user.isGM ? card : (card && mine.includes(card) ? card : mine[0]);
    if (!actor) return ui.notifications.warn(game.user.isGM ? "Drop the item on a character's column." : "None of the mission's characters is yours.");
    return this.send("add", { actor, uuid: data.uuid, qty: 1 });
  }
}

/** Toasts for the people a change concerns: a new mission, a request for the leader, a refusal, the signature. */
function notify(prev, next) {
  if (!next || !game.ready) return;
  if (next.status === "open" && prev?.status !== "open") {
    ui.notifications.info(`DSC Quartermaster: requisitions open for ${next.name}.`);
    return;
  }
  if (next.status !== "open" && next.status !== "signed") return;
  const seen = prev?.id === next.id ? (prev.log?.length ?? 0) : 0;
  const name = (id) => next.members.find((x) => x.id === id)?.name ?? "?";
  for (const e of (next.log ?? []).slice(seen)) {
    if (e.kind === "request" && canLead(game.user, next)) ui.notifications.info(`${name(e.actor)} requests ${e.name} over budget. Open the Quartermaster to authorise.`);
    if (e.kind === "command-refused" && myMembers(game.user, next).includes(e.actor)) ui.notifications.warn(`Command refused ${e.name}: the cell has no budget left for it.`);
    if (e.kind === "declined" && myMembers(game.user, next).includes(e.actor)) ui.notifications.warn(`The leader declined ${e.name}.`);
    if (e.kind === "veto" && myMembers(game.user, next).includes(e.actor)) ui.notifications.warn(`Command struck ${e.name} from your list.`);
    if (e.kind === "signed") ui.notifications.info(`Requisition ${next.order} signed by ${e.by}: items issued.`);
  }
}

export { MOD };
