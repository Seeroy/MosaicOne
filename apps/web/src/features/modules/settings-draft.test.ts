import { describe, expect, test } from "bun:test";
import type { ModuleSettingsForm } from "@mosaic/api-client";
import { changesOf, invalidKeys } from "./settings-draft.ts";

const field = (key: string, type: ModuleSettingsForm["fields"][number]["type"]) => ({
  key,
  type,
  label: { ru: key, en: key },
  scope: "user" as const,
  options: [],
  value: null,
  set: false,
});

describe("module settings draft", () => {
  test("sends numbers as numbers, forgets emptied fields and keeps an untouched secret", () => {
    const fields = [field("limit", "number"), field("name", "string"), field("token", "secret")];
    expect(changesOf(fields, { limit: "12", name: "", token: "" })).toEqual({
      limit: 12,
      name: null,
    });
    expect(changesOf(fields, { token: null })).toEqual({ token: null });
  });

  test("reads the refused fields from the paths of the problem", () => {
    expect(invalidKeys({ errors: [{ path: "values.limit", message: "x" }] })).toEqual(["limit"]);
    expect(invalidKeys(new Error("offline"))).toEqual([]);
  });
});
