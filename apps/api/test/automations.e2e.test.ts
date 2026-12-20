import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient } from "@mosaic/core";
import { ensureDailyJob, tick } from "@mosaic/scheduler";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let cookie = "";

const Automation = z.object({
  id: z.string(),
  source: z.string(),
  key: z.string(),
  time: z.string().nullable(),
  paused: z.boolean(),
  nextFireAt: z.coerce.date().nullable(),
  editable: z.boolean(),
});
const List = z.object({ automations: z.array(Automation) });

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
const list = async () => List.parse(await (await call("GET", "/automations")).json()).automations;

describe("the automations registry", () => {
  test("lists the morning brief with its time; a time can be moved, a bad one is refused", async () => {
    const [brief] = await list();
    expect(brief).toMatchObject({
      key: "brief.morning",
      time: "08:30",
      paused: false,
      editable: true,
    });

    const moved = Automation.parse(
      await (await call("PATCH", `/automations/${brief?.id}`, { time: "07:15" })).json(),
    );
    expect(moved.time).toBe("07:15");
    expect((await call("PATCH", `/automations/${brief?.id}`, { time: "25:00" })).status).toBe(400);
    expect((await call("PATCH", `/automations/${brief?.id}`, {})).status).toBe(400);
    expect(
      (await call("PATCH", `/automations/${crypto.randomUUID()}`, { paused: true })).status,
    ).toBe(404);
  });

  test("a paused job does not fire and is not made again; resuming skips the days it was off", async () => {
    const [brief] = await list();
    await call("PATCH", `/automations/${brief?.id}`, { paused: true });
    // a pass of the worker would recreate a missing row, a paused one stays as it is
    await ensureDailyJob(prisma, { key: "brief.morning", time: "08:30", title: "Morning brief" });
    expect((await list()).filter((item) => item.key === "brief.morning")).toHaveLength(1);

    const weekAhead = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await api.admin.query("UPDATE notification SET delivered_at = now()");
    expect(await tick(prisma, weekAhead)).toBe(0);

    const resumed = Automation.parse(
      await (await call("PATCH", `/automations/${brief?.id}`, { paused: false })).json(),
    );
    expect(resumed.paused).toBe(false);
    expect(resumed.nextFireAt && resumed.nextFireAt.getTime() > Date.now()).toBe(true);
  });
});
