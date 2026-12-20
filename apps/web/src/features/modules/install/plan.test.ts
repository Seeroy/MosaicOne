import { describe, expect, test } from "bun:test";
import { type Planned, planInstall } from "./plan.ts";
import { changeOf, includedAfterReading } from "./versions.ts";

type Need = [moduleId: string, range: string, more?: { optional?: boolean; installed?: string }];

function file(key: string, version: string, needs: Need[] = [], included = true): Planned {
  return {
    key,
    moduleId: `acme.${key.split("@")[0]}`,
    version,
    included,
    coreFits: true,
    requires: needs.map(([name, range, more = {}]) => ({
      moduleId: `acme.${name}`,
      range,
      optional: more.optional ?? false,
      installedVersion: more.installed ?? null,
      satisfied: more.installed !== undefined && Bun.semver.satisfies(more.installed, range),
    })),
  };
}

describe("planInstall", () => {
  test("puts what a package needs before it, whatever the order of the files", () => {
    const plan = planInstall([
      file("bridge", "0.1.0", [
        ["study", ">=0.1.0"],
        ["school", ">=0.2.0"],
      ]),
      file("study", "0.1.0"),
      file("school", "0.2.0"),
    ]);
    expect(plan.order).toEqual(["study", "school", "bridge"]);
    expect(plan.needs.get("bridge")).toEqual(["study", "school"]);
    expect(plan.blocked.size).toBe(0);
  });

  test("an optional need only orders, and a loop of them holds nothing back", () => {
    const ordered = planInstall([
      file("gym", "0.1.0", [["sport", ">=0.2.0", { optional: true }]]),
      file("sport", "0.2.0"),
    ]);
    expect(ordered.order).toEqual(["sport", "gym"]);
    expect(ordered.needs.get("gym")).toEqual([]);
    const looped = planInstall([
      file("a", "1.0.0", [["b", "*", { optional: true }]]),
      file("b", "1.0.0", [["a", "*", { optional: true }]]),
    ]);
    expect(looped.order).toHaveLength(2);
  });

  test("an installed version that fits does not make the new one a condition", () => {
    const plan = planInstall([
      file("app", "1.0.0", [["lib", ">=1.0.0", { installed: "1.0.0" }]]),
      file("lib", "1.1.0"),
    ]);
    expect(plan.order).toEqual(["lib", "app"]);
    expect(plan.needs.get("app")).toEqual([]);
  });

  test("says why a need is not met", () => {
    const plan = planInstall([
      file("a", "1.0.0", [["gone", ">=1.0.0"]]),
      file("b", "1.0.0", [["old", ">=2.0.0", { installed: "1.0.0" }]]),
      file("c", "1.0.0", [["spare", ">=1.0.0"]]),
      file("spare", "1.0.0", [], false),
      file("d", "1.0.0", [["a", ">=1.0.0"]]),
    ]);
    expect(plan.order).toEqual([]);
    expect(plan.blocked.get("a")).toMatchObject({ kind: "missing", reason: "absent" });
    expect(plan.blocked.get("b")).toMatchObject({ reason: "version", found: "1.0.0" });
    expect(plan.blocked.get("c")).toMatchObject({ reason: "excluded" });
    expect(plan.blocked.get("d")).toEqual({ kind: "dependency", moduleId: "acme.a" });
  });

  test("a batch version outside the range blocks, though the installed one would fit", () => {
    const plan = planInstall([
      file("app", "1.0.0", [["lib", "^1.0.0", { installed: "1.0.0" }]]),
      file("lib", "2.0.0"),
    ]);
    expect(plan.order).toEqual(["lib"]);
    expect(plan.blocked.get("app")).toMatchObject({ reason: "version", found: "2.0.0" });
  });

  test("names a circle and blocks what hangs on it, the rest goes in", () => {
    const plan = planInstall([
      file("tail", "1.0.0", [["a", "*"]]),
      file("a", "1.0.0", [["b", "*"]]),
      file("b", "1.0.0", [["a", "*"]]),
      file("free", "1.0.0"),
    ]);
    expect(plan.order).toEqual(["free"]);
    expect(plan.blocked.get("a")).toEqual({ kind: "cycle", modules: ["acme.a", "acme.b"] });
    expect(plan.blocked.get("b")).toMatchObject({ kind: "cycle" });
    expect(plan.blocked.get("tail")).toEqual({ kind: "dependency", moduleId: "acme.a" });
  });

  test("a package for another hub takes only its dependents with it", () => {
    const foreign = { ...file("lib", "1.0.0"), coreFits: false };
    const plan = planInstall([foreign, file("app", "1.0.0", [["lib", "*"]]), file("x", "1.0.0")]);
    expect(plan.order).toEqual(["x"]);
    expect(plan.blocked.get("lib")).toEqual({ kind: "engine" });
    expect(plan.blocked.get("app")).toMatchObject({ kind: "dependency" });
  });
});

const read = (key: string, moduleId: string, version: string, sha256 = key) => ({
  key,
  review: { moduleId, version, sha256 },
});

describe("versions", () => {
  test("one file of a module is ticked, the newest, and a copy is told apart", () => {
    const { included, duplicates } = includedAfterReading(
      [
        read("old", "acme.a", "1.9.0"),
        read("new", "acme.a", "1.10.0"),
        read("copy", "acme.a", "1.10.0", "new"),
        read("b", "acme.b", "1.0.0"),
      ],
      new Map(),
      new Set(),
    );
    expect([...included]).toEqual(["new", "b"]);
    expect([...duplicates]).toEqual(["copy"]);
  });

  test("reading again keeps the ticks and offers nothing for a module already installed", () => {
    const { included } = includedAfterReading(
      [read("old", "acme.a", "1.0.0"), read("b", "acme.b", "1.0.0"), read("c", "acme.c", "1.0.0")],
      new Map([["b", false]]),
      new Set(["acme.a"]),
    );
    expect([...included]).toEqual(["c"]);
  });

  test("tells an update from a reinstall and a downgrade", () => {
    expect(changeOf({ version: "1.0.0", installedVersion: null })).toBe("new");
    expect(changeOf({ version: "1.1.0", installedVersion: "1.0.0" })).toBe("update");
    expect(changeOf({ version: "1.0.0", installedVersion: "1.0.0" })).toBe("same");
    expect(changeOf({ version: "0.9.0", installedVersion: "1.0.0" })).toBe("older");
  });
});
