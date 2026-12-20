import { describe, expect, test } from "bun:test";
import type { HomeBoard } from "@mosaic/api-client";
import {
  addWidget,
  forgetWidget,
  previewOf,
  reorderShown,
  resizeWidget,
  snapshotOf,
  stepWidget,
} from "./board-model";

const at = (id: string) => ({ id, w: 2, h: 0 });
const ids = (layout: ReadonlyArray<{ id: string }> | null | undefined): string[] =>
  (layout ?? []).map((item) => item.id);

const own = { id: "own.one", view: "tasks.list", params: {}, title: "Week" };
const board: HomeBoard = {
  wide: [at("today"), at("off:Widget"), at("activity"), at("own.one")],
  phone: [at("today")],
  standard: { wide: false, phone: true },
  own: [{ ...own, module: "tasks", fields: [] }],
  built: [],
  pages: [],
  core: [{ id: "budget", wide: { w: 1, h: 0 }, phone: { w: 2, h: 0 } }],
};

describe("the board of the main screen", () => {
  test("a new order of the widgets on screen leaves the hidden ones where they are", () => {
    expect(ids(reorderShown(board.wide, ["own.one", "today", "activity"]))).toEqual([
      "own.one",
      "off:Widget",
      "today",
      "activity",
    ]);
  });

  test("a step goes between neighbours on screen", () => {
    const shown = ["today", "activity", "own.one"];
    expect(ids(stepWidget(board.wide, shown, "activity", -1))).toEqual([
      "activity",
      "off:Widget",
      "today",
      "own.one",
    ]);
    expect(stepWidget(board.wide, shown, "today", -1)).toEqual(board.wide);
  });

  test("a widget is resized in place and added with the size of its kind", () => {
    expect(resizeWidget(board.wide, "today", { w: 4, h: 2 })[0]).toEqual({
      id: "today",
      w: 4,
      h: 2,
    });
    expect(addWidget(board, "budget", "wide").at(-1)).toEqual({ id: "budget", w: 1, h: 0 });
    expect(addWidget(board, "a:B", "phone").at(-1)).toEqual({ id: "a:B", w: 2, h: 0 });
  });

  test("a snapshot brings back only what a change touches, a default layout as default", () => {
    expect(snapshotOf(board, { wide: [] })).toEqual({ wide: board.wide });
    expect(snapshotOf(board, { phone: [] })).toEqual({ phone: null });
    expect(snapshotOf(board, { own: [] })).toEqual({ own: [own] });
  });

  test("deleting an own widget takes it from the catalog and the screens, a default screen stays default", () => {
    const change = forgetWidget(board, "own.one");
    expect(change.own).toEqual([]);
    expect(change.phone).toBeNull();
    expect(ids(change.wide)).toEqual(["today", "off:Widget", "activity"]);
    const seen = previewOf(board, change);
    expect(seen.own).toEqual([]);
    expect(seen.standard).toEqual({ wide: false, phone: true });
  });
});
