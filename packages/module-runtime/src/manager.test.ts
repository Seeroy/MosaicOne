import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DomainEvent } from "@mosaic/events";
import { type JsonValue, ManifestSchema } from "@mosaic/sdk";
import type { CoreServices } from "./gateway-services.ts";
import { ModuleManager } from "./manager.ts";

const OWNER = "018f0000-0000-7000-8000-000000000001";
const CTX = { userId: OWNER, locale: "ru", timeZone: "Europe/Moscow" };
const PROBE = new URL("./host/fixtures/probe-backend.ts", import.meta.url).pathname;
const BARE = new URL("./host/fixtures/bare-backend.ts", import.meta.url).pathname;
const SHA = "a".repeat(64);

const manifestOf = (slug: string, extra: object): object => ({
  manifestVersion: 1,
  id: `acme.${slug}`,
  slug,
  name: { ru: slug, en: slug },
  version: "1.0.0",
  description: { ru: slug, en: slug },
  author: { name: "Acme" },
  license: "MIT",
  tile: { color: "amber", icon: "star" },
  engines: { mosaic: "*" },
  backend: { entry: "backend.ts" },
  frontend: {
    entry: "frontend/index.js",
    contributes: { screens: [{ path: "/", component: "Home" }], slots: [] },
  },
  ...extra,
});

const MODULES: Record<string, { entry: string; manifest: object }> = {
  probe: {
    entry: PROBE,
    manifest: manifestOf("probe", {
      permissions: { events: { subscribe: ["acme.src/src.ping"] } },
      exports: ["double"],
    }),
  },
  caller: {
    entry: BARE,
    manifest: manifestOf("caller", {
      dependencies: { "acme.probe": "^1.0.0" },
      permissions: { modules: { call: ["acme.probe/double"] } },
    }),
  },
  src: { entry: BARE, manifest: manifestOf("src", {}) },
};

const kv = new Map<string, JsonValue>();
const services: CoreServices = {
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
  brief: { scheduled: async () => false },
  drafts: {
    create: async () => Promise.reject(new Error("no drafts here")),
    get: async () => null,
    discard: async () => false,
  },
  settings: { stored: async () => ({}), personal: async () => ({}) },
  secrets: { get: async () => null, personal: async () => null },
  events: { emit: async () => {} },
  memory: { read: async () => null, write: async () => {} },
  notify: { send: async () => {}, hold: async () => {} },
  calendar: {
    calendars: async () => [],
    freeSlots: async () => [],
    create: async () => ({ eventId: "" }),
    update: async () => {},
    delete: async () => {},
    events: async () => [],
  },
  audit: { access: async () => {}, note: async () => {} },
  log: { write: () => {} },
  outbound: async () => Promise.reject(new Error("no network here")),
  admitOutbound: async () => undefined,
};

// the manager reads rows and writes the status back; this is as much of the database as it touches
const prisma = {
  user: { findUniqueOrThrow: async () => ({ timezone: "Europe/Moscow", language: "ru" }) },
  modulePackage: {
    findMany: async () => [],
    findUnique: async () => null,
    findUniqueOrThrow: async ({ where }: { where: { slug: string } }) => {
      const found = MODULES[where.slug];
      if (!found) throw new Error(`no ${where.slug}`);
      return {
        slug: where.slug,
        manifest: ManifestSchema.parse(found.manifest),
        sha256: SHA,
        trust: "builtin",
      };
    },
    update: async () => ({}),
  },
};

let dataDir = "";
let manager: ModuleManager;

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "mm-"));
  for (const [slug, { entry }] of Object.entries(MODULES)) {
    const dir = join(dataDir, "modules", slug, SHA.slice(0, 16));
    await mkdir(join(dir, "locales"), { recursive: true });
    await writeFile(join(dir, "backend.ts"), `export { default } from ${JSON.stringify(entry)};\n`);
    await writeFile(
      join(dir, "locales", "ru.json"),
      JSON.stringify({ card: { title: "Всего: {n}" } }),
    );
  }
  manager = new ModuleManager({
    // the manager touches only the package table, so a partial fake stands in for the whole client
    // oxlint-disable-next-line typescript/consistent-type-assertions
    prisma: prisma as never,
    dataDir,
    databaseUrl: "postgres://x:y@127.0.0.1:1/x",
    secret: Buffer.alloc(32).toString("base64"),
    process: "worker",
    hosts: { mode: "spawn", socketDir: dataDir, hostScript: "" },
    core: services,
  });
  for (const slug of Object.keys(MODULES)) await manager.activate(slug);
});

afterAll(async () => {
  await manager.stopAll();
  await rm(dataDir, { recursive: true, force: true });
});

describe("the registry of contributions", () => {
  test("lists what the manifest declares and what the code registered, in one place", () => {
    const probe = manager.contribution("probe");
    expect(probe).toMatchObject({
      id: "acme.probe",
      where: "in-process",
      screens: [{ path: "/", component: "Home" }],
      tools: ["probe.ctx"],
      exports: ["double"],
      subscriptions: ["acme.src/src.ping"],
      searchProviders: [{ id: "things", title: "Things" }],
      calendarLayers: [{ id: "due", movable: false, resizable: false, completable: false }],
    });
    expect(probe?.views.map((view) => view.id)).toEqual(["probe.card"]);
    expect(manager.contributions().map((entry) => entry.slug)).toEqual(["caller", "probe", "src"]);
  });

  test("automations of all modules come as one list", () => {
    expect(manager.automations()).toMatchObject([
      { slug: "probe", key: "probe-tick", cron: "30 8 * * *", defaultMode: "on" },
    ]);
  });

  test("a deactivated module leaves the registry", async () => {
    await manager.deactivate("src");
    expect(manager.contribution("src")).toBeUndefined();
    await manager.activate("src");
    expect(manager.contribution("src")).toBeDefined();
  });
});

const event = (source: DomainEvent["source"], type: string): DomainEvent => ({
  id: crypto.randomUUID(),
  type,
  version: 1,
  userId: OWNER,
  actor: { type: "system" },
  source,
  occurredAt: new Date("2030-01-02T07:00:00Z"),
  payload: {},
});

const call = (fn: string, args: unknown) =>
  manager.callTool(
    "caller.ctx",
    { op: "modules.call", args: { moduleId: "acme.probe", fn, args } },
    CTX,
  );

describe("what the core asks of the registry", () => {
  test("views are drawn with the strings of the module", async () => {
    const view = await manager.renderView("probe.card", { n: 7 }, CTX);
    expect(view.node).toEqual({ type: "card", title: "Всего: 7" });
  });

  test("an automation is run by slug and key, an unknown one is refused", async () => {
    await manager.runAutomation("probe", "probe-tick", { ...CTX, trigger: "schedule" });
    expect(kv.get("automation")).toEqual({ label: "tick", trigger: "schedule" });
    expect(() => manager.runAutomation("probe", "nope", { ...CTX, trigger: "manual" })).toThrow(
      "no automation nope",
    );
  });

  test("search asks every provider and groups the hits under <slug>.<id>", async () => {
    expect(await manager.search({ userId: OWNER, query: "rent", limit: 5 })).toEqual([
      {
        provider: "probe.things",
        slug: "probe",
        title: "Things",
        hits: [{ id: "t1", title: "Thing rent", path: "/m/probe/t1" }],
      },
    ]);
  });

  test("an event reaches only a module that subscribed to it, named by the publisher's id", async () => {
    expect(manager.wantsEvent(event({ module: "src" }, "src.ping"))).toBe(true);
    expect(manager.wantsEvent(event({ module: "caller" }, "src.ping"))).toBe(false);
    expect(manager.wantsEvent(event("core", "src.ping"))).toBe(false);
    await manager.deliverEvent(event({ module: "src" }, "src.ping"));
    expect(kv.get("last-event")).toEqual({ type: "src.ping", source: "acme.src" });
  });

  test("a module calls the export of another that it depends on, and only that", async () => {
    expect(await call("double", { n: 4 })).toBe(8);
    await expect(call("triple", { n: 4 })).rejects.toThrow("has no permissions.modules.call");
  });
});
