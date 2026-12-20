import { describe, expect, test } from "bun:test";
import { arrivalsOf } from "./arrivals.ts";

describe("what has just arrived", () => {
  const items = [
    { id: "a", read: false },
    { id: "b", read: true },
    { id: "c", read: false },
  ];

  test("nothing on the first look: the old ones are not news", () => {
    expect(arrivalsOf(null, items)).toEqual([]);
  });

  test("only unread ones not seen before", () => {
    expect(arrivalsOf(new Set(["a"]), items).map((item) => item.id)).toEqual(["c"]);
  });
});
