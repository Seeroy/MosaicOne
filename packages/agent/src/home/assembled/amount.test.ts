import { describe, expect, test } from "bun:test";
import { widgetRun } from "@mosaic/core";
import { z } from "zod";
import { defineCoreTool } from "../../core-tools.ts";
import type { ToolCallContext } from "../../ports.ts";
import { computeWidget, widgetToolHost } from "./compute.ts";
import { AssembledWidgetSchema } from "./definition.ts";
import { WidgetProblem } from "./problem.ts";

const context: ToolCallContext = {
  userId: "018f0000-0000-7000-8000-000000000001",
  locale: "en",
  timeZone: "Europe/Moscow",
};

const orders = {
  rows: [
    { client: "c1", sum: 300 },
    { client: "c2", sum: 100 },
    { client: "c9", sum: 50 },
  ],
  budget: 900,
  nothing: 0,
};
const clients = {
  rows: [
    { id: "c1", name: "Acme" },
    { id: "c2", name: "Acme Labs" },
  ],
};

const read = (name: string, answer: () => Promise<unknown>) =>
  defineCoreTool({
    name,
    label: { ru: name, en: name },
    description: name,
    kind: "read",
    input: z.object({}),
    run: answer,
  });

let aborted = false;
const host = widgetToolHost(
  [
    read("orders_list", async () => orders),
    read("clients_list", async () => clients),
    read("hung", () => {
      const run = widgetRun();
      return new Promise((resolve) => {
        run?.signal.addEventListener("abort", () => {
          aborted = true;
          resolve(null);
        });
      });
    }),
    read("asks_model", async () => {
      // what `ctx.ai` of a module throws inside a widget run
      throw Object.assign(new Error("no model here"), {
        refusal: { code: "AI_REFUSED_IN_WIDGET", params: {} },
      });
    }),
  ],
  {
    listTools: () => [],
    toolInfo: () => undefined,
    callTool: () => Promise.reject(new Error("no modules")),
    previewTool: () => Promise.resolve(null),
    summarizeTool: async () => null,
    undoTool: () => Promise.reject(new Error("no modules")),
  },
);

const sources = [
  { as: "orders", tool: "orders_list", input: {} },
  { as: "clients", tool: "clients_list", input: {} },
];

const widget = (blocks: unknown[], from: unknown = sources) =>
  AssembledWidgetSchema.parse({
    id: "own.018f0000-0000-7000-8000-000000000002",
    title: "Orders",
    everyMinutes: 15,
    sources: from,
    blocks,
  });

const drawn = async (blocks: unknown[]): Promise<unknown> => {
  const node = await computeWidget(host, widget(blocks), context);
  return "children" in node ? node.children : null;
};

const sum = { from: "orders.rows", agg: "sum", field: "sum" };
const client = { from: "clients.rows", on: "client", equals: "id", as: "who" };

describe("arithmetic between numbers", () => {
  test("a formula counts from numbers of the answers and constants, one level deep", async () => {
    expect(
      await drawn([
        {
          type: "number",
          label: "Left a day",
          unit: "RUB",
          value: {
            op: "divide",
            of: [{ op: "subtract", of: [{ from: "orders.budget" }, sum] }, 3],
          },
        },
        { type: "progress", label: "Spent", value: sum, max: { from: "orders.budget" } },
        {
          type: "number",
          label: "Share",
          value: { op: "percent", of: [sum, { from: "orders.budget" }] },
        },
      ]),
    ).toEqual([
      { type: "stat", label: "Left a day", value: "150 RUB" },
      { type: "meter", label: "Spent", value: 450, max: 900 },
      { type: "stat", label: "Share", value: "50" },
    ]);
  });

  test("a division by zero shows no value instead of a wrong one", async () => {
    expect(
      await drawn([
        {
          type: "number",
          label: "Per order",
          unit: "RUB",
          value: { op: "divide", of: [sum, { from: "orders.nothing" }] },
        },
      ]),
    ).toEqual([{ type: "stat", label: "Per order", value: "-" }]);
  });

  test("there is no deeper nesting and percent takes two numbers", () => {
    const inner = { op: "add", of: [1, 2] };
    for (const value of [
      // a path alone is not a number, it is taken as {from}
      { op: "subtract", of: ["orders.budget", 1] },
      { op: "add", of: [{ op: "add", of: [inner, 1] }, 1] },
      { op: "percent", of: [1, 2, 3] },
      { op: "power", of: [1, 2] },
    ]) {
      expect(() => widget([{ type: "number", label: "x", value }])).toThrow();
    }
  });
});

describe("joining two answers", () => {
  test("each item takes the one with the same key, and where reads it", async () => {
    expect(
      await drawn([
        {
          type: "list",
          from: "orders.rows",
          join: client,
          title: "{who.name}",
          meta: "{sum}",
          where: [{ field: "who", op: "exists" }],
        },
        {
          type: "number",
          label: "Unknown clients",
          value: {
            from: "orders.rows",
            agg: "count",
            join: client,
            where: [{ field: "who", op: "missing" }],
          },
        },
        {
          type: "chart",
          kind: "bar",
          from: "orders.rows",
          join: client,
          name: "who.name",
          agg: "count",
        },
      ]),
    ).toEqual([
      {
        type: "list",
        items: [
          { type: "row", title: "Acme", meta: "300" },
          { type: "row", title: "Acme Labs", meta: "100" },
        ],
      },
      { type: "stat", label: "Unknown clients", value: "1" },
      { type: "chart", kind: "bar", values: [1, 1, 1], labels: ["Acme", "Acme Labs", "Unnamed"] },
    ]);
  });

  test("a key no item has is a wrong path, not an empty join", async () => {
    const failed = drawn([
      { type: "list", from: "orders.rows", join: { ...client, equals: "uuid" }, title: "{sum}" },
    ]);
    await expect(failed).rejects.toBeInstanceOf(WidgetProblem);
  });

  test("a join starts at a source and cannot take a name of the prototype", () => {
    for (const join of [
      { ...client, from: "nowhere.rows" },
      { ...client, as: "constructor" },
    ]) {
      expect(() => widget([{ type: "list", from: "orders.rows", join, title: "x" }])).toThrow();
    }
  });
});

describe("calls of a widget", () => {
  const one = [{ type: "text", text: "x" }];

  test("a hung call is cancelled, not abandoned", async () => {
    const failed = computeWidget(
      host,
      widget(one, [{ as: "a", tool: "hung", input: {} }]),
      context,
      {
        timeoutMs: 20,
      },
    );
    await expect(failed).rejects.toMatchObject({ code: "HOME_WIDGET_TOO_SLOW" });
    expect(aborted).toBe(true);
  });

  test("a tool that asks a model is told apart from any other failure", async () => {
    const failed = computeWidget(
      host,
      widget(one, [{ as: "a", tool: "asks_model", input: {} }]),
      context,
    );
    await expect(failed).rejects.toMatchObject({ code: "AI_REFUSED_IN_WIDGET" });
  });
});
