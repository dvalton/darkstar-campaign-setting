import { compilePack } from "@foundryvtt/foundryvtt-cli";
import fs from "node:fs";
const src = "packs-src", out = "packs";
fs.rmSync(out, { recursive: true, force: true });
for (const p of fs.readdirSync(src)) {
  await compilePack(`${src}/${p}`, `${out}/${p}`, { log: false });
}
console.log("compiled", fs.readdirSync(out).join(", "));
