import { describe, expect, test } from "bun:test";
import { createKeyOf, type Pressed } from "./header-keys.ts";

const press = (code: string, timeStamp: number, extra: Partial<Pressed> = {}): Pressed => ({
  code,
  timeStamp,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  defaultPrevented: false,
  target: null,
  ...extra,
});

describe("the keys of the header", () => {
  test("a lone C creates, the C of G C does not", () => {
    const keys = createKeyOf();
    expect(keys(press("KeyC", 5_000), "/")).toBe("create");
    expect(keys(press("KeyG", 9_000), "/")).toBeNull();
    expect(keys(press("KeyC", 9_300), "/")).toBeNull();
    expect(keys(press("KeyC", 20_000), "/")).toBe("create");
  });

  test("[ folds the sidebar, a screen that spent the key keeps it", () => {
    const keys = createKeyOf();
    expect(keys(press("BracketLeft", 1_000), "/calendar")).toBe("sidebar");
    expect(keys(press("BracketLeft", 2_000, { defaultPrevented: true }), "/")).toBeNull();
    expect(keys(press("BracketLeft", 3_000, { metaKey: true }), "/")).toBeNull();
  });

  test("the calendar and modules keep their own C, and Cmd+J asks from anywhere", () => {
    const keys = createKeyOf();
    expect(keys(press("KeyC", 5_000), "/calendar")).toBeNull();
    expect(keys(press("KeyC", 6_000), "/m/notes")).toBeNull();
    expect(keys(press("KeyJ", 7_000, { metaKey: true }), "/calendar")).toBe("ask");
  });
});
