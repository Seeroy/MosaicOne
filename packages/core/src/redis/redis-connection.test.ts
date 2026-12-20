import { describe, expect, test } from "bun:test";
import {
  checkRedis,
  RedisConnectionError,
  redisConnectionOptions,
  redisProblemCode,
  redisTarget,
} from "./redis-connection.ts";

describe("redisConnectionOptions", () => {
  test("takes the password and the port from the address", () => {
    expect(redisConnectionOptions("redis://:s3cr%2Ft@redis:6380/2")).toEqual({
      host: "redis",
      port: 6380,
      password: "s3cr/t",
      db: 2,
    });
  });

  test("an address without a password has no password key", () => {
    expect(redisConnectionOptions("redis://localhost:6379")).toEqual({
      host: "localhost",
      port: 6379,
    });
  });

  test("rediss turns on TLS", () => {
    expect(redisConnectionOptions("rediss://u:p@host").tls).toEqual({});
  });
});

describe("redisProblemCode", () => {
  test("tells a missing password from a wrong one", () => {
    expect(redisProblemCode(new Error("NOAUTH Authentication required."))).toBe(
      "REDIS_AUTH_REQUIRED",
    );
    expect(
      redisProblemCode(
        new Error("NOAUTH HELLO must be called with the client already authenticated"),
      ),
    ).toBe("REDIS_AUTH_REQUIRED");
    expect(redisProblemCode(new Error("WRONGPASS invalid username-password pair"))).toBe(
      "REDIS_AUTH_FAILED",
    );
    expect(redisProblemCode(new Error("connect ECONNREFUSED 127.0.0.1:1"))).toBe(
      "REDIS_UNREACHABLE",
    );
    expect(redisProblemCode(new Error("boom"))).toBeUndefined();
  });
});

describe("redisTarget", () => {
  test("never carries the password", () => {
    expect(redisTarget("redis://:hunter2hunter2@redis:6379")).toBe("redis://redis:6379");
  });
});

describe("checkRedis", () => {
  test("names an unreachable server without leaking the password", async () => {
    const error = await checkRedis("redis://:hunter2hunter2@127.0.0.1:1", 500).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(RedisConnectionError);
    if (!(error instanceof RedisConnectionError)) return;
    expect(error.code).toBe("REDIS_UNREACHABLE");
    expect(`${error.message} ${String(error.cause)}`).not.toContain("hunter2");
  });
});
