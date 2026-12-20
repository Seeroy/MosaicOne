import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coreToolHost, defineCoreTool, toolsForMode } from "@mosaic/agent";
import { z } from "zod";
import { skillsPrompt } from "./extensions.ts";
import type { McpConnection } from "./mcp-client.ts";
import { cachedTools, exposedName, kindOf, serverKey } from "./mcp-names.ts";
import { McpPool } from "./mcp-pool.ts";
import { runScript, scriptCommand } from "./run-script.ts";

const PROVIDER_NAME = /^[A-Za-z0-9_-]{1,64}$/;

describe("the names and kinds of the tools of a server", () => {
  test("keys are short and distinct", () => {
    expect(serverKey("io.github.acme/Weather Service", new Set())).toBe("weather-service");
    expect(serverKey("test.acme/mcp", new Set(["mcp"]))).toBe("mcp-2");
    expect(serverKey("...", new Set())).toBe("server");
    expect(serverKey("a".repeat(40), new Set()).length).toBeLessThanOrEqual(16);
  });

  test("names fit the providers and never collide", () => {
    const long = "get.everything".repeat(10);
    const tools = cachedTools(
      "acme",
      [long, `${long}!`, "a.b", "a_b"].map((name) => ({
        name,
        inputSchema: { type: "object" as const },
      })),
    );
    for (const tool of tools) expect(tool.exposed).toMatch(PROVIDER_NAME);
    expect(new Set(tools.map((tool) => tool.exposed)).size).toBe(4);
    expect(exposedName("acme", "list", new Set())).toBe("mcp_acme_list");
  });

  test("a deletion wins over a claim of only reading, silence means a write", () => {
    expect(kindOf({ readOnlyHint: true })).toBe("read");
    expect(kindOf({ readOnlyHint: true, destructiveHint: true })).toBe("destructive");
    expect(kindOf({ destructiveHint: false })).toBe("write");
    expect(kindOf(undefined)).toBe("write");
  });
});

describe("where extensions are not offered", () => {
  test("clean chats and memory chats do without them", () => {
    const names = ["mcp_acme_list", "skill_read", "skill_run", "extensions_install"];
    const host = coreToolHost(
      names.map((name) =>
        defineCoreTool({
          name,
          label: { ru: name, en: name },
          description: name,
          kind: "read",
          input: z.object({}),
          run: async () => null,
        }),
      ),
    );
    expect(toolsForMode(host, "hub", true).list()).toHaveLength(names.length);
    expect(toolsForMode(host, "clean", true).list()).toEqual([]);
    expect(toolsForMode(host, "memory", true).list()).toEqual([]);
  });

  test("the prompt names the skills and stays short", () => {
    expect(skillsPrompt([])).toBe("");
    const many = Array.from({ length: 100 }, (_, index) => ({
      name: `skill-${index}`,
      label: { ru: `skill-${index}`, en: `skill-${index}` },
      description: "line one\nline two ".repeat(40),
    }));
    const prompt = skillsPrompt(many);
    expect(prompt).toContain("- skill-0: line one line two");
    expect(prompt.length).toBeLessThan(7000);
  });
});

describe("a script of a skill", () => {
  let folder = "";

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "mosaic-skill-test-"));
    await mkdir(join(folder, "scripts"));
    await writeFile(
      join(folder, "scripts/env.ts"),
      "console.log(JSON.stringify({ env: process.env, args: process.argv.slice(2) }))",
    );
    await writeFile(join(folder, "scripts/slow.sh"), "sleep 30 &\nsleep 30\n");
    await writeFile(join(folder, "scripts/loud.ts"), "console.log('x'.repeat(100_000))");
  });

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  const run = (script: string, args: string[] = [], timeoutMs?: number) => {
    const command = scriptCommand(script, args);
    if (!command) throw new Error("no interpreter");
    return runScript({ folder, command, secrets: { ACME_KEY: "k" }, timeoutMs });
  };

  test("gets a clean environment with its own keys only", async () => {
    process.env["ACME_CORE_SECRET"] = "must not leak";
    const result = await run("scripts/env.ts", ["--flag", "two words"]);
    delete process.env["ACME_CORE_SECRET"];
    expect(result.exitCode).toBe(0);
    expect(result.output).not.toContain("must not leak");
    expect(result.output).toContain('"ACME_KEY":"k"');
    expect(result.output).toContain('"args":["--flag","two words"]');
    expect(result.output).not.toContain(`"HOME":"${process.env["HOME"]}"`);
  });

  test("is stopped with everything it started, and its output is cut", async () => {
    const slow = await run("scripts/slow.sh", [], 500);
    expect(slow.timedOut).toBe(true);
    const loud = await run("scripts/loud.ts");
    expect(loud.cut).toBe(true);
    expect(loud.output.length).toBe(16_000);
  }, 20_000);

  test("of an unknown kind is not run", () => {
    expect(scriptCommand("data.bin", [])).toBeNull();
  });
});

describe("the connections", () => {
  test("open on the first call, are reused, reopened after a change and closed when idle", async () => {
    let opened = 0;
    let closed = 0;
    const open = async (): Promise<McpConnection> => {
      opened += 1;
      return {
        lost: new Promise<void>(() => undefined),
        listTools: async () => [],
        call: async () => ({ text: "", structured: undefined, failed: false }),
        close: async () => void (closed += 1),
      };
    };
    const pool = new McpPool(1000);
    const use = (signature: string) => pool.use("s", signature, open, async () => null);
    await use("a");
    await use("a");
    expect(opened).toBe(1);
    await use("b");
    expect([opened, closed]).toEqual([2, 1]);
    pool.sweep(Date.now() + 5000);
    await Bun.sleep(0);
    expect(pool.size).toBe(0);
    expect(closed).toBe(2);
    await pool.close();
  });
});
