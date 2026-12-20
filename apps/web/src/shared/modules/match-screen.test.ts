import { describe, expect, test } from "bun:test";
import { matchScreen } from "./match-screen.ts";

const screens = [{ path: "/" }, { path: "/items/:itemId" }, { path: "/items/new" }];
const found = (...segments: string[]) => matchScreen(screens, segments);

describe("matchScreen", () => {
  test("the root of a module is the screen /", () => {
    expect(found()).toEqual({ screen: { path: "/" }, params: {} });
  });

  test("a param takes the segment, decoded", () => {
    expect(found("items", "a%20b")?.params).toEqual({ itemId: "a b" });
  });

  test("a literal segment wins over a param", () => {
    expect(found("items", "new")?.screen.path).toBe("/items/new");
  });

  test("a path no screen declares leads nowhere", () => {
    expect(found("items")).toBeNull();
    expect(found("items", "1", "edit")).toBeNull();
  });
});
