/**
 * DSC Contact Index: HTML builders. Pure functions of their arguments (no Foundry), so the same markup
 * renders in Foundry and in the visual test harness.
 */
import { presetIndex } from "../core/places.mjs";
import { TIERS, ATTITUDES, FACTIONS, FIELD_TIER, SECTIONS, NET_STATES, STATUSES, SORTS, fmtLag } from "./model.mjs";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const para = (s) => esc(s).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");

const ICONS = {
  sort: '<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
  net: '<circle cx="12" cy="12" r="2.2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.4 10.4 0 0 0 0 14.8M19.4 4.6a10.4 10.4 0 0 1 0 14.8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.6A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.6M6.6 6.6A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 4.4-1.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.8 4-5.5 7-5.5s5.8 1.7 7 5.5"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14"/>',
  seed: '<path d="M4 7h16M4 12h10M4 17h7M17 14v6M14 17h6"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="1.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'
};
export const icon = (n) => `<svg class="dci-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] ?? ""}</svg>`;

const tierKey = (n) => (n >= 1 ? TIERS[n - 1] : "unknown");

export function meter(tier, label) {
  const segs = [1, 2, 3, 4].map((i) => `<i class="${i <= tier ? "on" : ""}"></i>`).join("");
  return `<span class="dci-meter" role="img" aria-label="${esc(label)}">${segs}</span>`;
}

function redaction(size, t) {
  const bars = { s: 1, m: 2, l: 3 }[size] ?? 1;
  return `<div class="dci-redact dci-redact-${size}" role="img" aria-label="${esc(t("Redacted"))}">
    ${Array.from({ length: bars }, (_, i) => `<span style="--w:${[88, 96, 64][i]}%"></span>`).join("")}
    <em>${icon("lock")}${esc(t("Redacted"))}</em></div>`;
}

const statusOf = (p) => p.fields.status?.value ?? "active";
const statusBadge = (p, t, cls = "") => {
  const st = statusOf(p);
  return st === "active" ? "" : `<span class="dci-status-badge ${cls}" data-status="${esc(st)}">${esc(t(`Status.${st}`))}</span>`;
};
const portrait = (p, cls = "") => {
  const att = p.fields.attitude?.value ?? "unknown";
  const img = p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" draggable="false">` : `<span class="dci-noimg">${icon("user")}</span>`;
  return `<span class="dci-ph ${cls} ${p.tier === 1 ? "is-archival" : ""}" data-att="${esc(att)}" data-status="${esc(statusOf(p))}">${img}<span class="dci-ring"></span></span>`;
};

/** The portrait alone (attitude ring and status), for faces in other windows. */
export const portraitHtml = (p) => portrait(p, "dci-ph-face");

/* ------------------------------------------------------------------ cards */

/** A contact card. `embed`: the same card inside another module's window (it opens the Contact Index on click). */
export function card(p, { t, selected, isNew, embed = false }) {
  const fac = p.fields.faction?.value;
  return `<div role="button" tabindex="0" class="dci-card ${selected ? "is-selected" : ""}${embed ? " is-embed" : ""}" data-action="${embed ? "open-contact" : "select"}" data-id="${esc(p.id)}"
      data-tier="${p.tier}" data-status="${esc(statusOf(p))}"${embed ? ` title="${esc(t("OpenInIndex"))}"` : ` aria-pressed="${selected ? "true" : "false"}"`}>
    ${portrait(p)}
    <span class="dci-card-text">
      <span class="dci-name">${esc(p.name)}</span>
      ${p.callsign && !p.name.includes(p.callsign) ? `<span class="dci-callsign">“${esc(p.callsign)}”</span>` : ""}
      <span class="dci-role">${esc(p.fields.role?.value ?? "")}</span>
      <span class="dci-card-foot">
        ${statusBadge(p, t, "dci-status-card")}
        ${fac ? `<span class="dci-chip" data-fac="${esc(fac)}">${esc(t(`Fac.${fac}`))}</span>` : ""}
        ${p.onNet ? `<span class="dci-chip dci-chip-net" title="${esc(t("OnNet"))}">${icon("net")}</span>` : ""}
        ${p.gmHidden ? `<span class="dci-chip dci-chip-hidden" title="${esc(t("Gm.hidden"))}">${icon("eyeoff")}</span>` : ""}
      </span>
    </span>
    ${meter(p.tier, t(`Tier.${tierKey(p.tier)}`))}
    ${isNew ? `<span class="dci-new" title="${esc(t("New"))}"></span>` : ""}
  </div>`;
}

/* ------------------------------------------------------------------ dossier */

function dataRow(label, value, extra = "") {
  return `<div class="dci-row ${extra}"><dt>${esc(label)}</dt><dd>${value}</dd></div>`;
}

function gmEye(field, c, t) {
  if (!c) return "";
  const from = t(`Tier.${tierKey(FIELD_TIER[field])}`);
  const open = FIELD_TIER[field] <= c.tier || c.reveal?.[field];
  return `<button type="button" class="dci-eye ${open ? "is-open" : ""}" data-action="reveal-field" data-field="${field}"
    title="${esc(open && FIELD_TIER[field] <= c.tier ? t("Gm.seenFrom", { tier: from }) : t("Gm.revealEarly"))}"
    ${FIELD_TIER[field] <= c.tier ? "disabled" : ""}>${icon(open ? "eye" : "eyeoff")}<span>${esc(from)}</span></button>`;
}

function section(key, f, t, gm) {
  const title = t(`Sec.${key}`);
  const body = f?.redacted ? redaction(f.redacted, t) : f?.value ? `<div class="dci-text">${para(f.value)}</div>` : `<p class="dci-muted">—</p>`;
  return `<section class="dci-sec" data-sec="${key}">
    <header><h3>${esc(title)}</h3>${gmEye(key, gm, t)}</header>${body}</section>`;
}

export function dossier(p, ctx) {
  const { t, gm, notes = {}, lag, party, extras, mapTo } = ctx;
  if (!p) return `<div class="dci-dossier dci-empty"><div class="dci-empty-mark">${icon("search")}</div><p>${esc(t("SelectHint"))}</p></div>`;
  const f = p.fields;
  const att = f.attitude?.value;
  const fac = f.faction?.value;
  const place = f.place;
  const tierName = t(`Tier.${tierKey(p.tier)}`);
  const loc = place?.redacted ? `<span class="dci-mini-redact">${esc(t("Redacted"))}</span>`
    : place?.value?.label ? esc(place.value.label) + (mapTo ? ` <button type="button" class="dci-maplink" data-action="view-map" data-to="${esc(mapTo)}">${icon("pin")}${esc(t("ViewOnMap"))}</button>` : "")
      : `<span class="dci-muted">${esc(t("LocUnknown"))}</span>`;
  const lagTxt = place?.redacted ? `<span class="dci-mini-redact">${esc(t("Redacted"))}</span>`
    : lag ? `<strong>${esc(fmtLag(lag.oneWay))}</strong> <span class="dci-muted">${esc(t("LagOne"))}</span> · ${esc(fmtLag(lag.roundTrip))} <span class="dci-muted">${esc(t("LagRound"))}</span>`
      : `<span class="dci-muted">${esc(t("LagNone"))}</span>`;
  const attTxt = f.attitude?.redacted ? `<span class="dci-mini-redact">${esc(t("Redacted"))}</span>`
    : `<span class="dci-att" data-att="${esc(att)}"><i></i>${esc(t(`Att.${att}`))}</span>`;

  const gmTier = gm ? `<span class="dci-tierpick" role="group" aria-label="${esc(t("Gm.tier"))}"><button type="button" data-action="set-tier" data-tier="0" class="dci-tier0 ${gm.tier === 0 ? "on" : ""}" title="${esc(t("Tier.unknownHint"))}">${icon("eyeoff")}</button>${[1, 2, 3, 4].map((n) =>
    `<button type="button" data-action="set-tier" data-tier="${n}" class="${n <= gm.tier ? "on" : ""}" title="${esc(t(`Tier.${tierKey(n)}`))}"></button>`).join("")}</span>` : meter(p.tier, tierName);
  const gmAtt = gm ? `<select data-quick="attitude" aria-label="${esc(t("Gm.attitude"))}">${ATTITUDES.map((a) =>
    `<option value="${a}" ${a === gm.attitude ? "selected" : ""}>${esc(t(`Att.${a}`))}</option>`).join("")}</select>${gmEye("attitude", gm, t)}` : attTxt;

  const st = statusOf(p);
  const stHtml = gm ? `<select data-quick="status" aria-label="${esc(t("Gm.status"))}">${STATUSES.map((x) =>
    `<option value="${x}" ${x === gm.status ? "selected" : ""}>${esc(t(`Status.${x}`))}</option>`).join("")}</select>`
    : `<span class="dci-status-text" data-status="${esc(st)}"><i></i>${esc(t(`Status.${st}`))}</span>`;
  const uses = f.uses;
  const usesHtml = uses?.redacted ? redaction(uses.redacted, t) : uses?.value ? `<div class="dci-uses">
      <div class="dci-chips">${(uses.value.abilities ?? []).map((a) => `<span class="dci-chip dci-chip-use">${esc(a)}</span>`).join("")}</div>
      <div class="dci-dcs">${uses.value.will ? `<span><b>${uses.value.will}</b>${esc(t("WillDC"))}</span>` : ""}
        ${uses.value.perception ? `<span><b>${uses.value.perception}</b>${esc(t("PerceptionDC"))}</span>` : ""}</div></div>` : `<p class="dci-muted">—</p>`;

  const secrets = p.secrets.length ? `<ol class="dci-secrets">${p.secrets.map((s) => {
    const g = gm?.secrets.find((x) => x.id === s.id);
    const ctl = g ? `<label class="dci-switch" title="${esc(t("Gm.revealEarly"))}"><input type="checkbox" data-action="reveal-secret" data-sid="${esc(s.id)}" ${g.reveal || gm.tier >= 4 ? "checked" : ""} ${gm.tier >= 4 ? "disabled" : ""}><span></span></label>` : "";
    return `<li>${s.redacted ? redaction(s.redacted, t) : `<div class="dci-text">${para(s.text)}</div>`}${ctl}</li>`;
  }).join("")}</ol>` : `<p class="dci-muted">—</p>`;

  const log = p.log?.length ? `<ol class="dci-log">${[...p.log].reverse().map((e) =>
    `<li><time>${esc(e.t)}</time><span>${esc(e.text)}</span></li>`).join("")}</ol>` : "";

  const notesHtml = gm ? "" : `<section class="dci-sec dci-notes"><header><h3>${esc(t("Sec.notesPrivate"))}</h3><span class="dci-hint">${esc(t("NotesHint"))}</span></header>
      <textarea data-notes="private" rows="3" placeholder="${esc(t("NoNotes"))}">${esc(notes.private ?? "")}</textarea></section>
    <section class="dci-sec dci-notes"><header><h3>${esc(t("Sec.notesGroup"))}</h3><span class="dci-hint">${esc(t("GroupHint"))}</span></header>
      <textarea data-notes="group" rows="3" placeholder="${esc(t("NoNotes"))}">${esc(notes.group ?? "")}</textarea></section>`;

  const gmBar = gm ? `<div class="dci-gmbar">
      <button type="button" data-action="toggle-net" class="dci-btn ${gm.onNet ? "is-on" : ""}">${icon("net")}${esc(t(gm.onNet ? "OnNet" : "OffNet"))}</button>
      <span class="dci-spacer"></span>
      ${gm.actor ? `<button type="button" data-action="open-actor" class="dci-btn">${icon("edit")}${esc(t("Gm.sheet"))}</button>` : ""}
      <button type="button" data-action="edit" class="dci-btn">${icon("edit")}${esc(t("Gm.edit"))}</button></div>` : "";

  return `<article class="dci-dossier" data-att="${esc(att ?? "unknown")}" data-id="${esc(p.id)}">
    ${gmBar}
    <header class="dci-dh">
      ${portrait(p, "dci-ph-lg")}
      <div class="dci-dh-text">
        <p class="dci-kicker">${esc(t("Title"))} · ${esc(p.id.toUpperCase())}</p>
        <h2>${esc(p.name)}</h2>${statusBadge(p, t, "dci-status-dh")}
        ${p.callsign && !p.name.includes(p.callsign) ? `<p class="dci-callsign">“${esc(p.callsign)}”</p>` : ""}
        <p class="dci-role">${esc(f.role?.value ?? "")}</p>
        <div class="dci-chips">${fac ? `<span class="dci-chip" data-fac="${esc(fac)}">${esc(t(`Fac.${fac}`))}</span>` : ""}
          ${p.onNet ? `<span class="dci-chip dci-chip-net">${icon("net")}${esc(t("OnNet"))}</span>` : ""}
          ${extras ? `<span class="dci-chip dci-chip-more">${icon("user")}${esc(t("KnowsMore", { name: extras }))}</span>` : ""}</div>
      </div>
    </header>
    <dl class="dci-data">
      ${dataRow(t("Lab.sts"), stHtml)}
      ${dataRow(t("Lab.clr"), `${gmTier}<span class="dci-tiername">${esc(gm ? t(`Tier.${tierKey(gm.tier)}`) : tierName)}</span>`)}
      ${dataRow(t("Lab.att"), gmAtt)}
      ${dataRow(t("Lab.loc"), loc + (gm ? gmEye("place", gm, t) : ""))}
      ${dataRow(t("Lab.lag"), lagTxt + (party ? ` <span class="dci-muted dci-from">· ${esc(t("PartyAt"))} ${esc(party)}</span>` : ""))}
    </dl>
    ${SECTIONS.map((k) => section(k, f[k], t, gm)).join("")}
    <section class="dci-sec" data-sec="uses"><header><h3>${esc(t("Sec.uses"))}</h3>${gmEye("uses", gm, t)}</header>${usesHtml}</section>
    <section class="dci-sec" data-sec="secrets"><header><h3>${esc(t("Sec.secrets"))}</h3></header>${secrets}</section>
    ${log ? `<section class="dci-sec" data-sec="log"><header><h3>${esc(t("Sec.log"))}</h3></header>${log}</section>` : ""}
    ${gm?.gmNotes ? `<section class="dci-sec dci-gmnotes"><header><h3>${esc(t("Gm.gmNotes"))}</h3></header><div class="dci-text">${para(gm.gmNotes)}</div></section>` : ""}
    ${notesHtml}
  </article>`;
}

/* ------------------------------------------------------------------ GM editor */

export function editor(c, { t, places, characters }) {
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(label)}</option>`;
  const txt = (name, label, value) => `<label class="dci-field"><span>${esc(label)}</span><input type="text" name="${name}" value="${esc(value ?? "")}"></label>`;
  const area = (name, label, value, rows = 3, extra = "") => `<label class="dci-field dci-field-wide"><span>${esc(label)}${extra}</span><textarea name="${name}" rows="${rows}">${esc(value ?? "")}</textarea></label>`;
  const bodies = ["", "mercury", "venus", "earth", "mars", "helios", "ceres", "jupiter", "saturn", "uranus", "neptune"];
  const known = presetIndex(places, c.place);
  const placeKnown = known >= 0 ? places[known] : null;
  return `<form class="dci-editor" data-id="${esc(c.id)}" autocomplete="off">
    <div class="dci-gmbar"><strong>${esc(t("Gm.edit"))}</strong><span class="dci-spacer"></span>
      <button type="button" data-action="cancel-edit" class="dci-btn">${icon("x")}${esc(t("Gm.cancel"))}</button>
      <button type="submit" class="dci-btn is-on">${icon("check")}${esc(t("Gm.save"))}</button></div>
    <div class="dci-grid2">
      ${txt("name", t("Gm.name"), c.name)}${txt("callsign", t("Gm.callsign"), c.callsign)}
      ${txt("role", t("Gm.role"), c.role)}
      <label class="dci-field"><span>${esc(t("Gm.portrait"))}</span><span class="dci-inline"><input type="text" name="img" value="${esc(c.img)}"><button type="button" class="dci-btn" data-action="pick-img">…</button></span></label>
      <label class="dci-field"><span>${esc(t("Gm.status"))}</span><select name="status">${STATUSES.map((x) => opt(x, t(`Status.${x}`), c.status)).join("")}</select></label>
      <label class="dci-field"><span>${esc(t("Gm.faction"))}</span><select name="faction">${FACTIONS.map((x) => opt(x, t(`Fac.${x}`), c.faction)).join("")}</select></label>
      <label class="dci-field"><span>${esc(t("Gm.place"))}</span><select name="placePreset"><option value="">—</option>${places.map(([label], i) => opt(String(i), label, placeKnown ? String(places.indexOf(placeKnown)) : "")).join("")}<option value="custom" ${c.place.label && !placeKnown ? "selected" : ""}>${esc(t("Gm.placeLabel"))}…</option></select></label>
      ${txt("placeLabel", t("Gm.placeLabel"), c.place.label)}<input type="hidden" name="placeSite" value="${esc(c.place.site ?? "")}">
      <label class="dci-field"><span>${esc(t("Gm.body"))}</span><select name="placeBody">${bodies.map((b) => opt(b, b ? b[0].toUpperCase() + b.slice(1) : t("Gm.unknownBody"), c.place.body ?? "")).join("")}</select></label>
    </div>
    ${SECTIONS.map((k) => area(`sections.${k}`, t(`Sec.${k}`), c.sections[k], k === "profile" ? 4 : 3,
      ` <em class="dci-from">${esc(t("Gm.seenFrom", { tier: t(`Tier.${tierKey(FIELD_TIER[k])}`) }))}</em>`)).join("")}
    <div class="dci-grid2">
      ${txt("uses.abilities", t("Gm.abilities"), c.uses.abilities.join(", "))}
      <span class="dci-inline">${txt("uses.will", t("Gm.will"), c.uses.will ?? "")}${txt("uses.perception", t("Gm.perception"), c.uses.perception ?? "")}</span>
    </div>
    <fieldset class="dci-fs"><legend>${esc(t("Sec.secrets"))}</legend>
      ${c.secrets.map((s, i) => `<div class="dci-repeat"><textarea name="secrets.${i}.text" rows="2">${esc(s.text)}</textarea>
        <input type="hidden" name="secrets.${i}.id" value="${esc(s.id)}">
        <label class="dci-switch" title="${esc(t("Gm.revealEarly"))}"><input type="checkbox" name="secrets.${i}.reveal" ${s.reveal ? "checked" : ""}><span></span></label>
        <button type="button" class="dci-iconbtn" data-action="remove-row" title="${esc(t("Gm.delete"))}">${icon("trash")}</button></div>`).join("")}
      <button type="button" class="dci-btn" data-action="add-secret">${icon("plus")}${esc(t("Gm.addSecret"))}</button></fieldset>
    <fieldset class="dci-fs"><legend>${esc(t("Gm.knownBy"))}</legend>
      ${Object.entries(c.knownBy).map(([aid, tier]) => `<div class="dci-repeat dci-repeat-row">
        <select name="knownBy.actor">${characters.map((ch) => opt(ch.id, ch.name, aid)).join("")}</select>
        <select name="knownBy.tier">${[1, 2, 3, 4].map((n) => opt(String(n), t(`Tier.${tierKey(n)}`), String(tier))).join("")}</select>
        <button type="button" class="dci-iconbtn" data-action="remove-row">${icon("trash")}</button></div>`).join("")}
      ${characters.length ? `<button type="button" class="dci-btn" data-action="add-knownby">${icon("plus")}${esc(t("Gm.addKnownBy"))}</button>` : ""}</fieldset>
    <fieldset class="dci-fs"><legend>${esc(t("Sec.log"))}</legend>
      ${c.log.map((e, i) => `<div class="dci-repeat dci-repeat-row"><input type="text" name="log.${i}.t" value="${esc(e.t)}" class="dci-short">
        <input type="text" name="log.${i}.text" value="${esc(e.text)}">
        <select name="log.${i}.tier">${[1, 2, 3, 4].map((n) => opt(String(n), t(`Tier.${tierKey(n)}`), String(e.tier))).join("")}</select>
        <button type="button" class="dci-iconbtn" data-action="remove-row">${icon("trash")}</button></div>`).join("")}
      <button type="button" class="dci-btn" data-action="add-log">${icon("plus")}${esc(t("Gm.addLog"))}</button></fieldset>
    ${area("gmNotes", t("Gm.gmNotes"), c.gmNotes, 3)}
    <div class="dci-gmbar dci-danger"><span class="dci-spacer"></span><button type="button" class="dci-btn is-danger" data-action="delete">${icon("trash")}${esc(t("Gm.delete"))}</button></div>
  </form>`;
}

/* ------------------------------------------------------------------ tactical net */

export function netView({ t, state, limit, team, contacts, gm }) {
  const n = contacts.length;
  const status = (s) => `<span class="dci-status" data-st="${s}"><i></i>${esc(t(`Net.${s}`))}</span>`;
  const row = (m) => `<li class="dci-netrow" data-st="${m.status}">
      ${m.img ? `<img src="${esc(m.img)}" alt="" loading="lazy">` : `<span class="dci-noimg">${icon("user")}</span>`}
      <span class="dci-netname"><b>${esc(m.name)}</b><small>${esc(m.place ?? "")}</small></span>
      <span class="dci-netlag">${m.lag != null ? esc(fmtLag(m.lag)) : "—"}</span>
      ${status(m.status)}
      ${gm && m.contact ? `<button type="button" class="dci-iconbtn" data-action="net-remove" data-id="${esc(m.id)}" title="${esc(t("OffNet"))}">${icon("x")}</button>` : ""}
      ${!gm && m.contact ? `<button type="button" class="dci-iconbtn" data-action="select" data-id="${esc(m.id)}">${icon("search")}</button>` : ""}
    </li>`;
  const stateCtl = gm ? `<select data-quick="netState" aria-label="${esc(t("Net.state"))}">${NET_STATES.map((s) =>
    `<option value="${s}" ${s === state ? "selected" : ""}>${esc(t(`Net.${s}`))}</option>`).join("")}</select>` : `<b>${esc(t(`Net.${state}`))}</b>`;
  return `<div class="dci-net" data-state="${esc(state)}">
    <aside class="dci-netpanel">
      <div class="dci-scope" aria-hidden="true"><span></span><span></span><span></span><i></i></div>
      <dl class="dci-data">
        <div class="dci-row"><dt>${esc(t("Net.state"))}</dt><dd>${stateCtl}</dd></div>
        <div class="dci-row"><dt>${esc(t("Net.contacts"))}</dt><dd>${esc(t("Net.slots", { n, max: limit }))}</dd></div>
      </dl>
      <p class="dci-hint">${esc(t(state === "compromised" ? "Net.compromisedNote" : "Net.delayedNote"))}</p>
    </aside>
    <div class="dci-netlists">
      <h3>${esc(t("Net.team"))}</h3><ul>${team.map(row).join("")}</ul>
      <h3>${esc(t("Net.contacts"))} <span class="dci-muted">${esc(t("Net.slots", { n, max: limit }))}</span></h3>
      ${contacts.length ? `<ul>${contacts.map(row).join("")}</ul>` : `<p class="dci-muted">${esc(t("Net.none"))}</p>`}
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ shell */

export function shell(ctx) {
  const { t, tab, list, selected, filters, gm, gmView, isNew, meta, dossierHtml, netHtml, factions } = ctx;
  const facOpts = (factions ?? FACTIONS).map((f) => `<option value="${f}" ${filters.faction === f ? "selected" : ""}>${esc(t(`Fac.${f}`))}</option>`).join("");
  const tierOpts = [1, 2, 3, 4].map((n) => `<option value="${n}" ${Number(filters.tier) === n ? "selected" : ""}>${esc(t(`Tier.${tierKey(n)}`))}</option>`).join("");
  const gmTools = gm ? `<div class="dci-tools">
      <button type="button" class="dci-btn ${gmView === "player" ? "is-on" : ""}" data-action="toggle-view">${icon(gmView === "player" ? "user" : "eye")}${esc(t(gmView === "player" ? "Gm.playerView" : "Gm.gmView"))}</button>
      <button type="button" class="dci-btn" data-action="new">${icon("plus")}${esc(t("Gm.newContact"))}</button>
      <button type="button" class="dci-iconbtn" data-action="import-seed" title="${esc(t("Gm.importSeed"))}">${icon("seed")}</button>
      <button type="button" class="dci-iconbtn" data-action="export" title="${esc(t("Gm.export"))}">${icon("download")}</button>
      <button type="button" class="dci-iconbtn" data-action="import" title="${esc(t("Gm.import"))}">${icon("upload")}</button></div>` : "";
  const grid = list.length ? list.map((p) => card(p, { t, selected: p.id === selected, isNew: isNew?.has(p.id) })).join("")
    : `<p class="dci-muted dci-none">${esc(t("Empty"))}</p>`;
  return `<div class="dci" data-tab="${tab}" data-mode="${gm && gmView !== "player" ? "gm" : "player"}">
    <header class="dci-top">
      <div class="dci-brand"><span class="dci-mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <div><h1>${esc(t("Title"))}</h1><p class="dci-kicker">${esc(t("Kicker"))}</p></div></div>
      <nav class="dci-tabs" role="tablist">
        <button type="button" role="tab" data-action="switch-tab" data-tab="index" aria-selected="${tab === "index"}">${esc(t("TabIndex"))}</button>
        <button type="button" role="tab" data-action="switch-tab" data-tab="net" aria-selected="${tab === "net"}">${icon("net")}${esc(t("TabNet"))}</button>
      </nav>
      <div class="dci-meta">${meta}</div>
      ${gmTools}
    </header>
    ${tab === "net" ? `<div class="dci-body dci-body-net">${netHtml}</div>` : `<div class="dci-body">
      <section class="dci-list">
        <div class="dci-filters">
          <label class="dci-search">${icon("search")}<input type="search" data-filter="q" value="${esc(filters.q ?? "")}" placeholder="${esc(t("Search"))}" aria-label="${esc(t("Search"))}"></label>
          <select data-filter="faction" aria-label="${esc(t("Gm.faction"))}"><option value="">${esc(t("AllFactions"))}</option>${facOpts}</select>
          <select data-filter="tier" aria-label="${esc(t("Gm.tier"))}"><option value="0">${esc(t("AllTiers"))}</option>${tierOpts}${gm && gmView !== "player" ? `<option value="-1" ${Number(filters.tier) === -1 ? "selected" : ""}>${esc(t("Tier.unknown"))}</option>` : ""}</select>
          <select data-filter="status" aria-label="${esc(t("Gm.status"))}"><option value="">${esc(t("AllStatuses"))}</option>${STATUSES.map((x) =>
            `<option value="${x}" ${filters.status === x ? "selected" : ""}>${esc(t(`Status.${x}`))}</option>`).join("")}</select>
          <label class="dci-sort">${icon("sort")}<select data-filter="sort" aria-label="${esc(t("Sort.label"))}">${SORTS.map((x) =>
            `<option value="${x}" ${filters.sort === x ? "selected" : ""}>${esc(t(`Sort.${x}`))}</option>`).join("")}</select></label>
          <label class="dci-check"><input type="checkbox" data-filter="net" ${filters.net ? "checked" : ""}>${icon("net")}<span>${esc(t("OnNetOnly"))}</span></label>
        </div>
        <div class="dci-grid" role="list">${grid}</div>
        ${gm && gmView !== "player" ? `<div class="dci-drop">${icon("plus")}${esc(t("Gm.dropHint"))}</div>` : ""}
      </section>
      <section class="dci-side">${dossierHtml}</section>
    </div>`}
  </div>`;
}
