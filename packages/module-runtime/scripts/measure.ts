// Spike measurements for ADR-0009: cold start and memory of a module-host, RPC latency against an in-process call.
// usage: bun --env-file=../../.env scripts/measure.ts   (needs `bun run infra:up`, cleans up after itself)
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPrismaClient } from "@mosaic/db";
import { packModule } from "@mosaic/module-pack";
import { Pool } from "pg";
import {
  HostInstance,
  installPackage,
  ModuleManager,
  moduleDatabaseUrl,
  uninstallPackage,
} from "../src/index.ts";

const databaseUrl = process.env["DATABASE_URL"];
if (!databaseUrl) throw new Error("DATABASE_URL is not set");
const SECRET = "measure-secret";
const owner = {
  userId: "01a227a9-c540-750d-9497-9565d6a3dca7",
  locale: "ru",
  timeZone: "Europe/Moscow",
};
const hostScript = new URL("../../../apps/module-host/src/main.ts", import.meta.url).pathname;
const pingDir = new URL("../test/fixtures/ping-module/", import.meta.url).pathname;

const percentile = (sorted: number[], p: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
const ms = (value: number): string => `${value.toFixed(2)} ms`;

async function latencies(call: () => Promise<unknown>, runs: number): Promise<number[]> {
  for (let i = 0; i < 50; i += 1) await call();
  const times: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const begun = performance.now();
    await call();
    times.push(performance.now() - begun);
  }
  return times.toSorted((a, b) => a - b);
}

const prisma = createPrismaClient(databaseUrl);
const admin = new Pool({ connectionString: databaseUrl });
const dataDir = await mkdtemp(join(tmpdir(), "mosaic-measure-"));
const deps = { prisma, admin, dataDir, secret: SECRET };

try {
  const archive = (await packModule(pingDir)).archive;
  await installPackage(deps, archive, "isolated", { confirmUnsigned: true });

  const starts: number[] = [];
  let rss = 0;
  for (let i = 0; i < 5; i += 1) {
    const host = new HostInstance({
      id: "mosaic.ping",
      slug: "ping",
      version: "0.1.0",
      entry: join(
        dataDir,
        "modules",
        "ping",
        (await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } })).sha256.slice(
          0,
          16,
        ),
        "backend/index.js",
      ),
      databaseUrl: moduleDatabaseUrl(databaseUrl, SECRET, "ping"),
      socketDir: dataDir,
      hostScript,
    });
    const stats = await host.start();
    starts.push(stats.coldStartMs);
    await host.ping();
    rss = await host.rssBytes();
    await host.stop();
  }

  const isolated = new ModuleManager({
    prisma,
    dataDir,
    databaseUrl,
    secret: SECRET,
    process: "worker",
    hosts: { mode: "spawn", socketDir: dataDir, hostScript },
  });
  await isolated.activateAll();
  const rpc = await latencies(() => isolated.callTool("ping.echo", { text: "x" }, owner), 2000);
  await isolated.stopAll();

  await installPackage(deps, archive, "builtin");
  const local = new ModuleManager({
    prisma,
    dataDir,
    databaseUrl,
    secret: SECRET,
    process: "worker",
    hosts: { mode: "spawn", socketDir: dataDir, hostScript },
  });
  await local.activateAll();
  const inProcess = await latencies(() => local.callTool("ping.echo", { text: "x" }, owner), 2000);
  await local.stopAll();

  starts.sort((a, b) => a - b);
  console.log(
    `host cold start (5 runs): median ${ms(starts[2] ?? 0)}, min ${ms(starts[0] ?? 0)}, max ${ms(starts.at(-1) ?? 0)}`,
  );
  console.log(`host resident memory: ${(rss / 1024 / 1024).toFixed(1)} MB`);
  console.log(
    `tool call over RPC (2000 runs): p50 ${ms(percentile(rpc, 0.5))}, p95 ${ms(percentile(rpc, 0.95))}, p99 ${ms(percentile(rpc, 0.99))}`,
  );
  console.log(
    `tool call in process (2000 runs): p50 ${ms(percentile(inProcess, 0.5))}, p95 ${ms(percentile(inProcess, 0.95))}, p99 ${ms(percentile(inProcess, 0.99))}`,
  );
} finally {
  await uninstallPackage(deps, "ping", { deleteData: true }).catch(() => undefined);
  await admin.end();
  await prisma.$disconnect();
  await rm(dataDir, { recursive: true, force: true });
}
