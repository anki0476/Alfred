// Production-style local server used by Docker (and `npm run serve`).
// 1. Writes the optional API keys from process env into dist/server/.dev.vars
//    so the Worker can read them. Nothing is written when keys are absent.
// 2. Applies the tracked D1 migrations to the local SQLite store (idempotent).
// 3. Starts the built Worker with Wrangler on HOST:PORT (default 0.0.0.0:3000).
// The app always starts without keys; features that need one show "key not set".
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureToolEnvironment } from "./tool-environment.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
configureToolEnvironment(root);
for (const dir of [path.dirname(process.env.WRANGLER_LOG_PATH), process.env.WRANGLER_REGISTRY_PATH, process.env.MINIFLARE_REGISTRY_PATH]) {
  mkdirSync(dir, { recursive: true });
}

const config = path.join(root, "dist/server/wrangler.json");
if (!existsSync(config)) {
  console.error("No build found. Run `npm run build` first.");
  process.exit(1);
}

// Outside Docker, also read a local .env file (real environment variables win).
const dotenv = path.join(root, ".env");
if (existsSync(dotenv)) {
  for (const line of readFileSync(dotenv, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]?.trim()) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

const VARS = ["OPENAI_API_KEY", "SARVAM_API_KEY", "OPENAI_MODEL", "SARVAM_STT_MODEL", "SARVAM_TTS_MODEL", "SARVAM_SPEAKER"];
const real = (name) => { const v = process.env[name]?.trim(); return v && !/^your-/.test(v) ? v : ""; };
const lines = VARS.filter((name) => real(name)).map((name) => `${name}=${JSON.stringify(real(name))}`);
writeFileSync(path.join(root, "dist/server/.dev.vars"), lines.join("\n") + (lines.length ? "\n" : ""), { mode: 0o600 });
const keys = ["OPENAI_API_KEY", "SARVAM_API_KEY"].map((k) => `${k}: ${real(k) ? "set" : "not set"}`).join(", ");
console.log(`[alfred] ${keys}`);

// wrangler.json resolves migrations_dir to <root>/migrations; mirror drizzle's SQL there.
const migrations = path.join(root, "migrations");
mkdirSync(migrations, { recursive: true });
for (const file of readdirSync(path.join(root, "drizzle")).filter((f) => f.endsWith(".sql"))) {
  copyFileSync(path.join(root, "drizzle", file), path.join(migrations, file));
}

const wrangler = path.join(root, "node_modules/wrangler/bin/wrangler.js");
const state = process.env.ALFRED_STATE_DIR || path.join(root, ".wrangler/state");
const env = { ...process.env, CI: "1" };
const migrate = spawnSync(process.execPath, [wrangler, "d1", "migrations", "apply", "DB", "--local", "--config", config, "--persist-to", state], { stdio: "inherit", env });
if (migrate.status !== 0) {
  console.error("[alfred] Database migration failed.");
  process.exit(migrate.status ?? 1);
}

const host = process.env.HOST || "0.0.0.0";
const port = process.env.PORT || "3000";
console.log(`[alfred] Starting on http://localhost:${port}`);
const server = spawn(process.execPath, [wrangler, "dev", "--config", config, "--local", "--persist-to", state, "--ip", host, "--port", port, "--inspector-port", "0", "--show-interactive-dev-session=false"], { stdio: "inherit", env });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
