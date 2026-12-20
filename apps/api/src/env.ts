import { artifactEnvShape } from "@mosaic/artifacts";
import { loadEnv } from "@mosaic/core";
import { updatesEnvShape } from "@mosaic/instance";
import { z } from "zod";
import { TRUSTED_PROXIES_PATTERN } from "./http/trust-proxy.ts";

const apiEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  API_PORT: z.coerce.number().int().min(0).max(65535).default(4000),
  /** where the owner opens MosaicOne, the only origin of cookie writes; a loopback one covers all its names */
  PUBLIC_URL: z.url(),
  /** Telegram ID used to bootstrap the first administrator (ADR-0074) */
  OWNER_TELEGRAM_ID: z.coerce.bigint().positive(),
  /** token from BotFather; without it the bot is off and sign-in cannot be confirmed from Telegram */
  TELEGRAM_BOT_TOKEN: z
    .string()
    .regex(/^\d+:[\w-]+$/, "looks like 123456:ABC-DEF")
    .optional(),
  /** webhook needs a public https PUBLIC_URL; polling suits local development; off disables the bot */
  TELEGRAM_MODE: z.enum(["webhook", "polling", "off"]).default("webhook"),
  /** points grammY at a fake Bot API in tests */
  TELEGRAM_API_ROOT: z.url().optional(),
  /** development only: AI endpoints on local and private addresses, plain http included */
  ALLOW_PRIVATE_AI_ENDPOINTS: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  /** an https-less provider on a public address; the key then travels in clear text */
  ALLOW_HTTP_AI_ENDPOINTS: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  /** proxies in front of the api: a number of hops or a list of addresses and CIDRs; unset trusts loopback only */
  TRUSTED_PROXIES: z
    .string()
    .regex(TRUSTED_PROXIES_PATTERN, "a number of hops or a comma separated list of addresses")
    .optional(),
  /** derives the Postgres passwords of module roles and seals secrets; openssl rand -base64 32 */
  SECRETS_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, "base64").length === 32, "must be 32 bytes in base64"),
  /** the key that was replaced: its secrets stay readable until `secrets:rotate` sealed them again */
  SECRETS_ENCRYPTION_KEY_PREVIOUS: z
    .string()
    .refine((value) => Buffer.from(value, "base64").length === 32, "must be 32 bytes in base64")
    .optional(),
  /** how often messages with buttons that wait to be sent are looked for; shortened by tests */
  TELEGRAM_SWEEP_MS: z.coerce.number().int().positive().default(3000),
  /** how often a Telegram reply that is being written is edited; shortened by tests */
  TELEGRAM_EDIT_INTERVAL_MS: z.coerce.number().int().positive().optional(),
  /** shared with the worker: unpacked packages and host sockets */
  MODULES_DATA_DIR: z.string().startsWith("/", "must be an absolute path"),
  /** sources of the built-in modules, upgraded from on start; by default `modules/` next to the apps */
  BUILTIN_MODULES_DIR: z.string().startsWith("/", "must be an absolute path").optional(),
  ...artifactEnvShape,
  ...updatesEnvShape,
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
});

export type ApiEnv = z.output<typeof apiEnvSchema>;

export const readApiEnv = (source?: Record<string, string | undefined>): ApiEnv =>
  loadEnv(apiEnvSchema, source);
