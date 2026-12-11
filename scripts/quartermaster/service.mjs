/* Quartermaster storage and the GM-validated request flow.
 *
 * The requisition lives in a world setting that only the GM writes. Players send requests over the module
 * socket; the active GM checks permissions, re-reads the dropped item from its source, applies the rules and
 * saves. Every client re-renders from the setting, so the window is the same for everyone.
 */
import { credits } from "../core/retrieval.mjs";
import {
  emptyMission, openMission, addItem, approve, decline, removeItem, sign, issue, canSign, allocate, fromTenths
} from "./model.mjs";

export const MOD = "darkstar-campaign-setting";
const CHANNEL = `module.${MOD}`;
const pending = new Map();
let queue = Promise.resolve();

export function registerSettings({ onChange } = {}) {
  game.settings.register(MOD, "qmMission", { scope: "world", config: false, type: Object, default: emptyMission(), onChange });
  game.settings.register(MOD, "qmArchive", { scope: "world", config: false, type: Array, default: [] });
  game.settings.register(MOD, "cellLeader", { scope: "world", config: false, type: String, default: "" });
}

export const mission = () => game.settings.get(MOD, "qmMission") ?? emptyMission();
const activeGM = () => game.users.activeGM ?? game.users.find((u) => u.isGM && u.active) ?? null;
export const gmOnline = () => !!activeGM();
const isActiveGM = () => game.user.isGM && (activeGM()?.id ?? game.user.id) === game.user.id;

export function owns(user, actorId) {
  if (user?.isGM) return true;
  const a = game.actors.get(actorId);
  return !!a && (a.testUserPermission?.(user, "OWNER") ?? false);
}
export const isLeader = (user, m = mission()) => m.status !== "none" && !user.isGM && owns(user, m.leader);
export const canLead = (user, m = mission()) => user.isGM || isLeader(user, m);
export const myMembers = (user, m = mission()) => (m.members ?? []).filter((x) => !user.isGM && owns(user, x.id)).map((x) => x.id);

/** Default leader: the GM's choice, else a character named Mac, else the first member. */
export function defaultLeader(members) {
  const set = game.settings.get(MOD, "cellLeader");
  if (members.some((m) => m.id === set)) return set;
  return members.find((m) => /^mac\b/i.test(m.name))?.id ?? members[0]?.id ?? "";
}

export function partyCharacters() {
  return game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner).map((a) => ({ id: a.id, name: a.name, img: a.img }));
}

/* ---------------------------------------------------------------- client side */

/** Send a request; the active GM answers with the outcome. */
export function request(action, payload = {}) {
  if (isActiveGM()) return handle(game.user, action, payload);
  if (!gmOnline()) return Promise.resolve({ result: "offline" });
  const rid = foundry.utils.randomID(12);
  return new Promise((resolve) => {
    const timer = setTimeout(() => { pending.delete(rid); resolve({ result: "offline" }); }, 10000);
    pending.set(rid, (o) => { clearTimeout(timer); resolve(o); });
    game.socket.emit(CHANNEL, { qm: 1, rid, user: game.user.id, action, payload });
  });
}

export function listen() {
  game.socket?.on(CHANNEL, (msg) => {
    if (!msg?.qm) return;
    if (msg.reply) { pending.get(msg.reply)?.(msg.outcome); pending.delete(msg.reply); return; }
    if (!isActiveGM()) return;
    const user = game.users.get(msg.user);
    if (!user) return;
    handle(user, msg.action, msg.payload).then((outcome) => game.socket.emit(CHANNEL, { qm: 1, reply: msg.rid, outcome }));
  });
}

/* ---------------------------------------------------------------- GM side */

/** Read a dropped item from its source (compendium or world items only) and describe it for the rules. */
export async function describeItem(uuid) {
  const u = String(uuid ?? "");
  if (!/^(Compendium\.[^.]+\.[^.]+\.Item\.|Item\.)[A-Za-z0-9]+$/.test(u)) return null;
  const it = await fromUuid(u);
  if (!it || it.parent || it.documentName !== "Item") return null;
  const s = it.system ?? {};
  const per = Math.max(1, Number(s.price?.per) || 1);
  return {
    uuid: u, name: it.name, img: it.img, type: it.type,
    level: Number(it.level ?? s.level?.value ?? 0),
    rarity: it.rarity ?? s.traits?.rarity ?? "common",
    consumable: it.type === "consumable" || it.type === "ammo" || !!s.traits?.value?.includes?.("consumable"),
    unit: credits(s.price), per
  };
}

/** Process one request on the GM's client; requests are applied one at a time. */
export function handle(user, action, payload) {
  const run = queue.then(() => apply(user, action, payload ?? {})).catch((err) => {
    console.error(`${MOD} | quartermaster`, err);
    return { result: "error", message: String(err?.message ?? err) };
  });
  queue = run;
  return run;
}

async function save(m) { await game.settings.set(MOD, "qmMission", m); }

async function apply(user, action, p) {
  const now = Date.now();
  let m = mission();
  const deny = { result: "denied" };
  switch (action) {
    case "open": {
      if (!user.isGM) return deny;
      const all = partyCharacters();
      const members = (p.members?.length ? all.filter((a) => p.members.includes(a.id)) : all);
      if (!members.length) return { result: "refused", reason: "no-members" };
      const leader = members.some((x) => x.id === p.leader) ? p.leader : defaultLeader(members);
      await game.settings.set(MOD, "cellLeader", leader);
      const keep = m.status === "open" ? m : null;
      const next = openMission({ id: keep?.id ?? foundry.utils.randomID(8), name: p.name, codename: p.codename, intel: p.intel,
        level: p.level, pct: p.pct ?? 100, uncommon: p.uncommon, grants: p.grants ?? keep?.grants ?? [], leader, members, now });
      next.grantInfo = keep?.grantInfo ?? {};
      if (keep) Object.assign(next, { lines: keep.lines.filter((l) => next.members.some((x) => x.id === l.actor)), seq: keep.seq, log: keep.log, openedAt: keep.openedAt });
      else next.log.push({ t: now, kind: "opened" });
      const a = allocate(next);
      if (next.lines.some((l) => l.status === "ok" && a.lines[l.id]?.short > 0)) return { result: "refused", reason: "budget-cut" };
      await save(next);
      return { result: "ok" };
    }
    case "grant": case "ungrant": {
      if (!user.isGM || m.status !== "open") return deny;
      const uuid = String(p.uuid ?? "");
      const it = action === "grant" ? await describeItem(uuid) : null;
      if (action === "grant" && !it) return { result: "refused", reason: "item" };
      m = structuredClone(m);
      m.grantInfo ??= {};
      if (it) { m.grants = [...new Set([...m.grants, uuid])]; m.grantInfo[uuid] = it.name; }
      else { m.grants = m.grants.filter((g) => g !== uuid); delete m.grantInfo[uuid]; }
      await save(m);
      return { result: "ok" };
    }
    case "add": {
      if (m.status !== "open") return { result: "refused", reason: "closed" };
      if (!owns(user, p.actor) || !m.members.some((x) => x.id === p.actor)) return deny;
      const item = await describeItem(p.uuid);
      if (!item) return { result: "refused", reason: "item" };
      const qty = Math.max(1, Math.min(99, Math.round(Number(p.qty) || 1)));
      const { mission: n, outcome } = addItem(m, { actor: p.actor, item, qty, by: user.id, autoApprove: canLead(user, m), now });
      if (n !== m) await save(n);
      return { ...outcome, name: item.name };
    }
    case "remove": case "remove-one": case "veto": {
      const l = m.lines?.find((x) => x.id === p.line);
      if (m.status !== "open" || !l) return { result: "missing" };
      if (action === "veto" ? !user.isGM : !owns(user, l.actor)) return deny;
      const { mission: n, outcome } = removeItem(m, l.id, { one: action === "remove-one", kind: action === "veto" ? "veto" : "remove", now });
      await save(n);
      return outcome;
    }
    case "approve": case "decline": {
      if (m.status !== "open" || !canLead(user, m)) return deny;
      const { mission: n, outcome } = (action === "approve" ? approve : decline)(m, p.line, { now });
      if (n !== m) await save(n);
      return outcome;
    }
    case "sign": {
      if (!canLead(user, m)) return deny;
      if (!canSign(m)) return { result: "refused", reason: "unsigned" };
      const archive = game.settings.get(MOD, "qmArchive") ?? [];
      const order = `RQ-${String(archive.length + 1).padStart(4, "0")}`;
      const by = user.isGM ? (game.actors.get(m.leader)?.name ?? "Command") : (game.actors.get(m.leader)?.name ?? user.name);
      const { mission: n } = sign(m, { by, now, order });
      const issued = await deliver(n);
      await save(n);
      await game.settings.set(MOD, "qmArchive", [...archive, summary(n)].slice(-50));
      await postOrder(n, issued);
      return { result: "signed", order };
    }
    case "cancel": {
      if (!user.isGM) return deny;
      if (m.status === "open") {
        const archive = game.settings.get(MOD, "qmArchive") ?? [];
        await game.settings.set(MOD, "qmArchive", [...archive, { ...summary(m), status: "cancelled" }].slice(-50));
      }
      await save(emptyMission());
      return { result: "ok" };
    }
    case "close": {
      if (!user.isGM) return deny;
      await save(emptyMission());
      return { result: "ok" };
    }
  }
  return { result: "unknown" };
}

function summary(m) {
  const a = allocate(m);
  return { id: m.id, order: m.order, name: m.name, codename: m.codename, status: m.status, signedBy: m.signedBy,
    signedAt: m.signedAt, total: a.total, lines: m.lines.map((l) => ({ actor: l.actor, name: l.name, qty: l.qty })) };
}

/** Put each item on its character's sheet. Returns { actorId: count }. */
async function deliver(m) {
  const out = {};
  for (const [actorId, entries] of Object.entries(issue(m))) {
    const actor = game.actors.get(actorId);
    if (!actor) continue;
    const docs = [];
    for (const e of entries) {
      const src = await fromUuid(e.uuid);
      if (!src) continue;
      const data = src.toObject();
      delete data._id;
      data.system ??= {};
      data.system.quantity = e.qty * (e.per ?? 1);
      data.flags = { ...(data.flags ?? {}), [MOD]: { ...(data.flags?.[MOD] ?? {}), requisition: { mission: m.id, order: m.order, name: m.name } } };
      if (src.pack) data._stats = { ...(data._stats ?? {}), compendiumSource: e.uuid };
      docs.push(data);
    }
    if (docs.length) await actor.createEmbeddedDocuments("Item", docs);
    out[actorId] = docs.length;
  }
  return out;
}

const fmt = (n) => Number(n).toLocaleString("en-GB", { maximumFractionDigits: 1 });
const escH = (s) => foundry.utils.escapeHTML(String(s ?? ""));

async function postOrder(m, issued) {
  const a = allocate(m);
  const rows = m.members.map((mem) => {
    const ls = m.lines.filter((l) => l.actor === mem.id && l.status === "ok");
    if (!ls.length) return "";
    return `<section><h4>${escH(mem.name)}</h4><ul>${ls.map((l) => `<li><span>${l.qty > 1 ? `${l.qty}× ` : ""}${escH(l.name)}</span><b>${fmt(fromTenths(Math.round(l.unit * 10) * l.qty))}</b></li>`).join("")}</ul></section>`;
  }).join("");
  const content = `<div class="dsc-qm-order">
    <header><span class="k">DSC Quartermaster · Requisition order</span><strong>${escH(m.order)}</strong></header>
    <h3>${escH(m.name)}${m.codename ? ` <em>${escH(m.codename)}</em>` : ""}</h3>
    ${rows}
    <footer><span>Total ${fmt(a.total)} of ${fmt(a.cell)} credits</span><span class="sig">Authorised · ${escH(m.signedBy)}</span></footer>
  </div>`;
  await ChatMessage.create({ content, speaker: { alias: "DSC Quartermaster" } });
  return issued;
}
