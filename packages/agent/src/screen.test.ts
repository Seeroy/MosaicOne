import { describe, expect, test } from "bun:test";
import { screenNote } from "./screen.ts";

describe("screenNote", () => {
  test("names the screen and the item of a module that was open", () => {
    expect(screenNote([{ type: "screen", path: "/m/tasks/42" }])).toBe(
      "[written beside the screen /m/tasks/42 of the hub; the item 42 of the module tasks was open]",
    );
    expect(screenNote([{ type: "voice" }, { type: "screen", path: "/calendar" }])).toBe(
      "[written beside the screen /calendar of the hub]",
    );
  });

  test("is empty without such a part", () => {
    expect(screenNote([{ type: "voice" }])).toBe("");
    expect(screenNote(null)).toBe("");
  });
});
