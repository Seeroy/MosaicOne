import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runAsUser, runForWidget } from "@mosaic/core";
import {
  type JsonObject,
  type JsonValue,
  type ModuleArtifact,
  ManifestSchema,
  thrownModuleError,
} from "@mosaic/sdk";
import { z } from "zod";
import { bindUser } from "../user-binding.ts";
import { CoreGateway } from "../capabilities.ts";
import { type GatewayServices } from "../gateway-services.ts";
import { grantsOf } from "../grants.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { remoteProvider } from "../remote-provider.ts";
import { HostInstance } from "./host-instance.ts";

const OWNER = "018f0000-0000-7000-8000-000000000001";
const CTX = { userId: OWNER, locale: "ru", timeZone: "Europe/Moscow" };
const HOST_SCRIPT = new URL("../../../../apps/module-host/src/main.ts", import.meta.url).pathname;
const PROBE = new URL("./fixtures/probe-backend.ts", import.meta.url).pathname;
const BARE = new URL("./fixtures/bare-backend.ts", import.meta.url).pathname;
const RIGHTS = new URL("./fixtures/rights-backend.ts", import.meta.url).pathname;

const manifest = (permissions: object, extra: object = {}): string =>
  JSON.stringify(
    ManifestSchema.parse({
      manifestVersion: 1,
      id: "acme.probe",
      slug: "probe",
      name: { ru: "Проба", en: "Probe" },
      version: "1.0.0",
      description: { ru: "Проба", en: "Probe" },
      author: { name: "Acme" },
      license: "MIT",
      tile: { color: "amber", icon: "star" },
      engines: { mosaic: "*" },
      backend: { entry: "backend/index.js" },
      permissions,
      ...extra,
    }),
  );

// what the core's services saw, so a test can tell a call that was refused from one that was carried out
const seen: string[] = [];
const kv = new Map<string, JsonValue>();
const allowed = new Set<string>();
const made: ModuleArtifact[] = [];
const services: GatewayServices = {
  brief: { scheduled: async (_user, edition) => edition === "evening" },
  ownerGrants: async (slug, permission) => allowed.has(`${slug}:${permission}`),
  artifacts: {
    create: async (slug, input) => {
      const artifact = {
        id: crypto.randomUUID(),
        title: input.title,
        kind: input.kind,
        version: 1,
      };
      seen.push(`artifacts.create:${slug}:${input.content.length}`);
      made.push(artifact);
      return artifact;
    },
    update: async () => Promise.reject(new Error("not in this test")),
    get: async (_slug, _user, id) => {
      const found = made.find((artifact) => artifact.id === id);
      return found ? { ...found, text: null } : null;
    },
    list: async () => made,
  },
  shares: {
    live: async () => [],
    end: async () => 0,
    takeWrite: async () => {},
    changed: async () => {},
    emit: async () => {},
  },
  kv: {
    get: async (_slug, _user, key) => kv.get(key) ?? null,
    set: async (_slug, _user, key, value) => {
      kv.set(key, value);
    },
    delete: async (_slug, _user, key) => kv.delete(key),
    list: async () => [...kv.keys()],
  },
  drafts: {
    create: async () => Promise.reject(new Error("no drafts here")),
    get: async () => null,
    discard: async () => false,
  },
  settings: { stored: async () => ({}), personal: async () => ({ mode: "fast" }) },
  secrets: {
    get: async () => null,
    personal: async (_slug, user, name) =>
      user === OWNER && name === "api-key" ? "sk-test" : null,
  },
  events: {
    emit: async (slug, event) => {
      seen.push(`emit:${slug}:${event.type}:v${event.version}`);
    },
  },
  memory: {
    read: async (_user, path) => {
      seen.push(`memory.read:${path}`);
      return null;
    },
    write: async (_user, path, content) => {
      seen.push(`memory.write:${path}:${content}`);
    },
  },
  notify: {
    send: async (slug, request) => {
      seen.push(`notify:${slug}:${request.title}`);
    },
    hold: async () => {},
  },
  calendar: {
    calendars: async () => [],
    freeSlots: async () => [],
    create: async () => ({ eventId: "" }),
    update: async () => {},
    delete: async () => {},
    events: async () => [],
  },
  audit: {
    access: async (module, entry) => {
      const outcome = entry.error === undefined ? "ok" : "refused";
      seen.push(`access:${module.slug}:${entry.action}:${outcome}`);
    },
    note: async (slug, moduleId, entry) => {
      seen.push(`audit:${slug}:${moduleId}:${entry.action}`);
    },
  },
  outbound: async () => Promise.reject(new Error("no network here")),
  admitOutbound: async () => undefined,
  log: {
    write: (slug, entry) => {
      seen.push(`log:${slug}:${entry.level}:${entry.message}`);
    },
  },
  schedules: {
    schedule: async (source, request) => {
      seen.push(`schedule:${source}:${request.key}`);
      return new Date("2030-01-02T07:00:00Z");
    },
    cancel: async () => true,
    status: async () => ({}),
    occurrences: () => [],
  },
  modules: {
    call: async ({ caller, moduleId, fn }) => `${caller.id}->${moduleId}/${fn}`,
    link: (ref) => `/m/${ref.module}/${ref.id}`,
  },
};

const TICKET_SECRET = Buffer.alloc(32, 7).toString("base64");

let dir = "";
let localesDir = "";
const hosts: HostInstance[] = [];

async function startHost(
  sockets: string,
  entry: string,
  manifestJson: string,
): Promise<HostInstance> {
  const host = new HostInstance({
    id: "acme.probe",
    slug: "probe",
    version: "1.0.0",
    entry,
    // never reached: the module only asks the core, no query runs
    databaseUrl: "postgres://probe:probe@127.0.0.1:1/probe",
    socketDir: sockets,
    hostScript: HOST_SCRIPT,
    manifest: manifestJson,
    localesDir,
    core: new CoreGateway(grantsOf(ManifestSchema.parse(JSON.parse(manifestJson))), services),
    ticketSecret: TICKET_SECRET,
  });
  await host.start();
  hosts.push(host);
  return host;
}

const probe = (host: HostInstance, op: string, args: JsonObject = {}): Promise<unknown> =>
  host.runTool("probe.ctx", { op, args }, CTX);

const GRANTED = {
  scheduler: true,
  notify: true,
  secrets: ["api-key"],
  events: { subscribe: ["acme.src/src.ping"] },
  modules: { call: ["acme.other/ping"] },
  memory: { shared: "none" },
};

let granted: HostInstance;
let grantedSockets = "";
let bareSockets = "";
let bare: HostInstance;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "mh-"));
  localesDir = join(dir, "locales");
  await Bun.write(join(localesDir, "ru.json"), JSON.stringify({ card: { title: "Всего: {n}" } }));
  grantedSockets = await mkdtemp(join(tmpdir(), "mh-"));
  granted = await startHost(
    grantedSockets,
    PROBE,
    manifest(GRANTED, {
      dependencies: { "acme.other": "^1.0.0" },
      exports: ["double"],
      events: { publishes: ["probe.done"] },
      settingsSchema: [
        {
          key: "mode",
          type: "select",
          options: ["fast", "slow"],
          default: "slow",
          label: { ru: "Режим", en: "Mode" },
        },
        { key: "retries", type: "number", default: 3, label: { ru: "Повторы", en: "Retries" } },
        { key: "apiKey", type: "secret", label: { ru: "Ключ", en: "Key" } },
      ],
    }),
  );
  bareSockets = await mkdtemp(join(tmpdir(), "mh-"));
  bare = await startHost(bareSockets, BARE, manifest({}));
}, 60_000);

afterAll(async () => {
  await Promise.all(hosts.map((host) => host.stop()));
  for (const path of [dir, grantedSockets, bareSockets])
    await rm(path, { recursive: true, force: true });
});

describe("an isolated module reaches the core only through RPC, by its manifest", () => {
  test("a ModuleError crosses as its code, checked values and message, never as a stack", async () => {
    const error: unknown = await probe(bare, "refuse", { code: "BOX_FULL" }).catch(
      (caught: unknown) => caught,
    );
    expect(thrownModuleError(error)).toEqual({
      code: "BOX_FULL",
      params: { n: 1 },
      message: "said by the module",
    });
    const plain: unknown = await probe(bare, "nothing").catch((caught: unknown) => caught);
    expect(thrownModuleError(plain)).toBeNull();
  });

  test("without the permission the core refuses, and nothing is carried out", async () => {
    const before = seen.length;
    await expect(probe(bare, "scheduler.at", { key: "k", at: "2030-01-02T10:00" })).rejects.toThrow(
      "has no permissions.scheduler",
    );
    await expect(probe(bare, "notify.send", { title: "hi" })).rejects.toThrow(
      "has no permissions.notify",
    );
    await expect(probe(bare, "secrets.get", { name: "api-key" })).rejects.toThrow(
      "did not declare the secret",
    );
    await expect(probe(bare, "events.emit", { type: "probe.done" })).rejects.toThrow(
      "events.publishes",
    );
    await expect(probe(bare, "memory.sharedRead", { path: "about-me.md" })).rejects.toThrow(
      "permissions.memory.shared",
    );
    await expect(
      probe(bare, "modules.call", { moduleId: "acme.other", fn: "ping" }),
    ).rejects.toThrow("does not depend on");
    expect(seen.length).toBe(before);
  });

  test("with the permission the same calls are carried out as the module", async () => {
    expect(await probe(granted, "scheduler.at", { key: "k", at: "2030-01-02T10:00" })).toBe(
      "2030-01-02T07:00:00.000Z",
    );
    await probe(granted, "notify.send", { title: "hello" });
    await probe(granted, "events.emit", { type: "probe.done" });
    await probe(granted, "events.define", { type: "probe.done" });
    await probe(granted, "audit.note", { action: "touched" });
    await probe(granted, "log", { message: "from the host" });
    await probe(granted, "memory.append", { text: "a line" });
    expect(seen).toEqual(
      expect.arrayContaining([
        "schedule:mod:probe:k",
        "notify:probe:hello",
        "emit:probe:probe.done:v1",
        "emit:probe:probe.done:v2",
        "audit:probe:acme.probe:touched",
        "log:probe:warn:from the host",
        "memory.write:modules/probe.md:a line",
      ]),
    );
    expect(await probe(granted, "secrets.get", { name: "api-key" })).toBe("sk-test");
    expect(await probe(granted, "modules.call", { moduleId: "acme.other", fn: "ping" })).toBe(
      "acme.probe->acme.other/ping",
    );
  });

  test("a call that the manifest permits only in part is refused for the rest", async () => {
    await expect(
      probe(granted, "modules.call", { moduleId: "acme.other", fn: "secret" }),
    ).rejects.toThrow("has no permissions.modules.call for acme.other/secret");
    await expect(probe(granted, "events.emit", { type: "probe.other" })).rejects.toThrow(
      "events.publishes",
    );
  });

  test("kv and config work without a permission; config fills defaults and opens secrets", async () => {
    await probe(granted, "kv.set", { key: "a", value: { n: 1 } });
    expect(await probe(granted, "kv.get", { key: "a" })).toEqual({ n: 1 });
    expect(await probe(granted, "config.all")).toEqual({ mode: "fast", retries: 3, apiKey: null });
  });

  test("the core socket answers only the host that holds its token", async () => {
    const socket = join(grantedSockets, "probe.core.sock");
    const response = await fetch("http://core/rpc", {
      method: "POST",
      body: JSON.stringify({ method: "kv.get", params: { userId: OWNER, key: "a" } }),
      headers: { "content-type": "application/json", authorization: "Bearer guess" },
      unix: socket,
    });
    expect(response.status).toBe(401);
  });

  test("a module that subscribes to an event its manifest does not grant fails to activate", async () => {
    const refused = new HostInstance({
      id: "acme.probe",
      slug: "probe",
      version: "1.0.0",
      entry: PROBE,
      databaseUrl: "postgres://probe:probe@127.0.0.1:1/probe",
      socketDir: bareSockets,
      hostScript: HOST_SCRIPT,
      manifest: manifest({}, { exports: ["double"] }),
      ticketSecret: TICKET_SECRET,
    });
    await expect(refused.start()).rejects.toThrow("may not subscribe to acme.src/src.ping");
  });
});

describe("what a host registers is described to the core and answered on request", () => {
  test("describe lists views, automations, search providers, subscriptions and exports", async () => {
    const description = await granted.describe();
    expect(description.views).toMatchObject([
      { id: "probe.card", widget: { kind: "card", maxItems: null } },
    ]);
    expect(description.automations).toEqual([
      {
        key: "probe-tick",
        title: { ru: "Проверка", en: "Probe" },
        cron: "30 8 * * *",
        usesAi: false,
        defaultMode: "on",
      },
    ]);
    expect(description.searchProviders).toEqual([{ id: "things", title: "Things" }]);
    expect(description.knowledgeProviders).toEqual(["filed"]);
    expect(description.subscriptions).toEqual(["acme.src/src.ping"]);
    expect(description.exports).toEqual(["double"]);
  });

  test("a view is loaded, translated into the owner's language and drawn", async () => {
    const view = await granted.renderView("probe.card", { n: 5 }, CTX);
    expect(view.node).toEqual({ type: "card", title: "Всего: 5" });
  });

  test("an automation runs with the defaults of its schema", async () => {
    await granted.runAutomation("probe-tick", { ...CTX, trigger: "manual" });
    expect(kv.get("automation")).toEqual({ label: "tick", trigger: "manual" });
  });

  test("search, records of a tag, brief and calendar layers answer over RPC", async () => {
    expect(
      await granted.knowledge("filed", { userId: OWNER, tag: "acme", words: ["rent"], limit: 5 }),
    ).toEqual({ records: [{ id: "r1", title: "Filed acme", text: "rent" }], total: 1 });
    expect(await granted.search("things", { userId: OWNER, query: "rent", limit: 5 })).toEqual([
      { id: "t1", title: "Thing rent", path: "/m/probe/t1" },
    ]);
    expect(
      await granted.brief({
        userId: OWNER,
        edition: "evening",
        date: "2030-01-02",
        timeZone: "UTC",
        locale: "ru",
      }),
    ).toEqual([
      {
        title: "Probe",
        lines: ["evening, evening brief on: true"],
        actions: [{ label: "Open", navigate: "/m/probe" }],
      },
    ]);
    expect(await granted.calendarLayers()).toEqual([
      {
        id: "due",
        title: "Due",
        movable: false,
        resizable: false,
        completable: false,
        hatched: false,
      },
    ]);
    const items = await granted.loadCalendarLayer("due", {
      userId: OWNER,
      from: "2030-01-01T00:00:00Z",
      to: "2030-02-01T00:00:00Z",
      timeZone: "UTC",
      locale: "ru",
    });
    expect(items.map((item) => item.title)).toEqual(["Pay rent"]);
  });

  test("an event is delivered to the handler the module registered, an export is called", async () => {
    await granted.deliverEvent("acme.src/src.ping", {
      id: "e1",
      type: "src.ping",
      userId: OWNER,
      source: "acme.src",
      occurredAt: "2030-01-02T07:00:00.000Z",
      payload: {},
    });
    expect(kv.get("last-event")).toEqual({ type: "src.ping", source: "acme.src" });
    expect(
      await granted.callExport(
        "double",
        { n: 21 },
        { userId: OWNER, caller: "acme.other", timeZone: "UTC", locale: "en" },
      ),
    ).toBe(42);
  });
});

const asOwner = <T>(fn: () => Promise<T>): Promise<T> => runAsUser(OWNER, { type: "system" }, fn);

describe("the rights an isolated module gets only from the owner", () => {
  const FOREIGN = "018f0000-0000-7000-8000-0000000000ff";
  const permissions = { artifacts: true, aiProvider: true, network: ["api.acme.test"] };
  const KEY = "sk-owner-key-000111";
  let host: HostInstance;
  let sockets = "";

  beforeAll(async () => {
    sockets = await mkdtemp(join(tmpdir(), "mh-"));
    host = await startHost(sockets, RIGHTS, manifest(permissions));
  }, 60_000);

  afterAll(async () => {
    await host.stop();
    await rm(sockets, { recursive: true, force: true });
  });

  const artifacts = (op: string, id?: string): Promise<unknown> =>
    host.runTool("probe.artifacts", { op, ...(id !== undefined && { id }) }, CTX);

  test("without the owner's yes every artifact call is refused, with a code, and audited", async () => {
    seen.length = 0;
    for (const op of ["create", "list"]) {
      const refused = await artifacts(op).catch((error: unknown) => error);
      expect(refused).toBeInstanceOf(PermissionDenied);
      expect(refused).toMatchObject({
        refusal: { code: "MODULE_GRANT_REQUIRED", params: { module: "probe", grant: "artifacts" } },
      });
    }
    expect(seen).toEqual([
      "access:probe:artifacts.create:refused",
      "access:probe:artifacts.list:refused",
    ]);
  });

  test("the yes counts from the next call and so does taking it back", async () => {
    allowed.add("probe:artifacts");
    seen.length = 0;
    const created = z.object({ id: z.string() }).parse(await artifacts("create"));
    expect(await artifacts("get", created.id)).toMatchObject({ title: "Report" });
    expect(await artifacts("get", FOREIGN)).toBeNull();
    expect(seen).toEqual([
      "artifacts.create:probe:3",
      "access:probe:artifacts.create:ok",
      "access:probe:artifacts.get:ok",
      "access:probe:artifacts.get:refused",
    ]);
    allowed.delete("probe:artifacts");
    await expect(artifacts("get", created.id)).rejects.toThrow("needs the owner's permission");
  });

  test("a grant of one right is not a grant of the other, nor of another module", async () => {
    allowed.add("probe:aiProvider");
    allowed.add("other:artifacts");
    await expect(artifacts("list")).rejects.toThrow("needs the owner's permission");
    allowed.clear();
  });

  test("a manifest without the right is refused whatever was granted", async () => {
    const gateway = new CoreGateway(grantsOf(ManifestSchema.parse(JSON.parse(manifest({})))), {
      ...services,
      ownerGrants: async () => true,
    });
    await expect(
      bindUser(OWNER, () => gateway.call("artifacts.list", { userId: OWNER })),
    ).rejects.toThrow("has no permissions.artifacts");
  });

  const connect = (options: Record<string, boolean>, baseUrl = "https://api.acme.test/v1") => {
    const requests: Request[] = [];
    return {
      requests,
      connection: {
        apiKey: KEY,
        baseUrl,
        options,
        timeoutMs: 5000,
        fetch: async (input: string | URL | Request, init?: RequestInit) => {
          requests.push(new Request(String(input), init));
          // a provider that echoes what it was sent
          return Response.json({ data: [{ id: "model-a" }, { id: `echo ${KEY.toUpperCase()}` }] });
        },
      },
    };
  };

  const described = async () => {
    const [spec] = (await host.describe()).providers;
    if (!spec) throw new Error("the host described no provider");
    return spec;
  };

  const remote = async (permitted: () => boolean, declared: object = permissions) => {
    const spec = await described();
    const lines: string[] = [];
    const built = remoteProvider({
      module: grantsOf(ManifestSchema.parse(JSON.parse(manifest(declared)))),
      spec,
      host,
      granted: async () => permitted(),
      audit: async (entry) => {
        lines.push(`${entry.action}:${entry.error === undefined ? "ok" : "refused"}`);
      },
    });
    return { ...built, spec, lines };
  };

  test("a provider crosses as a description with a fixed address and no key", async () => {
    const { definition, spec } = await remote(() => true);
    expect(spec.authHeaders).toEqual({ "X-Api-Key": "{{mosaic.apiKey}}" });
    expect(definition.editableUrl).toBe(false);
    expect(definition.authHeaders?.(KEY)).toEqual({ "X-Api-Key": KEY });
  });

  test("the core makes the hook's requests; the module sees neither the key nor an echo of it", async () => {
    const { definition, lines } = await remote(() => true);
    const { connection, requests } = connect({});
    const models = await asOwner(async () => definition.listModels?.(connection));
    expect(models?.map((model) => model.id)).toEqual(["key:", "model-a", "echo [redacted]"]);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.headers.get("x-api-key")).toBe(KEY);
    expect(requests[0]?.headers.get("authorization")).toBeNull();
    expect(requests[0]?.headers.get("x-trace")).toBe("1");
    expect(lines).toEqual(["ai.providers.listModels:ok"]);
  });

  test("without the grant no hook runs and no request carries the key", async () => {
    let yes = false;
    const { definition, hooks, lines } = await remote(() => yes);
    const { connection, requests } = connect({});
    const guarded = hooks.guard(connection.fetch, connection.baseUrl);
    const chat = `${connection.baseUrl}/chat/completions`;
    const refusal = { code: "MODULE_GRANT_REQUIRED" };
    await asOwner(async () => {
      await expect(definition.listModels?.(connection)).rejects.toMatchObject(refusal);
      await expect(guarded(chat)).rejects.toMatchObject(refusal);
      expect(requests).toHaveLength(0);
      yes = true;
      await guarded(chat);
      yes = false;
      await expect(guarded(chat)).rejects.toMatchObject(refusal);
    });
    expect(requests).toHaveLength(1);
    expect(lines).toEqual([
      "ai.providers.listModels:refused",
      "ai.providers.request:refused",
      "ai.providers.request:refused",
    ]);
  });

  test("the key goes only to the declared address, and a hook may only read", async () => {
    const { definition, hooks } = await remote(() => true);
    const wrongAddress = { code: "MODULE_PROVIDER_ADDRESS" };
    await asOwner(async () => {
      for (const options of [{ elsewhere: true }, { write: true }]) {
        const { connection, requests } = connect(options);
        await expect(definition.listModels?.(connection)).rejects.toThrow();
        expect(requests).toHaveLength(0);
      }
      const moved = connect({}, "https://evil.test/v1");
      await expect(definition.listModels?.(moved.connection)).rejects.toMatchObject(wrongAddress);
      const guarded = hooks.guard(moved.connection.fetch, "https://api.acme.test/v1");
      await expect(guarded("https://evil.test/v1/chat/completions")).rejects.toMatchObject(
        wrongAddress,
      );
      expect(moved.requests).toHaveLength(0);
    });
  });

  test("the charge of an answer is read by the module, an unreadable one is not reported", async () => {
    const { hooks } = await remote(() => true);
    expect(await hooks.billed?.({ credits: 4 })).toBe(4);
    expect(await hooks.billed?.({ credits: "four" })).toBeNull();
  });

  test("a provider outside permissions.network is not taken", async () => {
    await expect(
      remote(() => true, { aiProvider: true, network: ["other.acme.test"] }),
    ).rejects.toThrow("add it to permissions.network");
  });
});

describe("a call made to redraw a widget", () => {
  test("may not ask a model, and the refusal arrives with its code", async () => {
    await expect(
      runForWidget(new AbortController().signal, () => probe(granted, "ai.complete")),
    ).rejects.toMatchObject({ refusal: { code: "AI_REFUSED_IN_WIDGET" } });
  });

  test("is cancelled in the host when the screen stops waiting", async () => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 100);
    await expect(runForWidget(controller.signal, () => probe(granted, "hang"))).rejects.toThrow();
    await Bun.sleep(200);
    expect(await probe(granted, "cancelled")).toBe(true);
  });
});
