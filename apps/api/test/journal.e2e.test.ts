import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { journalAutomation, writeBudget } from "@mosaic/agent";
import { createScopedClient } from "@mosaic/core";
import { Queue } from "bullmq";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let cookie = "";
let userId = "";

const Runs = z.object({
  runs: z.array(
    z.object({
      key: z.string(),
      status: z.string(),
      reason: z.string().nullable(),
      error: z.string().nullable(),
    }),
  ),
});

beforeAll(async () => {
  api = await startApi();
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

const get = async (path: string): Promise<unknown> =>
  (await fetch(`${api.base}/api${path}`, { headers: { cookie } })).json();

const run = (key: string, usesAi: boolean, work: () => Promise<unknown>) =>
  journalAutomation(
    prisma,
    {
      userId,
      source: "mod:acme",
      key,
      title: key,
      trigger: "schedule",
      usesAi,
      timeZone: "UTC",
    },
    work,
  );

describe("the journal of automations", () => {
  test("records a success and a failure with the reason cleaned of keys", async () => {
    await run("good", false, async () => {});
    await run("bad", false, () => Promise.reject(new Error("refused sk-secretsecret123")));
    const { runs } = Runs.parse(await get("/logs/automations"));
    expect(runs.map((item) => [item.key, item.status])).toEqual([
      ["bad", "failed"],
      ["good", "completed"],
    ]);
    expect(runs[0]?.error).toBe("refused sk-...");
  });

  test("a used-up limit stops the AI automations and only them", async () => {
    await writeBudget(prisma, userId, {
      period: "month",
      dailyRub: 1,
      periodRub: null,
      runRub: null,
    });
    await api.admin.query(
      "INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens, reasoning_tokens, cost_usd, cost_rub, source) VALUES ($1, 'chat', 'gpt-x', 1, 0, 1, 0, 0.1, 5, 'run:a')",
      [userId],
    );
    let worked = 0;
    const work = async (): Promise<void> => {
      worked += 1;
    };
    expect(await run("thinks", true, work)).toEqual({ status: "skipped", reason: "limit_day" });
    expect(await run("counts", false, work)).toEqual({ status: "completed" });
    expect(worked).toBe(1);
    const { runs } = Runs.parse(await get("/logs/automations?status=skipped"));
    expect(runs).toMatchObject([{ key: "thinks", reason: "limit_day" }]);
  });
});

describe("the queues", () => {
  test("any queue in Redis is listed with its counts", async () => {
    const queue = new Queue("acme-probe", { connection: { url: api.redisUrl } });
    await queue.add("job", { secret: "not shown" });
    const listed = z
      .object({ queues: z.array(z.object({ name: z.string(), waiting: z.number() })) })
      .parse(await get("/logs/queues"));
    expect(listed.queues.find((item) => item.name === "acme-probe")?.waiting).toBe(1);
    expect(JSON.stringify(listed)).not.toContain("not shown");
    await queue.close();
  });
});
