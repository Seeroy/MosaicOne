import { afterAll, describe, expect, setSystemTime, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppError, type LiveShare, PERSON_SHARES, RightsErrors } from "@mosaic/core";
import { ManifestSchema } from "@mosaic/sdk";
import { CoreGateway } from "./capabilities.ts";
import type { CoreMethod } from "./capabilities.ts";
import { bindUser } from "./user-binding.ts";
import type { GatewayServices } from "./gateway-services.ts";
import { grantsOf } from "./grants.ts";
import { PermissionDenied } from "./permission-denied.ts";
import type { CtxOptions } from "./ctx/options.ts";
import { activateInProcess } from "./in-process.ts";

const OWNER = "018f0000-0000-7000-8000-000000000001";

const manifestWith = (extra: object) =>
  ManifestSchema.parse({
    manifestVersion: 1,
    id: "acme.demo",
    slug: "demo",
    name: { ru: "Демо", en: "Demo" },
    version: "1.0.0",
    description: { ru: "Демо", en: "Demo" },
    author: { name: "Acme" },
    license: "MIT",
    tile: { color: "amber", icon: "star" },
    engines: { mosaic: "*" },
    backend: { entry: "backend/index.js" },
    ...extra,
  });

const written: Array<{ path: string; content: string; source: string }> = [];
const files = new Map<string, string>();
const services: GatewayServices = {
  brief: { scheduled: async (_user, edition) => edition === "evening" },
  shares: {
    live: async () => [],
    end: async () => 0,
    takeWrite: async () => {},
    changed: async () => {},
    emit: async () => {},
  },
  kv: {
    get: async () => null,
    set: async () => {},
    delete: async () => false,
    list: async () => [],
  },
  drafts: {
    create: async () => Promise.reject(new Error("no drafts here")),
    get: async () => null,
    discard: async () => false,
  },
  settings: { stored: async () => ({}), personal: async () => ({ mode: "slow" }) },
  secrets: {
    get: async (_slug, name) => `shared-${name}`,
    personal: async (_slug, _user, name) => `value-of-${name}`,
  },
  events: { emit: async () => {} },
  memory: {
    read: async (_user, path) => files.get(path) ?? null,
    write: async (_user, path, content, source) => {
      files.set(path, content);
      written.push({ path, content, source });
    },
  },
  notify: { send: async () => {}, hold: async () => {} },
  calendar: {
    calendars: async () => [],
    freeSlots: async () => [],
    create: async () => ({ eventId: "" }),
    update: async () => {},
    delete: async () => {},
    events: async (_user, from, to) => [
      {
        eventId: "e1",
        calendarId: "c1",
        title: `${from.toISOString()} ${to.toISOString()}`,
        location: "",
        allDay: false,
        start: "2030-01-02T10:00",
        end: "2030-01-02T11:00",
        timeZone: "UTC",
        startsAt: "2030-01-02T10:00:00.000Z",
        endsAt: "2030-01-02T11:00:00.000Z",
        busy: true,
        ref: null,
      },
    ],
  },
  audit: { access: async () => {}, note: async () => {} },
  log: { write: () => {} },
  outbound: async (url) => new Response(url.pathname),
  admitOutbound: async () => undefined,
};

const unboundGateway = (extra: object = {}, overrides: Partial<GatewayServices> = {}) =>
  new CoreGateway(grantsOf(manifestWith(extra)), { ...services, ...overrides });

/** as the core does it: every call runs for the user the module was called for */
const gateway = (extra: object = {}, overrides: Partial<GatewayServices> = {}) => {
  const real = unboundGateway(extra, overrides);
  return {
    call: (name: CoreMethod, params: unknown) => bindUser(OWNER, () => real.call(name, params)),
  };
};

const OTHER = "018f0000-0000-7000-8000-000000000002";

describe("a module cannot name a user of its own choice", () => {
  const memory = { permissions: { memory: { shared: "write" } } };
  const read = { userId: OTHER, path: "about-me.md" };

  test("a call for somebody else is refused, and so is one made outside any call", async () => {
    await expect(gateway(memory).call("memory.sharedRead", read)).rejects.toThrow(
      "may only name the user",
    );
    await expect(unboundGateway(memory).call("memory.sharedRead", read)).rejects.toThrow(
      "no call of the core is running",
    );
    await expect(gateway().call("kv.get", { userId: OTHER, key: "a" })).rejects.toBeInstanceOf(
      PermissionDenied,
    );
  });

  test("config of the person is read for the user of the call only", async () => {
    const settingsSchema = [
      { key: "mode", type: "string", default: "plain", label: { ru: "Режим", en: "Mode" } },
    ];
    expect(await gateway({ settingsSchema }).call("config.all", {})).toEqual({ mode: "slow" });
    expect(await unboundGateway({ settingsSchema }).call("config.all", {})).toEqual({
      mode: "plain",
    });
    const secrets = { permissions: { secrets: ["token"] } };
    expect(await unboundGateway(secrets).call("secrets.get", { name: "token" })).toBeNull();
  });
});

describe("CoreGateway", () => {
  test("an outgoing request needs its host in permissions.network", async () => {
    const asked = { url: "https://api.acme.test/items" };
    await expect(gateway().call("http.fetch", asked)).rejects.toThrow("has no permissions.network");
    await expect(
      gateway({ permissions: { network: ["other.test"] } }).call("http.fetch", asked),
    ).rejects.toThrow("add it to permissions.network");
    await expect(
      gateway({ permissions: { network: ["*.acme.test"] } }).call("http.fetch", asked),
    ).resolves.toMatchObject({ status: 200, body: Buffer.from("/items").toString("base64") });
  });

  test("the account of the call is asked first, and its refusal reaches the module with the code", async () => {
    const asked: unknown[] = [];
    const permissions = { network: ["api.acme.test"], web: true };
    const refusing = gateway(
      { permissions },
      {
        admitOutbound: async (module, userId) => {
          asked.push([module, userId]);
          throw new AppError(RightsErrors.WEB_SEARCH_NOT_ALLOWED);
        },
        outbound: async () => Promise.reject(new Error("nothing may leave")),
      },
    );
    await expect(
      refusing.call("http.fetch", { url: "https://api.acme.test/items" }),
    ).rejects.toMatchObject({
      name: "PermissionDenied",
      refusal: { code: "WEB_SEARCH_NOT_ALLOWED" },
    });
    expect(asked).toEqual([[{ slug: "demo", readsWeb: true }, OWNER]]);
  });

  test("the scheduler needs the permission, and a process that has a scheduler", async () => {
    const at = { userId: OWNER, key: "k", at: "2030-01-02T10:00", timeZone: "UTC", title: "T" };
    await expect(gateway().call("scheduler.at", at)).rejects.toThrow(
      "has no permissions.scheduler",
    );
    await expect(
      gateway({ permissions: { scheduler: true } }).call("scheduler.at", at),
    ).rejects.toThrow("not available in this process");
  });

  test("a schedule that passes quiet hours needs permissions.notifyUrgent", async () => {
    const at = { userId: OWNER, key: "k", at: "2030-01-02T10:00", timeZone: "UTC", title: "T" };
    const schedules: NonNullable<GatewayServices["schedules"]> = {
      schedule: async () => new Date(0),
      cancel: async () => false,
      status: async () => ({}),
      occurrences: () => [],
    };
    const urgent = { ...at, urgent: true };
    await expect(
      gateway({ permissions: { scheduler: true } }, { schedules }).call("scheduler.at", urgent),
    ).rejects.toThrow("has no permissions.notifyUrgent");
    await expect(
      gateway({ permissions: { scheduler: true, notifyUrgent: true } }, { schedules }).call(
        "scheduler.at",
        urgent,
      ),
    ).resolves.toBe("1970-01-01T00:00:00.000Z");
  });

  test("the calendar is written only with permissions.calendar.write", async () => {
    const request = { userId: OWNER, event: { title: "x" } };
    await expect(
      gateway({ permissions: { calendar: { read: true } } }).call("calendar.create", request),
    ).rejects.toThrow("has no permissions.calendar.write");
    await expect(gateway().call("calendar.list", { userId: request.userId })).rejects.toThrow(
      "has no permissions.calendar.read",
    );
    await expect(
      gateway({ permissions: { calendar: { write: true } } }).call("calendar.create", request),
    ).resolves.toEqual({ eventId: "" });
  });

  test("the owner's events are read only with permissions.calendar.read", async () => {
    const period = {
      userId: OWNER,
      from: "2030-01-01T00:00:00.000Z",
      to: "2030-01-08T00:00:00.000Z",
    };
    await expect(gateway().call("calendar.events", period)).rejects.toThrow(
      "has no permissions.calendar.read",
    );
    const events = await gateway({ permissions: { calendar: { read: true } } }).call(
      "calendar.events",
      period,
    );
    expect(events).toMatchObject([{ title: `${period.from} ${period.to}` }]);
  });

  test("parameters are checked: a user id that is not a uuid never reaches a service", async () => {
    await expect(gateway().call("kv.get", { userId: "me", key: "a" })).rejects.toThrow();
  });

  test("a secret is released only when the manifest declared it", async () => {
    const granted = gateway({ permissions: { secrets: ["token"] } });
    expect(await granted.call("secrets.get", { name: "token" })).toBe("value-of-token");
    await expect(granted.call("secrets.get", { name: "other" })).rejects.toBeInstanceOf(
      PermissionDenied,
    );
  });

  test("config returns defaults, stored values over them, and a secret setting unsealed", async () => {
    const settings = [
      {
        key: "mode",
        type: "select",
        options: ["fast", "slow"],
        default: "fast",
        label: { ru: "a", en: "a" },
      },
      { key: "retries", type: "number", default: 3, label: { ru: "b", en: "b" } },
      { key: "token", type: "secret", label: { ru: "c", en: "c" } },
    ];
    expect(await gateway({ settingsSchema: settings }).call("config.all", {})).toEqual({
      mode: "slow",
      retries: 3,
      token: "value-of-token",
    });
    expect(
      await gateway({ settingsSchema: settings }).call("config.get", { key: "nope" }),
    ).toBeNull();
  });

  test("a module's memory is its own files; shared files need the grant, and never reach other modules' files", async () => {
    const bare = gateway();
    await bare.call("memory.append", { userId: OWNER, text: "one" });
    await bare.call("memory.append", { userId: OWNER, text: "two", name: "notes" });
    await bare.call("memory.append", { userId: OWNER, text: "three" });
    expect(files.get("modules/demo.md")).toBe("one\nthree");
    expect(files.get("modules/demo/notes.md")).toBe("two");
    expect(written.every((entry) => entry.source === "module:demo")).toBe(true);

    await expect(
      bare.call("memory.sharedRead", { userId: OWNER, path: "about-me.md" }),
    ).rejects.toThrow("permissions.memory.shared");
    const reader = gateway({ permissions: { memory: { shared: "read" } } });
    files.set("about-me.md", "hello");
    expect(await reader.call("memory.sharedRead", { userId: OWNER, path: "about-me.md" })).toBe(
      "hello",
    );
    await expect(
      reader.call("memory.sharedWrite", { userId: OWNER, path: "about-me.md", content: "x" }),
    ).rejects.toThrow("for write");
    await expect(
      gateway({ permissions: { memory: { shared: "write" } } }).call("memory.sharedRead", {
        userId: OWNER,
        path: "modules/other.md",
      }),
    ).rejects.toThrow("modules/ is not shared");

    const audited: string[] = [];
    const writer = gateway(
      { permissions: { memory: { shared: "write" } } },
      { audit: { access: async () => {}, note: async (_s, _m, e) => void audited.push(e.action) } },
    );
    await writer.call("memory.sharedWrite", { userId: OWNER, path: "about-me.md", content: "x" });
    expect(audited).toEqual(["memory.shared_write"]);
  });
});

describe("registration in activate", () => {
  const dirs: string[] = [];
  afterAll(async () => {
    for (const dir of dirs) await rm(dir, { recursive: true, force: true });
  });

  const activate = async (source: string, extra: object = {}): Promise<void> => {
    const dir = await mkdtemp(join(tmpdir(), "mosaic-ctx-"));
    dirs.push(dir);
    const file = join(dir, "backend.mjs");
    await writeFile(file, source);
    const options: CtxOptions = {
      id: "acme.demo",
      slug: "demo",
      version: "1.0.0",
      process: "worker",
      databaseUrl: "postgres://demo:demo@127.0.0.1:1/demo",
      grants: grantsOf(manifestWith(extra)),
      link: gateway(extra),
    };
    const instance = await activateInProcess(file, options);
    await instance.stop();
  };

  test("an automation that uses AI needs permissions.ai", async () => {
    const body = `export default { activate(ctx) { ctx.automations.register({ key: "a", title: { ru: "a", en: "a" }, trigger: { manual: true }, usesAi: true, run: async () => {} }); } };`;
    await expect(activate(body)).rejects.toThrow("Activation of demo failed");
    await activate(body, { permissions: { ai: { roles: ["fast"], dailyTokens: 1000 } } });
  });

  test("a cron the scheduler cannot honour is refused at registration", async () => {
    const body = `export default { activate(ctx) { ctx.automations.register({ key: "a", title: { ru: "a", en: "a" }, trigger: { cron: "*/5 * * * *" }, run: async () => {} }); } };`;
    await expect(activate(body)).rejects.toThrow("Activation of demo failed");
  });

  test("exports must be listed in the manifest, and events published must be too", async () => {
    const exportsBody = `export default { activate(ctx) { ctx.exports.register({ secret: () => 1 }); } };`;
    await expect(activate(exportsBody)).rejects.toThrow("Activation of demo failed");
    await activate(exportsBody, { exports: ["secret"] });
  });

  test("two providers or views of one id are a mistake, not a silent override", async () => {
    const body = `export default { activate(ctx) { const p = { id: "x", title: "X", search: async () => [] }; ctx.search.register(p); ctx.search.register(p); } };`;
    await expect(activate(body)).rejects.toThrow("Activation of demo failed");
  });
});

// a revoke that lands between a write and its report must not fail the write that already happened
describe("reporting a write into something shared", () => {
  const grant: LiveShare = {
    grantId: "018f0000-0000-7000-8000-000000000301",
    ownerId: OTHER,
    ownerName: "Alex",
    recipientName: "Sam",
    space: "demo",
    kind: "list",
    resourceId: "list1",
    level: "write",
    inBrief: false,
  };
  const manifest = {
    events: { publishes: ["demo.changed"] },
    shares: [
      {
        kind: "list",
        title: { ru: "Список", en: "List" },
        entity: "list",
        root: { table: "list", key: "id" },
      },
    ],
  };

  const opened = async () => {
    let revoked = false;
    const emitted: string[] = [];
    const real = unboundGateway(manifest, {
      shares: {
        ...services.shares,
        live: async () => (revoked ? [] : [grant]),
        emit: async (_slug, event) => {
          emitted.push(event.type);
        },
      },
    });
    const call = (name: CoreMethod, params: object) =>
      bindUser(OWNER, () => real.call(name, { userId: OWNER, ...params }), {
        share: PERSON_SHARES,
      });
    await call("shares.open", { kind: "list", id: "list1", level: "write" });
    revoked = true;
    const report = () =>
      call("shares.emit", { grantId: grant.grantId, type: "demo.changed", payload: {} });
    return { emitted, report };
  };

  test("still reaches the owner when the grant was revoked right after it was opened", async () => {
    const { emitted, report } = await opened();
    await report();
    expect(emitted).toEqual(["demo.changed"]);
  });

  test("is refused once the opening is old", async () => {
    const { report } = await opened();
    setSystemTime(new Date(Date.now() + 31_000));
    try {
      await expect(report()).rejects.toThrow("no such grant");
    } finally {
      setSystemTime();
    }
  });
});
