import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { createScopedClient } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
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
} from "./harness.ts";

setDefaultTimeout(90_000);

const ZONE = "Europe/Moscow";
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
const Id = z.object({ id: z.uuid() });
const Ask = z.object({
  id: z.uuid(),
  kind: z.string(),
  status: z.string(),
  title: z.string(),
  body: z.string(),
  acceptable: z.boolean(),
  typed: z.boolean(),
  answer: z.object({ choices: z.array(z.object({ value: z.string() })) }).nullable(),
  forms: z.array(z.object({ intake: z.string() })),
  card: z.array(z.object({ key: z.string(), state: z.string() })),
});
const List = z.object({ asks: z.array(Ask) });
const Result = z.object({ ask: Ask, draftId: z.uuid().nullable() });
const Settings = z.looseObject({ mutedKeys: z.array(z.string()) });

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
const day = (offset: number) => clock(new Date(Date.now() + offset * 86_400_000)).slice(0, 10);

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);
const read = async <T>(response: Response, schema: z.ZodType<T>): Promise<T> => {
  const body: unknown = await response.json();
  if (!response.ok) throw new Error(`${response.status} ${JSON.stringify(body)}`);
  return schema.parse(body);
};
const asks = async () => (await read(await call("GET", "/asks"), List)).asks;
const task = async (title: string, extra: Record<string, unknown> = {}) =>
  Id.parse(
    await manager.callTool(
      "tasks.create",
      { title, ...extra },
      { userId, locale: "ru", timeZone: ZONE },
    ),
  ).id;
const rows = async (sql: string, values: unknown[] = []) =>
  (await api.admin.query(sql, values)).rows;
const count = async (sql: string) => Number((await rows(sql))[0]?.n);

const wait = async <T>(get: () => Promise<T | undefined>, what: string): Promise<T> => {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const value = await get();
    if (value !== undefined) return value;
    await Bun.sleep(250);
  }
  throw new Error(`Timed out waiting for ${what}`);
};
const askOf = (kind: string, status = "open") =>
  wait(
    async () => (await asks()).find((ask) => ask.kind === kind && ask.status === status),
    `a ${status} question of kind ${kind}`,
  );
/** the questions of the test so far were long ago, so the pause between two of them is over */
const later = () =>
  rows("UPDATE agent_ask SET created_at = created_at - interval '2 days', status = 'done'");

const reminders = () => count("SELECT count(*) AS n FROM mod_reminders.reminder");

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
        text: "?",
        chat: { id: Number(OWNER_TELEGRAM_ID), type: "private", first_name: "Alex" },
      },
    },
  });

beforeAll(async () => {
  fake = startFakeOpenAi();
  // the test of tasks looks at one between two runs and starts the second one itself
  api = await startApi({ worker: true, backgroundGapMs: 60_000 });
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  userId = String((await rows('SELECT id FROM "user" LIMIT 1'))[0]?.id);
  await rows('UPDATE "user" SET timezone = $1', [ZONE]);
  for (const id of ["reminders", "tasks", "notes"]) {
    const folder = new URL(`../../../modules/${id}/`, import.meta.url).pathname;
    expect(await api.installModule(folder, "builtin")).toBe("active");
  }
  manager = api.app.get(ModuleManager, { strict: false });
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("a question after a record", () => {
  test("asks for the missing day of a saved task and writes it on the answer", async () => {
    const id = await task("Renew the Acme pass");
    const ask = await askOf("missing");
    expect(ask.title).toContain("Renew the Acme pass");
    const choice = ask.answer?.choices[1]?.value;
    expect(choice).toBe(day(1));
    const due = async () =>
      (await rows("SELECT due_on::text AS due FROM mod_tasks.task WHERE id = $1", [id]))[0]?.due;
    expect(await due()).toBeNull();
    const answered = await read(
      await call("POST", `/asks/${ask.id}/value`, { value: choice }),
      Result,
    );
    expect(answered.ask.status).toBe("done");
    expect(await due()).toBe(day(1));
    expect((await call("POST", `/asks/${ask.id}/value`, { value: choice })).status).toBe(409);
  });

  test("offers a reminder in Telegram and writes it only on yes", async () => {
    await later();
    await task("Send the Acme report", { dueOn: day(2) });
    const ask = await askOf("follow_up");
    expect(ask.acceptable).toBe(true);
    expect(await reminders()).toBe(0);
    const asked = Date.now();
    await wait(
      async () =>
        api.telegram.calls.some((sent) => JSON.stringify(sent).includes(`ak:${ask.id}:y`))
          ? true
          : undefined,
      "the question in Telegram",
    );
    // a short pause and one tick of the delivery, not the better part of a minute
    expect(Date.now() - asked).toBeLessThan(10_000);
    await press(`ak:${ask.id}:y`);
    await wait(
      async () => ((await reminders()) === 1 ? true : undefined),
      "the reminder to be written",
    );
  });

  test("never offering again mutes that one question", async () => {
    await later();
    await task("Order Acme badges", { dueOn: day(3) });
    const ask = await askOf("follow_up");
    await read(await call("POST", `/asks/${ask.id}/decision`, { decision: "never" }), Result);
    const settings = await read(await call("GET", "/asks/settings"), Settings);
    expect(settings.mutedKeys).toEqual(["tasks.offer.remind"]);
    await later();
    await task("Order more Acme badges", { dueOn: day(3) });
    await Bun.sleep(1000);
    expect((await asks()).filter((item) => item.status === "open")).toEqual([]);
  });
});

describe("a question after a record made on a screen", () => {
  test("a task saved through the route of the module is asked about like one of the agent", async () => {
    await later();
    const made = await read(
      await call("POST", "/m/tasks/tasks", { title: "Water the Acme plants" }),
      Id,
    );
    const ask = await askOf("missing");
    expect(ask.title).toContain("Water the Acme plants");
    await read(await call("POST", `/asks/${ask.id}/value`, { value: day(1) }), Result);
    const due = await rows("SELECT due_on::text AS due FROM mod_tasks.task WHERE id = $1", [
      made.id,
    ]);
    expect(due[0]?.due).toBe(day(1));
    // a refused request is no record
    await later();
    expect((await call("POST", "/m/tasks/tasks", {})).status).toBe(400);
    await Bun.sleep(1000);
    expect((await asks()).filter((item) => item.status === "open")).toEqual([]);
  });
});

const acmeTasks = () =>
  count("SELECT count(*) AS n FROM mod_tasks.task WHERE title IN ('Acme One', 'Acme Two')");

describe("the evening talk", () => {
  test("comes as one message with the brief, and without a model is a list with forms", async () => {
    await later();
    // something for the brief to say
    await task("Close the Acme day", { dueOn: day(0) });
    const settings = await read(await call("GET", "/asks/settings"), Settings);
    const saved = await call("PUT", "/asks/settings", {
      ...settings,
      modules: undefined,
      muted: undefined,
      evening: true,
    });
    expect(saved.status).toBe(200);
    const now = {
      userId,
      source: "core",
      at: clock(new Date()),
      timeZone: ZONE,
      rrule: "FREQ=DAILY",
    };
    await schedule(prisma, { ...now, key: "brief.evening", title: "Evening brief" });
    await schedule(prisma, { ...now, key: "ask.evening", title: "Evening talk" });
    await rows("UPDATE scheduled_fire SET paused_at = NULL WHERE source = 'core'");

    const ask = await askOf("evening");
    expect(ask.typed).toBe(false);
    expect(ask.forms.map((form) => form.intake)).toContain("notes.note");
    expect(ask.body).toContain("Задачи");
    await wait(async () => {
      const left = await rows(
        "SELECT 1 FROM scheduled_fire WHERE source = 'core' AND key = 'brief.evening' AND fire_at <= now()",
      );
      return left.length === 0 ? true : undefined;
    }, "the evening brief to take its turn");
    expect(
      await count("SELECT count(*) AS n FROM notification WHERE title = 'Вечерняя сводка'"),
    ).toBe(0);

    const refused = await call("POST", `/asks/${ask.id}/answer`, { text: "Хороший день" });
    expect(refused.ok).toBe(false);
  });

  test("a free answer becomes a card and is written only after the yes", async () => {
    const provider = await read(
      await call("POST", "/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-test-key-000000",
      }),
      Id,
    );
    fake.route("/models", { data: [{ id: "model-a" }] });
    await read(
      await call("PUT", "/ai/roles/chat", { providerId: provider.id, model: "model-a" }),
      z.unknown(),
    );
    const ask = await askOf("evening");
    expect(ask.typed).toBe(true);
    fake.script({
      text: JSON.stringify({
        items: [
          { intake: "tasks.task", input: { title: "Позвонить в Acme" } },
          { intake: "notes.note", input: { title: "Хороший день" } },
        ],
      }),
    });
    const made = () =>
      count(
        "SELECT (SELECT count(*) FROM mod_tasks.task WHERE title LIKE 'Позвонить%') + (SELECT count(*) FROM mod_notes.note) AS n",
      );
    const queued = await call("POST", `/asks/${ask.id}/answer`, {
      text: "Хороший день, завтра позвонить в Acme",
    });
    expect(queued.status).toBe(202);
    const ready = await askOf("evening", "ready");
    expect(ready.card).toHaveLength(2);
    expect(await made()).toBe(0);
    expect(await count("SELECT count(*) AS n FROM ai_usage WHERE source = 'automation:asks'")).toBe(
      1,
    );

    const before = await count("SELECT count(*) AS n FROM agent_ask");
    const confirmed = await read(
      await call("POST", `/asks/${ask.id}/confirm`, {
        items: [{ key: "1", values: { title: "Позвонить в Acme утром" } }],
      }),
      Result,
    );
    expect(confirmed.ask.status).toBe("done");
    expect(
      await count(
        "SELECT count(*) AS n FROM mod_tasks.task WHERE title = 'Позвонить в Acme утром'",
      ),
    ).toBe(1);
    // the item left out is dropped, and what an answer writes asks nothing further
    expect(await count("SELECT count(*) AS n FROM mod_notes.note")).toBe(0);
    await Bun.sleep(1000);
    expect(await count("SELECT count(*) AS n FROM agent_ask")).toBe(before);
  });

  test("several records written from Telegram are taken back with one button", async () => {
    // the card of the previous test, filled with two records that wait again
    const card = ["One", "Two"].map((title, index) => ({
      key: String(index),
      slug: "tasks",
      intake: "task",
      values: { title: `Acme ${title}` },
      state: "waiting",
      draftId: null,
      error: null,
    }));
    const [row] = await rows(
      `UPDATE agent_ask SET status = 'ready', expires_at = now() + interval '1 hour',
         payload = jsonb_set(payload, '{card}', $1::jsonb)
       WHERE kind = 'evening' AND payload->'card' <> '[]'::jsonb RETURNING id`,
      [JSON.stringify(card)],
    );
    const id = String(row?.id);
    api.telegram.clear();
    await press(`ak:${id}:c`);
    await wait(
      async () => (JSON.stringify(api.telegram.calls).includes(`ak:${id}:u`) ? true : undefined),
      "the button that takes everything back",
    );
    expect(await acmeTasks()).toBe(2);
    await press(`ak:${id}:u`);
    await wait(async () => ((await acmeTasks()) === 0 ? true : undefined), "both to be removed");
    await wait(
      async () => (JSON.stringify(api.telegram.calls).includes("Отменено") ? true : undefined),
      "the note in the chat",
    );
  });
});

describe("a question after a draft of an entity", () => {
  test("a saved draft that counts as a write is asked about, a declined one is not", async () => {
    const folder = new URL("./fixtures/ask-module/", import.meta.url).pathname;
    expect(await api.installModule(folder, "trusted")).toBe("active");
    await later();
    const propose = async (title: string) =>
      read(
        await call("POST", "/drafts", { module: "wishbox", entity: "wish", payload: { title } }),
        Id,
      );
    const dropped = await propose("Acme umbrella");
    await call("POST", `/drafts/${dropped.id}/decision`, { approve: false });
    const kept = await propose("Acme mug");
    await Bun.sleep(1000);
    // nothing is asked while the draft only waits
    expect((await asks()).filter((item) => item.status === "open")).toEqual([]);
    expect((await call("POST", `/drafts/${kept.id}/decision`, { approve: true })).status).toBe(200);
    const ask = await askOf("missing");
    expect(ask.title).toContain("Acme mug");
    await read(await call("POST", `/asks/${ask.id}/value`, { value: day(1) }), Result);
    const stored = await rows(
      "SELECT value FROM module_kv WHERE module_slug = 'wishbox' AND key = 'wish:Acme mug'",
    );
    expect(stored[0]?.value).toBe(day(1));
  });
});

const level = (conversationId: string, value: string) =>
  call("PUT", `/conversations/${conversationId}/confirmation`, { level: value });
const mainId = async () => (await read(await call("GET", "/conversations/main"), Id)).id;

describe("a question and the runs of the agent", () => {
  const Task = z.object({
    id: z.uuid(),
    runs: z.number(),
    working: z.boolean(),
    status: z.string(),
  });

  test("in a chat it comes after the answer that is still being written", async () => {
    await later();
    await level(await mainId(), "auto");
    api.telegram.clear();
    fake.script(
      { toolCalls: [{ name: "tasks__create", args: { title: "Book the Acme room" } }] },
      { text: "The task is saved, see you.", chunkDelayMs: 1500 },
    );
    await postUpdate(api, SECRET, {
      update_id: Math.floor(Math.random() * 1e9),
      message: {
        message_id: 900,
        date: 0,
        text: "task: book the room",
        from: { id: Number(OWNER_TELEGRAM_ID), is_bot: false, first_name: "Alex" },
        chat: { id: Number(OWNER_TELEGRAM_ID), type: "private", first_name: "Alex" },
      },
    });
    const ask = await askOf("missing");
    const sentAt = (part: string) =>
      api.telegram.calls.findIndex((sent) => JSON.stringify(sent.payload).includes(part));
    await wait(
      async () => (sentAt(`ak:${ask.id}:`) >= 0 ? true : undefined),
      "the question in Telegram",
    );
    expect(sentAt("see you.")).toBeGreaterThanOrEqual(0);
    expect(sentAt("see you.")).toBeLessThan(sentAt(`ak:${ask.id}:`));
    await level(await mainId(), "ask");
  });

  test("a write a background task makes on its own raises none", async () => {
    await later();
    const taskOf = async (id: string) => read(await call("GET", `/background-tasks/${id}`), Task);
    fake.script({ text: "Looking." });
    const started = await read(
      await call("POST", "/background-tasks", {
        conversationId: await mainId(),
        goal: "Put the Acme errand on the list",
        doneWhen: "The task exists",
        budgetRub: 50,
        timeLimitMinutes: 60,
      }),
      Task,
    );
    await wait(async () => {
      const now = await taskOf(started.id);
      return now.runs === 1 && !now.working ? true : undefined;
    }, "the first run of the task");
    await read(
      await call("PUT", `/background-tasks/${started.id}/confirmation`, { level: "auto" }),
      z.unknown(),
    );
    const before = await count("SELECT count(*) AS n FROM agent_ask");
    fake.script(
      { toolCalls: [{ name: "tasks__create", args: { title: "Acme errand of a task" } }] },
      { toolCalls: [{ name: "task_checkpoint", args: { notes: "n", report: "r", done: true } }] },
      { text: "Done." },
    );
    await rows("UPDATE background_task SET next_run_at = now() WHERE id = $1", [started.id]);
    await wait(async () => {
      const now = await taskOf(started.id);
      return now.status === "done" ? true : undefined;
    }, "the task to end");
    expect(
      await count("SELECT count(*) AS n FROM mod_tasks.task WHERE title = 'Acme errand of a task'"),
    ).toBe(1);
    await Bun.sleep(1000);
    expect(await count("SELECT count(*) AS n FROM agent_ask")).toBe(before);
  });
});
