/**
 * DSC Contact Index: pure rules, no Foundry.
 * A contact is published to players as a projection: only what the party's tier (or an early reveal) allows.
 * Text above the tier is never copied into a projection; it becomes a redaction of a size class.
 */
import { report } from "../core/orbits.mjs";

export const SCHEMA = 1;
export const TIERS = ["heard", "known", "close", "active"]; // tier 1..4
export const ATTITUDES = ["hostile", "unfriendly", "indifferent", "friendly", "helpful"];
export const FACTIONS = ["dsc", "federation", "military", "mars", "science", "media", "culture", "faith", "industry",
  "activism", "other"];
export const NET_STATES = ["active", "delayed", "compromised"];
/** What the party believes about a contact's situation. "Active" shows no badge. */
export const STATUSES = ["active", "missing", "deceased", "detained", "compromised", "turned"];
/** Statuses that take a contact off the tactical net and stop new members joining. */
export const OFF_NET = new Set(["missing", "deceased", "detained"]);

/** The tier from which players see each field. */
export const FIELD_TIER = {
  role: 1, faction: 1, profile: 1, status: 1,
  affiliations: 2, place: 2, attitude: 2,
  channel: 3, services: 3, uses: 3,
  motives: 4
};
export const SECRET_TIER = 4;
export const SECTIONS = ["profile", "affiliations", "channel", "services", "motives"];

/* Tier 0 is Unknown: the party hasn't even heard of them, so players never see the contact. */
const clampTier = (t, min = 0) => Math.min(4, Math.max(min, Math.round(Number.isFinite(Number(t)) ? Number(t) : 1)));
const str = (v) => (v == null ? "" : String(v));
const idOf = (s) => str(s).toLowerCase().replace(/['"]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "contact";

/** Fill defaults and drop unknown values, so stored data is always well formed. */
export function normalize(raw = {}) {
  const c = raw ?? {};
  const sections = {};
  for (const k of SECTIONS) sections[k] = str(c.sections?.[k]);
  const uses = c.uses ?? {};
  return {
    id: str(c.id) || idOf(c.name),
    name: str(c.name) || "Unnamed contact",
    callsign: c.callsign ? str(c.callsign) : null,
    actor: c.actor ? str(c.actor) : null,
    img: str(c.img),
    role: str(c.role),
    faction: FACTIONS.includes(c.faction) ? c.faction : "other",
    place: { label: c.place?.label ? str(c.place.label) : null, body: c.place?.body ? str(c.place.body) : null, site: c.place?.site ? str(c.place.site) : null },
    tier: c.hidden ? 0 : clampTier(c.tier ?? 1),
    attitude: ATTITUDES.includes(c.attitude) ? c.attitude : "indifferent",
    status: STATUSES.includes(c.status) ? c.status : "active",
    hidden: !!c.hidden || clampTier(c.tier ?? 1) === 0,
    onNet: !!c.onNet && !OFF_NET.has(c.status),
    sections,
    uses: {
      abilities: Array.isArray(uses.abilities) ? uses.abilities.map(str).filter(Boolean) : [],
      will: Number.isFinite(uses.will) ? uses.will : null,
      perception: Number.isFinite(uses.perception) ? uses.perception : null
    },
    secrets: (Array.isArray(c.secrets) ? c.secrets : []).map((s, i) => ({
      id: str(s.id) || `s${i + 1}`, text: str(s.text), reveal: !!s.reveal
    })).filter((s) => s.text),
    reveal: Object.fromEntries(Object.entries(c.reveal ?? {}).filter(([k, v]) => k in FIELD_TIER && v)),
    knownBy: Object.fromEntries(Object.entries(c.knownBy ?? {}).map(([k, v]) => [k, clampTier(v, 1)])),
    log: (Array.isArray(c.log) ? c.log : []).map((e) => ({ t: str(e.t), text: str(e.text), tier: clampTier(e.tier ?? 1, 1) }))
      .filter((e) => e.text),
    gmNotes: str(c.gmNotes),
    updated: Number.isFinite(c.updated) ? c.updated : 0
  };
}

export function redactSize(text) {
  const n = str(text).length;
  return n < 60 ? "s" : n < 160 ? "m" : "l";
}

const empty = (v) => v == null || v === "" || (typeof v === "object" && !Array.isArray(v) && Object.values(v).every((x) =>
  x == null || x === "" || (Array.isArray(x) && !x.length)));

/** What players at `tier` see of a contact. Never contains text above the tier. */
export function project(raw, tier = raw?.tier) {
  const c = normalize(raw);
  const t = clampTier(tier);
  const sees = (field) => FIELD_TIER[field] <= t || !!c.reveal[field];
  const field = (name, value) => {
    if (sees(name)) return { value };
    return empty(value) ? { value: null } : { redacted: redactSize(typeof value === "string" ? value : JSON.stringify(value)) };
  };
  const fields = {
    role: field("role", c.role),
    faction: field("faction", c.faction),
    status: field("status", c.status),
    attitude: field("attitude", c.attitude),
    place: field("place", c.place),
    uses: field("uses", c.uses)
  };
  for (const k of SECTIONS) fields[k] = field(k, c.sections[k]);
  const secrets = c.secrets.map((s) => (t >= SECRET_TIER || s.reveal ? { id: s.id, text: s.text } : { id: s.id, redacted: redactSize(s.text) }));
  return {
    id: c.id, name: c.name, callsign: c.callsign, img: c.img, tier: t, onNet: c.onNet, fields, secrets,
    log: c.log.filter((e) => e.tier <= t), updated: c.updated
  };
}

/** Projections for every visible contact at the party's tier. */
export function projectAll(contacts) {
  return contacts.map(normalize).filter((c) => c.tier >= 1).map((c) => project(c, c.tier));
}

/**
 * Extra knowledge per user: where a character a user owns knows a contact better than the party.
 * owners: { actorId: { name, users: [userId] } }. Returns { userId: { contactId: projection + knownBy } }.
 */
export function projectExtras(contacts, owners) {
  const out = {};
  for (const c of contacts.map(normalize)) {
    for (const [actorId, t] of Object.entries(c.knownBy)) {
      if (t <= c.tier) continue;
      const who = owners[actorId];
      if (!who) continue;
      for (const u of who.users) {
        const prev = out[u]?.[c.id];
        if (prev && prev.tier >= t) continue;
        (out[u] ??= {})[c.id] = { ...project(c, t), knownBy: who.name };
      }
    }
  }
  return out;
}

/** Signal delay from the party to a contact, or null when either place is unknown. */
export function lag(contactBody, partyBody, date) {
  if (!contactBody || !partyBody) return null;
  const r = report(partyBody, contactBody, date);
  return { oneWay: r.oneWay, roundTrip: r.roundTrip };
}

/** Status of a member on the tactical net. Real time needs under two seconds of one-way delay. */
export function netStatus(oneWay, state, contactStatus = "active") {
  if (state === "compromised" || OFF_NET.has(contactStatus)) return "down";
  if (oneWay == null) return "unknown";
  if (state === "delayed" || oneWay > 2) return "delayed";
  return "live";
}

export function netCount(contacts) {
  return contacts.map(normalize).filter((c) => c.onNet).length;
}

export function canJoinNet(contacts, id, limit) {
  const list = contacts.map(normalize);
  const c = list.find((x) => x.id === id);
  if (!c) return false;
  if (OFF_NET.has(c.status)) return false;
  if (c.onNet) return true;
  return list.filter((x) => x.onNet).length < Math.max(0, Number(limit) || 0);
}

/** Seed contacts withdrawn after release: removed from worlds that still have them unchanged (same id and role). */
export const RETIRED = [{ id: "james", role: "Man whose revelation about a threat to the Sun the party stopped" }];

export function retireSeed(contacts) {
  const gone = (c) => RETIRED.some((r) => r.id === c.id && r.role === c.role);
  const kept = contacts.filter((c) => !gone(c));
  return { contacts: kept, removed: contacts.length - kept.length };
}

/** The newest batch in data/contacts-seed.json (1: setting NPCs; 2: Act III, Adventure 1). */
export const SEED_BATCH = 2;

/** Add seed contacts that aren't there yet; existing contacts are never overwritten. */
export function mergeSeed(contacts, seed, { tier = 1, after = 0 } = {}) {
  const have = new Set(contacts.map((c) => c.id));
  const added = seed.filter((s) => !have.has(s.id) && (s.batch ?? 1) > after).map((s) => normalize({ ...s, tier: s.tier ?? tier }));
  return { contacts: [...contacts.map(normalize), ...added], added: added.length };
}

/** A new contact from an actor's data, ready for the GM to complete. */
export function fromActor({ name, img, uuid, role = "", bio = "" }, existingIds = []) {
  let id = idOf(name);
  const base = id;
  let n = 2;
  while (existingIds.includes(id)) id = `${base}-${n++}`;
  return normalize({ id, name, img, actor: uuid, role, sections: { profile: bio }, tier: 1 });
}

/** What changed for players between two projections: fields and secrets that went from redacted to visible. */
export function revealed(before, after) {
  const out = [];
  if (!before) return out;
  for (const [k, v] of Object.entries(after.fields)) {
    if (before.fields?.[k]?.redacted && !v.redacted) out.push(k);
  }
  for (const s of after.secrets) {
    const b = before.secrets?.find((x) => x.id === s.id);
    if (b?.redacted && s.text) out.push(`secret:${s.id}`);
  }
  return out;
}

export function fmtLag(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return null;
  if (seconds < 1) return "<1 s";
  if (seconds < 90) return `${Math.round(seconds)} s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (m < 90) return `${m} min ${String(s).padStart(2, "0")} s`;
  const h = seconds / 3600;
  return `${h.toFixed(1)} h`;
}

export const SORTS = ["clearance", "name", "updated", "faction", "status"];

/** Order the list: by clearance (default), name, last update, faction or status; ties by name. */
export function sortContacts(list, by = "clearance") {
  const name = (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  const fac = (p) => p.fields?.faction?.value ?? "~";
  const st = (p) => { const i = STATUSES.indexOf(p.fields?.status?.value ?? "active"); return i < 0 ? 99 : i; };
  const cmp = {
    clearance: (a, b) => b.tier - a.tier || name(a, b),
    name,
    updated: (a, b) => (b.updated ?? 0) - (a.updated ?? 0) || name(a, b),
    faction: (a, b) => fac(a).localeCompare(fac(b)) || name(a, b),
    status: (a, b) => st(a) - st(b) || name(a, b)
  }[SORTS.includes(by) ? by : "clearance"];
  return [...list].sort(cmp);
}

export function search(projections, { q = "", faction = "", tier = 0, net = false, status = "", sort = null } = {}) {
  const found = filterContacts(projections, { q, faction, tier, net, status });
  return sort ? sortContacts(found, sort) : found;
}

function filterContacts(projections, { q, faction, tier, net, status }) {
  const needle = q.trim().toLowerCase();
  return projections.filter((p) => {
    if (faction && p.fields.faction?.value !== faction) return false;
    if (status && (p.fields.status?.value ?? "active") !== status) return false;
    if (Number(tier) === -1 ? p.tier !== 0 : tier && p.tier !== Number(tier)) return false;
    if (net && !p.onNet) return false;
    if (!needle) return true;
    const hay = [p.name, p.callsign, p.fields.role?.value].filter(Boolean).join(" ").toLowerCase();
    return hay.includes(needle);
  });
}
