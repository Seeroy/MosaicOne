import { describe, expect, test } from "bun:test";
import { bubblePlace, nearestSpan, stepMark } from "./chart-pick.ts";

describe("picking a mark of a chart", () => {
  const dots = [0, 100, 200].map((left) => ({ left, right: left + 24 }));

  test("a vertical strip takes the closest mark, wherever the pointer stands", () => {
    expect(nearestSpan(dots, 55)).toBe(0);
    expect(nearestSpan(dots, 70)).toBe(1);
    expect(nearestSpan(dots, 900)).toBe(2);
    expect(nearestSpan([], 10)).toBeNull();
  });

  test("a wide part wins over the nearer centre of a narrow one", () => {
    const parts = [
      { left: 0, right: 300 },
      { left: 302, right: 320 },
    ];
    expect(nearestSpan(parts, 295)).toBe(0);
  });

  test("of overlapping marks the nearer centre wins", () => {
    const dense = [0, 10, 20].map((left) => ({ left, right: left + 24 }));
    expect(nearestSpan(dense, 23)).toBe(1);
  });

  test("arrows start at the latest mark and stop at the ends", () => {
    expect(stepMark("ArrowLeft", null, 4)).toBe(3);
    expect(stepMark("ArrowLeft", 0, 4)).toBe(0);
    expect(stepMark("ArrowRight", 3, 4)).toBe(3);
    expect(stepMark("Home", 3, 4)).toBe(0);
    expect(stepMark("Tab", 1, 4)).toBeNull();
  });
});

const anchor = (left: number, top: number) => ({
  left,
  top,
  bottom: top + 10,
  width: 10,
  height: 10,
});

describe("the place of the bubble", () => {
  const surface = { left: 20, top: 300, bottom: 460, width: 300, height: 160 };

  test("it stays inside the chart at its edges and goes above the mark", () => {
    const size = { width: 100, height: 30 };
    expect(bubblePlace(surface, anchor(22, 350), size, 390)).toEqual({ left: 0, top: 12 });
    expect(bubblePlace(surface, anchor(305, 350), size, 390).left).toBe(200);
  });

  test("under the top of the window it goes below, wider than the chart it stays on screen", () => {
    const high = { ...surface, top: 0 };
    expect(bubblePlace(high, anchor(100, 10), { width: 100, height: 30 }, 390).top).toBe(28);
    const narrow = { ...surface, left: 300, width: 80 };
    expect(bubblePlace(narrow, anchor(370, 350), { width: 200, height: 30 }, 390).left).toBe(-118);
  });
});
