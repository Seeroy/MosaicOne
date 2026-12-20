import { describe, expect, test } from "bun:test";
import { addressOf, tabOf } from "./tabs.ts";

describe("the tab of a screen of tasks", () => {
  test("a path of the manifest names its tab, with or without an open task", () => {
    expect(tabOf("/")).toBe("today");
    expect(tabOf("/:id")).toBe("today");
    expect(tabOf("/board")).toBe("board");
    expect(tabOf("/board/:id")).toBe("board");
    expect(tabOf("/all/:id")).toBe("open");
    expect(tabOf("/done")).toBe("done");
    expect(tabOf("/shared")).toBe("shared");
    expect(tabOf("/shared/:id")).toBe("shared");
  });

  test("the address of a tab leads back to it", () => {
    expect(addressOf("today")).toBe("/m/tasks");
    expect(addressOf("open")).toBe("/m/tasks/all");
  });
});
