import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { defineCoreTool } from "../../core-tools.ts";
import type { ToolCallContext } from "../../ports.ts";
import { widgetToolHost } from "../assembled/compute.ts";
import { type HomeState, putPage, readHome, storedHome } from "../board.ts";
import { createPageReader, forPage } from "./data.ts";
import { digestOf, type HomePage, HomePageSchema } from "./definition.ts";
import { accessOf } from "./grant.ts";

const context: ToolCallContext = {
  userId: "018f0000-0000-7000-8000-000000000001",
  locale: "en",
  timeZone: "Europe/Moscow",
};

const seen: unknown[] = [];
let writes = 0;
let answer: unknown = { orders: [] };

const list = defineCoreTool({
  name: "orders_list",
  label: { ru: "orders_list", en: "orders_list" },
  description: "Orders of Acme",
  kind: "read",
  input: z.object({ from: z.string().optional() }),
  run: async (input, caller) => {
    seen.push({ input, userId: caller.userId });
    return answer;
  },
});
const remove = defineCoreTool({
  name: "orders_delete",
  label: { ru: "orders_delete", en: "orders_delete" },
  description: "Delete an order",
  kind: "destructive",
  input: z.object({}),
  run: async () => {
    writes += 1;
  },
  preview: async () => ({ kind: "summary", text: "Delete" }),
});

const noModules = {
  listTools: () => [],
  toolInfo: () => undefined,
  callTool: () => Promise.reject(new Error("no modules")),
  previewTool: () => Promise.resolve(null),
  summarizeTool: async () => null,
  undoTool: () => Promise.reject(new Error("no modules")),
};
const host = widgetToolHost([list, remove], noModules);

const page: HomePage = {
  id: "own.01936b2e-0000-7000-8000-000000000001",
  artifactId: "01936b2e-0000-7000-8000-000000000002",
  title: "Acme orders",
  sources: [{ as: "orders", tool: "orders_list", input: { from: "2026-01-01" } }],
};

const version = "01936b2e-0000-7000-8000-000000000003";
const grant = { versionId: version, digest: digestOf(page.sources) };

describe("the consent of a page", () => {
  test("holds for the very version and the very list it was given for", () => {
    expect(accessOf(page, version, grant)).toBe("granted");
    expect(accessOf(page, "01936b2e-0000-7000-8000-000000000004", grant)).toBe("needed");
    expect(accessOf(page, version, null)).toBe("needed");
    expect(accessOf({ sources: [] }, version, grant)).toBe("none");
  });

  test("another tool, argument or name is another list; the order of keys is not", () => {
    const [source] = page.sources;
    if (!source) throw new Error("no source");
    for (const changed of [
      { ...source, tool: "orders_other" },
      { ...source, as: "other" },
      { ...source, input: { from: "2020-01-01" } },
      { ...source, input: {} },
    ])
      expect(accessOf({ sources: [changed] }, version, grant)).toBe("needed");
    expect(
      accessOf({ sources: [...page.sources, { ...source, as: "more" }] }, version, grant),
    ).toBe("needed");
    const reordered = HomePageSchema.parse(
      JSON.parse(
        '{"sources":[{"input":{"from":"2026-01-01"},"tool":"orders_list","as":"orders"}],"title":"Acme orders","artifactId":"01936b2e-0000-7000-8000-000000000002","id":"own.01936b2e-0000-7000-8000-000000000001"}',
      ),
    );
    expect(accessOf(reordered, version, grant)).toBe("granted");
  });
});

describe("what a page reads", () => {
  test("the declared calls with their arguments, as the owner of the context", async () => {
    seen.length = 0;
    answer = { orders: [{ title: "Anvil", userId: context.userId }] };
    const read = createPageReader(host);
    const data = await read(page, context);
    expect(data.problem).toBeNull();
    expect(data.value).toEqual({ orders: { orders: [{ title: "Anvil" }] } });
    expect(seen).toEqual([{ input: { from: "2026-01-01" }, userId: context.userId }]);
  });

  test("a write tool in a declared list is never run", async () => {
    const read = createPageReader(host);
    const data = await read({ sources: [{ as: "x", tool: "orders_delete", input: {} }] }, context);
    expect(data.problem?.code).toBe("HOME_WIDGET_SOURCE_UNAVAILABLE");
    expect(data.value).toBeNull();
    expect(writes).toBe(0);
  });

  test("keys and ids of the account are taken out of the answers", () => {
    const shown = forPage({
      user_id: "1",
      apiKey: "abc",
      password: "abc",
      nested: [{ token: "t", note: "key sk-abcdefghijklmnopqrstuv here" }],
    });
    expect(shown).toEqual({ nested: [{ note: "key [hidden] here" }] });
  });

  test("answers too large for a page are an error, never a part", async () => {
    answer = { a: "x".repeat(150_000) };
    const read = createPageReader(host);
    const data = await read(
      {
        sources: [
          { as: "one", tool: "orders_list", input: {} },
          { as: "two", tool: "orders_list", input: { from: "x" } },
        ],
      },
      context,
    );
    expect(data.problem?.code).toBe("HOME_WIDGET_DATA_TOO_LARGE");
    expect(data.value).toBeNull();
  });
});

describe("page widgets on the screen", () => {
  const empty: HomeState = { wide: null, phone: null, own: [], built: [], pages: [] };

  test("one artifact is one widget, placed on both screens and kept through storage", () => {
    const put = putPage(empty, page, []);
    expect(put?.added).toEqual(["wide", "phone"]);
    const state = put?.state ?? empty;
    expect(
      putPage(state, { ...page, id: "own.01936b2e-0000-7000-8000-000000000009" }, []),
    ).toBeNull();
    expect(readHome(storedHome(state), []).pages).toEqual([page]);
  });
});
