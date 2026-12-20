import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { loadEnv } from "./load-env.ts";

const schema = z.object({
  PORT: z.coerce.number().int().positive(),
  DATABASE_URL: z.url(),
});

describe("loadEnv", () => {
  test("returns parsed values when the environment is valid", () => {
    const env = loadEnv(schema, {
      PORT: "4000",
      DATABASE_URL: "postgresql://u:p@localhost:5432/db",
    });
    expect(env.PORT).toBe(4000);
  });

  test("lists every invalid variable in one error", () => {
    expect(() => loadEnv(schema, { PORT: "zero" })).toThrow(/PORT[\s\S]*DATABASE_URL/);
  });

  test("treats an empty value as unset", () => {
    const optional = z.object({ TOKEN: z.string().regex(/^\d+:/).optional() });
    expect(loadEnv(optional, { TOKEN: "" }).TOKEN).toBeUndefined();
  });
});

describe("loadEnv with a Redis address", () => {
  const redis = z.object({ REDIS_URL: z.url() });

  test("accepts a password inside the address and keeps it intact", () => {
    const env = loadEnv(redis, { REDIS_URL: "redis://:0a1b2c3d@redis:6379" });
    expect(new URL(env.REDIS_URL).password).toBe("0a1b2c3d");
  });

  test("an empty address is unset, so it is reported as missing", () => {
    expect(() => loadEnv(redis, { REDIS_URL: "" })).toThrow(/REDIS_URL/);
  });
});
