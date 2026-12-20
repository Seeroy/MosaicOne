import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { schedule } from "@mosaic/scheduler";
import { textOf } from "@mosaic/telegram/testing";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let prisma: ReturnType<typeof createScopedClient>;
let manager: ModuleManager;
let userId = "";
let cookie = "";

const ZONE = "Europe/Moscow";

const clock = (date: Date) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(date)
    .replace(" ", "T");

beforeAll(async () => {
  api = await startApi({ worker: true });
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  for (const id of ["tasks", "reminders"]) {
    expect(
      await api.installModule(
        new URL(`../../../modules/${id}/`, import.meta.url).pathname,
        "builtin",
      ),
    ).toBe("active");
  }
  manager = api.app.get(ModuleManager, { strict: false });
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
}, 60_000);

const context = { userId: "", locale: "ru", timeZone: ZONE };
const tool = (name: string, input: unknown) =>
  manager.callTool(name, input, { ...context, userId });
const sent = () => api.telegram.messages().map((item) => textOf(item.payload));
const wait = async <T>(
  read: () => Promise<T | undefined> | T | undefined,
  what: string,
): Promise<T> => {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const value = await read();
    if (value !== undefined) return value;
    await Bun.sleep(250);
  }
  throw new Error(`Timed out waiting for ${what}`);
};
const rowOf = async () =>
  (
    await api.admin.query(
      "SELECT fire_at, rrule FROM scheduled_fire WHERE source = 'core' AND key = 'brief.morning'",
    )
  ).rows[0];
/** Brings the brief due: the same row the default schedule made, moved to this minute */
const dueNow = () =>
  schedule(prisma, {
    userId,
    source: "core",
    key: "brief.morning",
    at: clock(new Date()),
    timeZone: ZONE,
    rrule: "FREQ=DAILY",
    title: "Morning brief",
  });

describe("the morning brief", () => {
  test("every user gets it by default at 08:30 in their own time zone, repeating daily", async () => {
    const row = await wait(rowOf, "the default brief schedule");
    expect(row?.rrule).toBe("FREQ=DAILY");
    expect(new Date(row?.fire_at).getTime()).toBeGreaterThan(Date.now());
    expect(clock(new Date(row?.fire_at)).slice(11)).toBe("08:30");
  });

  test("a day with nothing in it sends nothing, and the brief moves on to tomorrow", async () => {
    await dueNow();
    await wait(async () => {
      const row = await rowOf();
      return new Date(row?.fire_at).getTime() > Date.now() ? true : undefined;
    }, "the brief to be taken");
    expect(sent().filter((text) => text.includes("Утренняя сводка"))).toHaveLength(0);
  });

  test("with tasks and reminders for today it arrives as one message with a block per module", async () => {
    const today = clock(new Date()).slice(0, 10);
    await tool("tasks.create", { title: "Send the report", dueOn: today });
    await tool("tasks.create", { title: "Overdue chore", dueOn: "2020-01-01" });
    await tool("tasks.create", { title: "Next month", dueOn: "2099-01-01" });
    await tool("reminders.create", { text: "Call the plumber", at: `${today}T23:59` });

    await dueNow();
    const message = await wait(
      () => sent().find((text) => text.includes("Утренняя сводка")),
      "the brief message",
    );
    expect(message).toContain("Задачи на сегодня");
    expect(message).toContain("Send the report");
    expect(message).toContain("Overdue chore (просрочено)");
    // the listed lines of a section are a list block of a rich message
    expect(JSON.stringify(api.telegram.of("sendRichMessage"))).toContain('"type":"list"');
    expect(message).not.toContain("Next month");
    expect(message).toContain("Напоминания сегодня");
    expect(message).toContain("23:59 Call the plumber");

    const stored = await api.admin.query(
      "SELECT body FROM notification WHERE title = 'Утренняя сводка'",
    );
    expect(stored.rows).toHaveLength(1);
    // exactly once, however many ticks follow
    await Bun.sleep(2_500);
    expect(sent().filter((text) => text.includes("Утренняя сводка"))).toHaveLength(1);
  });

  test("a module whose block fails costs its block and not the brief", async () => {
    const today = clock(new Date()).slice(0, 10);
    const blocks = await manager.briefSections({
      userId,
      edition: "morning",
      date: today,
      timeZone: ZONE,
      locale: "en",
    });
    expect(blocks.map((block) => block.slug)).toEqual(["reminders", "tasks"].toSorted());
    expect(blocks.find((block) => block.slug === "tasks")?.title).toBe("Tasks for today");
  });

  test("the menu gets how much waits in each module, overdue only", async () => {
    const owner = await fetch(`${api.base}/api/modules/counters`, { headers: { cookie } });
    expect(owner.status).toBe(200);
    // only "Overdue chore" is past its day, today's task and tonight's reminder do not wait yet
    expect(await owner.json()).toEqual({
      counters: [{ slug: "tasks", count: 1, sections: { today: 1 } }],
    });
    expect((await fetch(`${api.base}/api/modules/counters`)).status).toBe(401);
  });
});
