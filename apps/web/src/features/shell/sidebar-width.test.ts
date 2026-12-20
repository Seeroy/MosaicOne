import { describe, expect, test } from "bun:test";
import {
  parseSidebarWidth,
  SIDEBAR_WIDTH_SCRIPT,
  sidebarMax,
  sidebarWidthForKey,
} from "./sidebar-width.ts";

const painted = (stored: string | null): string | undefined => {
  let width: string | undefined;
  const storage = { getItem: () => stored };
  const page = {
    documentElement: { style: { setProperty: (_: string, value: string) => (width = value) } },
  };
  new Function("localStorage", "document", SIDEBAR_WIDTH_SCRIPT)(storage, page);
  return width;
};

const press = (key: string, leap = false): number | null => sidebarWidthForKey(key, leap, 248, 360);

describe("the width of the sidebar", () => {
  test("falls back to the default and stays within its bounds", () => {
    expect([null, "", "wide", "100", "300", "900"].map(parseSidebarWidth)).toEqual([
      248, 248, 248, 220, 300, 360,
    ]);
  });

  test("leaves more to the screen in a narrow window", () => {
    expect([1024, 1200, 1920].map(sidebarMax)).toEqual([286, 336, 360]);
  });

  test("moves by the keys of a separator", () => {
    expect([press("ArrowLeft"), press("ArrowRight", true)]).toEqual([240, 280]);
    expect([press("Home"), press("End"), press("Enter")]).toEqual([220, 360, 248]);
    expect(press("a")).toBeNull();
    expect(sidebarWidthForKey("ArrowRight", true, 280, 286)).toBe(286);
  });

  test("is painted before the app starts only when the stored one is sound", () => {
    expect(painted("300")).toBe("300px");
    expect([painted(null), painted(""), painted("5000")]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});
