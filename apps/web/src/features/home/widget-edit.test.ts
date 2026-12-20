import { describe, expect, test } from "bun:test";
import { type Editable, editOf, refreshChoices } from "./widget-edit";

const widget: Editable = {
  id: "own.018f0000-0000-7000-8000-000000000001",
  title: "Acme",
  params: { days: 7, listId: "x" },
  fields: [{ name: "days", label: "days", kind: "number", value: 7 }],
  everyMinutes: null,
};

describe("the edit of a widget", () => {
  test("carries only what differs and keeps the parameters no field edits", () => {
    const same = { title: " Acme ", values: { days: 7 }, everyMinutes: null };
    expect(editOf(widget, same)).toBeNull();
    expect(editOf(widget, { ...same, title: "Globex" })).toEqual({ title: "Globex" });
    expect(editOf(widget, { ...same, values: { days: 3 } })).toEqual({
      params: { days: 3, listId: "x" },
    });
    expect(editOf(widget, { ...same, values: { days: undefined } })).toEqual({
      params: { listId: "x" },
    });
  });

  test("an emptied title is not sent, and an unusual interval stays on offer", () => {
    const draft = { title: "  ", values: { days: 7 }, everyMinutes: 20 };
    expect(editOf({ ...widget, everyMinutes: 15 }, draft)).toEqual({ everyMinutes: 20 });
    expect(refreshChoices(20)).toEqual([5, 15, 20, 30, 60, 180, 720, 1440]);
  });
});
