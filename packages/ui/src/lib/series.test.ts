import { describe, expect, test } from "bun:test";
import { SERIES, seriesTone } from "./series.ts";

describe("series tones", () => {
  test("a key keeps its tone and keys spread over the whole palette", () => {
    expect(seriesTone("music")).toBe(seriesTone("music"));
    const used = new Set(Array.from({ length: 60 }, (_, at) => seriesTone(`category-${at}`)));
    expect(used.size).toBe(SERIES.length);
  });
});
