import { describe, expect, test } from "bun:test";
import type { ModuleCommand } from "@mosaic/api-client";
import { commandPrefix, matchCommands, typedCommand } from "./command-text.ts";

const command = (name: string, description: string): ModuleCommand => ({
  command: name,
  module: { slug: "acme", name: { ru: "Acme", en: "Acme" }, tile: { color: "core", icon: "star" } },
  description: { ru: description, en: description },
});

describe("what is typed as a command", () => {
  test("is a slash, a name and whatever follows", () => {
    expect(typedCommand("/focus")).toEqual({ command: "focus", args: "" });
    expect(typedCommand(" /focus 25 the report ")).toEqual({
      command: "focus",
      args: "25 the report",
    });
    expect(typedCommand("/acme_say one\ntwo")).toEqual({ command: "acme_say", args: "one\ntwo" });
  });

  test("is not a path, a plain message or a bare slash", () => {
    for (const text of ["/etc/hosts is broken", "see /focus", "/", "/Focus", "//"])
      expect(typedCommand(text)).toBeNull();
  });

  test("keeps the arguments within what the api takes", () => {
    expect(typedCommand(`/focus ${"a".repeat(3000)}`)?.args).toHaveLength(2000);
  });
});

describe("the list under a slash", () => {
  test("is open while the name is typed and closed once something follows", () => {
    expect(commandPrefix("/")).toBe("");
    expect(commandPrefix("/фок")).toBe("фок");
    expect(commandPrefix("/focus ")).toBeNull();
    expect(commandPrefix("/etc/hosts")).toBeNull();
    expect(commandPrefix("text /")).toBeNull();
  });

  test("puts names that start with the words before descriptions that mention them", () => {
    const all = [command("acme_note", "Focus on a note"), command("focus", "A session")];
    expect(matchCommands(all, "foc", "en").map((item) => item.command)).toEqual([
      "focus",
      "acme_note",
    ]);
    expect(matchCommands(all, "", "en")).toHaveLength(2);
    expect(matchCommands(all, "zzz", "en")).toEqual([]);
  });
});
