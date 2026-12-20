import { describe, expect, test } from "bun:test";
import { deflateSync } from "node:zlib";
import { z } from "zod";
import { balance, draft, manyRows, noteCard, tasksToday } from "./fixtures.ts";
import { renderRich } from "./rich.ts";
import { type Action } from "./node-types.ts";
import { UiNodeSchema } from "./schema.ts";
import { renderText } from "./text.ts";
import { MAX_CHAT_DATA_BYTES, renderWidget, type WidgetOptions } from "./widgets/data.ts";
import { MAX_TEMPLATE_BYTES, WIDGET_KINDS, widgetTemplate } from "./widgets/templates.ts";
import { WIDGET_TOKENS } from "./widgets/tokens.ts";

const options: WidgetOptions = {
  encodeAction: (action: Action) => `t${JSON.stringify(action).length}`,
  more: (count) => `+${count}`,
  openPath: "/m/tasks",
};

const bytes = (value: string): number => new TextEncoder().encode(value).length;

describe("text", () => {
  test("every node degrades to plain lines", () => {
    expect(renderText(tasksToday)).toMatchSnapshot();
    expect(renderText(noteCard)).toMatchSnapshot();
    expect(renderText(balance)).toMatchSnapshot();
  });

  test("buttons carry no text, a link prints its address", () => {
    expect(renderText({ type: "button", label: "Done", action: { navigate: "/" } })).toBe("");
    expect(renderText({ type: "link", label: "Open", to: "/m/tasks" })).toBe("Open: /m/tasks");
  });
});

describe("tg-rich", () => {
  test("a card becomes markdown and a keyboard", () => {
    expect(renderRich(tasksToday)).toMatchSnapshot();
    expect(renderRich(noteCard)).toMatchSnapshot();
    expect(renderRich(draft)).toMatchSnapshot();
  });

  test("a row button names its row and a link opens the Mini App", () => {
    const { keyboard } = renderRich(tasksToday);
    expect(keyboard[0]?.map((item) => item.label)).toEqual([
      "Done · Send the Acme i...",
      "Snooze · Send the Acme i...",
    ]);
    expect(keyboard.at(-1)).toEqual([{ kind: "webapp", label: "Open", path: "/m/tasks/today" }]);
  });

  test("a stat shows a sparkline", () => {
    expect(renderRich(balance).markdown).toContain("▁");
  });
});

describe("tg-widget", () => {
  test("each template fits 4 KB after zlib", () => {
    for (const kind of WIDGET_KINDS) {
      const size = deflateSync(widgetTemplate(kind)).length;
      expect(size).toBeLessThanOrEqual(MAX_TEMPLATE_BYTES);
    }
  });

  test("a widget wears the owner's theme, with a see-through border as rgba", () => {
    const colors = {
      bg: "#101010",
      surface: "#202020",
      surfaceWarm: "#303030",
      border: "#ffffff1a",
      fg: "#fafafa",
      muted: "#aaaaaa",
      meta: "#777777",
      accent: "#3366ff",
      accentOn: "#ffffff",
      accentText: "#99bbff",
      success: "#22aa55",
      warn: "#ff8800",
      danger: "#ee2233",
    };
    const html = renderWidget("list", tasksToday, {
      ...options,
      theme: { dark: colors, light: colors },
    }).html;
    expect(html).toContain("--ac:#3366ff");
    expect(html).toContain("--ln:rgba(255,255,255,0.1)");
    expect(html).not.toContain(WIDGET_TOKENS.dark.accent);
  });

  test("the state of each kind", () => {
    expect(renderWidget("list", tasksToday, options).chatData).toMatchSnapshot();
    expect(renderWidget("stat", balance, options).chatData).toMatchSnapshot();
    expect(renderWidget("card", noteCard, options).chatData).toMatchSnapshot();
    expect(renderWidget("draft", draft, options).chatData).toMatchSnapshot();
  });

  test("rows that do not fit 1024 bytes go to more", () => {
    const widget = renderWidget("list", manyRows, options);
    expect(bytes(widget.chatData)).toBeLessThanOrEqual(MAX_CHAT_DATA_BYTES);
    expect(widget.dropped).toBeGreaterThan(0);
    const state = z
      .object({ r: z.array(z.unknown()), m: z.string(), o: z.string() })
      .parse(JSON.parse(widget.chatData));
    expect(state.r.length + widget.dropped).toBe(30);
    expect(state.m).toBe(`+${widget.dropped}`);
  });

  test("a list that fits has no more button", () => {
    expect(renderWidget("list", tasksToday, options).dropped).toBe(0);
  });

  test("text from a module cannot break the state", () => {
    const widget = renderWidget(
      "card",
      { type: "card", title: '"</script><b>', children: [] },
      options,
    );
    expect(JSON.parse(widget.chatData)).toEqual({ t: '"</script><b>', r: [] });
    // the template escapes whatever it prints
    expect(widget.html).toContain("function e(s)");
  });
});

describe("hex tokens", () => {
  test("match the table in the design guidelines", async () => {
    const guide = await Bun.file(
      new URL("../../../docs/design/GUIDELINES.md", import.meta.url),
    ).text();
    for (const set of Object.values(WIDGET_TOKENS))
      for (const value of Object.values(set)) expect(guide).toContain(value);
  });
});

describe("schema", () => {
  test("accepts the fixtures and refuses an unknown node", () => {
    for (const node of [tasksToday, balance, noteCard, draft])
      expect(UiNodeSchema.safeParse(node).success).toBe(true);
    expect(UiNodeSchema.safeParse({ type: "iframe", src: "x" }).success).toBe(false);
  });
});
