import { describe, expect, test } from "bun:test";
import { columnChecked, grant, limit, revoke, type Section, setColumn } from "./permissions.ts";

const section = (id: Section["id"], options: Partial<Omit<Section, "id">> = {}): Section => ({
  id,
  levels: ["read", "write"],
  dangerous: [],
  allModulesOnly: false,
  requires: [],
  ...options,
});

const SECTIONS: Section[] = [
  section("modules"),
  section("memory", { allModulesOnly: true }),
  section("chats", {
    allModulesOnly: true,
    requires: [
      { level: "read", needs: [{ section: "memory", level: "read" }] },
      { level: "write", needs: [{ section: "memory", level: "write" }] },
    ],
  }),
  section("journal", { levels: ["read"], allModulesOnly: true }),
];

describe("token permissions", () => {
  test("ticking a cell ticks what it needs, unticking drops what depended on it", () => {
    const full = grant(SECTIONS, {}, "chats", "write");
    expect(full).toEqual({ chats: "write", memory: "write" });
    expect(revoke(SECTIONS, full, "memory", "write", false)).toEqual({
      chats: "read",
      memory: "read",
    });
    expect(revoke(SECTIONS, full, "memory", "read", false)).toEqual({});
  });

  test("a limit to modules takes away the sections that mix every module's data", () => {
    expect(limit(SECTIONS, { modules: "write", chats: "read", memory: "read" })).toEqual({
      modules: "write",
    });
  });

  test("a column ticks only what exists and is available", () => {
    const written = setColumn(SECTIONS, {}, "write", true, false);
    expect(Object.keys(written)).not.toContain("journal");
    expect(columnChecked(SECTIONS, written, "write", false)).toBe(true);
    expect(setColumn(SECTIONS, {}, "read", true, true)).toEqual({ modules: "read" });
  });
});
