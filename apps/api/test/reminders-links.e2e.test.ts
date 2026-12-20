import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type Database, PRISMA } from "@mosaic/core";
import { writeMiniAppSettings } from "@mosaic/instance";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { textOf } from "@mosaic/telegram/testing";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const ZONE = "Europe/Moscow";
const HOUR = 3_600_000;
const THING = "0b9f0f2e-0004-7000-8000-000000000001";

let api: ApiHarness;
let cookie = "";
let manager: ModuleManager;
let userId = "";

const Id = z.object({ id: z.string() });
const Item = z.object({
  id: z.string(),
  text: z.string(),
  at: z.string(),
  repeats: z.boolean(),
  past: z.boolean(),
  done: z.boolean(),
  fireAt: z.string().nullable(),
  snoozedUntil: z.string().nullable(),
  link: z.string().nullable(),
});
const Listing = z.object({ reminders: z.array(Item) });
const LayerItems = z.object({
  items: z.array(
    z.object({
      layer: z.string(),
      id: z.string(),
      title: z.string(),
      start: z.string(),
      done: z.boolean().optional(),
      movable: z.boolean().optional(),
      link: z.string().optional(),
    }),
  ),
  failed: z.array(z.string()),
});
const Notifications = z.object({
  notifications: z.array(z.object({ title: z.string(), link: z.string().optional() })),
});

const OLD = new URL("./fixtures/reminders-0-1-0/", import.meta.url).pathname;
const CALLER = new URL("./fixtures/reminder-caller/", import.meta.url).pathname;
const MODULE = new URL("../../../modules/reminders/", import.meta.url).pathname;

/** The wall clock of the owner's zone at an instant */
const wall = (instant: number): string =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(instant))
    .replace(" ", "T");
const dayIn = (days: number): string => wall(Date.now() + days * 24 * HOUR).slice(0, 10);

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  await api.admin.query('UPDATE "user" SET timezone = $1', [ZONE]);
  await writeMiniAppSettings(api.app.get<Database>(PRISMA), { url: "https://hub.acme.test/tma" });
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const context = () => ({ userId, locale: "ru", timeZone: ZONE });
const tool = (name: string, input: unknown) => manager.callTool(name, input, context());
const undo = (name: string, input: unknown) => manager.undoTool(name, input, context());
const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);
const reminderOf = async (id: string) => {
  const found = Listing.parse(
    await (await call("GET", "/m/reminders/reminders")).json(),
  ).reminders.find((item) => item.id === id);
  if (!found) throw new Error(`no reminder ${id}`);
  return found;
};
const make = async (text: string, at: string, extra: Record<string, unknown> = {}) =>
  Id.parse(await tool("reminders.create", { text, at, ...extra })).id;
const layerItems = async () =>
  LayerItems.parse(
    await (
      await call(
        "GET",
        `/calendar/layers/items?from=${dayIn(0)}&to=${dayIn(6)}&layers=reminders.reminders`,
      )
    ).json(),
  );
const aheadOf = (item: { fireAt: string | null }): number =>
  new Date(item.fireAt ?? 0).getTime() - Date.now();

describe("updating the reminders module from an installed version", () => {
  test("applies the new migration, keeps the reminders and their schedules", async () => {
    expect(await api.installModule(OLD, "builtin")).toBe("active");
    const at = wall(Date.now() + 48 * HOUR);
    const row = await api.admin.query(
      "INSERT INTO mod_reminders.reminder (user_id, text, at, time_zone) VALUES ($1, 'Kept', $2, $3) RETURNING id",
      [userId, at, ZONE],
    );
    const id = String(row.rows[0]?.id);
    await api.admin.query(
      `INSERT INTO scheduled_fire (id, user_id, source, key, fire_at, time_zone, title, body)
       VALUES (uuidv7(), $1, 'mod:reminders', $2, now() + interval '48 hours', $3, 'Kept', '')`,
      [userId, `reminder:${id}`, ZONE],
    );

    expect(await api.installModule(MODULE, "builtin")).toBe("active");
    manager = api.app.get(ModuleManager, { strict: false });
    const kept = await reminderOf(id);
    expect(kept).toMatchObject({ text: "Kept", at, past: false, done: false, link: null });
    expect(aheadOf(kept)).toBeGreaterThan(47 * HOUR);
    await tool("reminders.done", { id });
    expect(await reminderOf(id)).toMatchObject({ done: true, past: true });
    await undo("reminders.done", { id });
    expect(await reminderOf(id)).toMatchObject({ done: false, past: false });
    await tool("reminders.cancel", { id });
  });
});

describe("reminders about things of other modules", () => {
  test("createFor sets one reminder, and every way from it leads to the thing", async () => {
    expect(await api.installModule(CALLER, "trusted")).toBe("active");
    const input = { id: THING, title: "Renew the Acme pass", at: wall(Date.now()) };
    const first = Id.parse(await tool("caller.remind", input));
    expect(Id.parse(await tool("caller.remind", input)).id).toBe(first.id);

    const link = `/m/caller/${THING}`;
    expect((await reminderOf(first.id)).link).toBe(link);

    let message: Record<string, unknown> | undefined;
    for (let attempt = 0; attempt < 80 && !message; attempt += 1) {
      await Bun.sleep(250);
      message = api.telegram.calls.find(
        (item) =>
          ["sendMessage", "sendRichMessage"].includes(item.method) &&
          textOf(item.payload).includes(input.title),
      )?.payload;
    }
    expect(JSON.stringify(message?.["reply_markup"])).toContain(
      `https://hub.acme.test/tma?next=${encodeURIComponent(link)}`,
    );
    const inbox = Notifications.parse(await (await call("GET", "/notifications")).json());
    expect(inbox.notifications.find((item) => item.title === input.title)?.link).toBe(link);

    const audit = await api.admin.query(
      "SELECT 1 FROM audit_log WHERE action = 'module.reminders.created'",
    );
    expect(audit.rowCount).toBe(1);
  });

  test("a reminder of its own leads to itself", async () => {
    const id = await make("Water the Acme ficus", wall(Date.now()));
    let link: string | undefined;
    for (let attempt = 0; attempt < 80 && link === undefined; attempt += 1) {
      await Bun.sleep(250);
      const inbox = Notifications.parse(await (await call("GET", "/notifications")).json());
      link = inbox.notifications.find((item) => item.title === "Water the Acme ficus")?.link;
    }
    expect(link).toBe(`/m/reminders/${id}`);
  });

  test("a ref that names no module is refused", async () => {
    await expect(
      tool("reminders.create", {
        text: "Bad ref",
        at: wall(Date.now() + HOUR),
        ref: { module: "core", entity: "draft", id: "1" },
      }),
    ).rejects.toThrow();
  });
});

describe("putting off, the calendar, views and the export", () => {
  test("putting off a repeating reminder adds a fire and keeps the series", async () => {
    const id = await make("Acme stand-up", wall(Date.now() + 3 * HOUR), {
      repeat: { every: "day" },
    });
    const usual = (await reminderOf(id)).fireAt;
    await tool("reminders.snooze", { id, minutes: 30 });
    const put = await reminderOf(id);
    expect(put.snoozedUntil).not.toBeNull();
    expect(aheadOf(put)).toBeLessThan(31 * 60_000);
    await undo("reminders.snooze", { id, minutes: 30 });
    expect(await reminderOf(id)).toMatchObject({ fireAt: usual, snoozedUntil: null });

    await expect(tool("reminders.done", { id })).rejects.toThrow();
    const refused = await call("PATCH", `/m/reminders/reminder?id=${id}`, { done: true });
    expect(refused.status).toBe(409);
    await tool("reminders.cancel", { id });
  });

  test("the layer shows every time in the period; only a one-off can be dragged", async () => {
    const daily = await make("Acme daily", `${dayIn(1)}T09:00`, { repeat: { every: "day" } });
    const once = await make("Acme once", `${dayIn(2)}T12:00`);
    const shown = await layerItems();
    expect(shown.failed).toEqual([]);
    const series = shown.items.filter((item) => item.id === daily);
    expect(series.map((item) => item.start)).toEqual(
      [1, 2, 3, 4, 5, 6].map((day) => `${dayIn(day)}T09:00`),
    );
    expect(series.every((item) => item.movable === false)).toBe(true);
    const single = shown.items.find((item) => item.id === once);
    expect(single).toMatchObject({ start: `${dayIn(2)}T12:00`, link: `/m/reminders/${once}` });
    expect(single?.movable).toBeUndefined();

    const moved = await call("POST", "/calendar/layers/reminders.reminders/changes", {
      itemId: once,
      kind: "move",
      allDay: false,
      start: `${dayIn(3)}T15:30`,
      end: `${dayIn(3)}T16:00`,
    });
    expect(moved.status).toBe(204);
    expect(await reminderOf(once)).toMatchObject({ at: `${dayIn(3)}T15:30`, past: false });
    const refused = await call("POST", "/calendar/layers/reminders.reminders/changes", {
      itemId: daily,
      kind: "move",
      allDay: false,
      start: `${dayIn(3)}T15:30`,
      end: `${dayIn(3)}T16:00`,
    });
    expect(refused.ok).toBe(false);

    await tool("reminders.done", { id: once });
    expect((await layerItems()).items.find((item) => item.id === once)).toMatchObject({
      done: true,
      movable: false,
    });
  });

  test("the view offers Done and Later, and the export is a calendar", async () => {
    const id = await make("Acme invoice", wall(Date.now() + 5 * HOUR));
    const view = JSON.stringify(await manager.renderView("reminders.upcoming", {}, context()));
    expect(view).toContain("Acme invoice");
    expect(view).toContain(`"tool":"reminders.done","input":{"id":"${id}"}`);
    expect(view).toContain(`"tool":"reminders.snooze","input":{"id":"${id}","minutes":60}`);

    const exported = (await manager.collectExports({ userId, locale: "ru", timeZone: ZONE })).find(
      (item) => JSON.stringify(item).includes("Acme invoice"),
    );
    const text = JSON.stringify(exported);
    expect(text).toContain(`"type":"event","uid":"${id}"`);
    expect(text).toContain('"rrule":"FREQ=DAILY"');
    expect(text).toContain('"type":"todo"');
  });
});
