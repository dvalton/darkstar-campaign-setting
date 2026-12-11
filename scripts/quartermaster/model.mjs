/* DSC Quartermaster: the shared requisition for a mission. Pure rules, no Foundry.
 *
 * A mission has members (player characters), each with an equal share of the Retrieval Budget. Players add
 * items for their own character; an item that doesn't fit its owner's share needs the cell leader's
 * authorisation, and the excess is then taken equally from the other members' shares. If the others can't
 * cover it, Command refuses it. Allocation is always recomputed from the list, so removals refund correctly.
 * Money is handled in tenths of a credit (integers) to avoid rounding drift.
 */
import { budget } from "../core/retrieval.mjs";

export const PHYSICAL = new Set(["weapon", "armor", "shield", "equipment", "consumable", "ammo", "backpack", "treasure", "augmentation", "upgrade"]);
const T = (credits) => Math.round(Number(credits || 0) * 10);
export const fromTenths = (t) => Math.round(t) / 10;

export function emptyMission() {
  return { status: "none" };
}

/** A new open mission. members: [{ id, name, img }]. */
export function openMission({ id, name, codename = "", intel = "", level, pct = 100, uncommon = false, grants = [], leader, members, now = 0 }) {
  if (!members?.length) throw new Error("A mission needs at least one character.");
  const lead = members.some((m) => m.id === leader) ? leader : members[0].id;
  return {
    status: "open", id: String(id), name: String(name || "Unnamed operation"), codename: String(codename), intel: String(intel),
    level: Math.min(20, Math.max(1, Math.round(Number(level) || 1))), pct: Math.min(200, Math.max(0, Math.round(Number(pct) || 0))),
    uncommon: !!uncommon, grants: [...new Set(grants.map(String))], leader: lead,
    members: members.map((m) => ({ id: String(m.id), name: String(m.name), img: m.img ? String(m.img) : "" })),
    lines: [], seq: 0, log: [], openedAt: now, signedAt: null, signedBy: null, order: null
  };
}

/** Each member's share in credits. */
export function shareOf(m) {
  return fromTenths(Math.floor(T(budget(m.level, 1).perPc) * m.pct / 100));
}

const cost = (l) => T(l.unit) * l.qty;

/**
 * Who pays for what. Committed lines (approved or within their owner's share) are paid in commit order;
 * pending lines are previewed afterwards without taking money.
 * Returns { share, members: { id: { spent, given, covered, remaining } }, lines: { id: { own, others: {id: amt}, short } }, total }.
 */
export function allocate(m) {
  const share = T(shareOf(m));
  const rem = Object.fromEntries(m.members.map((x) => [x.id, share]));
  const mem = Object.fromEntries(m.members.map((x) => [x.id, { spent: 0, given: 0, covered: 0 }]));
  const lines = {};
  const committed = m.lines.filter((l) => l.status === "ok").sort((a, b) => a.seq - b.seq);
  for (const l of committed) {
    const c = cost(l);
    const own = Math.min(c, rem[l.actor] ?? 0);
    rem[l.actor] -= own;
    const { take, short } = split(c - own, l.actor, rem);
    for (const [id, v] of Object.entries(take)) { rem[id] -= v; mem[id].given += v; }
    mem[l.actor].spent += own;
    mem[l.actor].covered += c - own - short;
    lines[l.id] = { own: fromTenths(own), others: tenthsOut(take), short: fromTenths(short) };
  }
  for (const l of m.lines.filter((x) => x.status === "pending")) {
    const c = cost(l);
    const own = Math.min(c, rem[l.actor] ?? 0);
    const after = { ...rem, [l.actor]: rem[l.actor] - own };
    const { take, short } = split(c - own, l.actor, after);
    lines[l.id] = { own: fromTenths(own), others: tenthsOut(take), short: fromTenths(short), preview: true };
  }
  const members = Object.fromEntries(m.members.map((x) => [x.id, {
    spent: fromTenths(mem[x.id].spent), given: fromTenths(mem[x.id].given), covered: fromTenths(mem[x.id].covered),
    remaining: fromTenths(rem[x.id])
  }]));
  const total = fromTenths(Object.values(mem).reduce((s, v) => s + v.spent + v.given, 0));
  return { share: fromTenths(share), members, lines, total, cell: fromTenths(share * m.members.length) };
}

const tenthsOut = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0).map(([k, v]) => [k, fromTenths(v)]));

/** Take `need` tenths equally from everyone but `owner`; whoever runs out gives what they have. */
export function split(need, owner, rem) {
  const take = {};
  let left = need;
  let pool = Object.keys(rem).filter((id) => id !== owner && rem[id] - (take[id] ?? 0) > 0).sort();
  while (left > 0 && pool.length) {
    // Whole credits where possible (10 tenths), tenths only for what can't be split in credits.
    const step = left >= 10 * pool.length ? 10 : 1;
    const units = Math.floor(left / step);
    const base = Math.floor(units / pool.length);
    const extra = units - base * pool.length;
    pool.forEach((id, i) => {
      const want = (base + (i < extra ? 1 : 0)) * step;
      const got = Math.min(want, rem[id] - (take[id] ?? 0));
      take[id] = (take[id] ?? 0) + got;
      left -= got;
    });
    pool = pool.filter((id) => rem[id] - take[id] > 0);
  }
  return { take, short: left };
}

/** Hard rules for one item (rarity, level, physical). Budget is checked by `place`. */
export function rules(item, m) {
  const out = [];
  if (!PHYSICAL.has(item.type)) out.push({ rule: "type", ok: false });
  const granted = m.grants.includes(item.uuid);
  const rarityOk = granted || item.rarity === "common" || (item.rarity === "uncommon" && m.uncommon);
  out.push({ rule: "rarity", ok: rarityOk, rarity: item.rarity, granted });
  const max = item.consumable ? m.level : m.level - 1;
  out.push({ rule: "level", ok: granted || item.level <= max, level: item.level, max, consumable: !!item.consumable });
  return out;
}

/**
 * Decide what happens to a new item for `actor`: "ok" (fits the share), "pending" (needs the leader; the others
 * can cover the excess), or "refused" (breaks a rule or the cell can't pay: Command refuses).
 */
export function place(m, actor, item, qty = 1) {
  if (m.status !== "open") return { result: "refused", reason: "closed" };
  if (!m.members.some((x) => x.id === actor)) return { result: "refused", reason: "member" };
  const checks = rules(item, m);
  if (checks.some((c) => !c.ok)) return { result: "refused", reason: "rules", checks };
  const a = allocate(m);
  const c = T(item.unit) * qty;
  const own = T(a.members[actor].remaining);
  if (c <= own) return { result: "ok", checks };
  const othersFree = m.members.filter((x) => x.id !== actor).reduce((s, x) => s + T(a.members[x.id].remaining), 0);
  if (c - own > othersFree) return { result: "refused", reason: "budget", checks, excess: fromTenths(c - own - othersFree) };
  return { result: "pending", checks, excess: fromTenths(c - own) };
}

const lineOf = (m, actor, item, qty, status, by, now) => ({
  id: `l${m.seq + 1}`, seq: m.seq + 1, actor, by, uuid: item.uuid, name: item.name, img: item.img ?? "", type: item.type,
  level: item.level, rarity: item.rarity, consumable: !!item.consumable, unit: item.unit, per: item.per ?? 1, qty, status, at: now
});

/** Add an item; returns { mission, outcome }. Consumables already taken by the same character stack when they fit. */
export function addItem(m, { actor, item, qty = 1, by = null, autoApprove = false, now = 0 }) {
  const p = place(m, actor, item, qty);
  if (p.result === "refused") return { mission: m, outcome: p };
  const n = structuredClone(m);
  const status = p.result === "ok" || autoApprove ? "ok" : "pending";
  if (status === "ok" && p.result === "ok" && item.consumable) {
    const same = n.lines.find((l) => l.status === "ok" && l.actor === actor && l.uuid === item.uuid);
    if (same) {
      same.qty += qty;
      if (!allocate(n).lines[same.id].short && !shortAnywhere(n)) {
        n.log.push({ t: now, kind: "add", actor, name: item.name, qty });
        return { mission: n, outcome: { ...p, line: same.id } };
      }
      same.qty -= qty;
    }
  }
  n.lines.push(lineOf(n, actor, item, qty, status, by, now));
  n.seq += 1;
  const line = n.lines.at(-1).id;
  if (shortAnywhere(n)) return { mission: m, outcome: { result: "refused", reason: "budget" } };
  n.log.push({ t: now, kind: status === "ok" ? (p.result === "ok" ? "add" : "override") : "request", actor, name: item.name, qty });
  return { mission: n, outcome: { ...p, result: status === "ok" ? (p.result === "ok" ? "ok" : "approved") : "pending", line } };
}

function shortAnywhere(m) {
  const a = allocate(m);
  return m.lines.some((l) => l.status === "ok" && a.lines[l.id]?.short > 0);
}

/** The leader authorises an over-budget line; if the others can no longer cover it, Command refuses and it is removed. */
export function approve(m, lineId, { now = 0 } = {}) {
  const n = structuredClone(m);
  const l = n.lines.find((x) => x.id === lineId && x.status === "pending");
  if (!l) return { mission: m, outcome: { result: "missing" } };
  l.status = "ok";
  l.seq = n.seq + 1;
  n.seq += 1;
  if (shortAnywhere(n)) {
    n.lines = n.lines.filter((x) => x.id !== lineId);
    n.log.push({ t: now, kind: "command-refused", actor: l.actor, name: l.name, qty: l.qty });
    return { mission: n, outcome: { result: "refused", reason: "budget" } };
  }
  n.log.push({ t: now, kind: "approved", actor: l.actor, name: l.name, qty: l.qty });
  return { mission: n, outcome: { result: "approved" } };
}

export function decline(m, lineId, { now = 0 } = {}) {
  const l = m.lines.find((x) => x.id === lineId && x.status === "pending");
  if (!l) return { mission: m, outcome: { result: "missing" } };
  const n = { ...structuredClone(m), lines: m.lines.filter((x) => x.id !== lineId).map((x) => structuredClone(x)) };
  n.log.push({ t: now, kind: "declined", actor: l.actor, name: l.name, qty: l.qty });
  return { mission: n, outcome: { result: "declined" } };
}

/** Remove a line (or one unit of a stack). Removing only ever frees money, so nothing else breaks. */
export function removeItem(m, lineId, { one = false, kind = "remove", now = 0 } = {}) {
  const n = structuredClone(m);
  const l = n.lines.find((x) => x.id === lineId);
  if (!l) return { mission: m, outcome: { result: "missing" } };
  if (one && l.qty > 1) l.qty -= 1;
  else n.lines = n.lines.filter((x) => x.id !== lineId);
  n.log.push({ t: now, kind, actor: l.actor, name: l.name, qty: one ? 1 : l.qty });
  return { mission: n, outcome: { result: "removed" } };
}

/** Soft limits from the Field Agent Guide, shown as notes (never blocking). */
export function softNotes(m) {
  const ok = m.lines.filter((l) => l.status === "ok");
  const a = allocate(m);
  const notes = [];
  for (const mem of m.members) {
    const perm = ok.filter((l) => l.actor === mem.id && !l.consumable).reduce((s, l) => s + l.qty, 0);
    if (perm > 1) notes.push({ note: "permanent", actor: mem.id, count: perm });
  }
  const top = ok.filter((l) => l.level >= (l.consumable ? m.level : m.level - 1)).reduce((s, l) => s + l.qty, 0);
  if (top > 2) notes.push({ note: "top-level", count: top });
  const cons = ok.filter((l) => l.consumable).reduce((s, l) => s + cost(l), 0);
  if (cons > T(a.cell) / 2) notes.push({ note: "consumables", amount: fromTenths(cons) });
  return notes;
}

export const canSign = (m) => m.status === "open" && m.lines.length > 0 && !m.lines.some((l) => l.status === "pending");

export function sign(m, { by, now = 0, order }) {
  if (!canSign(m)) return { mission: m, outcome: { result: "refused" } };
  const n = structuredClone(m);
  Object.assign(n, { status: "signed", signedAt: now, signedBy: by, order });
  n.log.push({ t: now, kind: "signed", by });
  return { mission: n, outcome: { result: "signed" } };
}

/** What each character receives: { actorId: [{ uuid, qty, name }] } (qty in batches; multiply by `per` for units). */
export function issue(m) {
  const out = {};
  for (const l of m.lines.filter((x) => x.status === "ok")) (out[l.actor] ??= []).push({ uuid: l.uuid, qty: l.qty, per: l.per ?? 1, name: l.name, line: l.id });
  return out;
}
