import { afterAll, beforeAll, expect, test } from "bun:test";
import { z } from "zod";
import { SecretBox, totpCode, totpStep } from "@mosaic/core";
import { SETTINGS_BOX } from "../src/modules/module-settings.controller.ts";
import { apiCall, type ApiHarness, signIn, startApi } from "./harness.ts";

let api: ApiHarness;
let session: string;
const call = apiCall(
  () => api.base,
  () => session,
);
const path = "/api/data/settings";
const TOTP = z.object({ secret: z.string() });
const ARCHIVE_CONTEXT = "mosaic/settings-transfer/v1";

beforeAll(async () => {
  api = await startApi();
  session = await signIn(api);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

test("settings archives require a fresh code and reseal secrets after import", async () => {
  const setup = await call("POST", "/api/security/totp/setup");
  expect(setup.status).toBe(200);
  const { secret } = TOTP.parse(await setup.json());
  const enabled = await call("POST", "/api/security/totp/enable", {
    code: totpCode(secret, totpStep(new Date())),
  });
  expect(enabled.status).toBe(200);
  await api.admin.query("UPDATE session SET step_up_until = NULL");
  expect((await call("POST", `${path}/export`)).status).toBe(403);
  expect((await call("POST", `${path}/import`, { archive: "garbled" })).status).toBe(403);
  await api.admin.query("UPDATE session SET step_up_until = now() + interval '10 minutes'");

  const dest = api.app.get<SecretBox>(SETTINGS_BOX);
  await api.admin.query(
    "INSERT INTO module_secret (module_slug, name, sealed, updated_at) VALUES ('acme', 'token', $1, now())",
    [dest.seal("example-secret")],
  );
  const tabs = ["home", "module:acme", "calendar", "artifacts", "notifications"];
  const layoutPath = "/api/appearance/mobile-navigation";
  expect((await call("PUT", layoutPath, { tabs, showLabels: false })).status).toBe(200);
  expect((await call("PUT", layoutPath, { tabs: [...tabs, "memory"] })).status).toBe(400);
  expect((await call("PUT", layoutPath, { tabs: ["home", "home"] })).status).toBe(400);
  const exported = await call("POST", `${path}/export`);
  if (!exported.ok) throw new Error(await exported.text());
  const archive = await exported.text();
  expect(exported.headers.get("cache-control")).toBe("no-store");
  expect(archive).not.toContain("example-secret");

  const payload = z
    .object({
      tables: z.looseObject({
        module_secret: z.array(z.looseObject({ sealed: z.string() })),
        user_setting: z.array(z.unknown()),
      }),
    })
    .loose()
    .parse(JSON.parse(dest.open(archive, ARCHIVE_CONTEXT).plain));
  const sourceKey = Buffer.alloc(32, 23).toString("base64");
  const source = new SecretBox(sourceKey);
  for (const row of payload.tables.module_secret) {
    row.sealed = source.seal(dest.open(row.sealed).plain);
  }
  const differentKeyArchive = source.seal(
    JSON.stringify({
      ...payload,
      tables: {
        module_secret: payload.tables.module_secret,
        user_setting: payload.tables.user_setting,
      },
    }),
    ARCHIVE_CONTEXT,
  );

  await api.admin.query("DELETE FROM module_secret WHERE module_slug = 'acme'");
  expect((await call("PUT", layoutPath, { tabs: null, showLabels: true })).status).toBe(200);
  expect((await call("POST", `${path}/import`, { archive: differentKeyArchive })).ok).toBe(false);
  const imported = await call("POST", `${path}/import`, {
    archive: differentKeyArchive,
    sourceKey,
  });
  if (!imported.ok) throw new Error(await imported.text());
  const found = await api.admin.query<{ sealed: string }>(
    "SELECT sealed FROM module_secret WHERE module_slug = 'acme' AND name = 'token'",
  );
  expect(dest.open(found.rows[0]?.sealed ?? "").plain).toBe("example-secret");
  const layout = await call("GET", layoutPath);
  expect(await layout.json()).toEqual({ tabs, showLabels: false, start: null });
});
