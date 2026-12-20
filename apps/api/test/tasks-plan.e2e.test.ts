import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import { type ApiHarness, OWNER_TELEGRAM_ID, postUpdate, signIn, startApi } from "./harness.ts";

const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
const ZONE = "Europe/Moscow";
// a Monday far ahead: nothing here depends on the clock of the machine
const DAY = "2030-03-04";

let api: ApiHarness;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const Created = z.object({ id: z.string() });
const Plan = z.object({
  blocks: z.array(z.object({ taskId: z.string(), start: z.string(), end: z.string() })),
  unplaced: z.array(z.object({ taskId: z.string(), reason: z.string() })),
  draftId: z.string().optional(),
});
const Week = z.object({
  days: z.array(z.object({ date: z.string(), tasks: z.array(z.object({ taskId: z.string() })) })),
  draftId: z.string(),
});
const Action = z.object({ outcome: z.string(), draft: z.object({ id: z.string() }).nullable() });
const Items = z.object({
  items: z.array(z.object({ layer: z.string(), id: z.string(), start: z.string() })),
});
const Keyboard = z.object({
  inline_keyboard: z.array(
    z.array(z.object({ text: z.string(), callback_data: z.string().optional() })),
  ),
});
const Automations = z.object({
  automations: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      key: z.string(),
      time: z.string().nullable(),
      editable: z.boolean(),
    }),
  ),
});

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  await api.admin.query('UPDATE "user" SET timezone = $1, language = $2', [ZONE, "ru"]);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  expect(
    await api.installModule(
      new URL("../../../modules/tasks/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const core = (method: string, path: string, body?: unknown) =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
const tool = (name: string, input: unknown) =>
  manager.callTool(name, input, { userId, locale: "ru", timeZone: ZONE });
const make = async (title: string, extra: Record<string, unknown>) =>
  Created.parse(await tool("tasks.create", { title, ...extra })).id;
const layer = async (day: string) =>
  Items.parse(
    await (await core("GET", `/calendar/layers/items?from=${day}&to=${day}`)).json(),
  ).items.filter((item) => item.layer === "tasks.plan");
const task = async (id: string) =>
  (
    await api.admin.query(
      "SELECT due_on::text, planned_start, planned_minutes FROM mod_tasks.task WHERE id = $1",
      [id],
    )
  ).rows[0];

async function until<T>(look: () => T | undefined | Promise<T | undefined>): Promise<T> {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const found = await look();
    if (found !== undefined) return found;
    await Bun.sleep(100);
  }
  throw new Error(`nothing happened: ${JSON.stringify(api.telegram.calls)}`);
}

const buttonsOf = (payload: Record<string, unknown>): string[] => {
  const parsed = Keyboard.safeParse(payload["reply_markup"]);
  return parsed.success
    ? parsed.data.inline_keyboard.flat().flatMap((button) => button.callback_data ?? [])
    : [];
};

let updateId = 9000;
const press = (data: string) =>
  postUpdate(api, SECRET, {
    update_id: (updateId += 1),
    callback_query: {
      id: `cb${updateId}`,
      chat_instance: "ci",
      from: { id: OWNER, is_bot: false, first_name: "Alex" },
      data,
      message: { message_id: 7, date: 0, chat: { id: OWNER, type: "private" }, text: "card" },
    },
  });

describe("the day plan", () => {
  let report = "";
  let call = "";
  let plants = "";

  test("tasks are laid around the calendar as a draft, and nothing is written before the yes", async () => {
    report = await make("Report for Acme", { dueOn: "2030-03-01", estimateMinutes: 60 });
    call = await make("Call Acme", { dueOn: DAY, priority: 3, estimateMinutes: 30 });
    plants = await make("Water the plants", { dueOn: DAY });
    const event = await core("POST", "/calendar/events", {
      title: "Standup",
      start: `${DAY}T10:00`,
      end: `${DAY}T11:00`,
      timeZone: ZONE,
    });
    expect(event.status).toBe(201);

    const plan = Plan.parse(await tool("tasks.plan_day", { date: DAY }));
    expect(plan.blocks.map((block) => [block.taskId, block.start, block.end])).toEqual([
      [report, "11:10", "12:10"],
      [call, "12:20", "12:50"],
      [plants, "14:00", "14:30"],
    ]);
    expect(await layer(DAY)).toEqual([]);

    // asking again replaces the waiting card instead of piling up another
    const again = Plan.parse(await tool("tasks.plan_day", { date: DAY, order: [plants] }));
    expect(again.blocks[0]?.taskId).toBe(plants);
    const waiting = await api.admin.query(
      "SELECT id FROM module_draft WHERE module_slug = 'tasks' AND status = 'pending'",
    );
    expect(waiting.rows.map((row) => row.id)).toEqual([again.draftId]);

    const decided = await core("POST", `/drafts/${again.draftId}/decision`, { approve: true });
    expect(decided.status).toBeLessThan(300);
    expect((await layer(DAY)).map((item) => item.start)).toEqual([
      `${DAY}T11:10`,
      `${DAY}T11:50`,
      `${DAY}T14:00`,
    ]);
  });

  test("a block is dragged on the calendar; accepting another plan is undone", async () => {
    const moved = await core("POST", "/calendar/layers/tasks.plan/changes", {
      itemId: call,
      kind: "move",
      allDay: false,
      start: `${DAY}T16:00`,
      end: `${DAY}T16:45`,
    });
    expect(moved.status).toBe(204);
    expect((await task(call))?.planned_minutes).toBe(45);

    const accepted = Action.parse(
      await (
        await core("POST", "/module-actions", {
          module: "tasks",
          tool: "tasks.accept_plan",
          input: { date: DAY, blocks: [{ taskId: report, start: "09:00", minutes: 30 }] },
        })
      ).json(),
    );
    expect(accepted.outcome).toBe("done");
    expect((await layer(DAY)).map((item) => item.id)).toEqual([report]);

    expect((await core("POST", `/drafts/${accepted.draft?.id}/undo`)).status).toBeLessThan(300);
    expect((await layer(DAY)).map((item) => item.id).toSorted()).toEqual(
      [report, call, plants].toSorted(),
    );
  });

  test("the evening asks about what stayed open, and a button of the message moves it", async () => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: ZONE });
    const left = await make("Left over", { dueOn: today });
    await tool("tasks.accept_plan", {
      date: today,
      blocks: [{ taskId: left, start: "00:00", minutes: 5 }],
    });
    api.telegram.clear();

    const ran = await core("POST", "/automations/module/tasks/carry-over/run");
    expect(ran.status).toBe(202);
    const sent = await until(() =>
      api.telegram.messages().find((message) => textOf(message.payload).includes("Left over")),
    );
    const [toTomorrow] = buttonsOf(sent.payload).filter((data) => data.startsWith("na:"));
    expect(toTomorrow).toBeDefined();

    expect((await press(toTomorrow ?? "")).status).toBe(200);
    const row = await task(left);
    expect(row?.planned_start).toBeNull();
    expect(row?.due_on > today).toBe(true);

    const edited = await until(() => api.telegram.of("editMessageText").at(-1));
    const undo = buttonsOf(edited.payload).find((data) => data.startsWith("nu:"));
    expect((await press(undo ?? "")).status).toBe(200);
    expect((await task(left))?.planned_minutes).toBe(5);
  });

  test("the time of the evening question is the owner's to move", async () => {
    const find = async () =>
      Automations.parse(await (await core("GET", "/automations")).json()).automations.find(
        (item) => item.source === "automation:tasks",
      );
    const before = await find();
    expect(before).toMatchObject({ key: "carry-over", time: "20:30", editable: true });
    expect((await core("PATCH", `/automations/${before?.id}`, { time: "21:15" })).status).toBe(200);
    expect((await find())?.time).toBe("21:15");
  });

  test("the week plan moves due days only once accepted", async () => {
    const heavy = await make("Quarterly numbers", { dueOn: "2030-04-03", estimateMinutes: 240 });
    const also = await make("Tax papers", { dueOn: "2030-04-03", estimateMinutes: 240 });
    const week = Week.parse(await tool("tasks.plan_week", { from: "2030-04-01" }));
    const dayOf = (id: string) =>
      week.days.find((day) => day.tasks.some((entry) => entry.taskId === id))?.date;
    const days = [dayOf(heavy), dayOf(also)].toSorted();
    expect(days).toEqual(["2030-04-02", "2030-04-03"]);
    expect((await task(also))?.due_on).toBe("2030-04-03");

    expect(
      (await core("POST", `/drafts/${week.draftId}/decision`, { approve: true })).status,
    ).toBeLessThan(300);
    expect([(await task(heavy))?.due_on, (await task(also))?.due_on].toSorted()).toEqual(days);
  });
});

describe("the goals of a day", () => {
  const DATE = "2029-01-08";
  const Goals = z.object({
    done: z.number(),
    total: z.number(),
    goals: z.array(z.object({ id: z.string(), pinned: z.boolean() })),
  });
  const goals = async () => Goals.parse(await tool("tasks.goals", { date: DATE }));

  test("are picked, pinned, taken out and put back by Undo", async () => {
    await api.admin.query("DELETE FROM mod_tasks.task");
    const ids: string[] = [];
    for (const priority of [3, 2, 1, 0, 0, 0])
      ids.push(await make(`goal ${ids.length}`, { dueOn: "2029-01-02", priority }));
    const last = ids.at(-1) ?? "";
    expect((await goals()).goals.map((goal) => goal.id)).toEqual(ids.slice(0, 5));

    const pinned = Action.parse(
      await (
        await core("POST", "/module-actions", {
          module: "tasks",
          tool: "tasks.set_goals",
          input: { date: DATE, pin: [last], remove: [ids[0]] },
        })
      ).json(),
    );
    expect((await goals()).goals.map((goal) => goal.id)).toEqual([last, ...ids.slice(1, 5)]);
    // the day plan puts the goals first, in their order
    const plan = Plan.parse(await tool("tasks.plan_day", { date: DATE, draft: false }));
    expect(plan.blocks[0]?.taskId).toBe(last);

    expect((await core("POST", `/drafts/${pinned.draft?.id}/undo`)).status).toBeLessThan(300);
    expect((await goals()).goals.map((goal) => goal.id)).toEqual(ids.slice(0, 5));

    const unknown = await fetch(`${api.base}/api/m/tasks/goals?date=${DATE}`, {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ taskId: "0b9f0f2e-0001-7000-8000-000000000009", state: "pinned" }),
    });
    expect(unknown.status).toBe(404);
  });
});
