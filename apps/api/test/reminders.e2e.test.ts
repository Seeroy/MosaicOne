import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { textOf } from "@mosaic/telegram/testing";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";
let manager: ModuleManager;
let userId = "";

const ZONE = "Europe/Moscow";
const Made = z.object({ id: z.string(), fireAt: z.string() });
const Item = z.object({
  id: z.string(),
  text: z.string(),
  at: z.string(),
  repeats: z.boolean(),
  past: z.boolean(),
  fireAt: z.string().nullable(),
});
const Listing = z.object({ reminders: z.array(Item) });
const Notifications = z.object({
  notifications: z.array(
    z.object({ id: z.string(), title: z.string(), body: z.string(), read: z.boolean() }),
  ),
  unread: z.number(),
});

/** The wall clock of the test zone, `minutes` from now: what a model would put into `at` */
const localIn = (minutes: number): string =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(Date.now() + minutes * 60_000))
    .replace(" ", "T");

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  expect(
    await api.installModule(
      new URL("../../../modules/reminders/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const context = { userId: "", locale: "ru", timeZone: ZONE };
const tool = (name: string, input: unknown) =>
  manager.callTool(name, input, { ...context, userId });
const undo = (name: string, input: unknown) =>
  manager.undoTool(name, input, { ...context, userId });
const call = apiCall(
  () => api.base,
  () => cookie,
);
const listing = async (past = false) =>
  Listing.parse(await (await call("GET", "/api/m/reminders/reminders")).json()).reminders.filter(
    (item) => item.past === past,
  );
const waitFor = async <T>(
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
const sent = () => api.telegram.messages().map((item) => textOf(item.payload));

describe("reminders over the scheduler", () => {
  test("a reminder that comes due reaches Telegram once and the app, and shows as past", async () => {
    const made = Made.parse(
      await tool("reminders.create", { text: "Call the plumber", at: localIn(0) }),
    );
    expect(made.id).toBeString();
    // the owner named the time, so quiet hours do not hold it
    const armed = await api.admin.query("SELECT urgent FROM scheduled_fire WHERE key = $1", [
      `reminder:${made.id}`,
    ]);
    expect(armed.rows).toEqual([{ urgent: true }]);

    const message = await waitFor(
      () => sent().find((text) => text.includes("Call the plumber")),
      "the Telegram message",
    );
    expect(message).toContain("<b>🔔 Call the plumber</b>");
    // the same message is not sent twice while the worker keeps ticking
    await Bun.sleep(2_500);
    expect(sent().filter((text) => text.includes("Call the plumber"))).toHaveLength(1);

    const inbox = Notifications.parse(await (await call("GET", "/api/notifications")).json());
    const item = inbox.notifications.find((entry) => entry.title === "Call the plumber");
    expect(item?.read).toBe(false);
    expect(inbox.unread).toBeGreaterThan(0);
    await call("POST", `/api/notifications/${item?.id}/read`);
    const after = Notifications.parse(await (await call("GET", "/api/notifications")).json());
    expect(after.unread).toBe(inbox.unread - 1);
    await call("POST", "/api/notifications/read-all");
    expect(Notifications.parse(await (await call("GET", "/api/notifications")).json()).unread).toBe(
      0,
    );

    expect((await listing(true)).map((entry) => entry.id)).toContain(made.id);
    expect((await listing(false)).map((entry) => entry.id)).not.toContain(made.id);
    expect((await call("DELETE", `/api/notifications/${item?.id}`)).status).toBe(200);
    expect((await call("DELETE", `/api/notifications/${item?.id}`)).status).toBe(404);
    const left = Notifications.parse(await (await call("GET", "/api/notifications")).json());
    expect(left.notifications.map((row) => row.id)).not.toContain(item?.id);
  });

  test("snoozing a fired reminder arms it again, and Undo puts the old time back", async () => {
    const made = Made.parse(
      await tool("reminders.create", { text: "Water the plants", at: localIn(0) }),
    );
    await waitFor(
      async () => ((await listing(true)).some((entry) => entry.id === made.id) ? true : undefined),
      "the fire",
    );

    await tool("reminders.snooze", { id: made.id, minutes: 90 });
    const rearmed = (await listing(false)).find((entry) => entry.id === made.id);
    expect(rearmed).toBeDefined();
    expect(new Date(rearmed?.fireAt ?? 0).getTime()).toBeGreaterThan(Date.now() + 80 * 60_000);

    await undo("reminders.snooze", { id: made.id, minutes: 90 });
    // back to the old time, which is in the past: the next tick fires it again
    await waitFor(
      async () => ((await listing(true)).some((entry) => entry.id === made.id) ? true : undefined),
      "the re-fire",
    );
  });

  test("a repeating reminder stays upcoming and moves to its next day after it fires", async () => {
    const made = Made.parse(
      await tool("reminders.create", {
        text: "Stand-up",
        at: localIn(0),
        repeat: { every: "day" },
      }),
    );
    await waitFor(() => sent().find((text) => text.includes("Stand-up")), "the first fire");
    const entry = await waitFor(async () => {
      const found = (await listing(false)).find((item) => item.id === made.id);
      return found && new Date(found.fireAt ?? 0).getTime() > Date.now() + 20 * 3_600_000
        ? found
        : undefined;
    }, "the next day");
    expect(entry.repeats).toBe(true);
  });

  test("a schedule the core refuses leaves no reminder behind; cancel removes both", async () => {
    const before = (await listing(false)).length + (await listing(true)).length;
    await expect(
      tool("reminders.create", {
        text: "Bad",
        at: localIn(5),
        repeat: { every: "day", interval: 1, weekdays: ["MO"] },
      }),
    ).rejects.toThrow();
    const response = await call("POST", "/api/m/reminders/reminders", {
      text: "Bad zone",
      at: localIn(5),
      timeZone: "Mars/Base",
    });
    expect(response.status).toBe(400);
    expect((await listing(false)).length + (await listing(true)).length).toBe(before);

    const made = Made.parse(await tool("reminders.create", { text: "Dentist", at: localIn(120) }));
    expect(
      JSON.stringify(
        await manager.previewTool("reminders.cancel", { id: made.id }, { ...context, userId }),
      ),
    ).toContain("Dentist");
    expect(manager.toolInfo("reminders.cancel")?.kind).toBe("destructive");
    await tool("reminders.cancel", { id: made.id });
    expect((await listing(false)).map((entry) => entry.id)).not.toContain(made.id);
    const left = await api.admin.query("SELECT 1 FROM scheduled_fire WHERE key = $1", [
      `reminder:${made.id}`,
    ]);
    expect(left.rowCount).toBe(0);
  });

  test("the guide reaches the agent; create is undone by content", async () => {
    expect(manager.skills().find((item) => item.slug === "reminders")?.text).toContain(
      "reminders.create",
    );
    const input = { text: "Undo me", at: localIn(60) };
    await tool("reminders.create", input);
    expect((await listing(false)).some((entry) => entry.text === "Undo me")).toBe(true);
    await undo("reminders.create", input);
    expect((await listing(false)).some((entry) => entry.text === "Undo me")).toBe(false);
  });
});

describe("error codes of a built-in module", () => {
  test("a route answers a refusal of the module as problem+json with the module's words", async () => {
    const made = Made.parse(
      await tool("reminders.create", { text: "Yoga", at: localIn(240), repeat: { every: "day" } }),
    );
    const response = await call("PATCH", `/api/m/reminders/reminder?id=${made.id}`, {
      done: true,
    });
    expect(response.status).toBe(409);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    const problem = z
      .object({
        code: z.string(),
        texts: z.object({
          ru: z.object({ title: z.string(), explanation: z.string(), action: z.string() }),
          en: z.object({ title: z.string(), explanation: z.string(), action: z.string() }),
        }),
      })
      .parse(await response.json());
    expect(problem.code).toBe("mod.reminders.REMINDER_REPEATS");
    expect(problem.texts.ru.title).toBe("Повторяющееся напоминание не отмечают");
    expect(problem.texts.en.title).toBe("A repeating reminder is not marked done");
  });
});
