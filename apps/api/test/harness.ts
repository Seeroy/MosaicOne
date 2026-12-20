import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { allowLocalFixtures } from "@mosaic/ai/testing/guards";
import { createScopedClient, REDIS } from "@mosaic/core";
import { startHubStack } from "@mosaic/db/testing";
import { packModule } from "@mosaic/module-pack";
import { installPackage, ModuleManager, publishModuleChange } from "@mosaic/module-runtime";
import { linkCodeOf, LOGIN_PAYLOAD } from "@mosaic/telegram";
import { type FakeBotApi, startFakeBotApi } from "@mosaic/telegram/testing";
import { createWorkerApp } from "@mosaic/worker/app";
import type { INestApplication, INestApplicationContext } from "@nestjs/common";
import type { Redis } from "ioredis";
import { Pool } from "pg";
import { z } from "zod";
import { createApiApp } from "../src/app.ts";
import { AuthService } from "../src/auth/auth.service.ts";
import { SignInRequests } from "../src/auth/sign-in-requests.service.ts";

export const OWNER_TELEGRAM_ID = 424242n;
export const PUBLIC_URL = "http://localhost:3000";
export const BOT_TOKEN = "123456:test-token";
const SECRETS_KEY = Buffer.alloc(32).toString("base64");

export interface ApiHarness {
  app: INestApplication;
  base: string;
  auth: AuthService;
  /** what the bot sent to Telegram */
  telegram: FakeBotApi;
  databaseUrl: string;
  redisUrl: string;
  /** MODULES_DATA_DIR of this run */
  dataDir: string;
  /** an admin connection, for looking at module tables */
  admin: Pool;
  /** forget rate limit counters, so one test does not eat the budget of the next */
  resetLimits(): Promise<void>;
  /** packs and installs a module from `modules/<id>` and waits until it is active (or has failed) */
  installModule(
    id: string,
    trust?: "builtin" | "trusted" | "isolated",
  ): Promise<"active" | "error">;
  /** the ping module, as a trusted (in-process) one */
  installPing(): Promise<void>;
  /** roubles per dollar the fake central bank feed serves */
  rubPerUsd: number;
  /** closes the worker as a deploy does, while the api goes on */
  stopWorker(): Promise<void>;
  stop(): Promise<void>;
}

export interface HarnessOptions {
  /** also boots the worker, which executes agent runs */
  worker?: boolean;
  /** shortens the marks a worker leaves on its runs, so an orphaned run is found within a test */
  runHeartbeatMs?: number;
  /** the breath between two runs of a task; long for a test that looks at a task between them */
  backgroundGapMs?: number;
  /** long for a test that sends the notifications itself and must not meet a sweep of the timer */
  telegramSweepMs?: number;
  /** a fake SearXNG for the worker's web_search */
  searxngUrl?: string;
  /** `index.json` of a catalog of packages */
  catalogUrl?: string;
}

/** The real app on a random port over a database and a Redis of its own */
export async function startApi(options: HarnessOptions = {}): Promise<ApiHarness> {
  // the strict guards of the web, feeds, push and servers would refuse the local fixtures
  const restoreGuards = allowLocalFixtures();
  const stack = await startHubStack();
  const { databaseUrl, redisUrl } = stack;
  const dataDir = await mkdtemp(join(tmpdir(), "mosaic-api-test-"));
  // the API and the worker share one directory as their artifact store, like they share one bucket
  const artifactsDir = join(dataDir, "artifacts");
  const telegram = startFakeBotApi();
  // the tests follow the fallback that edits one message; a test that wants them calls allow
  telegram.refuse("sendRichMessageDraft", {
    error_code: 400,
    description: "Bad Request: no drafts",
  });
  const app = await createApiApp({
    NODE_ENV: "test",
    API_PORT: 0,
    PUBLIC_URL,
    OWNER_TELEGRAM_ID,
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    TELEGRAM_MODE: "webhook",
    TELEGRAM_API_ROOT: telegram.url,
    TELEGRAM_SWEEP_MS: options.telegramSweepMs ?? 100,
    TELEGRAM_EDIT_INTERVAL_MS: 50,
    ALLOW_PRIVATE_AI_ENDPOINTS: true,
    ALLOW_HTTP_AI_ENDPOINTS: true,
    AI_TIMEOUT_MS: 20_000,
    SECRETS_ENCRYPTION_KEY: SECRETS_KEY,
    MODULES_DATA_DIR: dataDir,
    ARTIFACTS_DIR: artifactsDir,
    S3_BUCKET: "mosaic-artifacts",
    ARTIFACT_QUOTA_GB: 10,
    MODULE_CATALOG_URL: options.catalogUrl,
    // the tests never reach the network by themselves
    UPDATE_CHECKS: options.catalogUrl === undefined ? "off" : "on",
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
  });
  await app.listen(0);

  // the worker refreshes the rate at start; a local feed keeps the tests off the real network
  const rubPerUsd = 100;
  const rates = Bun.serve({
    port: 0,
    fetch: () => Response.json({ Valute: { USD: { Value: rubPerUsd, Nominal: 1 } } }),
  });

  let worker: INestApplicationContext | undefined;
  if (options.worker) {
    worker = await createWorkerApp({
      NODE_ENV: "test",
      WORKER_HEALTH_PORT: 0,
      SECRETS_ENCRYPTION_KEY: SECRETS_KEY,
      MODULES_DATA_DIR: dataDir,
      ARTIFACTS_DIR: artifactsDir,
      S3_BUCKET: "mosaic-artifacts",
      ARTIFACT_QUOTA_GB: 10,
      ALLOW_PRIVATE_AI_ENDPOINTS: true,
      ALLOW_HTTP_AI_ENDPOINTS: true,
      AI_TIMEOUT_MS: 20_000,
      AI_RETRY_DELAY_MS: 50,
      RUN_HEARTBEAT_MS: options.runHeartbeatMs ?? 10_000,
      EXCHANGE_RATES_URL: `http://localhost:${rates.port}/daily_json.js`,
      EXCHANGE_RATES_REFRESH_HOURS: 6,
      SCHEDULER_TICK_SECONDS: 0.25,
      // the timers a test would otherwise sit and wait for
      QUEUE_POLL_MS: 100,
      // long enough for a test to look at a task and pause it before its next run starts
      BACKGROUND_GAP_MS: options.backgroundGapMs ?? 1000,
      AUDIT_RETENTION_DAYS: 365,
      WEB_DOMAIN_INTERVAL_MS: 0,
      MOSAIC_INSTALL: "bare",
      ...(options.searxngUrl !== undefined && { SEARXNG_URL: options.searxngUrl }),
      TELEGRAM_BOT_TOKEN: BOT_TOKEN,
      TELEGRAM_API_ROOT: telegram.url,
      DATABASE_URL: databaseUrl,
      REDIS_URL: redisUrl,
    });
  }

  const admin = new Pool({ connectionString: databaseUrl });
  const prisma = createScopedClient(databaseUrl);

  async function installModule(
    dir: string,
    trust: "builtin" | "trusted" | "isolated" = "trusted",
  ): Promise<"active" | "error"> {
    const { archive, manifest } = await packModule(dir);
    await installPackage({ prisma, admin, dataDir, secret: SECRETS_KEY }, archive, trust, {
      confirmUnsigned: true,
      confirmPermissions: true,
    });
    // each process swaps in an instance of its own once it has activated the new build
    const managers = [app.get(ModuleManager), ...(worker ? [worker.get(ModuleManager)] : [])];
    const before = managers.map((manager) => manager.instance(manifest.slug));
    await publishModuleChange(redisUrl, { slug: manifest.slug, action: "activate" });
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline) {
      const row = await prisma.modulePackage.findUnique({ where: { slug: manifest.slug } });
      if (row?.status === "error") {
        // the other process may still be activating, give it a moment to settle too
        await Bun.sleep(400);
        return "error";
      }
      const swapped = managers.every((manager, index) => {
        const instance = manager.instance(manifest.slug);
        return instance !== undefined && instance !== before[index];
      });
      if (row?.status === "active" && swapped) return "active";
      await Bun.sleep(20);
    }
    throw new Error(`the module in ${dir} did not settle`);
  }

  return {
    app,
    base: await app.getUrl(),
    auth: app.get(AuthService),
    telegram,
    databaseUrl,
    redisUrl,
    dataDir,
    admin,
    resetLimits: async () => {
      const client: Redis = app.get(REDIS);
      const keys = await client.keys("rate:*");
      if (keys.length > 0) await client.del(...keys);
    },
    rubPerUsd,
    installModule,
    installPing: async () => {
      await installModule(
        new URL("../../../packages/module-runtime/test/fixtures/ping-module/", import.meta.url)
          .pathname,
        "trusted",
      );
    },
    stopWorker: async () => {
      await worker?.close();
      worker = undefined;
    },
    stop: async () => {
      await app.close();
      await worker?.close();
      await admin.end();
      await prisma.$disconnect();
      await telegram.stop();
      await rates.stop(true);
      await rm(dataDir, { recursive: true, force: true });
      await stack.release();
      restoreGuards();
    },
  };
}

export const AskedSignIn = z.object({
  id: z.string(),
  secret: z.string(),
  code: z.string(),
  link: z.string(),
});
export type AskedSignIn = z.output<typeof AskedSignIn>;

/** what a browser gets when it asks to sign in */
export const askToSignIn = async (api: ApiHarness, userAgent?: string): Promise<AskedSignIn> =>
  AskedSignIn.parse(
    await (
      await fetch(`${api.base}/api/auth/challenges`, {
        method: "POST",
        ...(userAgent !== undefined && { headers: { "user-agent": userAgent } }),
      })
    ).json(),
  );

/** the secret part of a link into the bot or the Mini App */
export function codeInLink(link: string, prefix: string): string {
  const params = new URL(link).searchParams;
  const code = linkCodeOf(params.get("start") ?? params.get("startapp") ?? "", prefix);
  if (code === null) throw new Error(`no code in ${link}`);
  return code;
}

/** confirms a request the way a person does: opens its link in the bot and types the code of the page */
export async function confirmInBot(
  api: ApiHarness,
  asked: AskedSignIn,
  telegramId: bigint = OWNER_TELEGRAM_ID,
): Promise<void> {
  const requests = api.app.get(SignInRequests);
  const opened = await requests.open(telegramId, codeInLink(asked.link, LOGIN_PAYLOAD));
  if (opened.kind !== "opened") throw new Error(`the link was not opened: ${opened.kind}`);
  const answer = await requests.answer(telegramId, asked.code);
  if (answer?.kind !== "confirmed") throw new Error(`the code was refused: ${answer?.kind}`);
}

export const pollSignIn = (
  api: ApiHarness,
  asked: Pick<AskedSignIn, "id" | "secret">,
  userAgent?: string,
): Promise<Response> =>
  fetch(`${api.base}/api/auth/challenges/${asked.id}/poll`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(userAgent !== undefined && { "user-agent": userAgent }),
    },
    body: JSON.stringify({ secret: asked.secret }),
  });

export const cookieOf = (response: Response): string =>
  (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

/** the cookie of a new session, of the owner unless another account is named */
export async function signIn(
  api: ApiHarness,
  options: { userAgent?: string; telegramId?: bigint } = {},
): Promise<string> {
  const asked = await askToSignIn(api, options.userAgent);
  await confirmInBot(api, asked, options.telegramId);
  return cookieOf(await pollSignIn(api, asked, options.userAgent));
}

/** requests of a test file; both are read at call time, as beforeAll sets them */
export const apiCall =
  (url: () => string, session: () => string) =>
  (method: string, path: string, body?: unknown, cookie: string = session()): Promise<Response> =>
    fetch(`${url()}${path}`, {
      method,
      headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });

/** an update to the bot webhook; `secret` null sends none */
export const postUpdate = (
  api: ApiHarness,
  secret: string | null,
  update: unknown,
): Promise<Response> =>
  fetch(`${api.base}/api/telegram/webhook`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(secret !== null && { "x-telegram-bot-api-secret-token": secret }),
    },
    body: JSON.stringify(update),
  });

export const json = async <T extends z.ZodType>(
  response: Response,
  schema: T,
): Promise<z.output<T>> => schema.parse(await response.json());

export async function until(
  condition: () => boolean | Promise<boolean>,
  what: string,
): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (await condition()) return;
    await Bun.sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

/** like `until`, but hands back what was waited for */
export async function wait<T>(read: () => Promise<T | undefined>, what: string): Promise<T> {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const value = await read();
    if (value !== undefined) return value;
    await Bun.sleep(250);
  }
  throw new Error(`Timed out waiting for ${what}`);
}
