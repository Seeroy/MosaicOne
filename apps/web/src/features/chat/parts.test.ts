import { describe, expect, test } from "bun:test";
import { dividersOf, type Talk } from "./parts.ts";

const at = (hour: number): Date => new Date(Date.UTC(2026, 11, 4, hour));
const row = (id: string, partId: string | null, hour: number) => ({
  id,
  partId,
  createdAt: at(hour),
});
const talk = (currentPartId: string | null): Talk => ({
  currentPartId,
  parts: [
    { id: null, startedAt: at(0) },
    { id: "b", startedAt: at(12) },
  ],
});

describe("dividersOf", () => {
  test("a chat has no lines", () => {
    expect(dividersOf([row("1", null, 1)], null, false).above.size).toBe(0);
  });

  test("a new part is marked where it begins and offers to be joined while it is current", () => {
    const { above, end } = dividersOf([row("1", null, 1), row("2", "b", 12)], talk("b"), false);
    expect(above.get("2")).toEqual({ partId: "b", kind: "new", since: at(12), canRejoin: true });
    expect(end).toBeNull();
  });

  test("an older part that goes on is named as continued", () => {
    const rows = [row("1", null, 1), row("2", "b", 12), row("3", null, 14)];
    const { above } = dividersOf(rows, talk(null), false);
    expect(above.get("2")?.canRejoin).toBe(false);
    expect(above.get("3")).toEqual({
      partId: null,
      kind: "resumed",
      since: at(0),
      canRejoin: false,
    });
  });

  test("a part with nothing in it yet is a line under the last message", () => {
    expect(dividersOf([row("1", null, 1)], talk("b"), false).end?.kind).toBe("new");
    expect(dividersOf([row("1", null, 1)], talk("b"), true).end).toBeNull();
    expect(dividersOf([row("1", "b", 13)], talk(null), false).end?.kind).toBe("resumed");
  });
});
