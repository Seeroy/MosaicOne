import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { HostInstance, ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, apiCall, json, startApi, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const TEMPLATE = new URL("../../../templates/module/", import.meta.url).pathname;
const REMINDERS = new URL("../../../modules/reminders/", import.meta.url).pathname;
const ZONE = "Europe/Moscow";

let api: ApiHarness;
let manager: ModuleManager;
let userId = "";
let cookie = "";
const send = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

let caller = "";

const manifest = {
  manifestVersion: 1,
  id: "acme.caller",
  slug: "caller",
  name: { ru: "Вызывающий Acme", en: "Acme Caller" },
  version: "0.1.0",
  description: { ru: "Зовёт другой пакет", en: "Calls another package" },
  author: { name: "Acme" },
  license: "MIT",
  tile: { color: "core", icon: "pulse" },
  engines: { mosaic: ">=0.0.0" },
  optionalDependencies: { "acme.template": ">=0.1.0" },
  permissions: { modules: { call: ["acme.template/add"] } },
  backend: { entry: "backend/index.js" },
};

const BACKEND = `
import { defineBackend, defineTool } from "@mosaic/sdk";
import { z } from "zod";

export default defineBackend({
  activate(ctx) {
    ctx.tools.register([
      defineTool({
        name: "caller.hand",
        label: { ru: "caller.hand", en: "caller.hand" },
        description: "Hand a thing over to the other package",
        kind: "read",
        input: z.object({ title: z.string() }),
        run: ({ input, ctx: run }) =>
          ctx.modules.call("acme.template", "add", input, { userId: run.userId }),
      }),
    ]);
  },
});
`;

const context = () => ({ userId, locale: "ru", timeZone: ZONE });
const Added = z.object({ id: z.uuid() });
const Done = z.object({ outcome: z.literal("done"), draft: z.object({ id: z.uuid() }) });
const Items = z.object({ items: z.array(Added) });
const Row = z.object({ type: z.literal("row"), title: z.string(), to: z.string() });
const Card = z.object({
  type: z.literal("card"),
  title: z.string(),
  children: z.array(z.object({ type: z.literal("list"), items: z.array(Row) })),
});

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  expect(await api.installModule(REMINDERS, "builtin")).toBe("active");
  expect(await api.installModule(TEMPLATE, "isolated")).toBe("active");
  // inside the repository, so the fixture resolves @mosaic/sdk like the committed ones
  caller = await mkdtemp(join(new URL("./fixtures/", import.meta.url).pathname, ".caller-"));
  await Bun.write(join(caller, "mosaic-module.json"), JSON.stringify(manifest));
  await Bun.write(join(caller, "src/backend/index.ts"), BACKEND);
  expect(await api.installModule(caller, "isolated")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
}, 180_000);

afterAll(async () => {
  await api?.stop();
  if (caller) await rm(caller, { recursive: true, force: true });
}, 60_000);

describe("a package made from the template", () => {
  test("runs in its own host, calls a built-in module and draws its widget", async () => {
    expect(manager.instance("template")).toBeInstanceOf(HostInstance);

    const { id } = Added.parse(
      await manager.callTool("template.add", { title: "Acme" }, context()),
    );
    await manager.callTool("template.remind", { id, at: "2099-12-04T10:00" }, context());
    const stored = await api.admin.query(
      "SELECT text FROM mod_reminders.reminder WHERE ref_module = 'acme.template' AND ref_id = $1",
      [id],
    );
    expect(stored.rows).toEqual([{ text: "Acme" }]);

    // nothing answers for the role here: the package says why and everything else works
    expect(await manager.callTool("template.step", { id }, context())).toEqual({
      unavailable: "AI_NOT_CONFIGURED",
    });

    const drawn = await manager.renderView("template.latest", {}, context());
    expect(drawn.widget).toMatchObject({ kind: "list" });
    expect(Card.parse(drawn.node).children[0]?.items).toEqual([
      { type: "row", title: "Acme", to: `/m/template/${id}` },
    ]);
  });
});

const listed = async (): Promise<string[]> =>
  (await json(await send("GET", "/m/template/items"), Items)).items.map((item) => item.id);
const added = async (title: string): Promise<string> =>
  Added.parse(await manager.callTool("template.add", { title }, context())).id;

describe("a removal from the list", () => {
  test("runs at once and Undo of the hub brings the line back", async () => {
    const id = await added("Comes back");
    const removed = await json(
      await send("POST", "/module-actions", {
        module: "template",
        tool: "template.remove",
        input: { id },
      }),
      Done,
    );
    expect(await listed()).not.toContain(id);
    expect((await send("POST", `/drafts/${removed.draft.id}/undo`)).status).toBe(200);
    expect(await listed()).toContain(id);
  });

  test("of the screen is taken back by its own route, once", async () => {
    const id = await added("Taken back");
    expect((await send("DELETE", `/m/template/item?id=${id}`)).status).toBe(200);
    expect(await listed()).not.toContain(id);
    expect((await send("DELETE", `/m/template/item?id=${id}`)).status).toBe(404);
    expect((await send("POST", `/m/template/item/restore?id=${id}`)).status).toBe(200);
    expect(await listed()).toContain(id);
    expect((await send("POST", `/m/template/item/restore?id=${id}`)).status).toBe(404);
  });
});

describe("packages depend on each other", () => {
  test("an isolated package calls what another one exports", async () => {
    const handed = Added.parse(
      await manager.callTool("caller.hand", { title: "Handed over" }, context()),
    );
    const drawn = await manager.renderView("template.latest", { limit: 1 }, context());
    expect(Card.parse(drawn.node).children[0]?.items[0]?.to).toBe(`/m/template/${handed.id}`);
  });
});
