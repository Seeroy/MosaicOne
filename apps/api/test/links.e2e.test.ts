import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { compositeToolHost, linkToolHost, type ToolHost } from "@mosaic/agent";
import { type Database, PRISMA, runAsUser } from "@mosaic/core";
import { HostInstance, ModuleManager, uninstallPackage } from "@mosaic/module-runtime";
import { z } from "zod";
import { deleteOwnedByModule } from "../src/data/delete-rows.ts";
import { type ApiHarness, apiCall, startApi, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const NOTE = "mosaic.notes/note";
const TASK = "mosaic.tasks/task";
const REMINDER = "mosaic.reminders/reminder";
const THING = "acme.template/item";
const STRANGER = "0b9f0f2e-00ff-7000-8000-0000000000ff";
const FOREIGN_TASK = "0b9f0f2e-00ff-7000-8000-000000000001";
const NOWHERE = "0b9f0f2e-00ff-7000-8000-000000000002";

const folder = (path: string): string => new URL(`../../../${path}/`, import.meta.url).pathname;

let api: ApiHarness;
let manager: ModuleManager;
let prisma: Database;
let cookie = "";
let userId = "";

const Id = z.object({ id: z.string() });
const Created = z.object({ linkId: z.uuid(), created: z.boolean() });
const Kind = z.object({ type: z.string() });
const Linked = z.object({
  items: z.array(
    z.object({
      linkId: z.string(),
      type: z.string(),
      id: z.string(),
      state: z.enum(["ok", "gone", "unavailable"]),
      title: z.string().optional(),
      path: z.string().nullable().optional(),
    }),
  ),
});
const Candidates = z.object({
  groups: z.array(
    z.object({ kind: Kind, records: z.array(z.object({ id: z.string(), title: z.string() })) }),
  ),
  failed: z.array(Kind),
});
const Problem = z.object({ code: z.string() });

const context = () => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });
const tool = (name: string, input: unknown) => manager.callTool(name, input, context());
const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const ref = (type: string, id: string) => ({ type, id });
const query = ({ type, id }: { type: string; id: string }, rest = ""): string =>
  `type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}${rest}`;
const link = (from: { type: string; id: string }, to: { type: string; id: string }) =>
  call("POST", "/links", { from, to });
const linked = async (of: { type: string; id: string }) =>
  Linked.parse(await (await call("GET", `/links?${query(of)}`)).json()).items;
const candidates = async (of: { type: string; id: string }, words: string) =>
  Candidates.parse(
    await (
      await call("GET", `/links/candidates?${query(of, `&query=${encodeURIComponent(words)}`)}`)
    ).json(),
  );
const codeOf = async (response: Response) => ({
  status: response.status,
  code: Problem.parse(await response.json()).code,
});
const NOT_FOUND = { status: 404, code: "NOT_FOUND" };

const make = async (name: string, input: unknown): Promise<string> =>
  Id.parse(await tool(name, input)).id;

let note = "";
let task = "";
let reminder = "";
let thing = "";

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  expect(await api.installModule(folder("modules/notes"), "builtin")).toBe("active");
  expect(await api.installModule(folder("modules/reminders"), "builtin")).toBe("active");
  expect(await api.installModule(folder("modules/tasks"), "builtin")).toBe("active");
  expect(await api.installModule(folder("templates/module"), "isolated")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  prisma = api.app.get<Database>(PRISMA);
  note = await make("notes.create", { title: "Acme contract", body: "Terms of the Acme deal" });
  task = await make("tasks.create", { title: "Sign the Acme contract" });
  reminder = await make("reminders.create", { text: "Call Acme", at: "2099-12-04T10:00" });
  thing = await make("template.add", { title: "Acme badge" });
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("links between records", () => {
  test("every module offers its kind, an isolated package from its own host", () => {
    expect(manager.instance("template")).toBeInstanceOf(HostInstance);
    expect(
      manager
        .linkKinds()
        .map((kind) => kind.type)
        .toSorted(),
    ).toEqual([TASK, NOTE, REMINDER, THING].toSorted());
  });

  test("a link has one row, whichever way round it is made, and shows on both sides", async () => {
    const first = await link(ref(NOTE, note), ref(TASK, task));
    expect(first.status).toBe(201);
    const made = Created.parse(await first.json());
    expect(made.created).toBe(true);
    const again = Created.parse(await (await link(ref(TASK, task), ref(NOTE, note))).json());
    expect(again).toEqual({ linkId: made.linkId, created: false });
    expect(await linked(ref(NOTE, note))).toMatchObject([
      {
        state: "ok",
        type: TASK,
        id: task,
        title: "Sign the Acme contract",
        path: `/m/tasks/${task}`,
      },
    ]);
    expect(await linked(ref(TASK, task))).toMatchObject([
      { state: "ok", type: NOTE, title: "Acme contract", path: `/m/notes/${note}` },
    ]);
  });

  test("records of an isolated package are found, linked and resolved through its host", async () => {
    const before = await candidates(ref(TASK, task), "Acme");
    expect(before.failed).toEqual([]);
    const types = before.groups.map((group) => group.kind.type).toSorted();
    // neither the record itself nor what it is linked to already
    expect(types).toEqual([REMINDER, THING].toSorted());
    expect((await link(ref(TASK, task), ref(THING, thing))).status).toBe(201);
    expect((await link(ref(REMINDER, reminder), ref(TASK, task))).status).toBe(201);
    expect((await linked(ref(TASK, task))).map((item) => [item.type, item.title])).toEqual([
      [NOTE, "Acme contract"],
      [THING, "Acme badge"],
      [REMINDER, "Call Acme"],
    ]);
    expect(await linked(ref(THING, thing))).toMatchObject([{ state: "ok", type: TASK }]);
    expect((await candidates(ref(TASK, task), "")).groups).toEqual([]);
    expect((await candidates(ref(NOTE, note), "badge")).groups).toMatchObject([
      { kind: { type: THING }, records: [{ id: thing }] },
    ]);
  });

  test("what is not there or not the owner's is not found", async () => {
    await api.admin.query(
      'INSERT INTO "user" (id, telegram_id, updated_at) VALUES ($1, 777, now())',
      [STRANGER],
    );
    await api.admin.query(
      "INSERT INTO mod_tasks.task (id, user_id, title) VALUES ($1, $2, 'Not yours')",
      [FOREIGN_TASK, STRANGER],
    );
    for (const other of [
      ref(TASK, FOREIGN_TASK),
      ref(TASK, NOWHERE),
      ref(TASK, "not-a-uuid"),
      ref("acme.nothing/item", NOWHERE),
    ]) {
      expect(await codeOf(await link(ref(NOTE, note), other))).toEqual(NOT_FOUND);
      expect(await codeOf(await call("GET", `/links?${query(other)}`))).toEqual(NOT_FOUND);
    }
    expect(await codeOf(await link(ref(NOTE, note), ref(NOTE, note)))).toEqual({
      status: 422,
      code: "LINK_SELF",
    });

    const theirs = await api.admin.query(
      `INSERT INTO record_link (user_id, a_type, a_id, b_type, b_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [STRANGER, NOTE, note, TASK, FOREIGN_TASK],
    );
    expect((await linked(ref(NOTE, note))).map((item) => item.id)).toEqual([task]);
    expect(await codeOf(await call("DELETE", `/links/${theirs.rows[0]?.id}`))).toEqual(NOT_FOUND);
  });

  test("removing a link keeps the records, and both ways are in the audit", async () => {
    const [only] = await linked(ref(THING, thing));
    expect((await call("DELETE", `/links/${only?.linkId}`)).status).toBe(204);
    expect(await linked(ref(THING, thing))).toEqual([]);
    expect(await codeOf(await call("DELETE", `/links/${only?.linkId}`))).toEqual(NOT_FOUND);
    const audit = await api.admin.query(
      "SELECT action, result FROM audit_log WHERE category = 'links' AND result = 'success'",
    );
    expect(new Set(audit.rows.map((row) => row.action))).toEqual(
      new Set(["link.create", "link.delete"]),
    );
  });

  test("a deleted record shows as gone and can be unlinked", async () => {
    const doomed = await make("notes.create", { title: "Doomed", body: "" });
    expect((await link(ref(TASK, task), ref(NOTE, doomed))).status).toBe(201);
    await tool("notes.delete", { id: doomed });
    const gone = (await linked(ref(TASK, task))).find((item) => item.id === doomed);
    expect(gone).toMatchObject({ state: "gone" });
    expect(await codeOf(await call("GET", `/links?${query(ref(NOTE, doomed))}`))).toEqual(
      NOT_FOUND,
    );
    expect((await call("DELETE", `/links/${gone?.linkId}`)).status).toBe(204);
  });
});

const asOwner = <T>(work: (tools: ToolHost) => Promise<T>): Promise<T> =>
  runAsUser(userId, { type: "user", id: userId }, () =>
    work(compositeToolHost([linkToolHost(prisma, manager, "all")])),
  );
const pair = () => ({ from: ref(NOTE, note), to: ref(REMINDER, reminder) });

describe("the tools of the agent", () => {
  test("name the kinds the installed modules offer, writes only where writes are allowed", () => {
    const read = linkToolHost(prisma, manager, "reading").list();
    expect(read.map((spec) => spec.name)).toEqual(["links_list"]);
    const written = linkToolHost(prisma, manager, "writing").list();
    expect(written.map((spec) => [spec.name, spec.kind, spec.reversible, spec.group])).toEqual([
      ["links_add", "write", true, "links"],
      ["links_remove", "write", true, "links"],
    ]);
    expect(JSON.stringify(written[0]?.inputSchema)).toContain(THING);
  });

  test("link, list and unlink, each undone", async () => {
    await asOwner(async (tools) => {
      const listed = async () =>
        JSON.stringify(await tools.run("links_list", ref(REMINDER, reminder), context()));
      expect(JSON.stringify(await tools.preview("links_add", pair(), context()))).toContain(
        "Acme contract",
      );
      const output = await tools.run("links_add", pair(), context());
      expect(await listed()).toContain(note);
      await tools.undo("links_add", pair(), context(), output);
      expect(await listed()).not.toContain(note);

      await tools.run("links_add", pair(), context());
      // an add that changed nothing takes nothing back
      const repeated = await tools.run("links_add", pair(), context());
      await tools.undo("links_add", pair(), context(), repeated);
      expect(await listed()).toContain(note);

      const removed = await tools.run("links_remove", pair(), context());
      expect(await listed()).not.toContain(note);
      await tools.undo("links_remove", pair(), context(), removed);
      expect(await listed()).toContain(note);

      await expect(
        tools.run("links_add", { from: ref(NOTE, note), to: ref(TASK, FOREIGN_TASK) }, context()),
      ).rejects.toThrow("No record");
    });
  });
});

const rows = async () =>
  Number(
    (
      await api.admin.query(
        "SELECT count(*) AS n FROM record_link WHERE user_id = $1 AND (a_type = $2 OR b_type = $2)",
        [userId, THING],
      )
    ).rows[0]?.n,
  );
const uninstall = async (deleteData: boolean) => {
  await manager.deactivate("template");
  await uninstallPackage(
    {
      prisma,
      admin: api.admin,
      dataDir: api.dataDir,
      secret: Buffer.alloc(32).toString("base64"),
    },
    "template",
    { deleteData },
  );
};

describe("modules that go away", () => {
  test("a module removed with its data kept leaves its links unavailable until it returns", async () => {
    expect((await link(ref(TASK, task), ref(THING, thing))).status).toBe(201);
    await uninstall(false);
    expect((await linked(ref(TASK, task))).find((item) => item.type === THING)).toMatchObject({
      state: "unavailable",
    });
    expect(await api.installModule(folder("templates/module"), "isolated")).toBe("active");
    expect((await linked(ref(TASK, task))).find((item) => item.type === THING)).toMatchObject({
      state: "ok",
      title: "Acme badge",
    });
  });

  test("a module removed with its data takes the links of its records", async () => {
    expect(await rows()).toBe(1);
    await uninstall(true);
    expect(await rows()).toBe(0);
    expect((await linked(ref(TASK, task))).map((item) => item.type).toSorted()).toEqual(
      [NOTE, REMINDER].toSorted(),
    );
  });
});

describe("deleting the data of one module", () => {
  test("takes the links of its records and no others", async () => {
    expect((await link(ref(TASK, task), ref(NOTE, note))).status).toBeLessThan(300);
    expect((await link(ref(TASK, task), ref(REMINDER, reminder))).status).toBeLessThan(300);
    const counts: Record<string, number> = {};
    const client = await api.admin.connect();
    try {
      await deleteOwnedByModule(client, userId, "notes", counts);
    } finally {
      client.release();
    }
    expect(counts["record_link"]).toBeGreaterThan(0);
    expect((await linked(ref(TASK, task))).map((item) => item.type)).toEqual([REMINDER]);
  });
});
