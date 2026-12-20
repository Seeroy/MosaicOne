import { describe, expect, test } from "bun:test";
import { sameClock } from "./offered-zone.ts";

const now = new Date("2026-12-05T12:00:00Z");

describe("sameClock", () => {
  test("aliases and zones that agree all year are not a reason to ask", () => {
    expect(sameClock("Asia/Calcutta", "Asia/Kolkata", now)).toBe(true);
    expect(sameClock("Europe/Minsk", "Europe/Moscow", now)).toBe(true);
  });

  test("another offset is, also when it differs for a part of the year only", () => {
    expect(sameClock("Asia/Tokyo", "Europe/Moscow", now)).toBe(false);
    expect(sameClock("Europe/London", "Atlantic/Reykjavik", now)).toBe(false);
  });

  test("an unknown zone offers nothing", () => {
    expect(sameClock("Mars/Olympus", "Europe/Moscow", now)).toBe(true);
  });
});
