import { describe, expect, test } from "bun:test";
import type { ModulePackage } from "@mosaic/api-client";
import type { Outcome } from "./model.ts";
import { type RunDeps, runBatch, type Step } from "./run.ts";

const step = (key: string, needs: string[] = [], promote: Step["promote"] = null): Step => ({
  key,
  moduleId: `acme.${key}`,
  needs,
  body: { archiveBase64: key, confirmUnsigned: false, confirmPermissions: false },
  promote,
  grant: false,
});

const installed = (slug: string): ModulePackage => ({
  id: "00000000-0000-0000-0000-000000000000",
  moduleId: `acme.${slug}`,
  slug,
  name: { ru: slug, en: slug },
  description: { ru: slug, en: slug },
  version: "1.0.0",
  author: "Acme",
  license: "MIT",
  tile: { color: "amber", icon: "cube" },
  trust: "isolated",
  status: "active",
  lastError: null,
  signature: "unsigned",
  publisherKey: null,
  official: false,
  permissions: [],
  grants: [],
  configurable: false,
  dependencies: {},
  installedAt: new Date(0),
  updatedAt: new Date(0),
});

function harness(more: Partial<RunDeps> = {}) {
  const outcomes = new Map<string, Outcome>();
  const calls: string[] = [];
  const deps: RunDeps = {
    install: async ({ archiveBase64 }) => {
      calls.push(`install ${archiveBase64}`);
      return installed(archiveBase64);
    },
    trust: async (slug) => {
      calls.push(`trust ${slug}`);
      return { ...installed(slug), confirmation: "done" };
    },
    grant: async (slug, grant) => {
      calls.push(`grant ${slug} ${grant}`);
    },
    unlock: async () => false,
    stopped: () => false,
    report: (key, outcome) => outcomes.set(key, outcome),
    ...more,
  };
  return { outcomes, calls, deps };
}

const refusal = (code: string): never => {
  throw { code };
};

describe("runBatch", () => {
  test("a failure takes its dependents with it and nothing else", async () => {
    const { outcomes, deps } = harness({
      install: async ({ archiveBase64 }) =>
        archiveBase64 === "lib" ? refusal("MODULE_INSTALL_FAILED") : installed(archiveBase64),
    });
    await runBatch([step("lib"), step("app", ["lib"]), step("top", ["app"]), step("x")], deps);
    expect(outcomes.get("lib")).toMatchObject({ kind: "failed" });
    expect(outcomes.get("app")).toEqual({ kind: "skipped", because: "acme.lib" });
    expect(outcomes.get("top")).toEqual({ kind: "skipped", because: "acme.app" });
    expect(outcomes.get("x")).toMatchObject({ kind: "installed" });
  });

  test("asks for the code once refused for it and repeats the same request", async () => {
    let open = false;
    let asked = 0;
    const { outcomes, deps } = harness({
      install: async ({ archiveBase64 }) =>
        open ? installed(archiveBase64) : refusal("STEP_UP_REQUIRED"),
      unlock: async () => {
        asked += 1;
        open = true;
        return true;
      },
    });
    await runBatch([step("a"), step("b")], deps);
    expect(asked).toBe(1);
    expect(outcomes.get("b")).toMatchObject({ kind: "installed" });
  });

  test("giving up on the code sends nothing more", async () => {
    let sent = 0;
    const { outcomes, deps } = harness({
      install: async () => {
        sent += 1;
        return refusal("STEP_UP_REQUIRED");
      },
    });
    await runBatch([step("a"), step("b")], deps);
    expect(sent).toBe(1);
    expect(outcomes.get("b")).toEqual({ kind: "stopped" });
  });

  test("promotes after the install, and a refused promotion leaves the module installed", async () => {
    const { outcomes, calls, deps } = harness();
    await runBatch([step("a", [], { confirmUnsigned: true })], deps);
    expect(calls).toEqual(["install a", "trust a"]);
    expect(outcomes.get("a")).toMatchObject({ promotion: { kind: "trusted" } });

    const refused = harness({ trust: async () => refusal("MODULE_TRUST_UNSENT") });
    await runBatch([step("a", [], { confirmUnsigned: false }), step("b", ["a"])], refused.deps);
    expect(refused.outcomes.get("a")).toMatchObject({
      kind: "installed",
      promotion: { kind: "failed", problem: { code: "MODULE_TRUST_UNSENT" } },
    });
    expect(refused.outcomes.get("b")).toMatchObject({ kind: "installed" });
  });

  test("a stop lets nothing else start", async () => {
    let stop = false;
    const { outcomes, deps } = harness({
      install: async ({ archiveBase64 }) => {
        stop = true;
        return installed(archiveBase64);
      },
      stopped: () => stop,
    });
    await runBatch([step("a"), step("b")], deps);
    expect(outcomes.get("a")).toMatchObject({ kind: "installed" });
    expect(outcomes.get("b")).toEqual({ kind: "stopped" });
  });
});

const asking = (slug: string): ModulePackage => ({
  ...installed(slug),
  grants: [
    { id: "artifacts", hosts: [], grantedAt: null },
    { id: "attachments", hosts: [], grantedAt: new Date(0) },
  ],
});

describe("agreed to all", () => {
  test("only what the installed package still lacks is given", async () => {
    const { calls, outcomes, deps } = harness({
      install: async ({ archiveBase64 }) => asking(archiveBase64),
    });
    await runBatch([{ ...step("a"), grant: true }, step("b")], deps);
    expect(calls).toEqual(["grant a artifacts"]);
    expect(outcomes.get("a")).toMatchObject({ grants: { kind: "given" } });
    expect(outcomes.get("b")).toMatchObject({ grants: { kind: "none" } });
  });

  test("a refused access leaves the package installed", async () => {
    const { outcomes, deps } = harness({
      install: async ({ archiveBase64 }) => asking(archiveBase64),
      grant: async () => refusal("MODULE_GRANT_NOT_APPLICABLE"),
    });
    await runBatch([{ ...step("a"), grant: true }], deps);
    expect(outcomes.get("a")).toMatchObject({ kind: "installed", grants: { kind: "failed" } });
  });
});
