import { describe, expect, test } from "bun:test";
import { arrange, forgetWidget, putBack, takeOff } from "./arrange.ts";
import { defaultLayout, type HomeState, layoutOf, pinView } from "./board.ts";

const empty: HomeState = { wide: null, phone: null, own: [], built: [], pages: [] };
const own = {
  id: "own.018f0000-0000-7000-8000-000000000001",
  view: "tasks.week",
  params: {},
  title: "Week",
};
const pinned = pinView(empty, own, [])?.state ?? empty;
const ids = (state: HomeState, form: "wide" | "phone"): string[] =>
  layoutOf(state, form, []).map((item) => item.id);

describe("moving a widget", () => {
  test("goes in front of another on the screen asked for and leaves the other screen alone", () => {
    const moved = arrange(
      pinned,
      { widgetId: own.id, forms: ["wide"], spot: { before: "hero" }, width: 4 },
      [],
    );
    if (moved.kind !== "arranged") throw new Error(moved.kind);
    expect(ids(moved.state, "wide")[0]).toBe(own.id);
    expect(moved.state.wide?.[0]?.w).toBe(4);
    expect(ids(moved.state, "phone")).toEqual(ids(pinned, "phone"));
    expect(putBack(moved.state, own.id, moved.previous, []).wide).toEqual(pinned.wide);
  });

  test("a width wider than the phone is cut to its columns", () => {
    const moved = arrange(pinned, { widgetId: own.id, forms: ["phone"], width: 4 }, []);
    if (moved.kind !== "arranged") throw new Error(moved.kind);
    expect(moved.state.phone?.find((item) => item.id === own.id)?.w).toBe(2);
  });

  test("a neighbour that is not on the screen is told, nothing moves", () => {
    const moved = arrange(
      pinned,
      { widgetId: own.id, forms: ["wide"], spot: { after: "tasks:Missing" } },
      [],
    );
    expect(moved).toEqual({ kind: "noNeighbour", form: "wide", id: "tasks:Missing" });
  });

  test("a layout moved back to the default one is not stored", () => {
    const moved = arrange(empty, { widgetId: "hero", forms: ["wide"], spot: { to: "end" } }, []);
    if (moved.kind !== "arranged") throw new Error(moved.kind);
    expect(putBack(moved.state, "hero", moved.previous, []).wide).toBeNull();
  });
});

describe("removing a widget", () => {
  test("off the screens it stays the owner's own and comes back where it stood", () => {
    const off = takeOff(pinned, own.id, ["wide", "phone"], []);
    expect(ids(off.state, "wide")).toEqual(defaultLayout("wide", []).map((item) => item.id));
    expect(off.state.own).toEqual([own]);
    expect(putBack(off.state, own.id, off.previous, []).wide).toEqual(pinned.wide);
  });

  test("a widget that is not there changes nothing", () => {
    expect(takeOff(empty, own.id, ["wide"], []).previous).toEqual([]);
  });

  test("deleted it is gone from the screens and from the catalog", () => {
    const gone = forgetWidget(pinned, own.id, []);
    expect(gone.own).toEqual([]);
    expect(ids(gone, "wide")).not.toContain(own.id);
    expect(ids(gone, "phone")).not.toContain(own.id);
  });
});
