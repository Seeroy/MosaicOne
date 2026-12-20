import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { parseSuite } from "@mosaic/agent/evals";
import { ModuleManager } from "@mosaic/module-runtime";
import { renderText, UiNodeSchema } from "@mosaic/renderer";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";
let manager: ModuleManager;
let userId = "";

const Summary = z.object({
  id: z.string(),
  title: z.string(),
  snippet: z.string(),
  pinned: z.boolean(),
  archived: z.boolean(),
});
const List = z.object({ notes: z.array(Summary) });
const Found = z.object({ notes: z.array(z.unknown()) });
const Made = z.object({ id: z.string() });
const Full = Summary.omit({ snippet: true }).extend({ body: z.string() });

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
  expect(
    await api.installModule(
      new URL("../../../modules/notes/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = apiCall(
  () => `${api.base}/api/m/notes`,
  () => cookie,
);

const context = { userId: "", locale: "ru", timeZone: "Europe/Moscow" };
const tool = (name: string, input: unknown) =>
  manager.callTool(name, input, { ...context, userId });

describe("the notes module", () => {
  test("the screen's routes create, read, search, edit, archive and delete a note", async () => {
    const created = Full.parse(
      await (await call("POST", "/notes", { title: "Shelf", body: "Measure 100% twice" })).json(),
    );
    expect(created).toMatchObject({ title: "Shelf", pinned: false, archived: false });

    await call("POST", "/notes", { title: "Other", body: "nothing here" });
    // a percent sign typed by the owner is a letter, not a wildcard
    const found = List.parse(await (await call("GET", "/notes?q=%25")).json());
    expect(found.notes.map((note) => note.title)).toEqual(["Shelf"]);
    expect(List.parse(await (await call("GET", "/notes?q=nothing")).json()).notes).toHaveLength(1);

    const patched = Full.parse(
      await (
        await call("PATCH", `/note?id=${created.id}`, { title: "Shelf plan", pinned: true })
      ).json(),
    );
    expect(patched).toMatchObject({
      title: "Shelf plan",
      pinned: true,
      body: "Measure 100% twice",
    });
    // pinned notes come first
    expect(List.parse(await (await call("GET", "/notes")).json()).notes[0]?.id).toBe(created.id);

    await call("PATCH", `/note?id=${created.id}`, { archived: true });
    expect(
      List.parse(await (await call("GET", "/notes")).json()).notes.map((n) => n.id),
    ).not.toContain(created.id);
    expect(
      List.parse(await (await call("GET", "/notes?archived=true")).json()).notes.map((n) => n.id),
    ).toEqual([created.id]);

    expect((await call("DELETE", `/note?id=${created.id}`)).status).toBe(200);
    expect((await call("GET", `/note?id=${created.id}`)).status).toBe(404);
    expect((await call("GET", "/note?id=not-a-uuid")).status).toBe(400);
    expect((await call("POST", "/notes", { title: "" })).status).toBe(400);
  });

  test("tags are cleaned on the way in and find their notes", async () => {
    const Tagged = z.object({ id: z.string(), tags: z.array(z.string()) });
    const made = Tagged.parse(
      await (
        await call("POST", "/notes", { title: "Tagged", tags: ["#Home", "home", "Ideas"] })
      ).json(),
    );
    expect(made.tags).toEqual(["home", "ideas"]);
    expect(Found.parse(await tool("notes.search", { tag: "#HOME" })).notes).toHaveLength(1);
    expect(Found.parse(await tool("notes.search", { tag: "work" })).notes).toHaveLength(0);
    const cleared = Tagged.parse(
      await (await call("PATCH", `/note?id=${made.id}`, { tags: [] })).json(),
    );
    expect(cleared.tags).toEqual([]);
    await call("DELETE", `/note?id=${made.id}`);
  });

  test("tools: create runs at once and Undo removes it; update and delete show a preview", async () => {
    const input = { title: "From the agent", body: "Call the plumber" };
    await tool("notes.create", input);
    const listed = Found.parse(await tool("notes.search", { query: "plumber" }));
    expect(listed.notes).toHaveLength(1);

    await manager.undoTool("notes.create", input, { ...context, userId });
    expect(Found.parse(await tool("notes.search", { query: "plumber" })).notes).toHaveLength(0);

    const made = Made.parse(await tool("notes.create", { title: "Keep", body: "old text" }));
    const update = await manager.previewTool(
      "notes.update",
      { id: made.id, body: "new text", pinned: true },
      { ...context, userId },
    );
    expect(update).toMatchObject({ kind: "properties" });
    expect(JSON.stringify(update)).toContain("new text");
    // the preview changes nothing
    expect(Full.parse(await tool("notes.get", { id: made.id })).body).toBe("old text");

    await tool("notes.update", { id: made.id, body: "new text" });
    expect(Full.parse(await tool("notes.get", { id: made.id })).body).toBe("new text");

    const remove = await manager.previewTool(
      "notes.delete",
      { id: made.id },
      { ...context, userId },
    );
    expect(JSON.stringify(remove)).toContain("Keep");
    expect(manager.toolInfo("notes.delete")?.kind).toBe("destructive");
    await tool("notes.delete", { id: made.id });
    await expect(tool("notes.get", { id: made.id })).rejects.toThrow(/not found/i);
  });

  test("the module's SKILL.md reaches the agent through the manager", () => {
    const skill = manager.skills().find((item) => item.slug === "notes");
    expect(skill?.text).toContain("notes.search");
    // and its faq.json, which get_help answers with
    expect(skill?.faq?.[0]?.q.en).toBe("How do I save a note?");
  });

  test("the views show the notes in the owner's words, with a button that archives", async () => {
    const pinned = Made.parse(
      await tool("notes.create", { title: "Pinned view", body: "first\nline", pinned: true }),
    );
    await tool("notes.create", { title: "Plain view" });
    const draw = async (id: string, params: unknown = {}) =>
      UiNodeSchema.parse((await manager.renderView(id, params, { ...context, userId })).node);

    const card = await draw("notes.pinned");
    const text = renderText(card);
    expect(text).toContain("Закреплённые заметки");
    expect(text).toContain("Pinned view");
    expect(text).not.toContain("Plain view");
    expect(JSON.stringify(card)).toContain(`/m/notes/${pinned.id}`);

    expect(renderText(await draw("notes.recent", { query: "Plain" }))).toContain("Plain view");
    expect(renderText(await draw("notes.note", { id: pinned.id }))).toContain("first");
    // another user's id is no way into the note
    const other = await manager.renderView(
      "notes.note",
      { id: pinned.id },
      { ...context, userId: "0b9f0f2e-0000-7000-8000-0000000000ff" },
    );
    expect(JSON.stringify(other.node)).not.toContain("Pinned view");

    // the button of a row is a reversible write
    await tool("notes.archive", { id: pinned.id, archived: true });
    expect(renderText(await draw("notes.pinned"))).toContain("Ничего не закреплено");
  });

  test("the registry offers the panel of today and the address of one note", async () => {
    const registry = z
      .object({
        modules: z.array(
          z.object({
            slug: z.string(),
            screens: z.array(z.object({ path: z.string() })),
            slots: z.array(z.object({ slot: z.string(), component: z.string().optional() })),
            views: z.array(z.object({ id: z.string() })),
            tour: z.object({ path: z.string(), target: z.string().optional() }).optional(),
          }),
        ),
      })
      .parse(
        await (await fetch(`${api.base}/api/modules/registry`, { headers: { cookie } })).json(),
      );
    const notes = registry.modules.find((module) => module.slug === "notes");
    expect(notes?.screens.map((screen) => screen.path)).toEqual(
      expect.arrayContaining(["/", "/:id", "/pinned", "/tags"]),
    );
    expect(notes?.slots).toMatchObject([
      { slot: "chat.message.actions", component: "SaveMessageAsNote" },
      { slot: "today.sidebar", component: "NotesToday" },
      { slot: "onboarding.import", component: "NotesImport" },
    ]);
    expect(notes?.views.map((view) => view.id)).toContain("notes.pinned");
    expect(notes?.tour).toEqual({ path: "/", target: "add" });
  });

  test("the stubs of the evals are tools the module really has", async () => {
    const file = new URL("../../../modules/notes/evals/notes.yaml", import.meta.url);
    const suite = parseSuite(await Bun.file(file).text(), file.pathname);
    for (const stub of suite.tools) {
      const real = manager.toolInfo(stub.name);
      expect(real?.kind, stub.name).toBe(stub.kind);
      expect(real?.reversible, stub.name).toBe(stub.reversible);
    }
  });

  test("an update with nothing to change is refused", async () => {
    const made = Made.parse(await tool("notes.create", { title: "Empty change" }));
    await expect(tool("notes.update", { id: made.id })).rejects.toThrow();
  });

  test("the module's table is its own: the hub schema is not readable by its role", async () => {
    const tables = await api.admin.query(
      "SELECT table_schema FROM information_schema.tables WHERE table_name = 'note'",
    );
    expect(tables.rows.map((row) => row.table_schema)).toEqual(["mod_notes"]);
  });
});
