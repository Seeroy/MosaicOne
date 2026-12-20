import { describe, expect, test } from "bun:test";
import { edgeSpeed } from "./auto-scroll";

describe("the speed of scrolling by itself", () => {
  test("is nothing in the middle and grows towards an edge", () => {
    expect(edgeSpeed(400, 0, 800)).toBe(0);
    expect(edgeSpeed(752, 0, 800)).toBe(450);
    expect(edgeSpeed(48, 0, 800)).toBe(-450);
  });

  test("does not grow past the edge, and a low area keeps a still middle", () => {
    expect(edgeSpeed(2000, 0, 800)).toBe(900);
    expect(edgeSpeed(-50, 0, 800)).toBe(-900);
    expect(edgeSpeed(100, 0, 200)).toBe(0);
    expect(edgeSpeed(10, 50, 50)).toBe(0);
  });
});
