import { describe, expect, test } from "bun:test";
import { nextShown } from "./use-last-opened.ts";

describe("nextShown", () => {
  test("an object built again with the same fields is the same opening", () => {
    const first = nextShown(null, { kind: "entry", id: "a" });
    expect(nextShown(first, { kind: "entry", id: "a" })).toBe(first);
  });

  test("another thing is a new opening", () => {
    const first = nextShown<{ kind: string; id?: string }>(null, { kind: "entry", id: "a" });
    expect(nextShown(first, { kind: "entry", id: "b" })?.opening).toBe(2);
    expect(nextShown(first, { kind: "new" })?.opening).toBe(2);
  });

  test("the last value stays while the window closes, opening it again is fresh", () => {
    const first = nextShown(null, "new");
    const closed = nextShown(first, null);
    expect(closed).toMatchObject({ value: "new", opening: 1 });
    expect(nextShown(closed, null)).toBe(closed);
    expect(nextShown(closed, "new")?.opening).toBe(2);
  });

  test("a window never opened shows nothing", () => {
    expect(nextShown(null, null)).toBeNull();
  });
});
