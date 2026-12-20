import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { HostInstance, ModuleManager } from "@mosaic/module-runtime";
import { createStudioTools, ModuleDrafts } from "@mosaic/studio";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let cookie = "";
let userId = "";

const Waiting = z.object({
  drafts: z.array(
    z.object({
      name: z.string(),
      sha256: z.string(),
      version: z.string(),
      installedVersion: z.string().nullable(),
      current: z.boolean(),
      ownScreens: z.boolean(),
    }),
  ),
});
const Installed = z.object({ slug: z.string(), trust: z.string(), status: z.string() });

const call = (method: string, path: string, body?: unknown, withCookie = true): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: {
      ...(withCookie && { cookie }),
      ...(body !== undefined && { "content-type": "application/json" }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const manifest = (version: string): string =>
  JSON.stringify({
    manifestVersion: 1,
    id: "studio.hello",
    slug: "my-hello",
    name: { ru: "Привет", en: "Hello" },
    version,
    description: { ru: "Здоровается", en: "Says hello" },
    author: { name: "Acme" },
    license: "MIT",
    tile: { color: "core", icon: "pulse" },
    engines: { mosaic: ">=0.0.0" },
    permissions: {},
    backend: { entry: "backend/index.js" },
  });

const BACKEND = `
import { defineBackend, defineTool } from "@mosaic/sdk";
import { z } from "zod";

export default defineBackend({
  activate(ctx) {
    ctx.tools.register([
      defineTool({
        name: "my-hello.say",
        label: { ru: "my-hello.say", en: "my-hello.say" },
        description: "Say hello",
        kind: "read",
        input: z.object({}),
        run: () => Promise.resolve({ hello: "acme" }),
      }),
    ]);
  },
});
`;

/** What the agent does with the tools of the studio, on the same folder the api reads */
async function agentWrites(version: string): Promise<void> {
  const drafts = api.app.get(ModuleDrafts, { strict: false });
  const tools = createStudioTools({
    drafts,
    installed: () => Promise.resolve(undefined),
    installRequests: {
      ask: () => Promise.reject(new Error("asking is tested in install-requests.e2e")),
      withdraw: () => Promise.resolve(false),
    },
  });
  const context = { userId, locale: "ru", timeZone: "UTC" };
  const run = (name: string, input: unknown): Promise<unknown> | undefined => {
    const tool = tools.find((item) => item.name === name);
    return tool?.run(tool.input.parse(input), context);
  };
  await run("module_write", {
    name: "hello",
    files: [
      { path: "mosaic-module.json", content: manifest(version) },
      { path: "src/backend/index.ts", content: BACKEND },
    ],
  });
  expect(await run("module_build", { name: "hello" })).toMatchObject({ built: true, version });
}

const waiting = async (): Promise<z.output<typeof Waiting>["drafts"]> =>
  Waiting.parse(await (await call("GET", "/studio/modules")).json()).drafts;

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("a module the agent wrote", () => {
  test("runs only after the owner installs it, isolated", async () => {
    await agentWrites("0.1.0");
    const manager = api.app.get(ModuleManager, { strict: false });
    expect(manager.instance("my-hello")).toBeUndefined();
    const [draft] = await waiting();
    expect(draft).toMatchObject({ installedVersion: null, current: false, ownScreens: false });
    expect((await call("GET", "/studio/modules", undefined, false)).status).toBe(401);

    const installed = await call("POST", "/studio/modules/hello/install", {
      sha256: draft?.sha256,
    });
    expect(installed.status).toBe(201);
    expect(Installed.parse(await installed.json())).toEqual({
      slug: "my-hello",
      trust: "isolated",
      status: "active",
    });
    await Bun.sleep(400);
    expect(manager.instance("my-hello")).toBeInstanceOf(HostInstance);
    expect((await waiting())[0]).toMatchObject({ installedVersion: "0.1.0", current: true });
  });

  test("a new version needs the same yes, for exactly the build that was shown", async () => {
    await agentWrites("0.2.0");
    const [shown] = await waiting();
    expect(shown).toMatchObject({ installedVersion: "0.1.0", version: "0.2.0", current: false });
    await agentWrites("0.3.0");
    const stale = await call("POST", "/studio/modules/hello/install", { sha256: shown?.sha256 });
    expect(stale.status).toBe(409);

    const [fresh] = await waiting();
    const installed = await call("POST", "/studio/modules/hello/install", {
      sha256: fresh?.sha256,
    });
    expect(installed.status).toBe(201);

    expect((await call("DELETE", "/studio/modules/hello")).status).toBe(204);
    expect(await waiting()).toEqual([]);
  });
});
