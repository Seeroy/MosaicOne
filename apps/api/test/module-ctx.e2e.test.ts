import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { createHubSearch, createSearchTools } from "@mosaic/agent";
import { ModuleManager, publishModuleChange } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi, signIn, wait } from "./harness.ts";

setDefaultTimeout(60_000);

const fixture = (name: string): string => new URL(`./fixtures/${name}/`, import.meta.url).pathname;

let api: ApiHarness;
let manager: ModuleManager;
let cookie = "";
let userId = "";

const Groups = z.object({
  groups: z.array(
    z.object({
      provider: z.string(),
      module: z.string().optional(),
      title: z.string(),
      hits: z.array(z.object({ id: z.string(), title: z.string(), path: z.string().optional() })),
    }),
  ),
});
const Automations = z.object({
  automations: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      key: z.string(),
      title: z.string(),
      paused: z.boolean(),
      runnable: z.boolean(),
    }),
  ),
});
const Registry = z.object({
  modules: z.array(
    z.object({
      slug: z.string(),
      searchProviders: z.array(z.object({ id: z.string() })),
      automations: z.array(z.object({ key: z.string(), defaultMode: z.string() })),
    }),
  ),
});

const call = (method: string, path: string, withCookie: string = cookie): Promise<Response> =>
  fetch(`${api.base}/api${path}`, { method, headers: { cookie: withCookie } });

const context = () => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });

const Settings = z.object({
  fields: z.array(z.object({ key: z.string(), value: z.unknown(), set: z.boolean() })),
});
const save = (values: Record<string, unknown>): Promise<Response> =>
  fetch(`${api.base}/api/modules/packages/hub/settings`, {
    method: "PUT",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ values }),
  });
const tool = (name: string, input: unknown) => manager.callTool(name, input, context());

const kvOf = async (slug: string, key: string): Promise<unknown> => {
  const rows = (
    await api.admin.query("SELECT value FROM module_kv WHERE module_slug = $1 AND key = $2", [
      slug,
      key,
    ])
  ).rows;
  return rows[0]?.value;
};
const waitKv = (slug: string, key: string) =>
  wait(async () => await kvOf(slug, key), `${slug}/${key} in kv`);

const scheduleRows = async (source: string): Promise<Array<{ key: string; paused: boolean }>> =>
  (
    await api.admin.query(
      "SELECT key, paused_at IS NOT NULL AS paused FROM scheduled_fire WHERE source = $1 ORDER BY key",
      [source],
    )
  ).rows;

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  expect(await api.installModule(fixture("hub-module"), "builtin")).toBe("active");
  expect(await api.installModule(fixture("hub-isolated-module"), "isolated")).toBe("active");
  expect(await api.installModule(fixture("hub-denied-module"), "isolated")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  // the api attaches to the hosts the worker spawned; they may still be coming up
  await wait(
    async () =>
      manager.contribution("hubiso") && manager.contribution("hubdeny") ? true : undefined,
    "the isolated modules in the api",
  );
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("search over every module", () => {
  test("finds items in a module of the core and in an isolated one, grouped by provider", async () => {
    await tool("hub.add", { text: "Oat milk" });
    await tool("hub.add", { text: "Oat bar" });
    await tool("hubiso.add", { text: "Oat bran" });
    await tool("hubiso.add", { text: "Rice" });

    const response = await call("GET", "/search?q=oat");
    expect(response.status).toBe(200);
    const all = Groups.parse(await response.json()).groups;
    // the hub fixture also writes what it adds into the memory of the hub, which is found beside the modules
    const groups = all.filter((group) => group.module !== undefined);
    expect(groups.map((group) => group.provider)).toEqual(["hub.items", "hubiso.items"]);
    expect(groups[0]?.hits.map((hit) => hit.title).toSorted()).toEqual(["Oat bar", "Oat milk"]);
    expect(groups[1]?.hits.map((hit) => hit.title)).toEqual(["Oat bran"]);
    expect(groups[1]?.hits[0]?.path).toBe("/m/hubiso");
  });

  test("the limit counts hits per provider", async () => {
    const { groups } = Groups.parse(await (await call("GET", "/search?q=oat&limit=1")).json());
    expect(groups[0]?.hits).toHaveLength(1);
  });

  test("a missing query is a validation error and a stranger gets nothing", async () => {
    expect((await call("GET", "/search")).status).toBe(400);
    expect((await call("GET", "/search?q=oat", "")).status).toBe(401);
  });

  test("the agent's search tool reads the same providers", async () => {
    const [search] = createSearchTools(createHubSearch(manager, []));
    const result = z
      .object({ groups: z.array(z.object({ provider: z.string() })) })
      .parse(await search?.run({ query: "rice", limit: 5 }, context()));
    expect(result.groups.map((group) => group.provider)).toEqual(["hubiso.items"]);
  });
});

describe("the settings form of a module", () => {
  test("saves values and secrets, never sends a secret back, and the module reads them", async () => {
    const empty = Settings.parse(
      await (await call("GET", "/modules/packages/hub/settings")).json(),
    );
    expect(empty.fields).toEqual([
      { key: "limit", value: 5, set: false },
      { key: "apiKey", value: null, set: false },
    ]);

    const refused = await save({ limit: "many", apiKey: "sk-test-value" });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({
      code: "VALIDATION_FAILED",
      errors: [{ path: "values.limit" }],
    });
    expect((await api.admin.query("SELECT count(*) FROM module_secret")).rows[0]?.count).toBe("0");

    const saved = await save({ limit: 9, apiKey: "sk-test-value" });
    const body = await saved.text();
    expect(body).not.toContain("sk-test-value");
    expect(Settings.parse(JSON.parse(body)).fields).toEqual([
      { key: "limit", value: 9, set: true },
      { key: "apiKey", value: null, set: true },
    ]);
    const sealed = await api.admin.query("SELECT sealed FROM module_secret");
    expect(String(sealed.rows[0]?.sealed)).not.toContain("sk-test-value");

    await Bun.sleep(300);
    const logged = await api.admin.query(
      "SELECT * FROM audit_log WHERE action = 'module.settings' AND result = 'success'",
    );
    expect(logged.rowCount).toBe(1);
    expect(JSON.stringify(logged.rows)).not.toContain("sk-test-value");

    expect((await save({ apiKey: null, limit: null })).status).toBe(200);
    expect((await api.admin.query("SELECT count(*) FROM module_setting")).rows[0]?.count).toBe("0");
  });
});

describe("the registry of contributions", () => {
  test("the api lists what the code of a module registered next to its manifest", async () => {
    const { modules } = Registry.parse(await (await call("GET", "/modules/registry")).json());
    const hub = modules.find((entry) => entry.slug === "hub");
    expect(hub?.searchProviders).toEqual([{ id: "items" }]);
    expect(hub?.automations.map((item) => `${item.key}:${item.defaultMode}`)).toEqual([
      "digest:on",
      "quiet:off",
      "manual:on",
    ]);
    // an isolated module is listed the same way: the host described it over RPC
    expect(modules.find((entry) => entry.slug === "hubiso")?.searchProviders).toEqual([
      { id: "items" },
    ]);
  });
});

describe("automations of a module", () => {
  test("the worker gives the owner a row per cron automation, paused when the module asked for off", async () => {
    const rows = await wait(async () => {
      const found = await scheduleRows("automation:hub");
      return found.length === 2 ? found : undefined;
    }, "the automation rows");
    // the manual one has no schedule, so no row
    expect(rows).toEqual([
      { key: "digest", paused: false },
      { key: "quiet", paused: true },
    ]);
    const { automations } = Automations.parse(await (await call("GET", "/automations")).json());
    const digest = automations.find(
      (item) => item.source === "automation:hub" && item.key === "digest",
    );
    expect(digest).toMatchObject({ title: "Задача digest", paused: false, runnable: true });
  });

  test("a run by hand is accepted at once, runs the module's code and is audited", async () => {
    const response = await call("POST", "/automations/module/hub/digest/run");
    expect(response.status).toBe(202);
    expect(await waitKv("hub", "ran:digest")).toEqual({ trigger: "manual" });
    const notified = await wait(async () => {
      const rows = (
        await api.admin.query(
          "SELECT 1 FROM notification WHERE source = 'mod:hub' AND title = 'Digest ready'",
        )
      ).rows;
      return rows.length > 0 ? true : undefined;
    }, "the notification");
    expect(notified).toBe(true);
    const audit = (
      await api.admin.query(
        "SELECT module_id FROM audit_log WHERE action = 'automation.run' AND resource_name = 'digest'",
      )
    ).rows;
    expect(audit[0]?.module_id).toBe("acme.hub");
  });

  test("an automation without a schedule is started the same way; an unknown one is a 404", async () => {
    expect((await call("POST", "/automations/module/hub/manual/run")).status).toBe(202);
    expect(await waitKv("hub", "ran:manual")).toEqual({ trigger: "manual" });
    expect((await call("POST", "/automations/module/hub/nope/run")).status).toBe(404);
    expect((await call("POST", "/automations/module/ghost/digest/run")).status).toBe(404);
  });

  test("when its time comes the worker runs it and moves the row on", async () => {
    await api.admin.query("DELETE FROM module_kv WHERE module_slug = 'hub' AND key = 'ran:digest'");
    await api.admin.query(
      "UPDATE scheduled_fire SET fire_at = now() - interval '1 minute' WHERE source = 'automation:hub' AND key = 'digest'",
    );
    expect(await waitKv("hub", "ran:digest")).toEqual({ trigger: "schedule" });
    const next = await wait(async () => {
      const row = (
        await api.admin.query(
          "SELECT fire_at > now() AS later FROM scheduled_fire WHERE source = 'automation:hub' AND key = 'digest'",
        )
      ).rows[0];
      return row?.later === true ? true : undefined;
    }, "the next fire");
    expect(next).toBe(true);
  });

  test("a paused automation does not run, however due it is", async () => {
    // `quiet` is paused by its default mode; make it due and give the worker several ticks
    await api.admin.query(
      "UPDATE scheduled_fire SET fire_at = now() - interval '1 minute' WHERE source = 'automation:hub' AND key = 'quiet'",
    );
    await Bun.sleep(3500);
    expect(await kvOf("hub", "ran:quiet")).toBeUndefined();

    // the owner turns it on and it runs
    const { automations } = Automations.parse(await (await call("GET", "/automations")).json());
    const quiet = automations.find(
      (item) => item.source === "automation:hub" && item.key === "quiet",
    );
    const patched = await fetch(`${api.base}/api/automations/${quiet?.id}`, {
      method: "PATCH",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ paused: false }),
    });
    expect(patched.status).toBe(200);
    await api.admin.query(
      "UPDATE scheduled_fire SET fire_at = now() - interval '1 minute' WHERE source = 'automation:hub' AND key = 'quiet'",
    );
    expect(await waitKv("hub", "ran:quiet")).toEqual({ trigger: "schedule" });
  });
});

describe("what a module does through ctx", () => {
  test("memory, audit and events go through the core on the module's behalf", async () => {
    const memory = (
      await api.admin.query(
        "SELECT search_text AS content FROM artifact WHERE memory_path = 'modules/hub.md'",
      )
    ).rows[0];
    expect(memory?.content).toContain("- Oat milk");
    const audited = (
      await api.admin.query(
        "SELECT module_id, source, actor FROM audit_log WHERE action = 'module.hub.item.add'",
      )
    ).rows;
    expect(audited[0]).toEqual({ module_id: "acme.hub", source: "module", actor: "module" });
  });

  test("an event of a module tells its open screens to ask again", async () => {
    const stop = new AbortController();
    const stream = await fetch(`${api.base}/api/module-ui/changes`, {
      headers: { cookie },
      signal: stop.signal,
    });
    const reader = stream.body?.getReader();
    if (!reader) throw new Error("no stream");
    const decoder = new TextDecoder();
    let seen = "";
    const until = async (wanted: string): Promise<void> => {
      while (!seen.includes(wanted)) {
        const { value, done } = await reader.read();
        if (done) throw new Error(`stream ended without ${wanted}`);
        seen += decoder.decode(value, { stream: true });
      }
    };
    await until("event: ready");
    await tool("hub.add", { text: "Oat flakes" });
    await until('data: {"slug":"hub"}');
    stop.abort();
  });

  test("the stream of changes is closed to a stranger", async () => {
    expect((await call("GET", "/module-ui/changes", "")).status).toBe(401);
  });

  test("a module hears another module's event only because its manifest allows it", async () => {
    const heard = z.object({ id: z.string() }).parse(await waitKv("hubiso", "heard"));
    const items = (
      await api.admin.query(
        "SELECT key FROM module_kv WHERE module_slug = 'hub' AND key LIKE 'item:%'",
      )
    ).rows.map((row) => String(row.key));
    expect(items).toContain(`item:${heard.id}`);
    // hubdeny published the same type but nobody asked for it: it never reached a handler it has none of
    expect(await kvOf("hubdeny", "heard")).toBeUndefined();
  });
});

const packageState = async (): Promise<unknown> =>
  (await api.admin.query("SELECT status, last_error FROM module_package WHERE slug = 'hubiso'"))
    .rows[0];
const ACTIVE = { status: "active", last_error: null };

describe("an isolated module whose host is being replaced", () => {
  test("the api connects again once the worker says that the host is up", async () => {
    await manager.deactivate("hubiso");
    expect((await call("GET", "/module-ui/hubiso/messages")).status).toBe(404);
    await publishModuleChange(api.redisUrl, { slug: "hubiso", action: "ready" });
    await wait(async () => (manager.instance("hubiso") ? true : undefined), "hubiso in the api");
    expect((await call("GET", "/module-ui/hubiso/messages")).status).toBe(200);
    expect(await packageState()).toEqual(ACTIVE);
  });

  test("installed again, it works in the api and is recorded as active", async () => {
    expect(await api.installModule(fixture("hub-isolated-module"), "isolated")).toBe("active");
    expect((await call("GET", "/module-ui/hubiso/messages")).status).toBe(200);
    expect(await packageState()).toEqual(ACTIVE);
  });
});

describe("an isolated module asks the core through RPC, which checks its manifest", () => {
  test("with the scheduler permission a reminder lands in the scheduler under the module's name", async () => {
    const first = await tool("hubiso.remind", { at: "2030-01-02T10:00", title: "Pay rent" });
    expect(first).toBe("2030-01-02T07:00:00.000Z");
    const rows = (
      await api.admin.query(
        "SELECT title, user_id FROM scheduled_fire WHERE source = 'mod:hubiso' AND key = 'one'",
      )
    ).rows;
    expect(rows).toEqual([{ title: "Pay rent", user_id: userId }]);
  });

  test("without it the core refuses, in the process of the core and in a host alike", async () => {
    const input = { at: "2030-01-02T10:00", title: "Nope" };
    await expect(tool("hubdeny.remind", input)).rejects.toThrow("has no permissions.scheduler");
    await expect(tool("hub.remind", input)).rejects.toThrow("has no permissions.scheduler");
    const rows = (
      await api.admin.query(
        "SELECT 1 FROM scheduled_fire WHERE source IN ('mod:hubdeny', 'mod:hub')",
      )
    ).rows;
    expect(rows).toHaveLength(0);
  });
});
