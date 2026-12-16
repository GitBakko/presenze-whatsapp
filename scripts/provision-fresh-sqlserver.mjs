import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL è obbligatorio");
if (process.env.HR_FRESH_PROVISION !== "1") {
  throw new Error("Provisioning iniziale non confermato: imposta HR_FRESH_PROVISION=1 solo su un database vuoto");
}
if (/[?&;]database=PresenzeHR(?:;|$)/i.test(`;${databaseUrl}`) && process.env.HR_ALLOW_PRODUCTION_PROVISION !== "1") {
  throw new Error("Per il database di produzione è richiesta anche HR_ALLOW_PRODUCTION_PROVISION=1");
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} fallito (${result.status ?? "errore"})`);
}

run("npx", ["prisma", "db", "push", "--skip-generate"]);
run("node", ["scripts/ensure-employee-filtered-indexes.mjs"]);

const migrationsPath = join(process.cwd(), "prisma", "migrations");
const migrations = readdirSync(migrationsPath, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
for (const migration of migrations) {
  run("npx", ["prisma", "migrate", "resolve", "--applied", migration]);
}
run("npx", ["prisma", "migrate", "status"]);
