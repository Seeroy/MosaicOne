import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import { type ApiHarness, OWNER_TELEGRAM_ID, postUpdate, signIn, startApi } from "./harness.ts";

const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
const ZONE = "Europe/Moscow";

let api: ApiHarness;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const Created = z.object({ id: z.string() });
const Status = z.object({
  active: z
    .object({ taskId: z.string().nullable(), paused: z.boolean(), remainingSeconds: z.number() })
    .nullable(),
  minutes: z.object({ today: z.number(), week: z.number() }),
});
const Action = z.object({ outcome: z.string(), draft: z.object({ id: z.string() }).nullable() });
const Keyboard = z.object({
  inline_keyboard: z.array(
    z.array(z.object({ text: z.string(), callback_data: z.string().optional() })),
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
const act = async (name: string, input: unknown) =>
  Action.parse(
    await (await core("POST", "/module-actions", { module: "tasks", tool: name, input })).json(),
  );
const status = async () => Status.parse(await tool("tasks.focus_status", {}));

async function until<T>(look: () => T | undefined | Promise<T | undefined>): Promise<T> {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const found = await look();
    if (found !== undefined) return found;
    await Bun.sleep(100);
  }
  throw new Error(`nothing happened: ${JSON.stringify(api.telegram.calls)}`);
}

const textsOf = (method: string): string[] =>
  (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).map((call) =>
    textOf(call.payload),
  );
const buttonsOf = (payload: Record<string, unknown>) => {
  const parsed = Keyboard.safeParse(payload["reply_markup"]);
  return parsed.success ? parsed.data.inline_keyboard.flat() : [];
};

let updateId = 12_000;
const update = (body: Record<string, unknown>) =>
  postUpdate(api, SECRET, { update_id: (updateId += 1), ...body });
const from = { id: OWNER, is_bot: false, first_name: "Alex" };
const chat = { id: OWNER, type: "private" };
const say = (text: string) =>
  update({
    message: {
      message_id: updateId,
      date: 0,
      chat,
      from,
      text,
      entities: [{ type: "bot_command", offset: 0, length: text.split(" ")[0]?.length ?? 0 }],
    },
  });
const press = (data: string) =>
  update({
    callback_query: {
      id: `cb${updateId}`,
      chat_instance: "ci",
      from,
      data,
      message: { message_id: 7, date: 0, chat, text: "timer" },
    },
  });

const holds = async () =>
  (await api.admin.query("SELECT source FROM notification_hold")).rows.map((row) => row.source);

const menu = (): string => {
  const last = api.telegram.calls.filter((item) => item.method === "setMyCommands").at(-1);
  return JSON.stringify(last?.payload);
};

describe("focus sessions", () => {
  let report = "";

  test("a start holds other notifications, sends one timer and refuses a second session", async () => {
    report = Created.parse(await tool("tasks.create", { title: "Report for Acme" })).id;
    api.telegram.clear();
    const started = await act("tasks.focus_start", { taskId: report, minutes: 50 });
    expect(started.outcome).toBe("done");
    expect((await status()).active).toMatchObject({ taskId: report, paused: false });
    expect(await holds()).toEqual(["mod:tasks"]);
    const sent = await until(() =>
      api.telegram.messages().find((call) => textOf(call.payload).includes("Фокус до")),
    );
    expect(buttonsOf(sent.payload).map((button) => button.text)).toEqual(["Пауза", "Завершить"]);
    await expect(tool("tasks.focus_start", {})).rejects.toThrow();

    // somebody else's notification waits for the end of the session
    await api.admin.query(
      "INSERT INTO notification (id, user_id, source, title, body) VALUES (uuidv7(), $1, 'core', 'Held back', '')",
      [userId],
    );
    await Bun.sleep(2_000);
    expect(textsOf("sendMessage").join()).not.toContain("Held back");
  });

  test("a pause from the Telegram button edits the same message and lets the others through", async () => {
    const sent = api.telegram.messages().find((call) => textOf(call.payload).includes("Фокус до"));
    const pause = buttonsOf(sent?.payload ?? {})[0]?.callback_data ?? "";
    api.telegram.calls.length = 0;
    expect((await press(pause)).status).toBe(200);
    expect((await status()).active?.paused).toBe(true);
    expect(await holds()).toEqual([]);
    const edited = await until(() =>
      api.telegram.of("editMessageText").find((call) => textOf(call.payload).includes("на паузе")),
    );
    expect(buttonsOf(edited.payload).map((button) => button.text)).toEqual([
      "Продолжить",
      "Завершить",
    ]);
    await until(() => textsOf("sendMessage").find((text) => text.includes("Held back")));
    await tool("tasks.focus_pause", { paused: false });
    expect(await holds()).toEqual(["mod:tasks"]);
  });

  test("the run at the end completes the session and asks about the task", async () => {
    api.telegram.calls.length = 0;
    await api.admin.query(
      "UPDATE mod_tasks.focus_session SET started_at = now() - interval '51 minutes', paused_ms = 0",
    );
    await api.admin.query(
      "UPDATE scheduled_fire SET fire_at = now() WHERE source = 'run:tasks' AND key = 'focus-end:end'",
    );
    const done = await until(() =>
      [...api.telegram.of("editMessageText"), ...api.telegram.messages()].find((call) =>
        textOf(call.payload).includes("готов"),
      ),
    );
    expect(textOf(done.payload)).toContain("Report for Acme");
    expect((await status()).active).toBeNull();
    expect((await status()).minutes.week).toBe(50);
    expect(await holds()).toEqual([]);

    const close = buttonsOf(done.payload)[0]?.callback_data ?? "";
    expect((await press(close)).status).toBe(200);
    const row = await api.admin.query("SELECT done_at FROM mod_tasks.task WHERE id = $1", [report]);
    expect(row.rows[0]?.done_at).not.toBeNull();
  });

  test("/focus starts on a task by its words; stop is undone, and so is a start", async () => {
    await tool("tasks.create", { title: "Water the plants" });
    api.telegram.calls.length = 0;
    expect((await say("/focus 30 plants")).status).toBe(200);
    expect((await status()).active?.remainingSeconds).toBeGreaterThan(29 * 60);

    const stopped = await act("tasks.focus_stop", {});
    expect((await status()).active).toBeNull();
    expect((await core("POST", `/drafts/${stopped.draft?.id}/undo`)).status).toBeLessThan(300);
    expect((await status()).active).not.toBeNull();
    await tool("tasks.focus_stop", {});

    const started = await act("tasks.focus_start", { minutes: 25 });
    expect((await core("POST", `/drafts/${started.draft?.id}/undo`)).status).toBeLessThan(300);
    expect((await status()).active).toBeNull();

    await say("/focus 10 no such thing");
    expect(textsOf("sendMessage").join()).toContain("не нашлось");
  });

  test("the commands of modules are in the menu of the bot and leave it with the module", async () => {
    expect((await core("POST", "/modules/packages/tasks/disable")).status).toBe(200);
    await Bun.sleep(1500);
    expect(menu()).toContain('"help"');
    expect(menu()).not.toContain('"focus"');

    await core("POST", "/modules/packages/tasks/enable");
    await Bun.sleep(1500);
    expect(menu()).toContain('"focus"');
  });
});
