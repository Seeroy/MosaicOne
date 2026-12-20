import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { coreToolHost, defineCoreTool } from "../../core-tools.ts";
import type { ToolCallContext, ToolHost } from "../../ports.ts";
import { viewResult } from "../../views.ts";
import { computeWidget, createWidgetComputer, readToolOf, widgetToolHost } from "./compute.ts";
import { type AssembledWidget, AssembledWidgetSchema } from "./definition.ts";
import { fillDates, parseText, resolvePath } from "./language.ts";
import { WidgetProblem } from "./problem.ts";

const context: ToolCallContext = {
  userId: "018f0000-0000-7000-8000-000000000001",
  locale: "en",
  timeZone: "Europe/Moscow",
};
const now = (): Date => new Date("2026-12-02T22:30:00Z");

const seen: unknown[] = [];
let answer: unknown = {};
let writes = 0;

const list = defineCoreTool({
  name: "orders_list",
  label: { ru: "orders_list", en: "orders_list" },
  description: "Orders of Acme",
  kind: "read",
  input: z.object({ from: z.string().optional() }),
  run: async (input, caller) => {
    seen.push({ input, userId: caller.userId });
    if (answer instanceof Error) throw answer;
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

const host: ToolHost = widgetToolHost([list, remove], noModules);

const definition = (patch: Record<string, unknown> = {}): unknown => ({
  id: "own.018f0000-0000-7000-8000-000000000002",
  title: "Orders",
  everyMinutes: 15,
  sources: [{ as: "orders", tool: "orders_list", input: { from: { $date: "today" } } }],
  blocks: [
    {
      type: "number",
      label: "Total",
      value: { from: "orders.rows", agg: "sum", field: "sum", divideBy: 100 },
    },
    {
      type: "progress",
      label: "Paid",
      value: {
        from: "orders.rows",
        agg: "count",
        where: [{ field: "paid", op: "eq", value: true }],
      },
      max: { from: "orders.rows", agg: "count" },
    },
    {
      type: "list",
      from: "orders.rows",
      title: "{client}",
      meta: "{sum|minor} on {day|date}",
      sort: { by: "sum", desc: true },
      limit: 2,
    },
    { type: "chart", kind: "bar", from: "orders.rows", name: "client", agg: "count" },
    { type: "text", text: "Of {orders.total} orders" },
  ],
  ...patch,
});

const widget = (patch: Record<string, unknown> = {}): AssembledWidget =>
  AssembledWidgetSchema.parse(definition(patch));

const rows = {
  total: 3,
  rows: [
    { client: "Acme", sum: 1000, paid: true, day: "2026-12-01" },
    { client: "Globex", sum: 5000, paid: false, day: "2026-12-02" },
    { client: "Acme", sum: 250, paid: true, day: "2026-12-03" },
  ],
};

const problemOf = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work;
  } catch (error: unknown) {
    if (error instanceof WidgetProblem) return error.code;
    throw error;
  }
  return "none";
};

describe("the substitution language", () => {
  test("a path reads own data only", () => {
    expect(resolvePath({ a: [{ b: 1 }] }, "a.0.b")).toBe(1);
    expect(resolvePath({}, "toString")).toBeUndefined();
    expect(resolvePath({ a: "text" }, "a.length")).toBeUndefined();
    expect(resolvePath(JSON.parse('{"__proto__": 1}'), "__proto__")).toBeUndefined();
  });

  test("a text is placeholders with a known format and nothing else", () => {
    expect(parseText("{a.b|minor} left")).not.toBeNull();
    for (const bad of ["{a + 1}", "{a|eval}", "{constructor.name}", "{a", "a}", "{}", "${a()}"])
      expect(parseText(bad)).toBeNull();
  });

  test("dates are counted in the time zone of the owner", () => {
    const filled = fillDates(
      {
        from: { $date: "today" },
        week: { $date: "weekStart" },
        month: [{ $date: "monthStart", days: -1 }],
      },
      now(),
      "Europe/Moscow",
    );
    expect(filled).toEqual({ from: "2026-12-03", week: "2026-11-30", month: ["2026-11-30"] });
  });
});

const refused = (patch: Record<string, unknown>): boolean =>
  !AssembledWidgetSchema.safeParse(definition(patch)).success;

describe("a definition", () => {
  test("is accepted as written", () => {
    expect(refused({})).toBe(false);
  });

  test("is refused past the limits and outside the grammar", () => {
    const source = { as: "orders", tool: "orders_list", input: {} };
    expect(refused({ everyMinutes: 1 })).toBe(true);
    expect(refused({ sources: [source, source] })).toBe(true);
    expect(refused({ sources: [{ ...source, input: { q: "x".repeat(1100) } }] })).toBe(true);
    expect(refused({ sources: [{ ...source, input: { $where: "1" } }] })).toBe(true);
    expect(refused({ blocks: [{ type: "text", text: "{other.total}" }] })).toBe(true);
    expect(
      refused({ blocks: [{ type: "chart", kind: "bar", from: "orders.rows", name: "client" }] }),
    ).toBe(true);
    expect(refused({ blocks: [{ type: "html", html: "<b>" }] })).toBe(true);
    expect(
      refused({ blocks: Array.from({ length: 7 }, () => ({ type: "text", text: "a" })) }),
    ).toBe(true);
  });
});

describe("computing a widget", () => {
  test("calls the sources as the owner and draws their answers", async () => {
    answer = rows;
    seen.length = 0;
    const node = await computeWidget(host, widget(), context, { now });
    expect(seen).toEqual([{ input: { from: "2026-12-03" }, userId: context.userId }]);
    expect(node).toMatchObject({
      type: "card",
      title: "Orders",
      children: [
        { type: "stat", label: "Total", value: "62.5" },
        { type: "meter", value: 2, max: 3 },
        { type: "list", items: [{ title: "Globex", meta: "50 on Dec 2" }, { title: "Acme" }] },
        { type: "chart", values: [2, 1], labels: ["Acme", "Globex"] },
        { type: "text", text: "Of 3 orders" },
      ],
    });
  });

  test("only a read tool is ever called, whatever the definition says", async () => {
    expect(readToolOf(coreToolHost([list, remove]), "orders_delete")).toBeUndefined();
    const writing = widget({ sources: [{ as: "orders", tool: "orders_delete", input: {} }] });
    expect(await problemOf(computeWidget(host, writing, context))).toBe(
      "HOME_WIDGET_SOURCE_UNAVAILABLE",
    );
    expect(writes).toBe(0);
  });

  test("names what is wrong with the data", async () => {
    answer = { total: 1 };
    expect(await problemOf(computeWidget(host, widget(), context))).toBe(
      "HOME_WIDGET_DATA_MISMATCH",
    );
    answer = { total: 1, rows: Array.from({ length: 501 }, () => ({ sum: 1 })) };
    expect(await problemOf(computeWidget(host, widget(), context))).toBe(
      "HOME_WIDGET_DATA_TOO_LARGE",
    );
    answer = new Error("down");
    expect(await problemOf(computeWidget(host, widget(), context))).toBe(
      "HOME_WIDGET_SOURCE_FAILED",
    );
    answer = new Promise(() => {});
    expect(await problemOf(computeWidget(host, widget(), context, { timeoutMs: 20 }))).toBe(
      "HOME_WIDGET_TOO_SLOW",
    );
  });

  test("computes no oftener than the floor and keeps the last drawing when the data fails", async () => {
    answer = rows;
    seen.length = 0;
    let clock = now().getTime();
    const compute = createWidgetComputer(host, { now: () => new Date(clock), floorMs: 1000 });
    const first = await compute(widget(), context);
    await compute(widget(), context);
    expect(seen).toHaveLength(1);
    answer = new Error("down");
    clock += 1001;
    const second = await compute(widget(), context);
    expect(seen).toHaveLength(2);
    expect(second.problem?.code).toBe("HOME_WIDGET_SOURCE_FAILED");
    expect(second.node).toEqual(first.node);
  });
});

test("a call with a view keeps what its Undo needs beside the text of the view", () => {
  const view = {
    id: "home.widget",
    params: {},
    widget: null,
    node: { type: "text" as const, text: "x".repeat(5000) },
  };
  const result = z
    .object({ widgetId: z.string(), shown: z.string(), text: z.string() })
    .parse(viewResult({ widgetId: "own.1", view }, view));
  expect(result.text.length).toBe(3000);
});
