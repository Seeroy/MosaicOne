import { describe, expect, test } from "bun:test";
import { moveOnto, sizeAfterPull } from "./bento.ts";

describe("bento board", () => {
  test("a dragged tile takes the place of the one it is over", () => {
    expect(moveOnto(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(moveOnto(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(moveOnto(["a", "b"], "a", "a")).toEqual(["a", "b"]);
    expect(moveOnto(["a", "b"], "x", "a")).toEqual(["a", "b"]);
  });

  const pull = {
    start: { w: 2, h: 0 },
    width: 416,
    height: 300,
    column: 200,
    unit: 120,
    gap: 16,
    columns: 4,
    scale: 1,
  };

  test("a corner pulled sideways changes the width and keeps the height by content", () => {
    expect(sizeAfterPull({ ...pull, dx: 220, dy: 10 })).toEqual({ w: 3, h: 0 });
    expect(sizeAfterPull({ ...pull, dx: -1000, dy: 0 })).toEqual({ w: 1, h: 0 });
    expect(sizeAfterPull({ ...pull, dx: 1000, dy: 0 })).toEqual({ w: 4, h: 0 });
  });

  test("a corner pulled down snaps to row units within the limits", () => {
    expect(sizeAfterPull({ ...pull, dx: 0, dy: -150 })).toEqual({ w: 2, h: 1 });
    expect(sizeAfterPull({ ...pull, dx: 0, dy: 1000 })).toEqual({ w: 2, h: 4 });
  });

  test("a wide layout shown in two columns doubles a column on screen", () => {
    const narrow = { ...pull, width: 300, column: 300, scale: 2 };
    expect(sizeAfterPull({ ...narrow, dx: 320, dy: 0 })).toEqual({ w: 4, h: 0 });
  });
});
