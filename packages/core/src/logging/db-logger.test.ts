import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { runAsSystem, RequestContext } from "../context/request-context.ts";
import { DbLogger } from "./db-logger.ts";

const Line = z.looseObject({
  level: z.string(),
  process: z.string(),
  message: z.string(),
});

function collect(): { logger: DbLogger; lines: () => Array<z.output<typeof Line>> } {
  const chunks: string[] = [];
  const logger = new DbLogger("worker", { destination: { write: (chunk) => chunks.push(chunk) } });
  return { logger, lines: () => chunks.map((chunk) => Line.parse(JSON.parse(chunk))) };
}

describe("DbLogger", () => {
  test("writes JSON with the process, the module and the run, and cuts out keys", async () => {
    const { logger, lines } = collect();
    await runAsSystem(async () => {
      RequestContext.bindRun("run-1");
      logger.warn({ message: "key sk-abcdefghijklmnop refused", token: "Bearer abc.def" }, "mod:x");
    });
    expect(lines()[0]).toMatchObject({
      level: "warn",
      process: "worker",
      moduleId: "x",
      runId: "run-1",
      message: "key sk-... refused",
      token: "Bearer ...",
    });
  });

  test("keeps the stack of an error apart from its context and skips quiet levels", () => {
    const { logger, lines } = collect();
    logger.debug("noise", "Scheduler");
    logger.error("broke", "Error: broke\n    at x", "Scheduler");
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toMatchObject({ context: "Scheduler", stack: "Error: broke\n    at x" });
  });
});
