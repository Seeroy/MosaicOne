import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { type DatabaseTemplate, leaseTestStack } from "@mosaic/sdk/testing";

const PACKAGE = new URL("../", import.meta.url).pathname;
export const MIGRATIONS = `${PACKAGE}prisma/migrations/`;

export interface HubStack {
  /** a fresh database with every core migration applied */
  databaseUrl: string;
  redisUrl: string;
  release(): Promise<void>;
}

async function hubTemplate(): Promise<DatabaseTemplate> {
  const hash = createHash("sha256");
  const files = await Array.fromAsync(new Bun.Glob("*/migration.sql").scan(MIGRATIONS));
  for (const file of files.toSorted())
    hash.update(file).update(await readFile(`${MIGRATIONS}${file}`));
  return {
    name: `hub_${hash.digest("hex").slice(0, 16)}`,
    build: async (url) => {
      const migrate = Bun.spawn(["bun", "x", "prisma", "migrate", "deploy"], {
        cwd: PACKAGE,
        env: { ...process.env, DATABASE_URL: url },
        stdout: "ignore",
        stderr: "pipe",
      });
      const [errors, code] = await Promise.all([
        new Response(migrate.stderr).text(),
        migrate.exited,
      ]);
      if (code !== 0) throw new Error(errors);
    },
  };
}

/** What the hub runs on: a migrated database cloned from a template, and a Redis, both of the caller's own */
export async function startHubStack(): Promise<HubStack> {
  const stack = await leaseTestStack();
  try {
    const databaseUrl = await stack.createDatabase(await hubTemplate());
    return { databaseUrl, redisUrl: stack.redisUrl, release: () => stack.release() };
  } catch (error: unknown) {
    await stack.release();
    throw error;
  }
}
