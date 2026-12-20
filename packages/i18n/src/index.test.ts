import { describe, expect, test } from "bun:test";
import { DEFAULT_LOCALE, ErrorMessageSchema, format, isLocale } from "./index.ts";

describe("locales", () => {
  test("russian is the default", () => {
    expect(DEFAULT_LOCALE).toBe("ru");
  });

  test("isLocale accepts only supported locales", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("de")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("ErrorMessageSchema", () => {
  test("rejects a message without an action", () => {
    expect(ErrorMessageSchema.safeParse({ title: "a", explanation: "b" }).success).toBe(false);
  });
});

describe("format", () => {
  test("fills known placeholders and leaves unknown ones visible", () => {
    expect(format("a {x} b {y}", { x: 1 })).toBe("a 1 b {y}");
  });
});
