import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type ApiHarness, startApi } from "./harness.ts";

let api: ApiHarness;

beforeAll(async () => {
  api = await startApi();
}, 120_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("probes", () => {
  test("healthz answers without a session", async () => {
    const response = await fetch(`${api.base}/healthz`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  test("readyz checks postgres and redis", async () => {
    expect((await fetch(`${api.base}/readyz`)).status).toBe(200);
  });
});

describe("contract", () => {
  test("system info is public and validated by its schema", async () => {
    const response = await fetch(`${api.base}/api/system/info`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: "MosaicOne", version: "dev" });
  });

  test("errors are problem+json with a code and the request id", async () => {
    const response = await fetch(`${api.base}/api/auth/session`, {
      headers: { "x-request-id": "test-req-0001" },
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(await response.json()).toMatchObject({
      code: "UNAUTHENTICATED",
      requestId: "test-req-0001",
    });
  });
});
