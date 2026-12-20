import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { Logger } from "@nestjs/common";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";

const Logs = z.object({
  entries: z.array(
    z.object({
      level: z.string(),
      process: z.string(),
      moduleId: z.string().nullable(),
      message: z.string(),
      stack: z.string().nullable(),
    }),
  ),
  nextCursor: z.string().nullable(),
});

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const get = async (path: string) =>
  (await fetch(`${api.base}/api${path}`, { headers: { cookie } })).json();

async function logs(query: string): Promise<z.output<typeof Logs>> {
  // the copy is written after the line is printed
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const found = Logs.parse(await get(`/logs/errors${query}`));
    if (found.entries.length > 0) return found;
    await Bun.sleep(100);
  }
  return Logs.parse(await get(`/logs/errors${query}`));
}

describe("the log", () => {
  test("a warning and an error land in app_log, secrets redacted, a module's lines tagged", async () => {
    new Logger("Probe").warn("slow answer from sk-secretsecret123");
    new Logger("mod:notes").error("boom", "Error: boom\n  at somewhere");

    const errors = await logs("?level=error");
    expect(errors.entries[0]).toMatchObject({ level: "error", process: "api", moduleId: "notes" });
    expect(errors.entries[0]?.stack).toContain("at somewhere");

    const warnings = await logs("?level=warn&q=slow");
    expect(warnings.entries[0]?.message).toBe("slow answer from sk-...");
    expect(JSON.stringify(await get("/logs/errors"))).not.toContain("secretsecret");

    const byModule = await logs("?moduleId=notes");
    expect(byModule.entries.every((entry) => entry.moduleId === "notes")).toBe(true);
  });

  test("the runs list answers even with no runs", async () => {
    expect(await get("/logs/runs")).toEqual({ runs: [], nextCursor: null });
  });
});
