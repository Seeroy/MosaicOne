import { describe, expect, test } from "bun:test";
import { ageOf, groupChats } from "./chat-groups.ts";

describe("the group of a chat in the list", () => {
  const now = new Date(2026, 11, 3, 0, 30);

  test("follows calendar days, not hours", () => {
    expect(ageOf(new Date(2026, 11, 3, 0, 5), now)).toBe("today");
    expect(ageOf(new Date(2026, 11, 2, 23, 50), now)).toBe("yesterday");
    expect(ageOf(new Date(2026, 10, 28, 12), now)).toBe("week");
    expect(ageOf(new Date(2026, 10, 26, 12), now)).toBe("earlier");
  });
});

const chat = (id: string, pinned: boolean, day: number, kind: "main" | "chat" = "chat") => ({
  id,
  kind,
  pinned,
  updatedAt: new Date(2026, 11, day, 10),
});

describe("the list of chats", () => {
  const now = new Date(2026, 11, 3, 12);

  test("keeps the main conversation and the pinned chats on top, whatever their age", () => {
    const groups = groupChats(
      [chat("old", true, 1), chat("new", false, 3), chat("main", false, 2, "main")],
      now,
    );
    expect(groups.map((group) => [group.key, group.items.map((item) => item.id)])).toEqual([
      ["pinned", ["main", "old"]],
      ["today", ["new"]],
    ]);
  });
});
