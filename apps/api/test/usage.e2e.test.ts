import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { checkBudgets } from "@mosaic/agent";
import { createScopedClient } from "@mosaic/core";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let cookie = "";
let userId = "";

const Money = z.object({ rub: z.number(), usd: z.number(), unknown: z.number() });
const Summary = z.object({
  today: Money,
  period: Money,
  forecastRub: z.number().nullable(),
  dailyLimitRub: z.number().nullable(),
  days: z.array(z.object({ date: z.string(), rub: z.number() })),
});
const Breakdown = z.object({
  by: z.string(),
  rows: z.array(
    z.object({ key: z.string(), rub: z.number(), calls: z.number(), unknown: z.number() }),
  ),
});

beforeAll(async () => {
  api = await startApi();
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  // three priced calls now, one without a price, one two days ago
  const insert = `INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens,
    reasoning_tokens, cost_usd, cost_rub, source, created_at) VALUES ($1, $2::ai_role_key, $3, 100, 0, 50, 0, $4, $5, $6, now() - $7::interval)`;
  for (const row of [
    ["chat", "gpt-x", 0.01, 1, "run:a", "0 minutes"],
    ["chat", "gpt-x", 0.02, 2, "run:b", "1 minutes"],
    ["fast", "mini-y", 0.005, 0.5, "module:notes", "2 minutes"],
    ["chat", "gpt-x", null, null, "run:c", "3 minutes"],
    ["chat", "gpt-x", 0.1, 10, "run:d", "2 days"],
  ]) {
    await api.admin.query(insert, [userId, ...row]);
  }
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const Top = z.object({
  chats: z.array(z.object({ id: z.string(), rub: z.number(), calls: z.number() })),
  jobs: z.array(z.unknown()),
});

describe("what spent the money", () => {
  test("lists the chats by cost, each with its id", async () => {
    const main = z
      .object({ id: z.string() })
      .parse(await (await call("GET", "/conversations/main")).json());
    const run = await api.admin.query(
      `INSERT INTO agent_run (user_id, conversation_id, trigger_message_id, status)
       VALUES ($1, $2, uuidv7(), 'completed') RETURNING id`,
      [userId, main.id],
    );
    await api.admin.query(
      "INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens, reasoning_tokens, cost_usd, cost_rub, source, created_at) VALUES ($1, 'chat', 'gpt-z', 1, 0, 1, 0, 0.01, 1, $2, now() - interval '20 days')",
      [userId, `run:${String(run.rows[0]?.id)}`],
    );
    const top = Top.parse(await (await call("GET", "/usage/top?days=30")).json());
    expect(top.chats).toEqual([{ id: main.id, rub: 1, calls: 1 }]);
    expect(top.jobs).toEqual([]);
    expect((await call("GET", "/ai/balances")).status).toBe(200);
    // the later tests count today and the last days only
    await api.admin.query("DELETE FROM ai_usage WHERE model = 'gpt-z'");
  });
});

describe("the provider's own currency", () => {
  test("is offered once something was billed in it, and sums only that", async () => {
    await api.admin.query(
      "INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens, reasoning_tokens, billed, billed_unit, source) VALUES ($1, 'chat', 'gpt-c', 1, 0, 1, 0, 4, 'credits', 'run:f')",
      [userId],
    );
    const Own = z.object({
      units: z.array(z.string()),
      today: z.object({ billed: z.number() }),
      days: z.array(z.object({ billed: z.number() })),
    });
    const plain = Own.parse(await (await call("GET", "/usage/summary?days=7")).json());
    expect(plain.units).toEqual(["credits"]);
    expect(plain.today.billed).toBe(0);
    const own = Own.parse(await (await call("GET", "/usage/summary?days=7&unit=credits")).json());
    expect(own.today.billed).toBe(4);
    expect(own.days.at(-1)?.billed).toBe(4);
    const rows = z
      .object({ rows: z.array(z.object({ key: z.string(), billed: z.number() })) })
      .parse(await (await call("GET", "/usage/breakdown?by=model&unit=credits")).json()).rows;
    expect(rows[0]).toEqual({ key: "gpt-c", billed: 4 });
    // the later tests count only what has a price
    await api.admin.query("DELETE FROM ai_usage WHERE model = 'gpt-c'");
  });
});

describe("usage and budget", () => {
  test("the summary adds priced calls, counts the unpriced apart and gives a gapless daily series", async () => {
    const summary = Summary.parse(await (await call("GET", "/usage/summary?days=7")).json());
    expect(summary.period.unknown).toBe(1);
    expect(summary.period.rub).toBeGreaterThanOrEqual(3.5);
    expect(summary.days).toHaveLength(7);
    // the last point is today
    expect(summary.days.at(-1)?.rub).toBeGreaterThanOrEqual(3.5);
    expect(summary.dailyLimitRub).toBeNull();
  });

  test("the breakdown groups by the chosen dimension, the dearest first", async () => {
    const byModel = Breakdown.parse(await (await call("GET", "/usage/breakdown?by=model")).json());
    expect(byModel.rows[0]).toMatchObject({ key: "gpt-x", calls: 4, unknown: 1 });
    const bySource = Breakdown.parse(
      await (await call("GET", "/usage/breakdown?by=source")).json(),
    );
    expect(bySource.rows.map((row) => row.key).toSorted()).toEqual(["module", "run"]);
    expect((await call("GET", "/usage/breakdown?by=nothing")).status).toBe(400);
  });

  test("limits are saved and logged, and a threshold is announced once", async () => {
    const saved = await call("PUT", "/usage/budget", {
      period: "month",
      dailyRub: 4,
      periodRub: null,
      runRub: null,
    });
    expect(saved.status).toBe(200);
    expect(
      (
        await call("PUT", "/usage/budget", {
          period: "month",
          dailyRub: -1,
          periodRub: null,
          runRub: null,
        })
      ).status,
    ).toBe(400);

    // today so far is at least 3.5 of 4: past 80%, not yet past 100%
    expect(await checkBudgets(prisma)).toBe(1);
    expect(await checkBudgets(prisma)).toBe(0);
    await api.admin.query(
      "INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens, reasoning_tokens, cost_usd, cost_rub, source) VALUES ($1, 'chat', 'gpt-x', 1, 0, 1, 0, 0.1, 5, 'run:e')",
      [userId],
    );
    expect(await checkBudgets(prisma)).toBe(1);
    expect(await checkBudgets(prisma)).toBe(0);
    const titles = (
      await api.admin.query("SELECT title FROM notification ORDER BY created_at")
    ).rows.map((row) => String(row.title));
    expect(titles[0]).toContain("80%");
    expect(titles[1]).toContain("100%");
  });
});
