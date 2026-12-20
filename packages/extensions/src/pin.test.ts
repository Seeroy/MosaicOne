import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { filesDigest, folderDigest, planDigest } from "./pin.ts";
import { runScript, scriptCommand } from "./run-script.ts";
import type { ServerPlan } from "./server-plan.ts";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe("what a card showed", () => {
  let folder = "";

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "mosaic-pin-test-"));
    await mkdir(join(folder, "scripts"));
    await writeFile(join(folder, "SKILL.md"), "body");
    await writeFile(join(folder, "scripts/hello.sh"), "echo hello");
  });

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  test("a folder reads the same as the files it was written from, in any order", async () => {
    const files = new Map([
      ["scripts/hello.sh", bytes("echo hello")],
      ["SKILL.md", bytes("body")],
    ]);
    expect(await folderDigest(folder)).toBe(filesDigest(files));
    expect(filesDigest(new Map([["a", bytes("bc")]]))).not.toBe(
      filesDigest(new Map([["ab", bytes("c")]])),
    );
  });

  test("a script runs with the fingerprint it was shown with and not after a change", async () => {
    const command = scriptCommand("scripts/hello.sh", []);
    if (!command) throw new Error("no interpreter");
    const pin = await folderDigest(folder);
    const run = () => runScript({ folder, command, secrets: {}, pin });
    expect((await run()).output).toContain("hello");
    await writeFile(join(folder, "scripts/hello.sh"), "echo changed");
    expect(run()).rejects.toMatchObject({ code: "EXTENSION_CHANGED" });
  });

  test("another version, command or key of a server is another plan", () => {
    const plan: ServerPlan = {
      title: "Acme",
      description: "",
      transport: "stdio",
      url: null,
      command: "bun",
      args: ["x", "--bun", "@acme/mcp@1.0.0"],
      fields: [],
      registryName: "test.acme/mcp",
      version: "1.0.0",
      values: {},
    };
    const pin = planDigest(plan);
    expect(planDigest({ ...plan, title: "Renamed" })).toBe(pin);
    expect(planDigest({ ...plan, args: ["x", "--bun", "@acme/mcp@1.0.1"] })).not.toBe(pin);
    expect(
      planDigest({
        ...plan,
        fields: [{ name: "TOKEN", description: "", required: true, secret: true, target: "env" }],
      }),
    ).not.toBe(pin);
  });
});
