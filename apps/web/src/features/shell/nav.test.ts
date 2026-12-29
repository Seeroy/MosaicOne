import { describe, expect, test } from "bun:test";
import { CALENDAR, CHAT, HOME, isEntryActive, SETTINGS, SYSTEM, TODAY } from "./nav.ts";

describe("which entry of the navigation is current", () => {
  test("the chat section covers the main conversation, a chat and the list", () => {
    for (const path of ["/chat", "/chats", "/c/abc"]) {
      expect(isEntryActive(CHAT, path, null)).toBe(true);
    }
    expect(isEntryActive(HOME, "/chat", null)).toBe(false);
    expect(isEntryActive(CHAT, "/projects/abc", null)).toBe(false);
  });

  test("the day view is today, any other view is the calendar", () => {
    expect(isEntryActive(TODAY, "/calendar", "day")).toBe(true);
    expect(isEntryActive(CALENDAR, "/calendar", "day")).toBe(false);
    expect(isEntryActive(CALENDAR, "/calendar", "week")).toBe(true);
    expect(isEntryActive(CALENDAR, "/calendar", null)).toBe(true);
  });

  test("every screen of the settings lights only the settings, also one with a shortcut", () => {
    for (const path of ["/settings/ai", ...SYSTEM.map((entry) => entry.href)]) {
      expect(isEntryActive(SETTINGS, path, null)).toBe(true);
      expect(SYSTEM.some((entry) => isEntryActive(entry, path, null))).toBe(false);
    }
  });
});
