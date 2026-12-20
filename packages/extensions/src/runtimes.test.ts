import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connectMcp } from "./mcp-client.ts";
import { runScript, scriptCommand } from "./run-script.ts";
import { requireRuntime } from "./runtimes.ts";

// stands for uv and uvx: says what it was started with and what it could see
const FAKE = '#!/bin/sh\necho "args=$*"\n/usr/bin/env\n/usr/bin/env > "$HOME/../seen"\n';

const PATH = process.env["PATH"] ?? "";
let root = "";
let empty = "";
let tools = "";

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "mosaic-runtime-test-"));
  [empty, tools] = [join(root, "empty"), join(root, "bin")];
  await mkdir(empty);
  await mkdir(tools);
  await mkdir(join(root, "skill/scripts"), { recursive: true });
  await writeFile(join(root, "skill/scripts/hello.py"), "print('hello')\n");
  for (const name of ["uv", "uvx", "python3"]) {
    await writeFile(join(tools, name), FAKE);
    await chmod(join(tools, name), 0o755);
  }
});

afterAll(async () => {
  process.env["PATH"] = PATH;
  await rm(root, { recursive: true, force: true });
});

const withPath = async <Result>(path: string, work: () => Promise<Result>): Promise<Result> => {
  process.env["PATH"] = path;
  try {
    return await work();
  } finally {
    process.env["PATH"] = PATH;
  }
};

describe("a machine without uv or Python", () => {
  test("answers with a code that names what is missing", async () => {
    await withPath(empty, async () => {
      for (const command of ["uv", "uvx"]) {
        expect(() => requireRuntime(command)).toThrow(
          expect.objectContaining({ code: "EXTENSION_RUNTIME_MISSING", params: { runtime: "uv" } }),
        );
      }
      expect(() => requireRuntime("python3")).toThrow(
        expect.objectContaining({ params: { runtime: "Python" } }),
      );
      // what the hub brings itself is never asked about
      expect(() => requireRuntime("bun")).not.toThrow();
      expect(scriptCommand("scripts/hello.py", [])).toBeNull();
    });
  });
});

describe("what goes through uv", () => {
  test("a .py script runs as uv run --script, with its keys and without the core's", async () => {
    process.env["ACME_CORE_SECRET"] = "must not leak";
    const result = await withPath(`${tools}:${PATH}`, async () => {
      const command = scriptCommand("scripts/hello.py", ["--flag"]);
      if (!command) throw new Error("no interpreter");
      expect(command.argv).toEqual(["uv", "run", "--script", "./scripts/hello.py", "--flag"]);
      return runScript({ folder: join(root, "skill"), command, secrets: { ACME_KEY: "k" } });
    });
    delete process.env["ACME_CORE_SECRET"];
    expect(result.output).toContain("args=run --script ./scripts/hello.py --flag");
    expect(result.output).toContain("ACME_KEY=k");
    expect(result.output).toContain("UV_NO_CONFIG=1");
    expect(result.output).toContain("UV_PYTHON_DOWNLOADS=never");
    expect(result.output).not.toContain("must not leak");
  });

  test("a PyPI server gets a home of its own, the shared cache and nothing of the core's", async () => {
    process.env["ACME_CORE_SECRET"] = "must not leak";
    const folder = join(root, "server");
    await withPath(`${tools}:${PATH}`, async () => {
      // the fake speaks no MCP, so the connection fails after it was started
      await expect(
        connectMcp(
          {
            kind: "stdio",
            command: "uvx",
            args: ["acme-mcp@1.0.0"],
            env: { ACME_TOKEN: "t" },
            folder,
            caches: join(root, "caches"),
          },
          fetch,
          5000,
        ),
      ).rejects.toMatchObject({ name: "McpFailure" });
    });
    delete process.env["ACME_CORE_SECRET"];
    const seen = await readFile(join(folder, "seen"), "utf8");
    expect(seen).toContain(`HOME=${join(folder, "home")}`);
    expect(seen).toContain(`UV_CACHE_DIR=${join(root, "caches", "uv-cache")}`);
    expect(seen).toContain("ACME_TOKEN=t");
    expect(seen).not.toContain("must not leak");
  });
});
