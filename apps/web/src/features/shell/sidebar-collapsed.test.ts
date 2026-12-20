import { describe, expect, test } from "bun:test";
import { collapsedCookie, readCollapsed } from "./sidebar-collapsed.ts";

describe("collapsed sidebar", () => {
  test("is read back from the cookie it writes, among others", () => {
    const [pair] = collapsedCookie(true).split(";");
    expect(readCollapsed(`theme=dark; ${pair}`)).toBe(true);
  });

  test("is open without a cookie and after it is opened again", () => {
    expect(readCollapsed("")).toBe(false);
    const [pair] = collapsedCookie(false).split(";");
    expect(readCollapsed(pair ?? "")).toBe(false);
  });
});
