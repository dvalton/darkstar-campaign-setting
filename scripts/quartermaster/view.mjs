/* DSC Quartermaster: pure HTML builders. Same terminal of 2526 as the Contact Index, warmer light: supply. */
import { allocate, softNotes, canSign, shareOf } from "./model.mjs";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
export const fmt = (n) => Number(n || 0).toLocaleString("en-GB", { maximumFractionDigits: 1 });

const ICONS = {
  crate: '<path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5Z"/><path d="M4 8.5 12 13l8-4.5M12 13v7"/>',
  sign: '<path d="M4 19c3-1 4-5 6-5s1 4 3 4 3-3 4-3 2 2 3 2"/><path d="m14 4 4 4-7 7H7v-4Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  minus: '<path d="M6 12h12"/>',
  intel: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.6v.4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
  drop: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/>',
  warn: '<path d="M12 4 21 19H3Z"/><path d="M12 10v4M12 16.6v.4"/>'
};
export const icon = (n) => `<svg class="qm-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] ?? ""}</svg>`;

const RULE_TEXT = {
  type: () => "not a physical item",
  rarity: (c) => `${c.rarity} (needs mission access)`,
  level: (c) => `item level ${c.level}, max ${c.max} for ${c.consumable ? "consumables" : "permanent items"}`
};
export function refusalText(o) {
  if (!o) return "";
  if (o.reason === "rules") return `Refused: ${o.checks.filter((c) => !c.ok).map((c) => RULE_TEXT[c.rule](c)).join("; ")}.`;
  if (o.reason === "budget") return "Refused by Command: the cell's budget can't cover it.";
  if (o.reason === "budget-cut") return "That budget would no longer cover the items already approved.";
  if (o.reason === "closed") return "No mission is open.";
  if (o.reason === "item") return "Drop an item from a compendium or the Items directory.";
  if (o.result === "offline") return "The quartermaster is offline: a GM must be connected.";
  if (o.result === "denied") return "You can't do that.";
  return "Refused.";
}

const NOTE_TEXT = {
  permanent: (n, name) => `${name(n.actor)} takes ${n.count} permanent items (guide: 1 per character).`,
  "top-level": (n) => `${n.count} items of the highest allowed level (guide: 2 per mission).`,
  consumables: (n) => `Consumables total ${fmt(n.amount)} credits (guide: at most half the budget).`
};
const LOG_TEXT = {
  opened: () => "Mission authorised by Command.",
  add: (e, name) => `${name(e.actor)} drew ${e.qty > 1 ? `${e.qty}× ` : ""}${e.name}.`,
  override: (e, name) => `${name(e.actor)} drew ${e.name} over budget (leader).`,
  request: (e, name) => `${name(e.actor)} requests ${e.name} over budget.`,
  approved: (e, name) => `Leader authorised ${e.name} for ${name(e.actor)}.`,
  declined: (e, name) => `Leader declined ${e.name} for ${name(e.actor)}.`,
  "command-refused": (e) => `Command refused ${e.name}: no budget left in the cell.`,
  remove: (e, name) => `${name(e.actor)} returned ${e.qty > 1 ? `${e.qty}× ` : ""}${e.name}.`,
  veto: (e, name) => `Command struck ${e.name} from ${name(e.actor)}'s list.`,
  signed: (e) => `Signed by ${e.by}.`
};

function meter(a, share) {
  const pct = (v) => (share > 0 ? Math.max(0, Math.min(100, (v / share) * 100)) : 0);
  return `<div class="qm-meter" role="img" aria-label="${fmt(a.remaining)} of ${fmt(share)} credits left">
    <i class="own" style="width:${pct(a.spent)}%"></i><i class="given" style="width:${pct(a.given)}%"></i></div>`;
}

function line(l, al, ctx) {
  const mine = ctx.mine.includes(l.actor);
  const pend = l.status === "pending";
  const cost = l.unit * l.qty;
  const others = Object.values(al?.others ?? {}).reduce((s, v) => s + v, 0);
  const ctl = `${mine && l.qty > 1 ? `<button type="button" class="qm-ib" data-action="remove-one" data-line="${esc(l.id)}" title="Return one">${icon("minus")}</button>` : ""}
    ${mine ? `<button type="button" class="qm-ib" data-action="remove" data-line="${esc(l.id)}" title="Return">${icon("x")}</button>`
      : ctx.gm ? `<button type="button" class="qm-ib qm-veto" data-action="veto" data-line="${esc(l.id)}" title="Strike (Command)">${icon("x")}</button>` : ""}`;
  return `<li class="qm-line ${pend ? "is-pending" : ""}" data-line="${esc(l.id)}">
    <img src="${esc(l.img || "icons/svg/item-bag.svg")}" alt="">
    <span class="qm-ln"><span class="qm-name">${l.qty > 1 ? `<b>${l.qty}×</b> ` : ""}${esc(l.name)}</span>
      <span class="qm-sub">L${esc(l.level)} · ${esc(l.consumable ? "consumable" : "permanent")}${l.rarity !== "common" ? ` · ${esc(l.rarity)}` : ""}
</span>
      ${pend ? `<em class="qm-await">Awaiting authorisation · ${fmt(cost - (al?.own ?? 0))} from the cell</em>` : others > 0 ? `<em class="qm-cover">${fmt(others)} covered by the cell</em>` : ""}</span>
    <span class="qm-price">${fmt(cost)}</span>
    <span class="qm-ctl">${ctl}</span>
  </li>`;
}

function member(mem, m, a, ctx) {
  const mine = ctx.mine.includes(mem.id);
  const st = a.members[mem.id];
  const ls = m.lines.filter((l) => l.actor === mem.id);
  return `<article class="qm-mem ${mine ? "is-mine" : ""}" data-member="${esc(mem.id)}">
    <header class="qm-mh">
      <img class="qm-face" src="${esc(mem.img || "icons/svg/mystery-man.svg")}" alt="">
      <span class="qm-who"><strong>${esc(mem.name)}</strong>${mem.id === m.leader ? `<span class="qm-lead">Leader</span>` : ""}${mine ? `<span class="qm-you">You</span>` : ""}</span>
      <span class="qm-left"><b>${fmt(st.remaining)}</b><small>of ${fmt(a.share)}</small></span>
    </header>
    ${meter(st, a.share)}
    ${st.given > 0 || st.covered > 0 ? `<p class="qm-flow">${st.given > 0 ? `<span class="given">${fmt(st.given)} to the cell</span>` : ""}${st.covered > 0 ? `<span class="cov">${fmt(st.covered)} from the cell</span>` : ""}</p>` : ""}
    <ul class="qm-lines">${ls.map((l) => line(l, a.lines[l.id], ctx)).join("") || `<li class="qm-empty">${mine ? "Nothing drawn yet." : "Nothing drawn."}</li>`}</ul>
    ${mine && m.status === "open" ? `<div class="qm-drop">${icon("drop")}<span>Drop items here</span></div>` : ""}
  </article>`;
}

function intel(m, ctx) {
  const grants = (m.grants ?? []).map((u) => `<span class="qm-chip qm-grant">${esc(m.grantInfo?.[u] ?? "Granted item")}${ctx.gm ? `<button type="button" class="qm-ib" data-action="ungrant" data-uuid="${esc(u)}" title="Remove grant">${icon("x")}</button>` : ""}</span>`).join("");
  return `<section class="qm-intel">
    <header><span class="qm-k">${icon("intel")} DSC Intelligence</span>
      <span class="qm-chips"><span class="qm-chip">Party level ${esc(m.level)}</span><span class="qm-chip">Budget ${esc(m.pct)}%</span>${m.uncommon ? `<span class="qm-chip">Uncommon access</span>` : ""}</span></header>
    ${m.intel ? `<div class="qm-brief">${esc(m.intel)}</div>` : `<div class="qm-brief qm-dim">No briefing attached.</div>`}
    ${grants || ctx.gm ? `<div class="qm-grants"><span class="qm-k">Cleared by Command</span>${grants}${ctx.gm ? `<span class="qm-grant-drop" data-grant-drop>${icon("drop")} Drop to clear an item past rarity and level</span>` : ""}</div>` : ""}
  </section>`;
}

function side(m, a, ctx) {
  const name = (id) => m.members.find((x) => x.id === id)?.name ?? "?";
  const reqs = m.lines.filter((l) => l.status === "pending");
  const reqHtml = reqs.map((l) => {
    const al = a.lines[l.id];
    const from = Object.entries(al?.others ?? {}).map(([id, v]) => `${esc(name(id))} ${fmt(v)}`).join(", ");
    return `<li class="qm-req"><div><strong>${esc(name(l.actor))}</strong> · ${l.qty > 1 ? `${l.qty}× ` : ""}${esc(l.name)} <span class="qm-dim">(${fmt(l.unit * l.qty)})</span></div>
      <div class="qm-sub">Over by ${fmt(l.unit * l.qty - (al?.own ?? 0))}: ${from || "no one left to cover it"}</div>
      ${ctx.lead ? `<div class="qm-reqbtns"><button type="button" class="qm-btn is-go" data-action="approve" data-line="${esc(l.id)}">${icon("check")}Authorise</button><button type="button" class="qm-btn" data-action="decline" data-line="${esc(l.id)}">${icon("x")}Decline</button></div>` : ""}</li>`;
  }).join("");
  const notes = softNotes(m).map((n) => `<li>${icon("warn")}${esc(NOTE_TEXT[n.note](n, name))}</li>`).join("");
  const leader = name(m.leader);
  const ready = canSign(m);
  const signBlock = `<section class="qm-sign">
    <span class="qm-k">Requisition authority</span>
    <div class="qm-sigline"><span>${esc(leader)}</span><i></i></div>
    ${ctx.lead ? `<button type="button" class="qm-btn qm-signbtn ${ready ? "is-go" : ""}" data-action="sign" ${ready ? "" : "disabled"}>${icon("sign")}Sign the authorisation</button>
      ${!ready ? `<p class="qm-sub">${reqs.length ? `${reqs.length} request${reqs.length > 1 ? "s" : ""} to resolve first.` : "Nothing drawn yet."}</p>` : `<p class="qm-sub">Items go to each character's sheet.</p>`}`
      : `<p class="qm-sub">Awaiting ${esc(leader)}'s signature.</p>`}
  </section>`;
  const log = [...m.log].reverse().slice(0, 8).map((e) => `<li>${esc((LOG_TEXT[e.kind] ?? (() => e.kind))(e, name))}</li>`).join("");
  return `<aside class="qm-side">
    <section class="qm-box ${reqs.length ? "has-reqs" : ""}"><span class="qm-k">Budget overrides</span>${reqHtml ? `<ul class="qm-reqs">${reqHtml}</ul>` : `<p class="qm-sub">None pending.</p>`}</section>
    ${notes ? `<section class="qm-box"><span class="qm-k">Field Agent Guide limits</span><ul class="qm-notes">${notes}</ul></section>` : ""}
    ${signBlock}
    <section class="qm-box qm-log"><span class="qm-k">Ledger</span><ul>${log}</ul></section>
  </aside>`;
}

function top(m, a, ctx) {
  const free = a.cell - a.total;
  return `<header class="qm-top">
    <div class="qm-brand"><span class="qm-mark">${icon("crate")}</span><div><p class="qm-k">DSC Quartermaster${m.codename ? ` · ${esc(m.codename)}` : ""}</p><h1>${esc(m.name)}</h1></div></div>
    <div class="qm-totals"><span><small>Cell budget</small><b>${fmt(a.cell)}</b></span><span><small>Drawn</small><b>${fmt(a.total)}</b></span><span class="free"><small>Free</small><b>${fmt(free)}</b></span></div>
    ${ctx.gm ? `<div class="qm-gm"><button type="button" class="qm-btn" data-action="edit">${icon("edit")}Mission</button><button type="button" class="qm-btn is-warn" data-action="cancel">${icon("x")}Cancel</button></div>` : ""}
  </header>`;
}

export function idle(ctx) {
  return `<div class="qm qm-idle">
    <div class="qm-void">
      <span class="qm-mark qm-mark-lg">${icon("lock")}</span>
      <p class="qm-k">DSC Quartermaster</p>
      <h1>No authorised mission</h1>
      <p class="qm-sub">Nothing is on order for the cell. Requisitions open when Command authorises a mission.</p>
      ${ctx.gm ? `<button type="button" class="qm-btn is-go" data-action="edit">${icon("crate")}Authorise a mission</button>` : ""}
      ${ctx.offline ? `<p class="qm-warnline">${icon("warn")}No GM connected: the quartermaster is offline.</p>` : ""}
    </div>
  </div>`;
}

export function board(m, ctx) {
  const a = allocate(m);
  return `<div class="qm">
    ${top(m, a, ctx)}
    ${ctx.offline ? `<p class="qm-warnline">${icon("warn")}No GM connected: requests wait until a GM is online.</p>` : ""}
    <div class="qm-body">
      <div class="qm-main">
        ${intel(m, ctx)}
        <div class="qm-cells">${m.members.map((mem) => member(mem, m, a, ctx)).join("")}</div>
      </div>
      ${side(m, a, ctx)}
    </div>
  </div>`;
}

export function signed(m, ctx) {
  const a = allocate(m);
  const rows = m.members.map((mem) => {
    const ls = m.lines.filter((l) => l.actor === mem.id);
    return `<section class="qm-osec"><h3>${esc(mem.name)}</h3>${ls.length ? `<ul>${ls.map((l) => `<li><span>${l.qty > 1 ? `${l.qty}× ` : ""}${esc(l.name)}</span><b>${fmt(l.unit * l.qty)}</b></li>`).join("")}</ul>` : `<p class="qm-sub">Nothing drawn.</p>`}</section>`;
  }).join("");
  return `<div class="qm qm-signed">
    <div class="qm-order">
      <header><p class="qm-k">DSC Quartermaster · Requisition order</p><strong>${esc(m.order)}</strong></header>
      <h1>${esc(m.name)}${m.codename ? ` <em>${esc(m.codename)}</em>` : ""}</h1>
      <div class="qm-ogrid">${rows}</div>
      <footer><span>Total ${fmt(a.total)} of ${fmt(a.cell)} credits · unspent credits expire with the mission</span>
        <span class="qm-stamp">Authorised<small>${esc(m.signedBy)}</small></span></footer>
      ${ctx.gm ? `<button type="button" class="qm-btn" data-action="close">${icon("check")}Close the mission</button>` : ""}
    </div>
  </div>`;
}

/** GM form to authorise or update a mission. */
export function form(m, ctx) {
  const open = m.status === "open";
  const chosen = new Set(open ? m.members.map((x) => x.id) : ctx.characters.map((c) => c.id));
  return `<form class="qm qm-form" autocomplete="off">
    <header class="qm-top"><div class="qm-brand"><span class="qm-mark">${icon("crate")}</span><div><p class="qm-k">Command</p><h1>${open ? "Update mission" : "Authorise a mission"}</h1></div></div></header>
    <div class="qm-fgrid">
      <label class="qm-f"><span>Mission name</span><input name="name" type="text" required value="${esc(open ? m.name : "")}" placeholder="Operation name"></label>
      <label class="qm-f"><span>Codename</span><input name="codename" type="text" value="${esc(open ? m.codename : "")}" placeholder="Optional"></label>
      <label class="qm-f qm-wide"><span>DSC Intelligence (shown to the players)</span><textarea name="intel" rows="5" placeholder="What the cell should know before choosing gear: environment, opposition, extraction…">${esc(open ? m.intel : "")}</textarea></label>
      <label class="qm-f"><span>Party level</span><input name="level" type="number" min="1" max="20" value="${esc(open ? m.level : ctx.level)}"></label>
      <label class="qm-f"><span>Budget (%)</span><input name="pct" type="number" min="0" max="200" step="5" value="${esc(open ? m.pct : 100)}"></label>
      <label class="qm-f qm-check"><input name="uncommon" type="checkbox" ${open && m.uncommon ? "checked" : ""}><span>Mission grants uncommon gear</span></label>
      <label class="qm-f"><span>Cell leader (authorises overruns and signs)</span><select name="leader">${ctx.characters.map((c) => `<option value="${esc(c.id)}" ${c.id === (open ? m.leader : ctx.leader) ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <fieldset class="qm-f qm-wide"><legend>Characters</legend>${ctx.characters.map((c) => `<label class="qm-check"><input type="checkbox" name="members" value="${esc(c.id)}" ${chosen.has(c.id) ? "checked" : ""}><span>${esc(c.name)}</span></label>`).join("") || `<p class="qm-sub">No player characters in this world.</p>`}</fieldset>
    </div>
    <p class="qm-sub">Each character's share: ${fmt(ctx.preview)} credits at the current level and budget.</p>
    <footer class="qm-ffoot">${open || ctx.editing ? `<button type="button" class="qm-btn" data-action="back">Back</button>` : ""}<button type="submit" class="qm-btn is-go">${icon("check")}${open ? "Update mission" : "Authorise mission"}</button></footer>
  </form>`;
}

export { shareOf };
