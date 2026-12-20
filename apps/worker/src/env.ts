import { artifactEnvShape } from "@mosaic/artifacts";
import { loadEnv } from "@mosaic/core";
import { updatesEnvShape } from "@mosaic/instance";
import { z } from "zod";

const workerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  WORKER_HEALTH_PORT: z.coerce.number().int().min(0).max(65535).default(4001),
  SECRETS_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, "base64").length === 32, "must be 32 bytes in base64"),
  /** the key that was replaced: its secrets stay readable until `secrets:rotate` sealed them again */
  SECRETS_ENCRYPTION_KEY_PREVIOUS: z
    .string()
    .refine((value) => Buffer.from(value, "base64").length === 32, "must be 32 bytes in base64")
    .optional(),
  MODULES_DATA_DIR: z.string().startsWith("/", "must be an absolute path"),
  ALLOW_PRIVATE_AI_ENDPOINTS: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  ALLOW_HTTP_AI_ENDPOINTS: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  /** the wait before the agent sends a failed model request again; shortened by tests */
  AI_RETRY_DELAY_MS: z.coerce.number().int().min(0).default(5000),
  /** how often a run that is going is marked as held; shortened by tests */
  RUN_HEARTBEAT_MS: z.coerce.number().int().positive().default(10_000),
  /** how often runs, jobs and tasks that are due are looked for; shortened by tests */
  QUEUE_POLL_MS: z.coerce.number().int().positive().default(2000),
  /** the breath between two runs of one background task; shortened by tests */
  BACKGROUND_GAP_MS: z.coerce.number().int().min(0).default(5000),
  /** the central bank daily feed; change only for tests or a mirror */
  EXCHANGE_RATES_URL: z.url().optional(),
  /** how often the RUB rate is refreshed */
  EXCHANGE_RATES_REFRESH_HOURS: z.coerce.number().positive().default(6),
  /** the SearXNG container on the internal network; without it web_search goes straight to the direct sources */
  SEARXNG_URL: z.url().optional(),
  /** the pause between two requests of the web layer to one site, in milliseconds */
  WEB_DOMAIN_INTERVAL_MS: z.coerce.number().int().min(0).default(1000),
  /** seconds between scheduler passes (docs/spec.md 9.1) */
  SCHEDULER_TICK_SECONDS: z.coerce.number().positive().default(15),
  /** how long audit entries are kept; a sweep runs hourly */
  AUDIT_RETENTION_DAYS: z.coerce.number().int().min(1).default(365),
  /** `off` switches the anonymous statistics off for good (ADR-0021) */
  MOSAIC_TELEMETRY: z.string().optional(),
  /** another collector than the author's one */
  MOSAIC_TELEMETRY_URL: z.url().optional(),
  /** docker, dokploy or bare */
  MOSAIC_INSTALL: z.string().default("bare"),
  /** without a token the notifications are made but only shown in the app */
  TELEGRAM_BOT_TOKEN: z
    .string()
    .regex(/^\d+:[\w-]{3,}$/, "looks like 123456:ABC-DEF")
    .optional(),
  /** `off` keeps the worker silent; what the owner sets in the interface wins over it (ADR-0028) */
  TELEGRAM_MODE: z.enum(["webhook", "polling", "off"]).optional(),
  TELEGRAM_API_ROOT: z.url().optional(),
  /** the public address of the hub, named to the push services as the sender */
  PUBLIC_URL: z.url().optional(),
  /** sources of the built-in modules, upgraded from on start; by default `modules/` next to the apps */
  BUILTIN_MODULES_DIR: z.string().startsWith("/", "must be an absolute path").optional(),
  ...artifactEnvShape,
  ...updatesEnvShape,
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
});

export type WorkerEnv = z.output<typeof workerEnvSchema>;

export const DEFAULT_TELEMETRY_URL = "https://statscol.seeeroy.ru/save_mosaicone";

// only a production run gets the author's collector, so that development and tests never reach it
export const telemetryUrl = (
  env: Pick<WorkerEnv, "NODE_ENV" | "MOSAIC_TELEMETRY_URL">,
): string | undefined =>
  env.MOSAIC_TELEMETRY_URL ?? (env.NODE_ENV === "production" ? DEFAULT_TELEMETRY_URL : undefined);

export const readWorkerEnv = (source?: Record<string, string | undefined>): WorkerEnv =>
  loadEnv(workerEnvSchema, source);
