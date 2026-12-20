import { describe, expect, test } from "bun:test";
import { appPathOf, isMiniAppRoot, tabOf } from "./paths.ts";

describe("Mini App links", () => {
  test("only a path inside the app is followed", () => {
    expect(String(appPathOf("/m/tasks/today?d=1"))).toBe("/m/tasks/today?d=1");
    for (const bad of [
      "https://evil.test",
      "//evil.test",
      "/\\evil.test",
      "/\t/evil.test",
      "m/tasks",
      "/tma",
      5,
    ])
      expect(appPathOf(bad)).toBeNull();
  });

  test("a chat keeps the tab it was opened from", () => {
    expect(tabOf("/chat")).toBe("/tma");
    expect(tabOf("/c/0199")).toBe("/chats");
    expect(tabOf("/projects/0199")).toBe("/chats");
    expect(tabOf("/calendar")).toBe("/calendar");
    expect(tabOf("/settings/ai")).toBeNull();
  });

  test("the tabs are roots, deeper screens are not", () => {
    expect(isMiniAppRoot("/calendar")).toBe(true);
    expect(isMiniAppRoot("/settings/ai")).toBe(false);
  });
});
