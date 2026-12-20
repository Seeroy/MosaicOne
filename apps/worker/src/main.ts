import { checkRedis, type Database, PRISMA } from "@mosaic/core";
import { Logger } from "@nestjs/common";
import { Redis } from "ioredis";
import { createWorkerApp } from "./app.ts";
import { readWorkerEnv } from "./env.ts";

const env = readWorkerEnv();
await checkRedis(env.REDIS_URL);
// createApplicationContext already starts the processors
const app = await createWorkerApp(env);
const prisma: Database = app.get(PRISMA);
const redis = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });

// only for Docker probes, the worker has no HTTP API
const health = Bun.serve({
  port: env.WORKER_HEALTH_PORT,
  hostname: "0.0.0.0",
  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/healthz") return Response.json({ status: "ok" });
    if (pathname === "/readyz") {
      try {
        await Promise.all([prisma.$queryRaw`SELECT 1`, redis.ping()]);
        return Response.json({ status: "ok" });
      } catch (error: unknown) {
        new Logger("Readiness").warn(String(error));
        return Response.json({ status: "unavailable" }, { status: 503 });
      }
    }
    return new Response("Not found", { status: 404 });
  },
});
process.once("SIGTERM", () => {
  void health.stop();
  redis.disconnect();
});
new Logger("Bootstrap").log(`worker started, probes on :${health.port} (bun ${Bun.version})`);
