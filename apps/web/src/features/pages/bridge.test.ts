import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  BRIDGE_LIMITS,
  BridgeError,
  createPageBridge,
  isConnect,
  type PageBackend,
} from "./bridge";
import { newNonce, pageScript } from "./page-script";

const Reply = z.object({
  id: z.number(),
  ok: z.boolean(),
  result: z.unknown().optional(),
  error: z.string().optional(),
});

function fake(withData = true) {
  const log: string[] = [];
  const kept: Record<string, unknown> = { best: 7 };
  const backend: PageBackend = {
    data: withData
      ? async () => {
          log.push("data");
          return { tasks: [1], hidden: [2] };
        }
      : null,
    load: async () => {
      log.push("load");
      return { ...kept };
    },
    save: async (key) => {
      log.push(`save ${key}`);
    },
    forget: async (key) => {
      log.push(`forget ${key}`);
    },
  };
  return { backend, log };
}

const asker = (bridge: ReturnType<typeof createPageBridge>) => {
  return async (message: unknown) => {
    const reply = await bridge(typeof message === "string" ? message : JSON.stringify(message));
    return reply === null ? null : Reply.parse(JSON.parse(reply));
  };
};

describe("the bridge of a page", () => {
  test("gives only the names the owner allowed", async () => {
    const { backend, log } = fake();
    const ask = asker(createPageBridge({ backend, allowed: new Set(["tasks"]) }));
    expect(await ask({ id: 1, op: "data", name: "tasks" })).toEqual({
      id: 1,
      ok: true,
      result: [1],
    });
    expect(await ask({ id: 2, op: "data", name: "hidden" })).toMatchObject({
      error: "not_allowed",
    });
    expect(await ask({ id: 3, op: "data", name: "__proto__" })).toMatchObject({
      error: "not_allowed",
    });
    // asked twice within the floor, read once
    await ask({ id: 4, op: "data", name: "tasks" });
    expect(log).toEqual(["data"]);
  });

  test("a frame without a consent reads nothing, whatever it names", async () => {
    const { backend, log } = fake(false);
    const ask = asker(createPageBridge({ backend, allowed: new Set(["tasks"]) }));
    expect(await ask({ id: 1, op: "data", name: "tasks" })).toMatchObject({ error: "not_allowed" });
    expect(log).toEqual([]);
  });

  test("refuses every message outside the closed list, with any extra field", async () => {
    const { backend, log } = fake();
    const ask = asker(createPageBridge({ backend, allowed: new Set(["tasks"]) }));
    for (const message of [
      { id: 1, op: "tool", name: "tasks_delete" },
      { id: 1, op: "data", name: "tasks", tool: "tasks_delete" },
      { id: 1, op: "data", name: "tasks", input: {} },
      { id: 1, op: "storage.get", key: "best", artifactId: "other" },
      { id: 1, op: "storage.set", key: "../x", value: 1 },
      { id: 1, op: "storage.set", key: "x".repeat(65), value: 1 },
      { id: 1, op: "storage.set", key: "x", value: 1, versionId: "v" },
    ])
      expect(await ask(message)).toMatchObject({ ok: false, error: "invalid" });
    expect(log).toEqual([]);
  });

  test("reads text only, of a bounded size, and answers nothing without an id", async () => {
    const { backend } = fake();
    const bridge = createPageBridge({ backend, allowed: new Set() });
    expect(await bridge({ id: 1, op: "storage.keys" })).toBeNull();
    expect(await bridge("not json")).toBeNull();
    expect(await bridge(JSON.stringify({ op: "storage.keys" }))).toBeNull();
    expect(
      await bridge(JSON.stringify({ id: 1, op: "storage.keys", pad: "x".repeat(30_000) })),
    ).toBeNull();
  });

  test("a value nested past the stack is refused, not thrown", async () => {
    const { backend, log } = fake();
    const ask = asker(createPageBridge({ backend, allowed: new Set() }));
    const deep = "[".repeat(9000) + "]".repeat(9000);
    expect(await ask(`{"id":1,"op":"storage.set","key":"a","value":${deep}}`)).toMatchObject({
      error: "invalid",
    });
    expect(log).toEqual([]);
  });

  test("keeps what a page saves and refuses a value too large", async () => {
    const { backend, log } = fake();
    const ask = asker(createPageBridge({ backend, allowed: new Set() }));
    expect(await ask({ id: 1, op: "storage.get", key: "best" })).toMatchObject({ result: 7 });
    expect(await ask({ id: 2, op: "storage.get", key: "constructor" })).toMatchObject({
      result: null,
    });
    await ask({ id: 3, op: "storage.set", key: "name", value: { a: 1 } });
    expect(await ask({ id: 4, op: "storage.get", key: "name" })).toMatchObject({
      result: { a: 1 },
    });
    await ask({ id: 5, op: "storage.remove", key: "best" });
    expect(await ask({ id: 6, op: "storage.keys" })).toMatchObject({ result: ["name"] });
    expect(
      await ask({ id: 7, op: "storage.set", key: "big", value: "x".repeat(17_000) }),
    ).toMatchObject({ error: "too_large" });
    expect(log).toEqual(["load", "save name", "forget best"]);
  });

  test("limits how often a page asks and writes, and forgets with time", async () => {
    let time = 0;
    const { backend, log } = fake();
    const ask = asker(createPageBridge({ backend, allowed: new Set(), now: () => time }));
    const writes = [];
    for (let n = 0; n < BRIDGE_LIMITS.writes + 3; n += 1)
      writes.push(await ask({ id: n, op: "storage.set", key: "n", value: n }));
    expect(writes.filter((reply) => reply?.error === "rate_limited")).toHaveLength(3);
    expect(log.filter((line) => line === "save n")).toHaveLength(BRIDGE_LIMITS.writes);
    for (let n = 0; n < BRIDGE_LIMITS.requests; n += 1) await ask({ id: n, op: "storage.keys" });
    expect(await ask({ id: 1, op: "storage.keys" })).toMatchObject({ error: "rate_limited" });
    time += BRIDGE_LIMITS.windowMs + 1;
    expect(await ask({ id: 2, op: "storage.keys" })).toMatchObject({ ok: true });
  });

  test("bounds the requests in flight", async () => {
    const gate = Promise.withResolvers<Record<string, unknown>>();
    const { backend } = fake();
    const ask = asker(
      createPageBridge({ backend: { ...backend, load: () => gate.promise }, allowed: new Set() }),
    );
    const asked = Array.from({ length: BRIDGE_LIMITS.inFlight + 2 }, (_, id) =>
      ask({ id, op: "storage.keys" }),
    );
    gate.resolve({});
    const replies = await Promise.all(asked);
    expect(replies.filter((reply) => reply?.error === "rate_limited")).toHaveLength(2);
  });

  test("a page learns a word about a failure, never the text of the hub", async () => {
    const { backend } = fake();
    const ask = asker(
      createPageBridge({
        backend: {
          ...backend,
          load: () => Promise.reject(new Error("postgres://acme:secret@db is down")),
          save: () => Promise.reject(new BridgeError("storage_full")),
        },
        allowed: new Set(),
      }),
    );
    expect(await ask({ id: 1, op: "storage.keys" })).toEqual({
      id: 1,
      ok: false,
      error: "unavailable",
    });
    expect(await ask({ id: 2, op: "storage.set", key: "a", value: 1 })).toMatchObject({
      error: "storage_full",
    });
  });
});

describe("the first word of a frame", () => {
  const frame = {};
  const nonce = newNonce();
  const word = { source: frame, origin: "null", data: { mosaic: "connect", nonce } };

  test("is taken only from that window, with an opaque origin and the word of its document", () => {
    expect(isConnect(word, frame, nonce)).toBe(true);
    expect(isConnect({ ...word, source: {} }, frame, nonce)).toBe(false);
    expect(isConnect({ ...word, origin: "https://evil.test" }, frame, nonce)).toBe(false);
    expect(isConnect(word, frame, newNonce())).toBe(false);
    expect(isConnect(word, null, nonce)).toBe(false);
    expect(isConnect({ ...word, data: { mosaic: "connect" } }, frame, nonce)).toBe(false);
  });
});

describe("the script of a page", () => {
  test("opens a port, asks through it and settles with the reply", async () => {
    const nonce = newNonce();
    const source = pageScript(nonce).replace(/^<script>|<\/script>$/g, "");
    const connected = Promise.withResolvers<MessagePort>();
    const window: { mosaic?: unknown } = {};
    const parent = {
      postMessage: (data: unknown, _origin: string, ports: MessagePort[]) => {
        expect(data).toEqual({ mosaic: "connect", nonce });
        const [port] = ports;
        if (port) connected.resolve(port);
      },
    };
    new Function("window", "parent", "document", source)(window, parent, { currentScript: null });
    const port = await connected.promise;
    const { backend } = fake();
    const bridge = createPageBridge({ backend, allowed: new Set(["tasks"]) });
    port.addEventListener("message", (event: MessageEvent) => {
      void bridge(event.data).then((reply) => reply !== null && port.postMessage(reply));
    });
    port.start();
    const Mosaic = z.object({
      data: z.custom<(name: string) => Promise<unknown>>(),
      storage: z.object({ get: z.custom<(key: string) => Promise<unknown>>() }),
    });
    const mosaic = Mosaic.parse(window.mosaic);
    expect(await mosaic.data("tasks")).toEqual([1]);
    expect(await mosaic.storage.get("best")).toBe(7);
    const refused = await mosaic.data("hidden").then(
      () => "given",
      (error: unknown) => String(error),
    );
    expect(refused).toContain("not_allowed");
    port.close();
  });

  test("takes only a nonce into the markup", () => {
    expect(() => pageScript('");alert(1);("')).toThrow();
  });
});
