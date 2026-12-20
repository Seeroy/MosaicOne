import { describe, expect, test } from "bun:test";
import { keyboardOpen, takesText } from "./keyboard.ts";

describe("on-screen keyboard", () => {
  test("is open when a field is focused and much of the height is gone", () => {
    expect(keyboardOpen(true, 460, 780)).toBe(true);
    expect(keyboardOpen(false, 460, 780)).toBe(false);
  });

  test("is not mistaken for a browser toolbar", () => {
    expect(keyboardOpen(true, 700, 780)).toBe(false);
  });

  test("only text fields call for it", () => {
    expect(takesText({ tagName: "TEXTAREA" })).toBe(true);
    expect(takesText({ tagName: "INPUT", type: "search" })).toBe(true);
    expect(takesText({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(takesText({ tagName: "INPUT", type: "checkbox" })).toBe(false);
    expect(takesText({ tagName: "BUTTON", type: "button" })).toBe(false);
  });
});
