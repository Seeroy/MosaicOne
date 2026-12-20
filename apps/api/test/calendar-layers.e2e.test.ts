import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { loadView } from "@mosaic/agent";
import { withCalendarViews } from "@mosaic/calendar";
import { type Database, PRISMA, runAsUser } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { renderText, renderWidget } from "@mosaic/renderer";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const fixture = (name: string): string => new URL(`./fixtures/${name}/`, import.meta.url).pathname;

let api: ApiHarness;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const Layers = z.object({
  layers: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      color: z.string(),
      movable: z.boolean(),
      resizable: z.boolean(),
    }),
  ),
});
const Items = z.object({
  items: z.array(
    z.object({ layer: z.string(), id: z.string(), title: z.string(), start: z.string() }),
  ),
  failed: z.array(z.string()),
});
const Placement = z.object({ id: z.string(), w: z.number(), h: z.number() });
const Board = z.object({
  wide: z.array(Placement),
  phone: z.array(Placement),
  standard: z.object({ wide: z.boolean(), phone: z.boolean() }),
});

const call = (
  method: string,
  path: string,
  body?: unknown,
  withCookie = cookie,
): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: {
      cookie: withCookie,
      ...(body !== undefined && { "content-type": "application/json" }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const items = async (query = "") =>
  Items.parse(
    await (
      await call("GET", `/calendar/layers/items?from=2030-01-01&to=2030-01-07${query}`)
    ).json(),
  );

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  expect(await api.installModule(fixture("hub-module"), "builtin")).toBe("active");
  expect(await api.installModule(fixture("hub-isolated-module"), "isolated")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  for (let attempt = 0; !manager.contribution("hubiso") && attempt < 100; attempt += 1)
    await Bun.sleep(200);
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

// the audit line is written beside the response, so it may land a moment later
const read = async () =>
  (
    await api.admin.query(
      "SELECT module_id, resource_id FROM audit_log WHERE action = 'calendar.layer.change'",
    )
  ).rows;

describe("layers of modules on the calendar", () => {
  test("a module of the core and an isolated one are listed with what their items allow", async () => {
    const { layers } = Layers.parse(await (await call("GET", "/calendar/layers")).json());
    expect(layers.map((layer) => layer.key)).toEqual(["hub.due", "hubiso.due"]);
    for (const layer of layers) {
      expect(layer).toMatchObject({ title: "Due", movable: true, resizable: false });
      expect(layer.color).not.toBe("amber");
    }
    expect((await call("GET", "/calendar/layers", undefined, "")).status).toBe(401);
  });

  test("items of a period come from every layer, or only from the ones asked for", async () => {
    const all = await items();
    expect(all.failed).toEqual([]);
    expect(all.items.map((item) => item.layer).toSorted()).toEqual(["hub.due", "hubiso.due"]);
    expect(all.items[0]?.title).toBe("Pay rent (Europe/Moscow)");
    expect((await items("&layers=hubiso.due")).items.map((item) => item.layer)).toEqual([
      "hubiso.due",
    ]);
    const bad = await call("GET", "/calendar/layers/items?from=2030-01-07&to=2030-01-01");
    expect(bad.status).toBe(400);
  });

  test("a drag reaches the module, in the host as well, and is audited", async () => {
    const change = {
      itemId: "d1",
      kind: "move",
      allDay: false,
      start: "2030-01-03T12:00",
      end: "2030-01-03T12:30",
    };
    expect((await call("POST", "/calendar/layers/hubiso.due/changes", change)).status).toBe(204);
    const moved = await items("&layers=hubiso.due");
    expect(moved.items[0]?.start).toBe("2030-01-03T12:00");
    let audit = await read();
    for (let attempt = 0; audit.length === 0 && attempt < 50; attempt += 1) {
      await Bun.sleep(100);
      audit = await read();
    }
    expect(audit).toEqual([{ module_id: "acme.hubiso", resource_id: "hubiso.due" }]);
  });

  test("a stretch of a layer without resize is refused, an unknown layer is a 404", async () => {
    const change = {
      itemId: "d1",
      kind: "resize",
      allDay: false,
      start: "2030-01-03T12:00",
      end: "2030-01-03T13:00",
    };
    const refused = await call("POST", "/calendar/layers/hub.due/changes", change);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "CALENDAR_LAYER_READ_ONLY" });
    expect((await call("POST", "/calendar/layers/ghost.due/changes", change)).status).toBe(404);
  });

  test("the owner's events are read through ctx only with permissions.calendar.read", async () => {
    const created = await call("POST", "/calendar/events", {
      title: "Dentist",
      start: "2030-02-01T09:00",
      end: "2030-02-01T10:00",
      notes: "private",
    });
    expect(created.status).toBe(201);
    const period = { from: "2030-02-01T00:00:00.000Z", to: "2030-02-02T00:00:00.000Z" };
    const context = { userId, locale: "ru", timeZone: "Europe/Moscow" };
    const seen = z
      .array(z.record(z.string(), z.unknown()))
      .parse(await manager.callTool("hubiso.agenda", period, context));
    expect(seen.map((event) => event["title"])).toEqual(["Dentist"]);
    expect(seen[0]).not.toHaveProperty("notes");
    await expect(manager.callTool("hub.agenda", period, context)).rejects.toThrow(
      "has no permissions.calendar.read",
    );
  });
});

const board = async () => Board.parse(await (await call("GET", "/home/layout")).json());
const ids = (layout: ReadonlyArray<{ id: string }>) => layout.map((item) => item.id);

describe("the widgets of the main screen", () => {
  test("a layout saved before the board keeps the owner's choice under the fixed top", async () => {
    await api.admin.query(
      "INSERT INTO home_setting (user_id, data, updated_at) VALUES ($1, $2, now())",
      [userId, JSON.stringify({ widgets: ["today", "hub:HubWidget"] })],
    );
    const old = await board();
    expect(old.standard).toEqual({ wide: false, phone: false });
    for (const layout of [old.wide, old.phone]) {
      expect(ids(layout)).toContain("hero");
      expect(ids(layout).slice(-4)).toEqual(["drafts", "ribbon", "today", "hub:HubWidget"]);
      expect(ids(layout)).not.toContain("activity");
    }
  });

  test("each screen has a layout of its own and a reset to the default one", async () => {
    const phone = ids((await board()).phone);
    const wide = [{ id: "today", w: 4, h: 2 }];
    expect((await call("PUT", "/home/layout", { wide })).status).toBe(200);
    const mine = await board();
    expect(mine.wide).toEqual(wide);
    expect(ids(mine.phone)).toEqual(phone);

    expect((await call("PUT", "/home/layout", { wide: null })).status).toBe(200);
    const reset = await board();
    expect(reset.standard).toEqual({ wide: true, phone: false });
    expect(ids(reset.wide)).toContain("activity");
    expect(ids(reset.phone)).toEqual(phone);

    for (const refused of [
      [wide[0], wide[0]],
      [{ id: "nonsense", w: 1, h: 0 }],
      [{ id: "today", w: 5, h: 0 }],
    ])
      expect((await call("PUT", "/home/layout", { wide: refused })).status).toBe(400);
  });
});

const draw = (view: string, params: Record<string, unknown>) =>
  runAsUser(userId, { type: "user", id: userId }, () =>
    loadView(withCalendarViews(api.app.get<Database>(PRISMA), manager), view, params, {
      userId,
      locale: "ru",
      timeZone: "Europe/Moscow",
    }),
  );

describe("the views of the calendar for the chat", () => {
  test("a day and a week hold events and layers and fit into a widget", async () => {
    const made = await call("POST", "/calendar/events", {
      title: "Acme review",
      start: "2030-01-03T15:00",
      end: "2030-01-03T16:00",
    });
    expect(made.status).toBe(201);
    const day = await draw("calendar.today", { date: "2030-01-03" });
    expect(day.widget).toEqual({ kind: "list", maxItems: 7 });
    expect(renderText(day.node)).toContain("Acme review");
    const week = await draw("calendar.week", { date: "2030-01-03" });
    expect(renderText(week.node)).toContain("Acme review");
    expect(renderText(week.node)).toContain("Pay rent");
    const widget = renderWidget("list", week.node, {
      encodeAction: () => "0123456789abcdef",
      more: (count) => `+${count}`,
    });
    expect(new TextEncoder().encode(widget.chatData).length).toBeLessThanOrEqual(1024);
    await expect(draw("calendar.week", { from: "2030-01-01" })).rejects.toThrow();
  });
});
