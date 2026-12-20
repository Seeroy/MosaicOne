import { describe, expect, test } from "bun:test";
import {
  changeHome,
  defaultLayout,
  type HomeState,
  pinView,
  readHome,
  unpinView,
} from "./board.ts";
import { homeSideOf } from "./catalog.ts";

const side = ["tasks:HomeFocus"];
const ids = (layout: ReadonlyArray<{ id: string }> | null): string[] =>
  (layout ?? []).map((item) => item.id);

const empty: HomeState = { wide: null, phone: null, own: [], built: [], pages: [] };
const widget = {
  id: "own.018f0000-0000-7000-8000-000000000001",
  view: "tasks.list",
  params: { range: "week", list: "work" },
  title: "Week",
};

describe("the main screen", () => {
  test("the default layout starts with the top of the old screen, side widgets of modules included", () => {
    const wide = defaultLayout("wide", side);
    expect(ids(wide).slice(0, 5)).toEqual([
      "hero",
      "tasks:HomeFocus",
      "budget",
      "drafts",
      "ribbon",
    ]);
    // the first row is exactly full with and without a module beside the hero
    expect(wide.slice(0, 3).reduce((sum, item) => sum + item.w, 0)).toBe(4);
    expect(
      defaultLayout("wide", [])
        .slice(0, 2)
        .reduce((sum, item) => sum + item.w, 0),
    ).toBe(4);
    expect(defaultLayout("phone", side).every((item) => item.w === 2)).toBe(true);
  });

  test("a layout saved by an older version keeps what the owner chose, in their order", () => {
    const state = readHome({ widgets: ["today", "template:template.latest", "metrics"] }, side);
    for (const layout of [state.wide, state.phone])
      expect(ids(layout)).toEqual([
        "hero",
        "tasks:HomeFocus",
        "budget",
        "drafts",
        "ribbon",
        "today",
        "template:template.latest",
        "metrics",
      ]);
    expect(ids(readHome({ widgets: [] }, []).wide)).toEqual(["hero", "budget", "drafts", "ribbon"]);
  });

  test("nothing saved is the default; one broken entry costs only itself", () => {
    expect(readHome(undefined, side)).toEqual(empty);
    const state = readHome(
      {
        version: 2,
        wide: [
          { id: "today", w: 2, h: 0 },
          { id: "gone", w: 9 },
          { id: "today", w: 1, h: 1 },
        ],
        phone: null,
        own: [widget, { id: "own.bad" }],
      },
      side,
    );
    expect(state).toEqual({
      wide: [{ id: "today", w: 2, h: 0 }],
      phone: null,
      own: [widget],
      built: [],
      pages: [],
    });
  });

  test("a change touches only what it names, and a phone is two columns wide", () => {
    const changed = changeHome(empty, { phone: [{ id: "hero", w: 4, h: 0 }] });
    expect(changed).toEqual({ ...empty, phone: [{ id: "hero", w: 2, h: 0 }] });
    expect(changeHome(changed, { phone: null })).toEqual(empty);
  });

  test("a pinned view goes on both screens once, whatever the order of its params", () => {
    const first = pinView(empty, widget, side);
    expect(first).toMatchObject({ created: true, added: ["wide", "phone"] });
    expect(ids(first?.state.wide ?? null).at(-1)).toBe(widget.id);
    const again = pinView(
      first?.state ?? empty,
      { ...widget, id: "own.other", params: { list: "work", range: "week" } },
      side,
    );
    expect(again).toMatchObject({ created: false, added: [], widget: { id: widget.id } });
  });

  test("taking a pin back keeps what the owner changed since", () => {
    const pinned = pinView(empty, widget, side);
    if (!pinned) throw new Error("no room");
    expect(unpinView(pinned.state, { widgetId: widget.id, ...pinned }, side)).toEqual(empty);
    const arranged = changeHome(pinned.state, { wide: [{ id: widget.id, w: 4, h: 2 }] });
    const undone = unpinView(arranged, { widgetId: widget.id, ...pinned }, side);
    expect(undone).toEqual({ wide: [], phone: null, own: [], built: [], pages: [] });
  });

  test("a widget the owner already had only leaves the screens it was just put on", () => {
    const kept: HomeState = {
      wide: [{ id: widget.id, w: 2, h: 0 }],
      phone: [],
      own: [widget],
      built: [],
      pages: [],
    };
    const pinned = pinView(kept, widget, side);
    expect(pinned).toMatchObject({ created: false, added: ["phone"] });
    if (!pinned) throw new Error("no room");
    expect(unpinView(pinned.state, { widgetId: widget.id, ...pinned }, side)).toEqual(kept);
  });

  test("the widgets beside the hero come from the slot of modules, in its order", () => {
    const modules = {
      contributions: () => [
        { slug: "b", slots: [{ slot: "home.side", order: 20, component: "B" }] },
        {
          slug: "a",
          slots: [
            { slot: "home.side", order: 10, view: "a.now" },
            { slot: "home.widgets", order: 1, component: "Other" },
          ],
        },
      ],
    };
    expect(homeSideOf(modules)).toEqual(["a:a.now", "b:B"]);
  });
});
