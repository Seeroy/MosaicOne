import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient, purgeAudit, runAsSystem } from "@mosaic/core";
import { ensureDailyJob } from "@mosaic/scheduler";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let cookie = "";

const Entry = z.object({
  id: z.string(),
  action: z.string(),
  category: z.string(),
  source: z.string(),
  result: z.string(),
  resourceName: z.string().nullable(),
  changes: z.array(z.object({ field: z.string() })),
});
const List = z.object({
  entries: z.array(Entry),
  nextCursor: z.string().nullable(),
  categories: z.array(z.string()),
  performers: z.object({
    all: z.number(),
    owner: z.number(),
    agent: z.number(),
    system: z.number(),
  }),
  total: z.number(),
});
const Exported = z.object({ filename: z.string(), contentType: z.string(), content: z.string() });
const Automation = z.object({ id: z.string() });

beforeAll(async () => {
  api = await startApi();
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  await ensureDailyJob(prisma, { key: "brief.morning", time: "08:30", title: "Morning brief" });
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

/** Entries are written after the answer is sent, so the test waits for them */
async function entries(query = ""): Promise<z.output<typeof List>> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const found = List.parse(await (await call("GET", `/audit${query}`)).json());
    if (found.entries.length > 0) return found;
    await Bun.sleep(100);
  }
  return List.parse(await (await call("GET", `/audit${query}`)).json());
}

describe("the audit log", () => {
  test("the sign-in is recorded, a labelled write carries its diff, a failed write is marked failed", async () => {
    const login = await entries("?category=auth");
    expect(login.entries[0]).toMatchObject({ action: "auth.login", result: "success" });

    const [first] = z
      .object({ automations: z.array(Automation) })
      .parse(await (await call("GET", "/automations")).json()).automations;
    await call("PATCH", `/automations/${first?.id}`, { paused: true });
    await call("PATCH", `/automations/${crypto.randomUUID()}`, { paused: true });
    await Bun.sleep(300);

    const found = await entries("?category=automation");
    const [failed, done] = found.entries;
    expect(failed).toMatchObject({ action: "automation.update", result: "failed" });
    expect(done).toMatchObject({
      action: "automation.update",
      result: "success",
      resourceName: "Morning brief",
    });
    expect(done?.changes.map((change) => change.field)).toEqual(["paused"]);
    // reads are not logged
    expect(found.entries.every((entry) => entry.action !== "GET /automations")).toBe(true);
    expect(found.categories).toEqual(expect.arrayContaining(["auth", "automation"]));
  });

  test("filters narrow the list and the cursor pages through it", async () => {
    const failedOnly = await entries("?result=failed");
    expect(failedOnly.entries.every((entry) => entry.result === "failed")).toBe(true);
    expect((await entries("?q=morning")).entries.length).toBeGreaterThan(0);
    expect((await entries("?q=zzz-nothing")).entries).toHaveLength(0);

    const page = List.parse(await (await call("GET", "/audit?limit=1")).json());
    expect(page.entries).toHaveLength(1);
    expect(page.nextCursor).not.toBeNull();
    const next = List.parse(
      await (await call("GET", `/audit?limit=1&cursor=${page.nextCursor}`)).json(),
    );
    expect(next.entries[0]?.id).not.toBe(page.entries[0]?.id);
  });

  test("an export is a file, in both formats, and is itself logged", async () => {
    const json = Exported.parse(
      await (await call("POST", "/audit/export", { format: "json" })).json(),
    );
    expect(json.contentType).toBe("application/json");
    expect(JSON.parse(json.content).length).toBeGreaterThan(0);
    const csv = Exported.parse(
      await (await call("POST", "/audit/export", { format: "csv" })).json(),
    );
    expect(csv.content.split("\n")[0]).toContain("action");
    expect(csv.content).toContain("auth.login");
    await Bun.sleep(300);
    expect(
      (await entries("?category=audit")).entries.some(
        (entry) => entry.action === "POST /audit/export",
      ),
    ).toBe(true);
  });

  test("the retention is the owner's to choose within bounds, and the change is logged", async () => {
    const Storage = z.object({
      retentionDays: z.number(),
      chosen: z.boolean(),
      entries: z.number(),
      oldestAt: z.string().nullable(),
    });
    const read = async () => Storage.parse(await (await call("GET", "/audit/storage")).json());
    expect(await read()).toMatchObject({ retentionDays: 365, chosen: false });
    expect((await read()).entries).toBeGreaterThan(0);

    expect((await call("PUT", "/audit/storage", { retentionDays: 1 })).status).toBe(400);
    expect((await call("PUT", "/audit/storage", { retentionDays: 90 })).status).toBe(200);
    expect(await read()).toMatchObject({ retentionDays: 90, chosen: true });
    await Bun.sleep(300);
    expect(
      (await entries("?category=security")).entries.some(
        (entry) => entry.action === "audit.retention",
      ),
    ).toBe(true);

    await call("PUT", "/audit/storage", { retentionDays: null });
    expect(await read()).toMatchObject({ retentionDays: 365, chosen: false });
  });

  test("with the second factor on only a shorter retention waits for a code", async () => {
    expect((await call("PUT", "/audit/storage", { retentionDays: 90 })).status).toBe(200);
    await api.admin.query("UPDATE \"user\" SET totp_enabled_at = now(), totp_secret = 'unused'");
    const refused = await call("PUT", "/audit/storage", { retentionDays: 30 });
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: "STEP_UP_REQUIRED" });
    expect((await call("PUT", "/audit/storage", { retentionDays: 180 })).status).toBe(200);
    await api.admin.query("UPDATE session SET step_up_until = now() + interval '10 minutes'");
    expect((await call("PUT", "/audit/storage", { retentionDays: 30 })).status).toBe(200);
    await api.admin.query('UPDATE "user" SET totp_enabled_at = NULL, totp_secret = NULL');
    await call("PUT", "/audit/storage", { retentionDays: null });
  });

  test("a run asked for by id is the only one listed", async () => {
    const response = await call("GET", `/logs/runs?runId=${crypto.randomUUID()}`);
    expect(await response.json()).toEqual({ runs: [], nextCursor: null });
  });

  test("the retention removes only what is old", async () => {
    await api.admin.query(
      "UPDATE audit_log SET created_at = now() - interval '400 days' WHERE action = 'auth.login'",
    );
    expect(await runAsSystem(() => purgeAudit(prisma, 365))).toBe(1);
    expect((await entries("?category=automation")).entries.length).toBeGreaterThan(0);
  });

  test("tells who did it apart and counts each of them under the other filters", async () => {
    const all = await entries();
    const { performers } = all;
    expect(performers.all).toBe(all.total);
    expect(performers.owner + performers.agent + performers.system).toBe(performers.all);
    const mine = await entries("?performer=owner&limit=100");
    expect(mine.entries).toHaveLength(Math.min(performers.owner, 100));
    // the counts stay those of every performer, so the tabs do not zero each other
    expect(mine.performers).toEqual(performers);
    const none = await entries("?q=no-such-action-anywhere");
    expect(none.performers.all).toBe(0);
    expect(none.total).toBe(all.total);
  });
});
