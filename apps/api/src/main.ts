import { checkRedis } from "@mosaic/core";
import { Logger } from "@nestjs/common";
import { createApiApp } from "./app.ts";
import { readApiEnv } from "./env.ts";

const env = readApiEnv();
// a named error here beats queues retrying against a Redis that wants a password
await checkRedis(env.REDIS_URL);
const app = await createApiApp(env);
await app.listen(env.API_PORT, "0.0.0.0");
new Logger("Bootstrap").log(`api listening on :${env.API_PORT} (bun ${Bun.version})`);
