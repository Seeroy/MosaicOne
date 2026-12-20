import { describe, expect, test } from "bun:test";
import { ManifestSchema } from "@mosaic/sdk";
import { grantHolds, grantScope, requestedGrants, type StoredGrant } from "./owner-grants.ts";

const manifest = (permissions: object) =>
  ManifestSchema.parse({
    manifestVersion: 1,
    id: "acme.vault",
    slug: "vault",
    name: { ru: "Сейф", en: "Vault" },
    version: "1.0.0",
    description: { ru: "Сейф", en: "Vault" },
    author: { name: "Acme" },
    license: "MIT",
    tile: { color: "amber", icon: "star" },
    engines: { mosaic: "*" },
    backend: { entry: "backend/index.js" },
    permissions,
  });

const asked = { artifacts: true, aiProvider: true, network: ["api.acme.test"] };
const pkg = (permissions: object = asked, publisherKey: string | null = "aa") => ({
  trust: "isolated" as const,
  manifest: manifest(permissions),
  publisherKey,
});
const grant = (permission: string, hosts: string[] = []): StoredGrant => ({
  permission,
  hosts,
  publisherKey: "aa",
  grantedAt: new Date("2030-01-01T00:00:00Z"),
});

describe("what the owner is asked", () => {
  test("only an isolated package asks, and only for what it declares", () => {
    expect(requestedGrants("isolated", manifest(asked))).toEqual(["artifacts", "aiProvider"]);
    expect(requestedGrants("isolated", manifest({ notify: true }))).toEqual([]);
    expect(requestedGrants("trusted", manifest(asked))).toEqual([]);
    expect(requestedGrants("builtin", manifest(asked))).toEqual([]);
  });

  test("the yes to a provider names the hosts the key may reach", () => {
    expect(grantScope(manifest(asked), "aiProvider")).toEqual(["api.acme.test"]);
    expect(grantScope(manifest(asked), "artifacts")).toEqual([]);
  });
});

describe("a yes outlives an update only while it still covers the package", () => {
  const provider = grant("aiProvider", ["api.acme.test"]);

  test("the same publisher and no new host keep it", () => {
    expect(grantHolds(pkg(), provider)).toBe(true);
    expect(grantHolds(pkg({ ...asked, network: [] }), provider)).toBe(true);
    expect(grantHolds(pkg(), grant("artifacts"))).toBe(true);
  });

  test("another publisher, a new host or a dropped declaration ask again", () => {
    expect(grantHolds(pkg(asked, "bb"), provider)).toBe(false);
    expect(grantHolds(pkg(asked, null), grant("artifacts"))).toBe(false);
    const wider = { ...asked, network: ["api.acme.test", "other.acme.test"] };
    expect(grantHolds(pkg(wider), provider)).toBe(false);
    expect(grantHolds(pkg({ network: ["api.acme.test"] }), provider)).toBe(false);
    expect(grantHolds(pkg(), grant("secrets"))).toBe(false);
  });
});
