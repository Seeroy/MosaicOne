import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient, purgeSessions, totpCode, totpStep } from "@mosaic/core";
import { z } from "zod";
import { type ApiHarness, startApi, signIn as signInTo } from "./harness.ts";

let api: ApiHarness;
let first = "";
let second = "";

const Sessions = z.object({
  sessions: z.array(z.object({ id: z.string(), current: z.boolean() })),
});

async function signIn(userAgent: string): Promise<string> {
  await api.resetLimits();
  return signInTo(api, { userAgent });
}

beforeAll(async () => {
  api = await startApi();
  first = await signIn("Firefox 140 on Acme Linux");
  second = await signIn("Safari 26 on Acme Phone");
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = (cookie: string, method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

describe("sessions", () => {
  test("ending a session closes its open stream", async () => {
    // no worker in this harness, so the run stays queued and its stream stays open
    const conversation = z
      .object({ id: z.string() })
      .parse(await (await call(first, "GET", "/conversations/main")).json());
    const inserted = await api.admin.query(
      `INSERT INTO agent_run (user_id, conversation_id, trigger_message_id, status)
       SELECT user_id, id, uuidv7(), 'queued' FROM conversation WHERE id = $1 RETURNING id`,
      [conversation.id],
    );
    const runId = String(inserted.rows[0]?.id);
    const stream = await fetch(`${api.base}/api/runs/${runId}/stream`, {
      headers: { cookie: second },
    });
    expect(stream.status).toBe(200);
    const drained = stream.text().then(() => "closed");
    expect(await Promise.race([drained, Bun.sleep(1_000).then(() => "open")])).toBe("open");

    const other = Sessions.parse(
      await (await call(second, "GET", "/auth/sessions")).json(),
    ).sessions.find((session) => session.current);
    expect((await call(first, "DELETE", `/auth/sessions/${other?.id}`)).status).toBe(204);

    expect(await Promise.race([drained, Bun.sleep(5_000).then(() => "open")])).toBe("closed");
    expect((await call(second, "GET", "/auth/session")).status).toBe(401);
  }, 30_000);
});

describe("the encryption key", () => {
  test("is shown at once without a second factor, after a fresh code with one, and audited without the value", async () => {
    // with the second factor off nothing stands in the way (ADR-0042)
    expect((await call(first, "POST", "/security/encryption-key")).status).toBe(200);
    const { secret } = z
      .object({ secret: z.string() })
      .parse(await (await call(first, "POST", "/security/totp/setup")).json());
    await call(first, "POST", "/security/totp/enable", {
      code: totpCode(secret, totpStep(new Date())),
    });
    const revealed = await call(first, "POST", "/security/encryption-key");
    expect(revealed.status).toBe(200);
    expect(revealed.headers.get("cache-control")).toBe("no-store");
    const key = z.object({ name: z.string(), value: z.string() }).parse(await revealed.json());
    expect(key.value).toBe(Buffer.alloc(32).toString("base64"));
    await Bun.sleep(200);
    const rows = await api.admin.query(
      "SELECT * FROM audit_log WHERE action = 'security.key.reveal' AND result = 'success'",
    );
    expect(rows.rows).toHaveLength(2);
    expect(JSON.stringify(rows.rows)).not.toContain(key.value);
  });
});

describe("the sweep of ended sessions", () => {
  test("removes expired and revoked rows, and a device seen before stays known", async () => {
    const prisma = createScopedClient(api.databaseUrl);
    const count = async (where: string): Promise<number> =>
      Number((await api.admin.query(`SELECT count(*) FROM session WHERE ${where}`)).rows[0]?.count);
    await signIn("Opera 120 on Acme Tablet");
    await api.admin.query(
      "UPDATE session SET expires_at = now() - interval '1 minute' WHERE user_agent LIKE 'Opera%'",
    );
    const ended = await count("revoked_at IS NOT NULL OR expires_at <= now()");
    const live = await count("revoked_at IS NULL AND expires_at > now()");
    expect(ended).toBeGreaterThan(0);
    expect(await purgeSessions(prisma)).toBe(ended);
    expect(await count("true")).toBe(live);

    // the login entry is written just after the answer
    await Bun.sleep(300);
    const notices = async (): Promise<number> =>
      Number(
        (await api.admin.query("SELECT count(*) FROM notification WHERE critical")).rows[0]?.count,
      );
    const before = await notices();
    await signIn("Opera 121 on Acme Tablet");
    expect(await notices()).toBe(before);
    await prisma.$disconnect();
  });
});
