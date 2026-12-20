import { describe, expect, test } from "bun:test";
import { DEFAULT_TELEMETRY_URL, readWorkerEnv, telemetryUrl } from "./env.ts";

const base = {
  SECRETS_ENCRYPTION_KEY: Buffer.alloc(32).toString("base64"),
  MODULES_DATA_DIR: "/tmp/mosaic",
  DATABASE_URL: "postgresql://mosaic:mosaic@localhost:5432/mosaic",
  REDIS_URL: "redis://localhost:6379",
};

const url = (source: Record<string, string>): string | undefined =>
  telemetryUrl(readWorkerEnv({ ...base, ...source }));

describe("worker env", () => {
  test("defaults the health port", () => {
    expect(readWorkerEnv(base).WORKER_HEALTH_PORT).toBe(4001);
  });

  test("SearXNG is optional and the pause per site defaults to a second", () => {
    const env = readWorkerEnv(base);
    expect(env.SEARXNG_URL).toBeUndefined();
    expect(env.WEB_DOMAIN_INTERVAL_MS).toBe(1000);
    expect(readWorkerEnv({ ...base, SEARXNG_URL: "http://searxng:8080" }).SEARXNG_URL).toBe(
      "http://searxng:8080",
    );
  });

  test("only a production run gets the default collector of the statistics", () => {
    // an unset NODE_ENV is `bun run dev` or a run from sources
    expect(url({})).toBeUndefined();
    expect(url({ NODE_ENV: "development" })).toBeUndefined();
    expect(url({ NODE_ENV: "test" })).toBeUndefined();
    expect(url({ NODE_ENV: "production" })).toBe(DEFAULT_TELEMETRY_URL);
    // compose passes an empty value when the owner set none
    expect(url({ NODE_ENV: "production", MOSAIC_TELEMETRY_URL: "" })).toBe(DEFAULT_TELEMETRY_URL);
    for (const NODE_ENV of ["development", "production"]) {
      expect(url({ NODE_ENV, MOSAIC_TELEMETRY_URL: "https://stats.acme.test/report" })).toBe(
        "https://stats.acme.test/report",
      );
    }
  });

  test("lists every invalid variable at once", () => {
    expect(() => readWorkerEnv({ DATABASE_URL: "nope" })).toThrow(/DATABASE_URL[\s\S]*REDIS_URL/);
  });
});
