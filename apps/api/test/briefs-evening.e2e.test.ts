import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { ModuleManager } from "@mosaic/module-runtime";
import { createScopedClient } from "@mosaic/core";
import { schedule } from "@mosaic/scheduler";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  apiCall,
  type ApiHarness,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
  wait,
} from "./harness.ts";

setDefaultTimeout(60_000);

const ZONE = "Europe/Moscow";
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
const Id = z.object({ id: z.uuid() });
const Card = z.object({
  reminders: z.array(z.object({ id: z.uuid(), at: z.string(), done: z.boolean() })).nullable(),
});
const Inbox = z.object({
  notifications: z.array(
    z.object({
      id: z.string(),
      actions: z.array(z.object({ index: z.number(), navigate: z.string().optional() })).optional(),
    }),
  ),
});
const Pressed = z.object({
  outcome: z.enum(["done", "confirm", "unchanged"]),
  draft: z.object({ status: z.string() }).nullable(),
});
const Notice = z.object({ id: z.string(), body: z.string(), actions: z.unknown() });

let api: ApiHarness;
let fake: FakeOpenAi;
let prisma: ReturnType<typeof createScopedClient>;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const clock = (date: Date): string =>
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
const today = () => clock(new Date()).slice(0, 10);
const ahead = (hours: number) => clock(new Date(Date.now() + hours * 3_600_000));

const context = () => ({ userId, locale: "ru", timeZone: ZONE });
const tool = (name: string, input: unknown) => manager.callTool(name, input, context());
const undo = (name: string, input: unknown) => manager.undoTool(name, input, context());
const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);
const card = async (taskId: string) =>
  Card.parse(await (await call("GET", `/m/tasks/task?id=${taskId}`)).json());
const create = async (title: string, extra: Record<string, unknown> = {}) =>
  Id.parse(await tool("tasks.create", { title, ...extra })).id;

const rowOf = async () =>
  (
    await api.admin.query(
      "SELECT paused_at, fire_at FROM scheduled_fire WHERE source = 'core' AND key = 'brief.evening'",
    )
  ).rows[0];
const dueNow = async () => {
  await api.admin.query("DELETE FROM notification WHERE title = 'Вечерняя сводка'");
  await schedule(prisma, {
    userId,
    source: "core",
    key: "brief.evening",
    at: clock(new Date()),
    timeZone: ZONE,
    rrule: "FREQ=DAILY",
    title: "Evening brief",
  });
  await api.admin.query(
    "UPDATE scheduled_fire SET paused_at = NULL WHERE source = 'core' AND key = 'brief.evening'",
  );
};
const sentBrief = () =>
  wait(async () => {
    const found = await api.admin.query(
      "SELECT id, body, actions FROM notification WHERE title = 'Вечерняя сводка' AND delivered_at IS NOT NULL",
    );
    return found.rows[0] === undefined ? undefined : Notice.parse(found.rows[0]);
  }, "the evening brief to be delivered");
const press = (data: string) =>
  postUpdate(api, SECRET, {
    update_id: Math.floor(Math.random() * 1e9),
    callback_query: {
      id: crypto.randomUUID(),
      chat_instance: "1",
      data,
      from: { id: Number(OWNER_TELEGRAM_ID), is_bot: false, first_name: "Alex" },
      message: {
        message_id: 1,
        date: 0,
        text: "Вечерняя сводка",
        chat: { id: Number(OWNER_TELEGRAM_ID), type: "private", first_name: "Alex" },
      },
    },
  });

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  await api.admin.query('UPDATE "user" SET timezone = $1', [ZONE]);
  // tasks first and alone: it has to live without the module it can remind through
  for (const id of ["tasks"]) {
    expect(
      await api.installModule(
        new URL(`../../../modules/${id}/`, import.meta.url).pathname,
        "builtin",
      ),
    ).toBe("active");
  }
  manager = api.app.get(ModuleManager, { strict: false });
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("reminders about tasks", () => {
  test("without the module of reminders a task works and has none", async () => {
    const id = await create("Lonely");
    expect((await card(id)).reminders).toBeNull();
    await tool("tasks.complete", { id });
    expect(tool("tasks.remind", { id, at: ahead(48) })).rejects.toThrow("mosaic.reminders");
    const refused = await call("POST", `/m/tasks/task/reminders?id=${id}`, { at: ahead(48) });
    expect(refused.status).toBe(409);
  });

  test("a reminder leads to its task, follows its completion and is taken back by Undo", async () => {
    for (const id of ["reminders", "notes"]) {
      expect(
        await api.installModule(
          new URL(`../../../modules/${id}/`, import.meta.url).pathname,
          "builtin",
        ),
      ).toBe("active");
    }
    const id = await create("Renew the Acme pass");
    const at = ahead(48);
    await tool("tasks.remind", { id, at });
    expect((await card(id)).reminders).toMatchObject([{ at, done: false }]);
    expect(manager.linkOf({ type: "mosaic.tasks/task", id })).toBe(`/m/tasks/${id}`);

    await tool("tasks.complete", { id });
    expect((await card(id)).reminders).toMatchObject([{ done: true }]);
    await undo("tasks.complete", { id, done: true });
    expect((await card(id)).reminders).toMatchObject([{ done: false }]);

    await undo("tasks.remind", { id, at });
    expect((await card(id)).reminders).toEqual([]);

    const made = Id.parse(
      await (await call("POST", `/m/tasks/task/reminders?id=${id}`, { at })).json(),
    );
    const removed = await call("DELETE", `/m/tasks/task/reminders?id=${id}&reminder=${made.id}`);
    expect(removed.status).toBe(200);

    await tool("tasks.remind", { id, at });
    await tool("tasks.delete", { id });
    const left = await api.admin.query(
      "SELECT done_at FROM mod_reminders.reminder WHERE ref_id = $1",
      [id],
    );
    expect(left.rows).toHaveLength(1);
    expect(left.rows[0]?.done_at).not.toBeNull();
  });
});

const day = (offset: number) => ahead(offset * 24).slice(0, 10);
const about = async () =>
  (
    await api.admin.query(
      "SELECT ref_id, at, done_at IS NOT NULL AS done FROM mod_reminders.reminder WHERE text = 'Water the Acme plants' ORDER BY at",
    )
  ).rows;

describe("reminders of a repeating task", () => {
  test("the next instance gets them as many days later; taking the completion back takes them too", async () => {
    const id = await create("Water the Acme plants", { dueOn: today(), repeat: "FREQ=WEEKLY" });
    await tool("tasks.remind", { id, at: `${day(1)}T10:00` });
    await tool("tasks.complete", { id });
    expect(await about()).toMatchObject([
      { ref_id: id, done: true },
      { at: `${day(8)}T10:00`, done: false },
    ]);

    await undo("tasks.complete", { id, done: true });
    expect(await about()).toMatchObject([{ ref_id: id, done: false }]);
    await tool("tasks.delete", { id });
  });
});

describe("the evening brief", () => {
  test("is there for every user and switched off", async () => {
    const row = await wait(async () => (await rowOf()) ?? undefined, "the evening schedule");
    expect(row?.paused_at).not.toBeNull();
    expect(clock(new Date(row?.fire_at)).slice(11)).toBe("21:00");
  });

  test("names what stayed open, offers the carry-over of an accepted plan and works with the AI off", async () => {
    const planned = await create("Write the Acme report", { dueOn: today() });
    const done = await create("Water the plants", { dueOn: today() });
    await tool("tasks.complete", { id: done });
    await tool("notes.create", { title: "Shelf is 80 cm" });
    await tool("reminders.create", { text: "Call the plumber", at: ahead(24) });
    await tool("tasks.accept_plan", {
      date: today(),
      blocks: [{ taskId: planned, start: "23:00", minutes: 30 }],
    });

    await dueNow();
    const brief = await sentBrief();
    expect(brief.body).toContain("Задачи: что не закрыто");
    expect(brief.body).toContain("• Write the Acme report");
    expect(brief.body).toContain("Сделано сегодня: 2");
    expect(brief.body).toContain("• Shelf is 80 cm");
    expect(brief.body).toContain("Call the plumber");
    expect(JSON.stringify(brief.actions)).toContain("tasks.carry_over");

    // with the evening brief on, the plan of the day does not ask separately
    await manager.runAutomation("tasks", "carry-over", { ...context(), trigger: "manual" });
    const asked = await api.admin.query(
      "SELECT 1 FROM notification WHERE dedupe_key = 'carry-over'",
    );
    expect(asked.rows).toHaveLength(0);

    // the web shows the buttons too, without the input of their tools
    const listed = Inbox.parse(await (await call("GET", "/notifications")).json());
    const shown = listed.notifications.find((item) => item.id === brief.id);
    expect(shown?.actions?.map((button) => button.index)).toEqual([0, 1, 2]);
    expect(shown?.actions?.[1]?.navigate).toBe("/m/tasks");
    expect(JSON.stringify(shown)).not.toContain("carry_over");
    expect((await call("POST", `/notifications/${brief.id}/actions/1`)).status).toBe(404);

    // a button of the brief runs the tool of the module that made its block
    expect((await press(`na:${brief.id}:0`)).status).toBe(200);
    await wait(async () => {
      const row = await api.admin.query(
        "SELECT due_on::text AS due FROM mod_tasks.task WHERE id = $1",
        [planned],
      );
      return String(row.rows[0]?.due) > today() ? true : undefined;
    }, "the task to move to tomorrow");
    // the question is answered: its buttons are gone for the web as well
    await wait(async () => {
      const again = await call("POST", `/notifications/${brief.id}/actions/0`);
      return again.status === 404 ? true : undefined;
    }, "the buttons to go");
  });

  test("a button pressed in the web runs the tool; a read that proposes a draft asks first", async () => {
    await create("File the Acme taxes", { dueOn: today() });
    const inserted = await api.admin.query(
      `INSERT INTO notification (id, user_id, source, title, actions)
       VALUES (uuidv7(), $1, 'core', 'Утро', $2) RETURNING id`,
      [userId, JSON.stringify([{ label: "Plan", tool: "tasks.plan_day", input: {} }])],
    );
    const id = String(inserted.rows[0]?.id);
    const pressed = await call("POST", `/notifications/${id}/actions/0`);
    expect(pressed.status).toBe(200);
    const answer = Pressed.parse(await pressed.json());
    // late in the evening nothing may fit any more: then there is nothing to ask about
    if (answer.outcome === "confirm") expect(answer.draft?.status).toBe("pending");
    else expect(answer.draft).toBeNull();
  });

  test("the fast role puts a line on top; a model that fails costs the line only", async () => {
    const provider = Id.parse(
      await (
        await call("POST", "/ai/providers", {
          kind: "custom",
          name: "Acme AI",
          baseUrl: fake.url,
          apiKey: "sk-test-key-000000",
        })
      ).json(),
    );
    fake.route("/models", { data: [{ id: "model-a" }] });
    for (const role of ["chat", "fast"])
      expect(
        (await call("PUT", `/ai/roles/${role}`, { providerId: provider.id, model: "model-a" }))
          .status,
      ).toBe(200);
    await create("Pay the Acme invoice", { dueOn: today() });

    fake.script({ text: "**Close the invoice first.**" });
    await dueNow();
    const brief = await sentBrief();
    expect(brief.body.startsWith("Close the invoice first.\n\n")).toBe(true);
    expect(brief.body).toContain("• Pay the Acme invoice");
    const spent = await api.admin.query("SELECT 1 FROM ai_usage WHERE source = 'automation:brief'");
    expect(spent.rows.length).toBeGreaterThan(0);

    await call("DELETE", `/ai/providers/${provider.id}`);
    const broken = Id.parse(
      await (
        await call("POST", "/ai/providers", {
          kind: "custom",
          name: "Broken",
          baseUrl: "http://127.0.0.1:9",
          apiKey: "sk-test-key-000000",
        })
      ).json(),
    );
    await call("PUT", "/ai/roles/chat", { providerId: broken.id, model: "model-a" });
    await call("PUT", "/ai/roles/fast", { providerId: broken.id, model: "model-a" });
    await dueNow();
    // no line: the brief starts with the first block, the one of the notes
    expect((await sentBrief()).body.startsWith("Новые заметки за день\n")).toBe(true);
  });
});
