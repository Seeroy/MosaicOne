/** an update over installed tasks data must apply the new migrations and keep every row */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { type ApiHarness, startApi } from "./harness.ts";

const TASKS = new URL("../../../modules/tasks/", import.meta.url).pathname;
const USER = "0b9f0f2e-0000-7000-8000-000000000001";
const LIST = "0b9f0f2e-0000-7000-8000-000000000002";
const TASK = "0b9f0f2e-0000-7000-8000-000000000003";
const DONE = "0b9f0f2e-0000-7000-8000-000000000004";

let api: ApiHarness;
let old = "";

/** The module as release 0.1.0 shipped it, as far as its data goes: the first migration and nothing else */
async function firstRelease(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "mosaic-tasks-010-"));
  await mkdir(join(dir, "src/backend"), { recursive: true });
  await mkdir(join(dir, "migrations"), { recursive: true });
  await cp(join(TASKS, "migrations/0001_init.sql"), join(dir, "migrations/0001_init.sql"));
  await writeFile(join(dir, "src/backend/index.ts"), "export default { activate() {} };\n");
  await writeFile(
    join(dir, "mosaic-module.json"),
    JSON.stringify({
      manifestVersion: 1,
      id: "mosaic.tasks",
      slug: "tasks",
      name: { ru: "Задачи", en: "Tasks" },
      version: "0.1.0",
      description: { ru: "Задачи", en: "Tasks" },
      author: { name: "MosaicOne" },
      license: "MIT",
      tile: { color: "core", icon: "check" },
      engines: { mosaic: ">=0.0.0" },
      backend: { entry: "backend/index.js" },
    }),
  );
  return dir;
}

beforeAll(async () => {
  api = await startApi();
  old = await firstRelease();
  expect(await api.installModule(old, "builtin")).toBe("active");
  await api.admin.query("INSERT INTO mod_tasks.task_list (id, user_id, name) VALUES ($1, $2, $3)", [
    LIST,
    USER,
    "Acme",
  ]);
  await api.admin.query(
    `INSERT INTO mod_tasks.task (id, user_id, list_id, title, notes, due_on, priority, estimate_minutes)
     VALUES ($1, $2, $3, 'Renew the domain', 'before Friday', '2030-03-01', 3, 45)`,
    [TASK, USER, LIST],
  );
  await api.admin.query(
    `INSERT INTO mod_tasks.task (id, user_id, title, done_at) VALUES ($1, $2, 'Pay the bill', now())`,
    [DONE, USER],
  );
  await api.admin.query(
    `INSERT INTO mod_tasks.task_change (user_id, task_id, field, old_value) VALUES ($1, $2, 'due_on', '2030-02-27')`,
    [USER, TASK],
  );
  expect(await api.installModule(TASKS, "builtin")).toBe("active");
}, 240_000);

afterAll(async () => {
  await api?.stop();
  if (old !== "") await rm(old, { recursive: true, force: true });
}, 60_000);

describe("updating the tasks module from 0.1.0", () => {
  test("the new migrations ran over the old schema", async () => {
    const applied = await api.admin.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'mod_tasks' AND table_name = 'task'",
    );
    expect(applied.rows.map((row) => row.column_name)).toEqual(
      expect.arrayContaining(["rrule", "planned_start"]),
    );
    const tables = await api.admin.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'mod_tasks'",
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining(["checklist_item", "day_goal", "focus_session"]),
    );
  });

  test("every row is still there and the new code reads and changes it", async () => {
    const manager = api.app.get(ModuleManager, { strict: false });
    const context = { userId: USER, locale: "ru", timeZone: "Europe/Moscow" };
    const kept = z
      .object({
        title: z.string(),
        notes: z.string(),
        dueOn: z.string(),
        priority: z.number(),
        estimateMinutes: z.number(),
        listName: z.string(),
        repeat: z.null(),
      })
      .parse(await manager.callTool("tasks.get", { id: TASK }, context));
    expect(kept).toMatchObject({
      title: "Renew the domain",
      dueOn: "2030-03-01",
      listName: "Acme",
    });
    // what the old release remembered for "Undo" still works
    await manager.undoTool("tasks.reschedule", { id: TASK, dueOn: "2030-03-01" }, context);
    expect(await manager.callTool("tasks.get", { id: TASK }, context)).toMatchObject({
      dueOn: "2030-02-27",
    });
    expect(await manager.callTool("tasks.get", { id: DONE }, context)).toMatchObject({
      done: true,
    });
  });
});
