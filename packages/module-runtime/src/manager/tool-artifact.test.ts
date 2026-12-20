import { describe, expect, test } from "bun:test";
import type { ModuleArtifact } from "@mosaic/sdk";
import type { ArtifactsSink } from "../ctx/options.ts";
import { ownArtifactOnly } from "./tool-artifact.ts";

const OWN: ModuleArtifact = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Report",
  kind: "pdf",
  version: 1,
};

const library: ArtifactsSink = {
  get: async (slug, _, id) => (slug === "ping" && id === OWN.id ? { ...OWN, text: null } : null),
  create: () => Promise.reject(new Error("not used")),
  update: () => Promise.reject(new Error("not used")),
  list: async () => [],
};

const shown = (output: unknown, slug = "ping"): Promise<unknown> =>
  ownArtifactOnly(output, slug, "user", library);

describe("a file in the answer of a tool", () => {
  test("is described the way the library knows it", async () => {
    const claimed = { rows: 2, artifact: { id: OWN.id, title: "Another name", kind: "html" } };
    expect(await shown(claimed)).toEqual({ rows: 2, artifact: OWN });
  });

  test("is dropped when it is not a file of the module", async () => {
    expect(await shown({ rows: 2, artifact: OWN }, "other")).toEqual({ rows: 2 });
    expect(await shown({ rows: 2, artifact: "no pointer" })).toEqual({ rows: 2 });
    expect(await ownArtifactOnly({ artifact: OWN }, "ping", "user", undefined)).toEqual({});
  });

  test("leaves every other answer alone", async () => {
    const answer = { rows: 2 };
    expect(await shown(answer)).toBe(answer);
    expect(await shown("text")).toBe("text");
  });
});
