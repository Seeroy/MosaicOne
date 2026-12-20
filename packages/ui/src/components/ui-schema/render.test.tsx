import { describe, expect, test } from "bun:test";
import type { UiNode } from "@mosaic/renderer";
import { renderToStaticMarkup } from "react-dom/server";
import { chartSummary, linePoints } from "./charts.tsx";
import { render } from "./render.tsx";
import { isSafeLink } from "./safe-link.ts";

const html = (node: UiNode, options?: Parameters<typeof render>[1]): string =>
  renderToStaticMarkup(render(node, options));

const todayCard: UiNode = {
  type: "card",
  title: "Today",
  sub: "2 tasks",
  children: [
    {
      type: "list",
      items: [
        {
          type: "row",
          title: "Send the Acme invoice",
          meta: "10:00",
          icon: "warning-circle",
          tone: "down",
          badges: [{ type: "badge", text: "overdue", tone: "down" }],
          actions: [
            {
              type: "button",
              label: "Done",
              action: { tool: "tasks.complete", input: { id: "t1" } },
            },
          ],
        },
        { type: "row", title: "Call the dentist" },
      ],
    },
  ],
  actions: [
    { type: "button", label: "Plan day", variant: "primary", action: { ask: "plan my day" } },
  ],
  footer: { type: "link", label: "Open", to: "/m/tasks/today" },
};

describe("render", () => {
  test("a card shows title, sub, rows, badges, buttons and the footer link", () => {
    const out = html(todayCard);
    for (const text of [
      "Today",
      "2 tasks",
      "Send the Acme invoice",
      "10:00",
      "overdue",
      "Done",
      "Plan day",
    ])
      expect(out).toContain(text);
    expect(out).toContain('href="/m/tasks/today"');
    expect(out).toContain("<svg");
  });

  test("every node type renders something", () => {
    const nodes: UiNode[] = [
      { type: "card", title: "C" },
      { type: "section", title: "S", children: [{ type: "text", text: "inside" }] },
      {
        type: "stat",
        label: "Spent",
        value: "$12",
        trend: { text: "+3%", tone: "up" },
        spark: [1, 2, 3],
      },
      { type: "list", items: [{ type: "row", title: "R" }] },
      { type: "row", title: "Solo row" },
      { type: "table", columns: ["A", "B"], rows: [["1", "2"]] },
      { type: "kv", items: [{ label: "Plan", value: "Pro" }] },
      { type: "chart", kind: "bar", values: [1, 2, 3], label: "Bars" },
      { type: "chart", kind: "line", values: [1, 2, 3] },
      { type: "chart", kind: "area", values: [3, 2, 1] },
      { type: "chart", kind: "sparkline", values: [1, 1, 1] },
      { type: "meter", value: 3, max: 10, label: "Budget" },
      { type: "badge", text: "ok", tone: "up" },
      { type: "text", text: "plain" },
      { type: "button", label: "Go", action: { navigate: "/x" } },
      { type: "link", label: "Home", to: "/" },
      { type: "empty", title: "Nothing", text: "All clear", icon: "check-circle" },
      { type: "divider" },
    ];
    for (const node of nodes) expect(html(node).length).toBeGreaterThan(0);
  });

  test("a table has header cells and body cells", () => {
    const out = html({ type: "table", columns: ["Name", "Qty"], rows: [["Oat milk", "2"]] });
    expect(out).toContain('<th scope="col"');
    expect(out).toContain("Oat milk");
  });

  test("a meter exposes its value to assistive technology and clamps the bar", () => {
    const out = html({ type: "meter", value: 15, max: 10, label: "Budget" });
    expect(out).toContain('role="meter"');
    expect(out).toContain('aria-valuenow="10"');
    expect(out).toContain("width:100%");
  });

  test("text keeps the safe Markdown subset and never produces markup of its own", () => {
    const out = html({ type: "text", text: "**bold** and `code` <script>alert(1)</script>" });
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<code");
    expect(out).not.toContain("<script>");
    expect(out).toContain("&lt;script&gt;");
  });

  test("an unknown icon falls back instead of failing the view", () => {
    expect(html({ type: "row", title: "R", icon: "no-such-icon" })).toContain("<svg");
  });

  test("buttons are disabled without a handler", () => {
    expect(html({ type: "button", label: "Go", action: { navigate: "/x" } })).toContain(
      ' disabled=""',
    );
    const enabled = html(
      { type: "button", label: "Go", action: { navigate: "/x" } },
      { onAction: () => undefined },
    );
    expect(enabled).not.toContain(' disabled=""');
  });

  test("links to other schemes are shown as text, external ones get noopener", () => {
    expect(html({ type: "link", label: "Bad", to: "javascript:alert(1)" })).not.toContain("<a");
    const external = html({ type: "link", label: "Site", to: "https://acme.test" });
    expect(external).toContain('rel="noopener noreferrer nofollow"');
    expect(isSafeLink("data:text/html,x")).toBe(false);
    expect(isSafeLink("/m/notes")).toBe(true);
  });

  test("an empty chart draws nothing", () => {
    expect(html({ type: "chart", kind: "line", values: [] })).not.toContain("<svg");
  });
});

describe("chart geometry", () => {
  test("the line spans the width and rises with the values", () => {
    const points = linePoints([0, 5, 10]);
    expect(points[0]?.[0]).toBe(0);
    expect(points[2]?.[0]).toBe(100);
    expect(points[2]?.[1]).toBeLessThan(points[0]?.[1] ?? 0);
  });

  test("a flat or single series sits on the middle line", () => {
    expect(linePoints([4, 4, 4]).every(([, y]) => y === 20)).toBe(true);
    expect(linePoints([7])).toEqual([[50, 20]]);
  });

  test("the summary names min, max and last", () => {
    expect(chartSummary([3, 9, 5], "Spend")).toBe("Spend: min 3, max 9, last 5");
  });
});
