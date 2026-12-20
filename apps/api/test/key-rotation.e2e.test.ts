import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient, SecretBox } from "@mosaic/core";
import { rotateSecrets } from "@mosaic/instance";
import { moduleDatabaseUrl } from "@mosaic/module-runtime";
import { Client } from "pg";
import { type ApiHarness, signIn, startApi } from "./harness.ts";

// the key the harness starts the api with
const previous = Buffer.alloc(32).toString("base64");
const current = Buffer.alloc(32, 7).toString("base64");
let api: ApiHarness;

beforeAll(async () => {
  api = await startApi();
  await signIn(api);
  await api.installPing();
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const stored = async (query: string): Promise<string> =>
  String((await api.admin.query(query)).rows[0]?.value);

describe("rotating the encryption key", () => {
  test("seals the stored secrets again and moves the module roles to the new key", async () => {
    const old = new SecretBox(previous);
    await api.admin.query('UPDATE "user" SET totp_secret = $1', [old.seal("JBSWY3DPEHPK3PXP")]);
    await api.admin.query(
      "INSERT INTO module_secret (module_slug, name, sealed, updated_at) VALUES ('ping', 'apiKey', $1, now()), ('ping', 'lost', 'v1.unknown.a.b.c', now())",
      [old.seal("sk-test-value")],
    );
    await api.admin.query(
      "INSERT INTO app_setting (key, value, updated_at) VALUES ('telegram.connection', $1, now())",
      [JSON.stringify({ token: old.seal("123456:test-token"), mode: "polling" })],
    );
    const prisma = createScopedClient(api.databaseUrl);

    const done = await rotateSecrets(prisma, api.admin, { current, previous });
    expect(done).toEqual({ resealed: 3, unreadable: ["module_secret ping.lost"], roles: 1 });
    const box = new SecretBox(current);
    expect(box.open(await stored('SELECT totp_secret AS value FROM "user"')).plain).toBe(
      "JBSWY3DPEHPK3PXP",
    );
    expect(
      box.open(await stored("SELECT sealed AS value FROM module_secret WHERE name = 'apiKey'"))
        .plain,
    ).toBe("sk-test-value");
    expect(
      box.open(
        await stored(
          "SELECT value->>'token' AS value FROM app_setting WHERE key = 'telegram.connection'",
        ),
      ).plain,
    ).toBe("123456:test-token");
    expect(
      await stored(
        "SELECT value->>'mode' AS value FROM app_setting WHERE key = 'telegram.connection'",
      ),
    ).toBe("polling");
    const role = new Client({
      connectionString: moduleDatabaseUrl(api.databaseUrl, current, "ping"),
    });
    await role.connect();
    await role.end();

    expect((await rotateSecrets(prisma, api.admin, { current, previous })).resealed).toBe(0);
    await prisma.$disconnect();
  });
});
