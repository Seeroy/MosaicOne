import { describe, expect, test } from "bun:test";
import type { UiNode } from "@mosaic/renderer";
import type { ToolHost, ToolSpec } from "./ports.ts";
import { MemoryToolCalls } from "./testing/memory.ts";
import { runViewAction } from "./view-actions.ts";
import { findAction, type ViewSource } from "./views.ts";

const view: UiNode = {
  type: "page",
  title: "Acme",
  children: [
    {
      type: "tabs",
      tabs: [
        {
          id: "a",
          label: "Refuel",
          children: [
            {
              type: "form",
              fields: [
                { name: "liters", label: "Liters", kind: "number" },
                { name: "note", label: "Note", kind: "text", value: "x" },
              ],
              submit: { label: "Save", action: { tool: "car.refuel", input: { carId: "c1" } } },
            },
          ],
        },
      ],
    },
    { type: "timeline", items: [{ start: "10:00", title: "Call", action: { ask: "call" } }] },
  ],
};

describe("findAction", () => {
  test("finds the actions of nodes inside screens", () => {
    expect(findAction(view, { ask: "call" })).toEqual({ ask: "call" });
    expect(findAction(view, { ask: "delete everything" })).toBeNull();
  });

  test("a submitted form may fill its fields and nothing else", () => {
    const filled = { tool: "car.refuel", input: { carId: "c1", liters: 40 } };
    expect(findAction(view, filled)).toEqual(filled);
    for (const input of [
      { carId: "c2", liters: 40 },
      { liters: 40 },
      { carId: "c1", liters: 40, price: 1 },
    ])
      expect(findAction(view, { tool: "car.refuel", input })).toBeNull();
    expect(findAction(view, { tool: "car.delete", input: { carId: "c1" } })).toBeNull();
  });
});

describe("a button of a view", () => {
  const spec: ToolSpec = {
    name: "tasks.complete",
    label: { ru: "tasks.complete", en: "tasks.complete" },
    description: "",
    kind: "write",
    reversible: true,
    inputSchema: {},
  };
  const done: Record<string, unknown> = {};
  const tools: ToolHost = {
    list: () => [spec],
    find: (name) => (name === spec.name ? spec : undefined),
    run: async (_name, input) => Object.assign(done, input),
    preview: async () => null,
    undo: async () => null,
  };
  const node: UiNode = {
    type: "list",
    items: [
      {
        type: "row",
        title: "Acme report",
        actions: [
          { type: "button", label: "Done", action: { tool: spec.name, input: { id: "t1" } } },
        ],
      },
    ],
  };
  const press = async (core: boolean) => {
    const toolCalls = new MemoryToolCalls();
    const source = await toolCalls.create({
      runId: "r1",
      callId: "c1",
      name: "show_view",
      title: "Show a view",
      kind: "read",
      input: {},
      status: "ok",
      view: { id: "calendar.today", params: {}, widget: null, node },
      reversible: false,
    });
    const views: ViewSource = {
      isCore: () => core,
      contributions: () => [{ views: [{ id: "calendar.today", paramsSchema: {} }] }],
      renderView: async () => ({ widget: null, node }),
    };
    return runViewAction(
      { tools, views, toolCalls },
      { sourceId: source.id, action: { tool: spec.name, input: { id: "t1" } }, channel: "web" },
      { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" },
    );
  };

  test("of a view of the core calls the tool of any module, of a module only its own", async () => {
    await expect(press(false)).rejects.toThrow();
    expect(done).toEqual({});
    expect((await press(true)).outcome).toBe("done");
    expect(done).toEqual({ id: "t1" });
  });
});
