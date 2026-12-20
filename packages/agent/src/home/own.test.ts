import { describe, expect, test } from "bun:test";
import { z } from "zod";
import type { ViewSource } from "../views.ts";
import { type HomeState, readHome } from "./board.ts";
import { editWidget, paramFields } from "./own.ts";

const PINNED = "own.018f0000-0000-7000-8000-000000000001";
const BUILT = "own.018f0000-0000-7000-8000-000000000002";

const state: HomeState = {
  ...readHome(null, []),
  own: [{ id: PINNED, view: "acme.list", params: { days: 7 }, title: "Acme" }],
  built: [
    {
      id: BUILT,
      title: "Acme jobs",
      everyMinutes: 60,
      sources: [{ as: "jobs", tool: "jobs_list", input: {} }],
      blocks: [{ type: "text", text: "{jobs.total}" }],
    },
  ],
};

describe("editing a widget of the owner", () => {
  test("renames and sets what its kind has", () => {
    const pinned = editWidget(state, PINNED, { title: "Globex", params: { days: 3 } });
    expect(pinned).toMatchObject({ kind: "edited", state: { own: [{ title: "Globex" }] } });
    const built = editWidget(state, BUILT, { everyMinutes: 30 });
    expect(built).toMatchObject({ kind: "edited", title: "Acme jobs" });
    expect(built.kind === "edited" && built.state.built[0]?.everyMinutes).toBe(30);
  });

  test("refuses what the kind has not, and a widget that is not there", () => {
    expect(editWidget(state, BUILT, { params: {} })).toEqual({ kind: "refused", field: "params" });
    expect(editWidget(state, PINNED, { everyMinutes: 30 })).toEqual({
      kind: "refused",
      field: "everyMinutes",
    });
    expect(editWidget(state, "own.gone", { title: "x" })).toEqual({ kind: "missing" });
  });
});

describe("the fields of a pinned view", () => {
  const schema = z.object({
    days: z.number().int().default(7),
    query: z.string(),
    listId: z.uuid().optional(),
    filter: z.object({ tag: z.string() }).optional(),
  });
  const views: ViewSource = {
    contributions: () => [{ views: [{ id: "acme.list", paramsSchema: z.toJSONSchema(schema) }] }],
    renderView: async () => ({ widget: null, node: {} }),
  };

  test("are the plain ones, without ids, and a default makes a field optional", () => {
    expect(paramFields(views, "acme.list", { days: 3 })).toEqual([
      { name: "days", label: "days", kind: "number", value: 3 },
      { name: "query", label: "query", kind: "text", required: true },
    ]);
    expect(paramFields(views, "acme.gone", {})).toEqual([]);
  });
});
