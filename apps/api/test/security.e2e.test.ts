import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { totpCode, totpStep } from "@mosaic/core";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";
let secret = "";
let recovery: string[] = [];

const Problem = z.object({
  code: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});
const Status = z.object({
  totpEnabled: z.boolean(),
  recoveryCodesLeft: z.number(),
  stepUpUntil: z.string().nullable(),
});

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);
const status = async () => Status.parse(await (await call("GET", "/security/status")).json());
const codeAt = (offsetSteps: number): string =>
  totpCode(secret, totpStep(new Date()) + offsetSteps);
const newToken = () => call("POST", "/tokens", { name: "T", permissions: { modules: "read" } });

describe("the second factor", () => {
  test("while the factor is off a dangerous action asks for no code", async () => {
    expect((await newToken()).status).toBe(201);
    expect((await call("POST", "/security/recovery-codes")).status).not.toBe(200);
  });

  test("setup needs a right code; enabling gives ten recovery codes and opens the step-up", async () => {
    secret = z
      .object({ secret: z.string() })
      .parse(await (await call("POST", "/security/totp/setup")).json()).secret;
    expect((await call("POST", "/security/totp/enable", { code: "000000" })).status).toBe(401);
    const enabled = await call("POST", "/security/totp/enable", { code: codeAt(0) });
    expect(enabled.status).toBe(200);
    recovery = z
      .object({ recoveryCodes: z.array(z.string()) })
      .parse(await enabled.json()).recoveryCodes;
    expect(recovery).toHaveLength(10);
    expect(await status()).toMatchObject({ totpEnabled: true, recoveryCodesLeft: 10 });
    expect((await status()).stepUpUntil).not.toBeNull();
    expect((await call("POST", "/security/totp/setup")).status).toBe(409);
    // the secret and the codes are sealed or hashed
    const row = await api.admin.query('SELECT totp_secret FROM "user" LIMIT 1');
    expect(String(row.rows[0]?.totp_secret)).not.toContain(secret);
    const hashes = await api.admin.query("SELECT code_hash FROM recovery_code");
    expect(hashes.rows.map((item) => String(item.code_hash)).join()).not.toContain(recovery[0]);
  });

  test("the step-up closes after ten minutes and opens again with a fresh code, not a replayed one", async () => {
    await api.admin.query("UPDATE session SET step_up_until = now() - interval '1 minute'");
    expect(Problem.parse(await (await newToken()).json())).toMatchObject({
      code: "STEP_UP_REQUIRED",
    });

    // the code of the step used to enable is spent; the next step's code is accepted once
    expect((await call("POST", "/security/step-up", { code: codeAt(0) })).status).toBe(401);
    expect((await call("POST", "/security/step-up", { code: codeAt(1) })).status).toBe(200);
    expect((await newToken()).status).toBe(201);
    expect((await call("POST", "/security/step-up", { code: codeAt(1) })).status).toBe(401);
  });

  test("a recovery code works once", async () => {
    await api.admin.query("UPDATE session SET step_up_until = NULL");
    expect((await call("POST", "/security/step-up", { recoveryCode: recovery[0] })).status).toBe(
      200,
    );
    await api.admin.query("UPDATE session SET step_up_until = NULL");
    expect((await call("POST", "/security/step-up", { recoveryCode: recovery[0] })).status).toBe(
      401,
    );
    expect((await status()).recoveryCodesLeft).toBe(9);
  });

  test("wrong codes are throttled; turning the factor off needs the step-up and clears everything", async () => {
    await api.resetLimits();
    await api.admin.query("UPDATE session SET step_up_until = NULL");
    const results: number[] = [];
    for (let i = 0; i < 6; i += 1)
      results.push((await call("POST", "/security/step-up", { code: "111111" })).status);
    expect(results.at(-1)).toBe(429);

    await api.resetLimits();
    expect((await call("DELETE", "/security/totp")).status).toBe(403);
    expect((await call("POST", "/security/step-up", { recoveryCode: recovery[1] })).status).toBe(
      200,
    );
    expect((await call("DELETE", "/security/totp")).status).toBe(204);
    expect(await status()).toMatchObject({ totpEnabled: false, recoveryCodesLeft: 0 });
  });
});
