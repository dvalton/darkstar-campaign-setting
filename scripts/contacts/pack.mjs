/* Private content packs for the Contact Index.
 *
 * A pack is a JSON file the GM imports from the Contact Index: { version, contacts, actors?, images? }.
 * It lets adventure NPCs (with their secrets and stat blocks) travel outside the public module: images are
 * uploaded into the world folder, actors become world Actors only the GM can see, and contacts are merged
 * into the GM-only master (usually hidden until the GM reveals them).
 */
import { normalize } from "./model.mjs";

export const PACK_FOLDER = "Darkstar: Private NPCs";
const IMG_DIR = "darkstar-private";
const SAFE_PATH = /^[a-z0-9][a-z0-9._/-]*\.(webp|png|jpe?g)$/i;

/** Validate a pack. Returns { contacts, actors, images } with well-formed entries only. */
export function parsePack(data) {
  if (!data || typeof data !== "object") throw new Error("Not a Contact Index file.");
  const images = (Array.isArray(data.images) ? data.images : [])
    .filter((i) => i && SAFE_PATH.test(String(i.path ?? "")) && !String(i.path).includes("..") && typeof i.data === "string")
    .map((i) => ({ path: String(i.path), data: i.data }));
  const actors = (Array.isArray(data.actors) ? data.actors : [])
    .filter((a) => a && typeof a === "object" && /^[A-Za-z0-9]{16}$/.test(String(a._id ?? "")) && a.name && a.type);
  const contacts = (Array.isArray(data.contacts) ? data.contacts : []).map(normalize);
  return { contacts, actors, images };
}

/** Rewrite pack-relative image paths (`pack:portraits/x.webp`) to where they were uploaded. */
export function remap(value, map) {
  if (typeof value !== "string" || !value.startsWith("pack:")) return value;
  return map[value.slice(5)] ?? "";
}

/** Prepare an actor document for creation in the world: GM-only, in the pack folder, images remapped. */
export function worldActor(raw, { folder, map, packId }) {
  const a = structuredClone(raw);
  delete a._key;
  delete a._stats;
  a.folder = folder ?? null;
  a.ownership = { default: 0 };
  a.img = remap(a.img, map) || "icons/svg/mystery-man.svg";
  a.prototypeToken ??= {};
  a.prototypeToken.texture = { ...(a.prototypeToken.texture ?? {}), src: remap(a.prototypeToken.texture?.src ?? raw.img, map) || a.img };
  a.flags = { ...(a.flags ?? {}), "darkstar-campaign-setting": { ...(a.flags?.["darkstar-campaign-setting"] ?? {}), packId } };
  for (const it of a.items ?? []) delete it._key;
  return a;
}

/** Merge pack contacts into the current list by id, linking images and actors. Pure. */
export function mergeContacts(current, incoming, map) {
  const byId = new Map(current.map((c) => [c.id, c]));
  for (const c of incoming) {
    const prev = byId.get(c.id);
    const next = { ...c, img: remap(c.img, map) };
    if (prev) {
      // Keep what the table has built up since: notes, knowledge and the log stay.
      next.knownBy = { ...c.knownBy, ...prev.knownBy };
      next.log = prev.log.length ? prev.log : c.log;
    }
    byId.set(c.id, next);
  }
  return [...byId.values()];
}

function b64ToFile(data, name) {
  const bin = atob(data.replace(/^data:[^,]+,/, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ext = name.split(".").pop().toLowerCase();
  const type = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}`;
  return new File([bytes], name, { type });
}

async function ensureDir(FP, path) {
  let acc = "";
  for (const part of path.split("/")) {
    acc = acc ? `${acc}/${part}` : part;
    try { await FP.createDirectory("data", acc); } catch { /* already there */ }
  }
}

/** Upload images, create or replace actors, and return the merged contact list. GM only. */
export async function importPack(data, current) {
  if (!game.user.isGM) throw new Error("Only the GM can import a contact pack.");
  const pack = parsePack(data);
  const packId = String(data.id ?? "pack");
  const map = {};

  if (pack.images.length) {
    const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
    const base = `worlds/${game.world.id}/${IMG_DIR}`;
    const dirs = new Set(pack.images.map((i) => i.path.split("/").slice(0, -1).join("/")));
    for (const d of dirs) await ensureDir(FP, d ? `${base}/${d}` : base);
    for (const img of pack.images) {
      const parts = img.path.split("/");
      const name = parts.pop();
      const dir = [base, ...parts].join("/");
      await FP.upload("data", dir, b64ToFile(img.data, name), {}, { notify: false });
      map[img.path] = `${dir}/${name}`;
    }
  }

  let actors = 0;
  if (pack.actors.length) {
    let folder = game.folders.find((f) => f.type === "Actor" && f.name === PACK_FOLDER);
    folder ??= await Folder.create({ name: PACK_FOLDER, type: "Actor", color: "#0b1a24" });
    for (const raw of pack.actors) {
      const old = game.actors.get(raw._id);
      if (old) await old.delete();
      await Actor.create(worldActor(raw, { folder: folder.id, map, packId }), { keepId: true });
      actors++;
    }
  }

  return { contacts: mergeContacts(current, pack.contacts, map), counts: { contacts: pack.contacts.length, actors, images: pack.images.length } };
}
