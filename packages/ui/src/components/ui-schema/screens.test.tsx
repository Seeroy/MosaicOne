import { describe, expect, test } from "bun:test";
import type { UiNode } from "@mosaic/renderer";
import { renderToStaticMarkup } from "react-dom/server";
import { monthWeeks, timelineLayout, weekdayNames } from "./layout.ts";
import { render } from "./render.tsx";
import { chartPoints, formatValue } from "./series.ts";

const html = (node: UiNode): string => renderToStaticMarkup(render(node, { onAction: () => {} }));

describe("timelineLayout", () => {
  test("overlapping items take their own lanes, and a lane is reused once free", () => {
    const layout = timelineLayout(
      [
        { start: "09:00", end: "10:00", title: "a" },
        { start: "09:30", end: "11:00", title: "b" },
        { start: "10:00", title: "c" },
      ],
      "14:00",
    );
    expect(
      layout.pills.map((pill) => [pill.item.title, pill.lane, pill.column, pill.span]),
    ).toEqual([
      ["a", 0, 2, 2],
      ["b", 1, 3, 3],
      ["c", 0, 4, 2],
    ]);
    expect([layout.from, layout.to]).toEqual([8 * 60, 20 * 60]);
    expect(layout.now).toBe(0.5);
  });

  test("the ribbon grows for early and late items and stops at midnight", () => {
    const layout = timelineLayout(
      [
        { start: "06:15", title: "early" },
        { start: "23:30", title: "late" },
      ],
      undefined,
    );
    expect([layout.from, layout.to]).toEqual([6 * 60, 24 * 60]);
    expect(layout.hours.at(-1)).toBe("24:00");
    expect(layout.now).toBeNull();
  });
});

describe("months", () => {
  test("weeks start on Monday and days outside the month are empty", () => {
    const weeks = monthWeeks("2026-12");
    expect(weeks[0]).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weekdayNames("en")[0]).toBe("Mon");
  });
});

describe("chart data", () => {
  test("only the highest and the last value are written on the chart", () => {
    expect(
      chartPoints([1, 5, 2, 3], ["a", "b"]).map((point) => [point.name, point.direct]),
    ).toEqual([
      ["a", undefined],
      ["b", 5],
      ["3", undefined],
      ["4", 3],
    ]);
    expect(formatValue(1234.5, "km", "en")).toBe("1,234.5 km");
  });

  test("every value of a chart is readable without the picture", () => {
    const out = html({
      type: "chart",
      kind: "bar",
      values: [4, 7],
      labels: ["Mon", "Tue"],
      label: "Runs",
    });
    expect(out).toContain("<caption>Runs</caption>");
    expect(out).toContain('<th scope="row">Tue</th><td>7</td>');
  });
});

describe("screen nodes", () => {
  test("page, tabs, board, calendar, split and timeline draw their content", () => {
    const out = html({
      type: "page",
      title: "Acme",
      actions: [{ type: "button", label: "Add", action: { ask: "add" } }],
      children: [
        {
          type: "tabs",
          tabs: [
            { id: "a", label: "First", count: 2, children: [{ type: "text", text: "inside" }] },
          ],
        },
        {
          type: "board",
          columns: [{ id: "c", title: "Doing", items: [{ type: "row", title: "Card one" }] }],
        },
        { type: "calendar", month: "2026-12", items: [{ date: "2026-12-04", title: "Review" }] },
        {
          type: "split",
          main: { type: "text", text: "left side" },
          side: { type: "text", text: "right side" },
        },
        {
          type: "timeline",
          now: "12:00",
          items: [{ start: "10:00", title: "Call", action: { ask: "done" } }],
        },
      ],
    });
    for (const text of [
      "Acme",
      "Add",
      "First",
      "inside",
      "Doing",
      "Card one",
      "Review",
      "left side",
      "right side",
      "Call",
      "12:00",
    ])
      expect(out).toContain(text);
  });

  test("a form labels its fields and keeps its values", () => {
    const out = html({
      type: "form",
      title: "Refuel",
      fields: [
        { name: "liters", label: "Liters", kind: "number", value: 40, required: true },
        { name: "note", label: "Note", kind: "textarea" },
        { name: "full", label: "Full tank", kind: "boolean", value: true },
      ],
      submit: { label: "Save", action: { tool: "car.refuel", input: {} } },
    });
    for (const text of ["Refuel", "Liters", 'value="40"', "<textarea", "Full tank", "Save"])
      expect(out).toContain(text);
  });
});
