// bun run setup [--docker]: makes .env from .env.example, secrets already set are kept
import { chmod } from "node:fs/promises";
import { fillEnv, type Fills } from "./setup/env-file.ts";

const root = new URL("../", import.meta.url).pathname;
const docker = process.argv.includes("--docker");
const dir = docker ? `${root}docker/` : root;
const target = `${dir}.env`;

async function readText(path: string): Promise<string> {
  const file = Bun.file(path);
  return (await file.exists()) ? file.text() : "";
}

const randomBytes = (length: number): Buffer =>
  Buffer.from(crypto.getRandomValues(new Uint8Array(length)));

const fills: Fills = docker
  ? {
      SECRETS_ENCRYPTION_KEY: () => randomBytes(32).toString("base64"),
      // hex: the password goes into DATABASE_URL unescaped
      POSTGRES_PASSWORD: () => randomBytes(24).toString("hex"),
      // hex: the password goes into REDIS_URL unescaped
      REDIS_PASSWORD: () => randomBytes(24).toString("hex"),
      SEARXNG_SECRET: () => randomBytes(32).toString("hex"),
      RUSTFS_SECRET_KEY: () => randomBytes(24).toString("hex"),
    }
  : {
      MODULES_DATA_DIR: () => `${root}.data`,
      SECRETS_ENCRYPTION_KEY: () => randomBytes(32).toString("base64"),
    };

const current = (await readText(target)) || (await readText(`${dir}.env.example`));
const { text, added } = fillEnv(current, fills);
await Bun.write(target, text);
// secrets: only the owner may read the file
await chmod(target, 0o600);
const name = docker ? "docker/.env" : ".env";
console.log(added.length > 0 ? `${name}: added ${added.join(", ")}` : `${name}: nothing to add`);
console.log(
  docker
    ? "Next: set OWNER_TELEGRAM_ID and TELEGRAM_BOT_TOKEN in docker/.env, then `docker compose -f docker/compose.yml up -d`"
    : "Next: set OWNER_TELEGRAM_ID in .env, then `bun run infra:up && bun run db:deploy && bun run dev`",
);
