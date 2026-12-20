import { describe, expect, test } from "bun:test";
import { FITTED, keepInside, MAX_SCALE, MAX_ZOOM, MIN_ZOOM, stepZoom, zoomAt } from "./zoom.ts";

describe("the zoom of the viewers", () => {
  test("the buttons walk the steps and stop at the ends", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(0.75);
    expect(stepZoom(MAX_ZOOM, 1)).toBe(MAX_ZOOM);
    expect(stepZoom(MIN_ZOOM, -1)).toBe(MIN_ZOOM);
  });

  test("zooming keeps the spot under the pointer in place", () => {
    const view = zoomAt(FITTED, 2, { x: 100, y: -50 });
    // the point of the picture that was at (100, -50) is still there
    expect(view.x + 100 * view.scale).toBe(100);
    expect(view.y - 50 * view.scale).toBe(-50);
  });

  test("the scale stays between fitted and the maximum, fitted is centred", () => {
    expect(zoomAt(FITTED, 100, { x: 0, y: 0 }).scale).toBe(MAX_SCALE);
    expect(zoomAt({ scale: 2, x: 40, y: 40 }, 0.1, { x: 10, y: 10 })).toEqual(FITTED);
  });

  test("a picture cannot be dragged out of the window", () => {
    const picture = { width: 400, height: 100 };
    const window = { width: 400, height: 300 };
    expect(keepInside({ scale: 2, x: 999, y: 999 }, picture, window)).toEqual({
      scale: 2,
      x: 200,
      y: 0,
    });
  });
});
