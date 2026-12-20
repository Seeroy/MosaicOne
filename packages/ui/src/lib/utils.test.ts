import { describe, expect, test } from "bun:test";
import { cn } from "./utils.ts";

describe("cn", () => {
  test("the later tailwind class wins", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  test("a size given by a variable replaces the size and keeps the colour", () => {
    expect(cn("text-[15px] text-meta", "text-(length:--chat-text)")).toBe(
      "text-meta text-(length:--chat-text)",
    );
  });

  test("falsy values are dropped", () => {
    expect(cn("a", false, undefined, "b")).toBe("a b");
  });
});
