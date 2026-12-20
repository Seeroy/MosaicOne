import { describe, expect, test } from "bun:test";
import { ManifestSchema } from "@mosaic/sdk";
import { describePermissions, reviewPermissions } from "./permissions.ts";

const wholeWith = (permissions: object) =>
  ManifestSchema.parse({
    manifestVersion: 1,
    id: "acme.demo",
    slug: "demo",
    name: { ru: "Демо", en: "Demo" },
    version: "1.0.0",
    description: { ru: "Демо", en: "Demo" },
    author: { name: "Acme" },
    license: "MIT",
    tile: { color: "amber", icon: "star" },
    engines: { mosaic: "*" },
    permissions,
    backend: { entry: "backend/index.js" },
  });

const manifestWith = (permissions: object) => wholeWith(permissions).permissions;

describe("describePermissions", () => {
  test("a package that asks for nothing lists nothing", () => {
    expect(describePermissions(manifestWith({}))).toEqual([]);
  });

  test("network, oauth, telegram inbox and provider access are marked as elevated risk", () => {
    const grants = describePermissions(
      manifestWith({
        network: ["api.acme.test"],
        oauth: ["google"],
        telegram: { inbox: true },
        aiProvider: true,
        notify: true,
      }),
    );
    const elevated = Object.fromEntries(grants.map((grant) => [grant.id, grant.elevated]));
    expect(elevated).toEqual({
      network: true,
      oauth: true,
      aiProvider: true,
      notify: false,
      telegramInbox: true,
    });
    expect(grants.find((grant) => grant.id === "network")?.items).toEqual(["api.acme.test"]);
  });

  test("an AI budget is risky only when it is large", () => {
    const small = describePermissions(
      manifestWith({ ai: { roles: ["fast"], dailyTokens: 10_000 } }),
    );
    const large = describePermissions(
      manifestWith({ ai: { roles: ["chat"], dailyTokens: 500_000 } }),
    );
    expect(small[0]?.elevated).toBe(false);
    expect(large[0]?.elevated).toBe(true);
  });

  test("shared memory is risky to write, not to read", () => {
    expect(describePermissions(manifestWith({ memory: { shared: "read" } }))[0]?.elevated).toBe(
      false,
    );
    expect(describePermissions(manifestWith({ memory: { shared: "write" } }))[0]?.elevated).toBe(
      true,
    );
  });
});

const added = (next: object, installed: object): string[] =>
  reviewPermissions(wholeWith(next), wholeWith(installed))
    .permissions.filter((grant) => grant.added)
    .map((grant) => grant.id);

describe("reviewPermissions", () => {
  test("asking for less is not an addition", () => {
    const installed = {
      network: ["a.acme.test", "b.acme.test"],
      ai: { roles: ["fast"], dailyTokens: 50_000 },
      memory: { shared: "write" },
    };
    const next = {
      network: ["a.acme.test"],
      ai: { roles: ["fast"], dailyTokens: 10_000 },
      memory: { shared: "read" },
    };
    expect(added(next, installed)).toEqual([]);
  });

  test("a new right, host, bigger budget or wider memory is", () => {
    const installed = {
      network: ["a.acme.test"],
      ai: { roles: ["fast"], dailyTokens: 10_000 },
      memory: { shared: "read" },
    };
    const next = {
      network: ["a.acme.test", "b.acme.test"],
      ai: { roles: ["fast"], dailyTokens: 20_000 },
      memory: { shared: "write" },
      notify: true,
    };
    expect(added(next, installed)).toEqual(["network", "ai", "notify", "memory"]);
  });
});
