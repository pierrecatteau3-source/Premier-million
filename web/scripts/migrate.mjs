/* Met à jour le schéma de la base : « node scripts/migrate.mjs --local » sur ce PC, sans option en ligne. */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const { id } = JSON.parse(readFileSync("server/database.json", "utf8"));
const local = process.argv.includes("--local");
if (!local && id === "00000000-0000-4000-8000-000000000000") {
  console.error("Il manque l'identifiant de la base dans server/database.json. Il est donné par « npx cf d1 create ».");
  process.exit(1);
}
const manifest = createRequire(import.meta.url).resolve("cf/package.json");
const { bin } = JSON.parse(readFileSync(manifest, "utf8"));
const cf = resolve(dirname(manifest), typeof bin === "string" ? bin : bin.cf);
const { status } = spawnSync(process.execPath, [cf, "d1", "migrations", "apply", id, "--dir", "server/migrations", ...(local ? ["--local"] : [])], { stdio: "inherit" });
process.exit(status ?? 1);
