import { describe, expect, test } from "bun:test";
import { memoryMessage } from "./memory.ts";

describe("what /memory says", () => {
  test("files and the latest changes, with who made them", () => {
    const text = memoryMessage(
      {
        timeZone: "Europe/Moscow",
        files: [{ path: "about-me.md", size: 120, alwaysInContext: true }],
        changes: [
          {
            path: "about-me.md",
            author: "agent",
            removed: false,
            createdAt: new Date("2026-12-05T09:30:00Z"),
          },
          {
            path: "trip.md",
            author: "owner",
            removed: true,
            createdAt: new Date("2026-12-04T09:30:00Z"),
          },
        ],
      },
      "en",
    );
    expect(text).toContain("about-me.md");
    expect(text).toContain("120 characters");
    expect(text).toContain("12:30");
    expect(text).toContain("deleted");
  });

  test("an empty memory says so", () => {
    expect(memoryMessage({ timeZone: "UTC", files: [], changes: [] }, "en")).toContain(
      "The memory is empty",
    );
  });
});
