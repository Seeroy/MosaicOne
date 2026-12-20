import { describe, expect, test } from "bun:test";
import { defineProvider } from "./ai.ts";

describe("defineProvider", () => {
  test("accepts a provider with a fixed address", () => {
    expect(
      defineProvider({
        id: "acme",
        label: "Acme AI",
        baseUrl: "https://ai.acme.test/api",
        editableUrl: false,
      }).id,
    ).toBe("acme");
  });

  test("refuses a bad id", () => {
    expect(() =>
      defineProvider({ id: "Bad Id", label: "x", baseUrl: "https://x.test", editableUrl: false }),
    ).toThrow(/lowercase/);
  });

  test("refuses a provider nobody can give an address", () => {
    expect(() =>
      defineProvider({ id: "x", label: "x", baseUrl: null, editableUrl: false }),
    ).toThrow(/no address/);
  });
});
