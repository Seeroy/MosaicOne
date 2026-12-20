import { Redis } from "ioredis";
import { redact } from "../logging/redact.ts";

/** Why the hub cannot use its Redis, named so the owner finds the fix in the docs */
export type RedisProblemCode = "REDIS_AUTH_REQUIRED" | "REDIS_AUTH_FAILED" | "REDIS_UNREACHABLE";

const HINTS = {
  REDIS_AUTH_REQUIRED:
    "Redis wants a password and REDIS_URL has none: put it in the address, redis://:<password>@host:6379 (with Docker, set REDIS_PASSWORD in docker/.env)",
  REDIS_AUTH_FAILED:
    "Redis refused the password in REDIS_URL: it has to match the one Redis was started with (REDIS_PASSWORD in docker/.env)",
  REDIS_UNREACHABLE: "Redis does not answer at the address in REDIS_URL",
} as const satisfies Record<RedisProblemCode, string>;

export class RedisConnectionError extends Error {
  override readonly name = "RedisConnectionError";

  constructor(
    readonly code: RedisProblemCode,
    target: string,
    cause?: unknown,
  ) {
    super(`${code}: ${HINTS[code]} (${target})`, { cause });
  }
}

/** Reads what the server said into one of our codes; undefined when it is not about access */
export function redisProblemCode(error: unknown): RedisProblemCode | undefined {
  const text = error instanceof Error ? error.message : String(error);
  if (/WRONGPASS|invalid username-password/i.test(text)) return "REDIS_AUTH_FAILED";
  if (/NOAUTH|Authentication required/i.test(text)) return "REDIS_AUTH_REQUIRED";
  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|timed out/i.test(text))
    return "REDIS_UNREACHABLE";
  return undefined;
}

/** The address without the password, for logs and error messages */
export function redisTarget(url: string): string {
  const { protocol, hostname, port } = new URL(url);
  return `${protocol}//${hostname}${port === "" ? "" : `:${port}`}`;
}

export interface RedisConnectionOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, never>;
}

/** The same address as ioredis options, so a password with odd characters needs no escaping by hand */
export function redisConnectionOptions(url: string): RedisConnectionOptions {
  const parsed = new URL(url);
  const db = Number(parsed.pathname.slice(1));
  return {
    host: parsed.hostname,
    port: parsed.port === "" ? 6379 : Number(parsed.port),
    ...(parsed.username === "" ? {} : { username: decodeURIComponent(parsed.username) }),
    ...(parsed.password === "" ? {} : { password: decodeURIComponent(parsed.password) }),
    ...(Number.isInteger(db) && db > 0 ? { db } : {}),
    ...(parsed.protocol === "rediss:" ? { tls: {} } : {}),
  };
}

/** Fails at start with a named reason instead of leaving queues to retry against a Redis that refuses them */
export async function checkRedis(url: string, timeoutMs = 5000): Promise<void> {
  const target = redisTarget(url);
  const redis = new Redis({
    ...redisConnectionOptions(url),
    lazyConnect: true,
    connectTimeout: timeoutMs,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null,
  });
  // with retries off the thrown error is only "Connection is closed", the server's own words come as an event
  let said: unknown;
  redis.on("error", (event: unknown) => {
    said = event;
  });
  try {
    await redis.connect();
    await redis.ping();
  } catch (error: unknown) {
    const reason = said ?? error;
    throw new RedisConnectionError(
      redisProblemCode(reason) ?? "REDIS_UNREACHABLE",
      target,
      new Error(redact(reason instanceof Error ? reason.message : String(reason))),
    );
  } finally {
    redis.disconnect();
  }
}
