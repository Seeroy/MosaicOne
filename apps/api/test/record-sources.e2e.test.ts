import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, apiCall, startApi, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const folder = (path: string): string => new URL(`../../../${path}/`, import.meta.url).pathname;
const KEEPER = new URL("./fixtures/source-records/", import.meta.url).pathname;
const LAB = { module: "acme.records", entity: "thing", id: "lab-1" };

let api: ApiHarness;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const Made = z.object({ id: z.uuid(), created: z.boolean() });
const Listed = z.object({
  owner: z.object({ timeZone: z.string(), locale: z.string() }),
  tasks: z.array(
    z.object({
      id: z.uuid(),
      ref: z.object({ module: z.string(), entity: z.string(), id: z.string() }),
      title: z.string(),
      dueOn: z.string().nullable(),
      done: z.boolean(),
      focusMinutes: z.number(),
    }),
  ),
});
const Card = z.object({ source: z.object({ label: z.string(), path: z.string() }).nullable() });
const Notes = z.object({ notes: z.array(z.object({ id: z.uuid(), title: z.string() })) });

const context = () => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });
const ask = (module: string, fn: string, args: unknown) =>
  manager.callTool("records.ask", { module, fn, args }, context());
const tasks = (fn: string, args: unknown) => ask("mosaic.tasks", fn, args);
const notes = (fn: string, args: unknown) => ask("mosaic.notes", fn, args);
const listed = async () => Listed.parse(await tasks("listFor", {})).tasks;
const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);
const pokes = async () =>
  z.object({ pokes: z.number() }).parse(await manager.callTool("records.pokes", {}, context()))
    .pokes;

async function pokedPast(count: number): Promise<number> {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    const now = await pokes();
    if (now > count) return now;
    await Bun.sleep(100);
  }
  throw new Error("the change was not announced");
}

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  for (const module of ["modules/tasks", "modules/notes"]) {
    expect(await api.installModule(folder(module), "builtin")).toBe("active");
  }
  expect(await api.installModule(KEEPER)).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("tasks kept for a record of another module", () => {
  let id = "";

  test("asking twice makes one task, with the way back on its card", async () => {
    const wanted = { ref: LAB, title: "Physics: lab 1", dueOn: "2026-12-10", label: "Acme" };
    const first = Made.parse(await tasks("createFor", { ...wanted, list: "Study" }));
    const again = Made.parse(await tasks("createFor", { ...wanted, title: "other" }));
    id = first.id;
    expect([first.created, again.created, again.id === id]).toEqual([true, false, true]);
    expect(await listed()).toEqual([
      { id, ref: LAB, title: "Physics: lab 1", dueOn: "2026-12-10", done: false, focusMinutes: 0 },
    ]);
    const card = Card.parse(await (await call("GET", `/m/tasks/task?id=${id}`)).json());
    expect(card.source).toEqual({ label: "Acme", path: "/m/records/lab-1" });
  });

  test("only the module of the record reaches its task", async () => {
    const foreign = { ...LAB, module: "acme.other" };
    expect(tasks("removeFor", { ref: foreign })).rejects.toThrow("does not own");
    expect(tasks("createFor", { ref: foreign, title: "x", label: "x" })).rejects.toThrow(
      "does not own",
    );
  });

  test("what the caller writes is not announced back, what the owner does is", async () => {
    await tasks("updateFor", { ref: LAB, dueOn: "2026-12-11", done: true });
    await Bun.sleep(1500);
    expect(await pokes()).toBe(0);
    await tasks("updateFor", { ref: LAB, done: false });

    await manager.callTool("tasks.complete", { id, done: true }, context());
    const completed = await pokedPast(0);
    expect((await listed())[0]?.done).toBe(true);
    await call("PATCH", `/m/tasks/task?id=${id}`, { done: false, dueOn: "2026-12-12" });
    const moved = await pokedPast(completed);
    expect((await listed())[0]).toMatchObject({ done: false, dueOn: "2026-12-12" });
    await manager.callTool("tasks.delete", { id }, context());
    await pokedPast(moved);
    expect(await listed()).toEqual([]);
  });

  test("moves of the week plan and the carry-over are announced too", async () => {
    const made = Made.parse(
      await tasks("createFor", { ref: LAB, title: "Physics: lab 1", label: "Acme" }),
    );
    const before = await pokes();
    await manager.commitEntity(
      "tasks",
      "weekPlan",
      {
        from: "2026-12-07",
        days: [{ date: "2026-12-08", tasks: [{ taskId: made.id, title: "x", minutes: 30 }] }],
        unplaced: [],
      },
      context(),
    );
    await pokedPast(before);
    expect((await listed())[0]?.dueOn).toBe("2026-12-08");
    expect(await tasks("removeFor", { ref: LAB })).toEqual({ removed: true });
  });
});

describe("notes written for a record of another module", () => {
  test("asking twice writes one note, and only an untouched one is taken back", async () => {
    const wanted = { ref: LAB, title: "Physics: lab 1", label: "Acme" };
    const first = Made.parse(await notes("createFor", wanted));
    const again = Made.parse(await notes("createFor", wanted));
    expect([first.created, again.created, again.id === first.id]).toEqual([true, false, true]);
    expect(Notes.parse(await notes("listFor", { ref: LAB })).notes).toHaveLength(1);
    const card = Card.parse(
      await (await call("GET", `/m/notes/note/source?id=${first.id}`)).json(),
    );
    expect(card.source).toEqual({ label: "Acme", path: "/m/records/lab-1" });

    await call("PATCH", `/m/notes/note?id=${first.id}`, { body: "written" });
    expect(await notes("removeFor", { ref: LAB, id: first.id })).toEqual({ removed: false });
    const other = Made.parse(await notes("createFor", { ...wanted, title: "a second one" }));
    expect(await notes("removeFor", { ref: LAB, id: other.id })).toEqual({ removed: true });
  });
});
