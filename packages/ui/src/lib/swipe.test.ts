import { describe, expect, test } from "bun:test";
import { swipeSide } from "./swipe.ts";

describe("swipe of a row", () => {
  test("a long pull picks the side it uncovers, a short one nothing", () => {
    expect(swipeSide(120, 0)).toBe("start");
    expect(swipeSide(-120, 0)).toBe("end");
    expect(swipeSide(60, 100)).toBeNull();
  });

  test("a flick counts only when it goes the way of the pull", () => {
    expect(swipeSide(-40, -900)).toBe("end");
    expect(swipeSide(-40, 900)).toBeNull();
    expect(swipeSide(10, 2000)).toBeNull();
  });
});
