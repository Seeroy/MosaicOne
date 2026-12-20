import { describe, expect, test } from "bun:test";
import { initialsOf } from "./person-avatar.tsx";

describe("initials", () => {
  test("takes two words and uppercases", () => {
    expect(initialsOf("alex acme corp")).toBe("AA");
    expect(initialsOf("Алекс")).toBe("А");
  });
  test("a missing name leaves a dot", () => {
    expect(initialsOf(null)).toBe("·");
    expect(initialsOf("  ")).toBe("·");
  });
});
