import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";
let manager: ModuleManager;
let userId = "";

const Task = z.object({
  id: z.string(),
  title: z.string(),
  dueOn: z.string().nullable(),
  priority: z.number(),
  done: z.boolean(),
  listName: z.string().nullable(),
});
const Listing = z.object({
  tasks: z.array(Task),
  counts: z.object({ today: z.number(), upcoming: z.number(), open: z.number() }),
  lists: z.array(z.object({ id: z.string(), name: z.string(), open: z.number() })),
});
const Brief = z.object({ id: z.string() });
const Found = z.object({ tasks: z.array(Task.partial().extend({ id: z.string() })) });

const TODAY = "2026-12-02";
const YESTERDAY = "2026-12-01";
const TOMORROW = "2026-12-03";

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
  expect(
    await api.installModule(
      new URL("../../../modules/tasks/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = (method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api/m/tasks${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
const context = { userId: "", locale: "ru", timeZone: "Europe/Moscow" };
const tool = (name: string, input: unknown) =>
  manager.callTool(name, input, { ...context, userId });
const listing = async (view: string) =>
  Listing.parse(await (await call("GET", `/tasks?view=${view}&today=${TODAY}`)).json());

const make = async (title: string, dueOn: string | null) =>
  Task.parse(await (await call("POST", "/tasks", { title, dueOn })).json());

describe("the tasks module", () => {
  test("Today holds what is due today and what is overdue; later and undated stay out of it", async () => {
    await make("slipped", YESTERDAY);
    await make("now", TODAY);
    await make("soon", TOMORROW);
    await make("someday", null);

    expect((await listing("today")).tasks.map((task) => task.title)).toEqual(["slipped", "now"]);
    expect((await listing("upcoming")).tasks.map((task) => task.title)).toEqual(["soon"]);
    const open = await listing("open");
    expect(open.tasks.map((task) => task.title)).toEqual(["slipped", "now", "soon", "someday"]);
    expect(open.counts).toEqual({ today: 2, upcoming: 1, open: 4 });
  });

  test("done tasks leave the open views and show under Done; a list is made by name", async () => {
    const made = Task.parse(
      await (
        await call("POST", "/tasks", { title: "pack bags", list: "Trip", priority: 3 })
      ).json(),
    );
    expect(made).toMatchObject({ listName: "Trip", priority: 3 });
    const done = Task.parse(
      await (await call("PATCH", `/task?id=${made.id}`, { done: true })).json(),
    );
    expect(done.done).toBe(true);
    expect((await listing("open")).tasks.map((task) => task.id)).not.toContain(made.id);
    expect((await listing("done")).tasks.map((task) => task.id)).toContain(made.id);
    expect((await listing("open")).lists).toEqual([expect.objectContaining({ name: "Trip" })]);
  });

  test("validation: a day that does not exist, an empty title, an unknown id", async () => {
    expect((await call("POST", "/tasks", { title: "x", dueOn: "2026-02-30" })).status).toBe(400);
    expect((await call("POST", "/tasks", { title: "" })).status).toBe(400);
    expect(
      (await call("PATCH", "/task?id=00000000-0000-7000-8000-000000000000", { done: true })).status,
    ).toBe(404);
    expect((await call("DELETE", "/task?id=nope")).status).toBe(400);
  });

  test("tools: reschedule remembers the old day and Undo puts it back, twice over", async () => {
    const made = Brief.parse(
      await tool("tasks.create", { title: "call the plumber", dueOn: TODAY }),
    );
    await tool("tasks.reschedule", { id: made.id, dueOn: TOMORROW });
    await tool("tasks.reschedule", { id: made.id, dueOn: "2026-12-10" });
    const dayOf = async () =>
      z.object({ dueOn: z.string().nullable() }).parse(await tool("tasks.get", { id: made.id }))
        .dueOn;
    expect(await dayOf()).toBe("2026-12-10");
    await manager.undoTool(
      "tasks.reschedule",
      { id: made.id, dueOn: "2026-12-10" },
      { ...context, userId },
    );
    expect(await dayOf()).toBe(TOMORROW);
    await manager.undoTool(
      "tasks.reschedule",
      { id: made.id, dueOn: TOMORROW },
      { ...context, userId },
    );
    expect(await dayOf()).toBe(TODAY);
  });

  test("tools: create is undone by content, complete is undone by flipping, search windows work", async () => {
    const input = { title: "water the plants", dueOn: null };
    await tool("tasks.create", input);
    expect(
      Found.parse(await tool("tasks.search", { query: "water the plants" })).tasks,
    ).toHaveLength(1);
    await manager.undoTool("tasks.create", input, { ...context, userId });
    expect(
      Found.parse(await tool("tasks.search", { query: "water the plants" })).tasks,
    ).toHaveLength(0);

    const made = Brief.parse(
      await tool("tasks.create", { title: "file the report", dueOn: "2000-01-01" }),
    );
    expect(
      Found.parse(await tool("tasks.search", { due: "overdue" })).tasks.map((t) => t.id),
    ).toContain(made.id);
    await tool("tasks.complete", { id: made.id });
    expect(
      Found.parse(await tool("tasks.search", { due: "overdue" })).tasks.map((t) => t.id),
    ).not.toContain(made.id);
    await manager.undoTool("tasks.complete", { id: made.id, done: true }, { ...context, userId });
    expect(
      Found.parse(await tool("tasks.search", { due: "overdue" })).tasks.map((t) => t.id),
    ).toContain(made.id);
  });

  test("tools: update and delete show a preview first and delete is destructive", async () => {
    const made = Brief.parse(await tool("tasks.create", { title: "old title" }));
    const preview = await manager.previewTool(
      "tasks.update",
      { id: made.id, title: "new title", priority: 2 },
      { ...context, userId },
    );
    expect(JSON.stringify(preview)).toContain("new title");
    await expect(tool("tasks.update", { id: made.id })).rejects.toThrow();
    expect(manager.toolInfo("tasks.delete")?.kind).toBe("destructive");
    expect(
      JSON.stringify(
        await manager.previewTool("tasks.delete", { id: made.id }, { ...context, userId }),
      ),
    ).toContain("old title");
    await tool("tasks.delete", { id: made.id });
    await expect(tool("tasks.get", { id: made.id })).rejects.toThrow(/not found/i);
  });

  test("the guide reaches the agent and the tables are the module's own", async () => {
    expect(manager.skills().find((item) => item.slug === "tasks")?.text).toContain("tasks.create");
    const tables = await api.admin.query(
      "SELECT DISTINCT table_schema FROM information_schema.tables WHERE table_name IN ('task', 'task_list', 'task_change')",
    );
    expect(tables.rows.map((row) => row.table_schema)).toEqual(["mod_tasks"]);
  });
});

const Full = z.object({
  id: z.string(),
  title: z.string(),
  dueOn: z.string().nullable(),
  done: z.boolean(),
  repeat: z.string().nullable(),
});
const Completed = Full.extend({ next: Full.optional() });
const LayerItems = z.object({
  items: z.array(
    z.object({
      layer: z.string(),
      id: z.string(),
      start: z.string(),
      done: z.boolean().optional(),
    }),
  ),
});

const titled = async (title: string) =>
  z
    .object({ tasks: z.array(Full.partial().extend({ id: z.string() })) })
    .parse(await tool("tasks.search", { query: title, limit: 100 })).tasks;

const core = (method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

describe("repeating tasks, the board, the calendar and the export", () => {
  // far ahead of any clock the suite runs on, so completing is always "ahead of time"
  const DUE = "2090-03-06";
  const NEXT = "2090-03-07";

  test("completing a repeating task makes the next one, Undo takes it back, twice is once", async () => {
    const made = Full.parse(
      await tool("tasks.create", { title: "stretch", dueOn: DUE, repeat: "rrule:freq=daily" }),
    );
    expect(made.repeat).toBe("FREQ=DAILY");
    const done = Completed.parse(await tool("tasks.complete", { id: made.id }));
    expect(done.next).toMatchObject({ dueOn: NEXT, done: false, repeat: "FREQ=DAILY" });
    await tool("tasks.complete", { id: made.id });
    expect(await titled("stretch")).toHaveLength(1);
    await manager.undoTool("tasks.complete", { id: made.id, done: true }, { ...context, userId });
    expect((await titled("stretch")).map((task) => task.dueOn)).toEqual([DUE]);
  });

  test("a next instance the owner has changed is not taken back, nor made twice", async () => {
    const made = Full.parse(
      await tool("tasks.create", { title: "weekly review", dueOn: DUE, repeat: "FREQ=WEEKLY" }),
    );
    const next = Completed.parse(await tool("tasks.complete", { id: made.id })).next;
    expect(next).toBeDefined();
    await Bun.sleep(5);
    await tool("tasks.reschedule", { id: next?.id, dueOn: "2090-03-20" });
    await tool("tasks.complete", { id: made.id, done: false });
    await tool("tasks.complete", { id: made.id });
    expect(await titled("weekly review")).toHaveLength(1);
    expect(
      z
        .object({ tasks: z.array(Full.partial().extend({ id: z.string() })) })
        .parse(await tool("tasks.search", { status: "done", query: "weekly review" })).tasks,
    ).toHaveLength(1);
  });

  test("a bad rule is refused and a rule without a day starts today", async () => {
    await expect(tool("tasks.create", { title: "x", repeat: "every day" })).rejects.toThrow();
    const made = Full.parse(await tool("tasks.create", { title: "journal", repeat: "FREQ=DAILY" }));
    expect(made.dueOn).not.toBeNull();
    await manager.undoTool(
      "tasks.create",
      { title: "journal", dueOn: null, repeat: "FREQ=DAILY", notes: "", priority: 0 },
      { ...context, userId },
    );
    expect(await titled("journal")).toHaveLength(0);
  });

  test("the calendar shows tasks on their days, a drag moves one and a tick completes it", async () => {
    const made = Full.parse(await tool("tasks.create", { title: "dentist", dueOn: "2091-05-10" }));
    const items = async () =>
      LayerItems.parse(
        await (await core("GET", "/calendar/layers/items?from=2091-05-01&to=2091-05-31")).json(),
      ).items.filter((item) => item.id === made.id);
    expect(await items()).toEqual([
      { layer: "tasks.due", id: made.id, start: "2091-05-10", done: false },
    ]);
    const moved = await core("POST", "/calendar/layers/tasks.due/changes", {
      itemId: made.id,
      kind: "move",
      allDay: true,
      start: "2091-05-12",
      end: "2091-05-12",
    });
    expect(moved.status).toBe(204);
    const ticked = await core("POST", "/calendar/layers/tasks.due/completions", {
      itemId: made.id,
      done: true,
    });
    expect(ticked.status).toBe(204);
    expect(await items()).toEqual([
      { layer: "tasks.due", id: made.id, start: "2091-05-12", done: true },
    ]);
  });

  test("the views draw, the export holds to-dos, getToday answers another module", async () => {
    for (const view of ["tasks.today", "tasks.week", "tasks.board"]) {
      const drawn = await core("POST", "/module-ui/tasks/views", { view });
      expect(drawn.status).toBe(200);
    }
    const exports = await manager.collectExports({
      userId,
      locale: "ru",
      timeZone: "Europe/Moscow",
    });
    const own = exports.find((item) => item.slug === "tasks");
    expect(JSON.stringify(own)).toContain('"type":"todo"');
    const today = await manager
      .instance("tasks")
      ?.callExport(
        "getToday",
        { date: "2091-05-12" },
        { userId, caller: "mosaic.test", locale: "ru", timeZone: "Europe/Moscow" },
      );
    expect(today).toMatchObject({ date: "2091-05-12" });
  });
});

const Card = z.object({
  id: z.string(),
  done: z.boolean(),
  items: z.array(z.object({ id: z.string(), title: z.string(), done: z.boolean() })),
});
const Checked = z.object({ progress: z.string(), allTicked: z.string().optional() });

const read = async (id: string) => Card.parse(await tool("tasks.get", { id }));
const openTitles = async () => (await listing("open")).tasks.map((task) => task.title);

describe("checklists", () => {
  test("a task is made with its items, ticking counts them and never closes the task", async () => {
    const made = Brief.parse(
      await tool("tasks.create", { title: "pack for the trip", items: ["passport", "charger"] }),
    );
    const [passport, charger] = (await read(made.id)).items;
    expect(passport?.title).toBe("passport");
    const first = Checked.parse(
      await tool("tasks.check_item", { taskId: made.id, itemId: passport?.id }),
    );
    expect(first).toEqual({ progress: "1/2" });
    const second = Checked.parse(
      await tool("tasks.check_item", { taskId: made.id, itemId: charger?.id }),
    );
    expect(second.allTicked).toBeDefined();
    expect((await read(made.id)).done).toBe(false);
    await manager.undoTool(
      "tasks.check_item",
      { taskId: made.id, itemId: charger?.id, done: true },
      { ...context, userId },
    );
    expect((await read(made.id)).items.map((item) => item.done)).toEqual([true, false]);
    const preview = await manager.previewTool(
      "tasks.add_items",
      { taskId: made.id, items: ["tickets"] },
      { ...context, userId },
    );
    expect(JSON.stringify(preview)).toContain("tickets");
  });

  test("items are reordered, turned into a task and back, and the limit holds", async () => {
    const made = Brief.parse(
      await tool("tasks.create", { title: "move", items: ["aa", "bb", "cc"] }),
    );
    const ids = (await read(made.id)).items.map((item) => item.id);
    const reordered = await call("PUT", `/items/order?task=${made.id}`, {
      ids: [ids[2], ids[0], ids[1]],
    });
    expect(reordered.status).toBe(200);
    expect((await read(made.id)).items.map((item) => item.title)).toEqual(["cc", "aa", "bb"]);

    const query = `/item/promote?task=${made.id}&id=${ids[0]}`;
    expect((await call("POST", query)).status).toBe(200);
    expect((await read(made.id)).items.map((item) => item.title)).toEqual(["cc", "bb"]);
    expect(await openTitles()).toContain("aa");
    expect((await call("DELETE", query)).status).toBe(200);
    expect((await read(made.id)).items.map((item) => item.title)).toEqual(["cc", "aa", "bb"]);
    expect(await openTitles()).not.toContain("aa");

    const many = Array.from({ length: 48 }, (_, index) => `item ${index}`);
    expect((await call("POST", `/items?task=${made.id}`, { titles: many })).status).toBe(409);
    expect((await read(made.id)).items).toHaveLength(3);
  });

  test("the next instance of a repeating task starts with nothing ticked", async () => {
    const made = Brief.parse(
      await tool("tasks.create", {
        title: "gym bag",
        dueOn: "2090-07-01",
        repeat: "FREQ=WEEKLY",
        items: ["towel", "shoes"],
      }),
    );
    const item = (await read(made.id)).items[0];
    await tool("tasks.check_item", { taskId: made.id, itemId: item?.id });
    const done = Completed.parse(await tool("tasks.complete", { id: made.id }));
    const next = await read(done.next?.id ?? "");
    expect(next.items.map((each) => [each.title, each.done])).toEqual([
      ["towel", false],
      ["shoes", false],
    ]);
    const drawn = await core("POST", "/module-ui/tasks/views", {
      view: "tasks.checklist",
      params: { id: made.id },
    });
    expect(JSON.stringify(await drawn.json())).toContain("tasks.check_item");
  });

  test("another owner's items do not exist", async () => {
    const made = Brief.parse(await tool("tasks.create", { title: "private", items: ["secret"] }));
    const item = (await read(made.id)).items[0];
    await expect(
      manager.callTool(
        "tasks.check_item",
        { taskId: made.id, itemId: item?.id },
        { ...context, userId: "0b9f0f2e-0000-7000-8000-00000000ffff" },
      ),
    ).rejects.toThrow(/not found/i);
  });
});
