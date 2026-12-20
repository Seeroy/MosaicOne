import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const fixture = (name: string): string => new URL(`./fixtures/${name}/`, import.meta.url).pathname;

let api: ApiHarness;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const Draft = z.object({
  id: z.string(),
  module: z.object({ slug: z.string() }),
  kind: z.string(),
  name: z.string(),
  title: z.string(),
  status: z.string(),
  origin: z.string(),
  payload: z.record(z.string(), z.unknown()),
  destructive: z.boolean(),
  rows: z.array(z.object({ label: z.string(), value: z.string() })),
  card: z.record(z.string(), z.unknown()).nullable(),
  fields: z.array(
    z.object({ name: z.string(), kind: z.string(), required: z.boolean().optional() }),
  ),
  duplicate: z.boolean(),
  note: z.string().nullable(),
  error: z.string().nullable(),
  undoUntil: z.string().nullable(),
});
const Drafts = z.object({ drafts: z.array(Draft) });
const Result = z.object({
  outcome: z.string(),
  result: z.unknown(),
  draft: Draft.nullable(),
});
const Problem = z.object({
  code: z.string(),
  errors: z.array(z.object({ path: z.string() })).optional(),
});

const send = (method: string, path: string, body?: unknown, withCookie = cookie) =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie: withCookie, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const waiting = async () => Drafts.parse(await (await send("GET", "/drafts")).json()).drafts;

const context = () => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });

const kv = async (slug: string, key: string): Promise<unknown> =>
  (
    await api.admin.query("SELECT value FROM module_kv WHERE module_slug = $1 AND key = $2", [
      slug,
      key,
    ])
  ).rows[0]?.value;

const audited = async (action: string): Promise<string[]> =>
  (
    await api.admin.query("SELECT result FROM audit_log WHERE action = $1 ORDER BY created_at", [
      action,
    ])
  ).rows.map((row) => String(row.result));

const decide = (id: string, approve: boolean) =>
  send("POST", `/drafts/${id}/decision`, { approve });

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  expect(await api.installModule(fixture("draft-module"), "trusted")).toBe("active");
  expect(await api.installModule(fixture("draft-isolated-module"), "isolated")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  for (let attempt = 0; attempt < 120 && !manager.contribution("draftiso"); attempt += 1) {
    await Bun.sleep(250);
  }
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe.each(["draftbox", "draftiso"])("ctx.drafts of %s", (slug) => {
  test("a draft of a module waits with a card and writes nothing until the owner saves it", async () => {
    const made = z
      .object({ id: z.string(), status: z.string() })
      .parse(await manager.callTool(`${slug}.propose`, { text: "Oat milk" }, context()));
    expect(made.status).toBe("pending");

    const draft = (await waiting()).find((item) => item.id === made.id);
    expect(draft).toMatchObject({
      kind: "entity",
      name: "note",
      title: "Заметка Acme",
      origin: "module",
      payload: { text: "Oat milk" },
      duplicate: false,
      card: { type: "text", text: "Oat milk" },
    });
    expect(draft?.fields.map((field) => [field.name, field.kind])).toEqual([
      ["text", "textarea"],
      ["color", "select"],
      ["pinned", "boolean"],
    ]);
    expect(await kv(slug, "note:Oat milk")).toBeUndefined();

    const bad = await send("PATCH", `/drafts/${made.id}`, { payload: { text: "" } });
    expect(bad.status).toBe(400);
    expect(Problem.parse(await bad.json()).errors?.[0]?.path).toBe("payload.text");

    expect(
      (await send("PATCH", `/drafts/${made.id}`, { payload: { text: "Oat bar", color: "red" } }))
        .status,
    ).toBe(200);
    const saved = await decide(made.id, true);
    expect(saved.status).toBe(200);
    expect(Draft.parse(await saved.json()).status).toBe("saved");
    expect(await kv(slug, "note:Oat bar")).toEqual({ text: "Oat bar", color: "red" });
    expect(await audited(`draft.${slug}.note.save`)).toEqual(["success"]);

    const again = await decide(made.id, true);
    expect(again.status).toBe(409);
    expect(Problem.parse(await again.json()).code).toBe("DRAFT_NOT_PENDING");

    const seen = await manager.callTool(`${slug}.lookup`, { id: made.id }, context());
    expect(seen).toMatchObject({ draft: { status: "saved", resultId: "Oat bar" } });
  });

  test("a draft like an existing record says so, and the module may take it back", async () => {
    const made = z
      .object({ id: z.string() })
      .parse(await manager.callTool(`${slug}.propose`, { text: "Oat bar" }, context()));
    expect((await waiting()).find((item) => item.id === made.id)).toMatchObject({
      duplicate: true,
      note: "Already kept",
    });
    const taken = await manager.callTool(
      `${slug}.lookup`,
      { id: made.id, discard: true },
      context(),
    );
    expect(taken).toMatchObject({ discarded: true, draft: { status: "declined" } });
    expect((await waiting()).some((item) => item.id === made.id)).toBe(false);
  });

  test("a save the module fails leaves the draft waiting with the reason", async () => {
    const made = z
      .object({ id: z.string() })
      .parse(await manager.callTool(`${slug}.propose`, { text: "explode" }, context()));
    const failed = await decide(made.id, true);
    expect(failed.status).toBe(409);
    expect(Problem.parse(await failed.json()).code).toBe("MODULE_ACTION_FAILED");
    const draft = (await waiting()).find((item) => item.id === made.id);
    expect(draft?.status).toBe("pending");
    expect(draft?.error).toContain("disk is full");
    expect((await decide(made.id, false)).status).toBe(200);
    expect(await audited(`draft.${slug}.note.decline`)).toContain("success");
  });
});

describe("what the front of a module asks the core for", () => {
  test("its own words in the owner's language, and labels of the editor from them", async () => {
    const response = await send("GET", "/module-ui/draftbox/messages");
    expect(await response.json()).toMatchObject({
      locale: "ru",
      messages: {
        "entities.note.text": "Текст заметки",
        hello: "Привет, {name}",
        "errors.BOX_FULL.title": "Коробка полна",
      },
    });
    expect((await send("GET", "/module-ui/nowhere/messages")).status).toBe(404);
    const made = await send("POST", "/drafts", {
      module: "draftbox",
      entity: "note",
      payload: { text: "Rye" },
    });
    const draft = Draft.parse(await made.json());
    expect(draft.rows).toEqual([{ label: "Текст заметки", value: "Rye" }]);
    await decide(draft.id, false);
  });

  test("a view of its own, drawn from the isolated host too; another module's view is not found", async () => {
    const drawn = await send("POST", "/module-ui/draftiso/views", {
      view: "draftiso.noteCard",
      params: { text: "Barley" },
    });
    expect(await drawn.json()).toEqual({ node: { type: "text", text: "Barley" } });
    const foreign = await send("POST", "/module-ui/draftiso/views", {
      view: "draftbox.noteCard",
      params: { text: "Barley" },
    });
    expect(foreign.status).toBe(404);
  });
});

const run = async (tool: string, input: Record<string, unknown>) =>
  send("POST", "/module-actions", { module: "draftbox", tool, input });

describe("buttons of a module screen", () => {
  test("a reversible write runs at once and Undo takes it back once", async () => {
    const done = Result.parse(await (await run("draftbox.pin", { text: "Oat bar" })).json());
    expect(done).toMatchObject({ outcome: "done", draft: { status: "saved" } });
    expect(done.draft?.undoUntil).not.toBeNull();
    expect(await kv("draftbox", "pin:Oat bar")).toBe(true);
    const id = done.draft?.id ?? "";
    expect((await send("POST", `/drafts/${id}/undo`)).status).toBe(200);
    expect(await kv("draftbox", "pin:Oat bar")).toBeUndefined();
    const again = await send("POST", `/drafts/${id}/undo`);
    expect(Problem.parse(await again.json()).code).toBe("TOOL_CALL_NOT_UNDOABLE");
    expect(await audited("tool.draftbox.pin")).toEqual(["success"]);
    expect(await audited("tool.draftbox.pin.undo")).toEqual(["success"]);
  });

  test("a deletion runs only after the owner's yes", async () => {
    const asked = Result.parse(await (await run("draftbox.wipe", { text: "Oat bar" })).json());
    expect(asked).toMatchObject({
      outcome: "confirm",
      draft: { kind: "tool", destructive: true, title: "Delete Oat bar", status: "pending" },
    });
    expect(await kv("draftbox", "note:Oat bar")).toBeDefined();
    const id = asked.draft?.id ?? "";
    expect((await send("PATCH", `/drafts/${id}`, { payload: { text: "other" } })).status).toBe(409);
    expect((await decide(id, true)).status).toBe(200);
    expect(await kv("draftbox", "note:Oat bar")).toBeUndefined();
  });

  test("a tool of another module and a stranger are refused", async () => {
    expect((await run("draftiso.pin", { text: "x" })).status).toBe(404);
    expect((await send("GET", "/drafts", undefined, "")).status).toBe(401);
    const gone = await send("POST", "/drafts", { module: "nowhere", entity: "note", payload: {} });
    expect(Problem.parse(await gone.json()).code).toBe("MODULE_INACTIVE");
  });

  test("a draft made on a screen draws the card the module's view returns", async () => {
    const made = await send("POST", "/drafts", {
      module: "draftbox",
      entity: "note",
      payload: { text: "From the screen" },
    });
    expect(made.status).toBe(201);
    const draft = Draft.parse(await made.json());
    expect(draft.origin).toBe("screen");
    expect((await decide(draft.id, true)).status).toBe(200);
  });
});

const ModuleProblem = z.object({
  code: z.string(),
  status: z.number(),
  title: z.string(),
  detail: z.string().optional(),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  texts: z
    .object({
      ru: z.object({ title: z.string(), explanation: z.string(), action: z.string() }),
      en: z.object({ title: z.string(), explanation: z.string(), action: z.string() }),
    })
    .optional(),
});

describe.each(["draftbox", "draftiso"])("error codes of %s", (slug) => {
  const refused = async (text: string) => {
    const answer = await send("POST", "/module-actions", {
      module: slug,
      tool: `${slug}.pin`,
      input: { text },
    });
    expect(answer.headers.get("content-type")).toContain("application/problem+json");
    return { status: answer.status, problem: ModuleProblem.parse(await answer.json()) };
  };

  test("a declared code comes under the slug of the module, with its words and checked values", async () => {
    const { status, problem } = await refused("full");
    expect(status).toBe(409);
    expect(problem.code).toBe(`mod.${slug}.BOX_FULL`);
    expect(problem.texts?.ru.title).toBe("Коробка полна");
    expect(problem.texts?.en.action).toBe("Take one out and try again");
    expect(problem.params).toEqual({
      limit: 3,
      name: "<b>Acme</b>",
      link: "[x](https://acme.test)",
    });
    // what the module said is for the assistant, a screen shows the words
    expect(problem.detail).toBeUndefined();
  });

  test("a module naming a code of the core gets its own code, never the core's", async () => {
    const { status, problem } = await refused("impersonate");
    expect(status).toBe(403);
    expect(problem.code).toBe(`mod.${slug}.ADMIN_REQUIRED`);
  });

  test("an undeclared or forged code reads as MODULE_ACTION_FAILED with the redacted words in the detail", async () => {
    const undeclared = await refused("undeclared");
    expect(undeclared.status).toBe(409);
    expect(undeclared.problem.code).toBe("MODULE_ACTION_FAILED");
    expect(undeclared.problem.texts).toBeUndefined();
    expect(undeclared.problem.detail).toBe("the shelf sk-... is gone");
    const forged = await refused("forged");
    expect(forged.problem.code).toBe("MODULE_ACTION_FAILED");
  });

  test("a tool call fails with the code and values the assistant is given", async () => {
    const error: unknown = await manager
      .callTool(`${slug}.pin`, { text: "full" }, context())
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: `mod.${slug}.BOX_FULL`, params: { limit: 3 } });
  });
});
