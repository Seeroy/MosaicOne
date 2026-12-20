import { describe, expect, test } from "bun:test";
import {
  allows,
  refusedSections,
  SECTION_RULES,
  TOKEN_SECTIONS,
  type TokenGrant,
} from "./token-scope.ts";

const grant = (permissions: TokenGrant["permissions"], modules: string[] = []): TokenGrant => ({
  permissions,
  modules,
});

describe("token scope", () => {
  test("nothing is granted that was not named", () => {
    const only = grant({ modules: "read" });
    expect(allows(only, "modules", "read")).toBe(true);
    expect(allows(only, "modules", "write")).toBe(false);
    for (const section of TOKEN_SECTIONS) {
      if (section !== "modules") expect(allows(only, section, "read")).toBe(false);
    }
  });

  test("the agent is not a way around the scope: chats need everything it reaches", () => {
    expect(allows(grant({ chats: "write" }), "chats", "read")).toBe(false);
    const full = grant({
      chats: "write",
      modules: "write",
      memory: "write",
      artifacts: "write",
      calendar: "write",
      jobs: "write",
    });
    expect(allows(full, "chats", "write")).toBe(true);
    expect(allows({ ...full, modules: ["notes"] }, "chats", "read")).toBe(false);
    const reading = grant({ ...full.permissions, memory: "read" });
    expect(allows(reading, "chats", "write")).toBe(false);
    expect(allows(reading, "chats", "read")).toBe(true);
  });

  test("a token limited to modules keeps to what carries no other module's data", () => {
    const limited = grant({ modules: "write", memory: "read", usage: "read" }, ["notes"]);
    expect(refusedSections(limited)).toEqual(["memory"]);
  });

  test("every section declares a level and requirements that exist", () => {
    for (const section of TOKEN_SECTIONS) {
      const rule = SECTION_RULES[section];
      expect(rule.levels.length).toBeGreaterThan(0);
      for (const level of rule.levels) {
        for (const [other, needed] of rule.requires(level)) {
          expect(SECTION_RULES[other].levels).toContain(needed);
        }
      }
    }
  });
});
