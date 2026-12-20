import { describe, expect, test } from "bun:test";
import { previewOf } from "../src/agent/chat-preview.ts";

describe("the line of a chat in the list", () => {
  test("keeps the words of a link and drops the markup", () => {
    expect(previewOf("## Итог\n**Готово**: [отчёт](https://acme.test/r)")).toBe(
      "Итог Готово: отчёт",
    );
  });

  test("an empty chat has none, a long answer is cut", () => {
    expect(previewOf(undefined)).toBeNull();
    expect(previewOf("  ")).toBeNull();
    expect(previewOf("слово ".repeat(60))?.length).toBeLessThanOrEqual(120);
  });
});
