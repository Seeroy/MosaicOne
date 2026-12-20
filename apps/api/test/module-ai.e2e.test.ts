import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const fixture = (name: string): string => new URL(`./fixtures/${name}/`, import.meta.url).pathname;

let api: ApiHarness;
let fake: FakeOpenAi;
let manager: ModuleManager;
let cookie = "";
let userId = "";
let providerId = "";

const Answer = z.object({
  ok: z.boolean(),
  text: z.string().optional(),
  model: z.string().optional(),
  code: z.string().nullable().optional(),
});
const Target = z.object({
  key: z.string(),
  calls: z.number(),
  rub: z.number(),
  exhausted: z.enum(["day", "period"]).nullable(),
  dailyTokens: z.number().nullable(),
});
const Targets = z.object({ modules: z.array(Target), automations: z.array(Target) });

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const ask = async (slug: string, role: "fast" | "chat" = "fast", prompt = "Say hello") =>
  Answer.parse(
    await manager.callTool(
      `${slug}.ask`,
      { role, prompt },
      { userId, locale: "ru", timeZone: "Europe/Moscow" },
    ),
  );

const sources = async (): Promise<string[]> =>
  (await api.admin.query("SELECT source FROM ai_usage ORDER BY created_at, id")).rows.map((row) =>
    String(row.source),
  );

const chatRequests = (): number =>
  fake.requests.filter((request) => request.path.endsWith("/chat/completions")).length;

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  fake.route("/models", { data: [{ id: "model-a" }] });
  const provider = z.object({ id: z.string() }).parse(
    await (
      await call("POST", "/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  );
  providerId = provider.id;
  for (const role of ["chat", "fast"]) {
    const set = await call("PUT", `/ai/roles/${role}`, {
      providerId: provider.id,
      model: "model-a",
    });
    expect(set.status).toBe(200);
  }
  expect(await api.installModule(fixture("ai-module"), "builtin")).toBe("active");
  expect(await api.installModule(fixture("ai-isolated-module"), "isolated")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  for (let attempt = 0; attempt < 120 && !manager.contribution("aiiso"); attempt += 1) {
    await Bun.sleep(250);
  }
}, 240_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

const media = async (slug: string, task: "transcribe" | "describe" | "draw", data: string) =>
  Answer.parse(
    await manager.callTool(
      `${slug}.media`,
      { task, data },
      { userId, locale: "ru", timeZone: "Europe/Moscow" },
    ),
  );

describe("ctx.ai of a module", () => {
  test("asks by a role of the owner and is accounted with the source of the module", async () => {
    fake.script({ text: "Hello from the model" }, { text: "Hello again" });
    expect(await ask("aimod")).toEqual({
      ok: true,
      text: "Hello from the model",
      model: "model-a",
    });
    expect(await ask("aiiso")).toMatchObject({ ok: true, text: "Hello again" });
    expect(await sources()).toEqual(["module:aimod", "module:aiiso"]);
  });

  test("a role the manifest does not list is refused before any request", async () => {
    const before = chatRequests();
    expect(await ask("aimod", "chat")).toMatchObject({ ok: false });
    expect(await ask("aiiso", "chat")).toMatchObject({ ok: false });
    expect(chatRequests()).toBe(before);
  });

  test("the daily tokens of the manifest are enforced", async () => {
    const before = chatRequests();
    expect(await ask("aiiso", "fast", "word ".repeat(2000))).toMatchObject({
      ok: false,
      code: "AI_MODULE_TOKENS_SPENT",
    });
    expect(chatRequests()).toBe(before);
  });

  test("a call inside an automation is counted for the automation and its module", async () => {
    fake.script({ text: "A plan" });
    expect((await call("POST", "/automations/module/aimod/think/run")).status).toBeLessThan(300);
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if ((await sources()).includes("module:aimod:think")) break;
      await Bun.sleep(200);
    }
    expect(await sources()).toContain("module:aimod:think");
    const targets = Targets.parse(await (await call("GET", "/usage/targets?days=7")).json());
    expect(targets.modules.find((row) => row.key === "aimod")?.calls).toBe(2);
    expect(targets.automations.find((row) => row.key === "aimod:think")?.calls).toBe(1);
    expect(targets.modules.find((row) => row.key === "aiiso")?.dailyTokens).toBe(500);
  });

  test("the limits of an automation and of a module stop their calls and warn the owner", async () => {
    await api.admin.query(
      "UPDATE ai_usage SET cost_rub = 5, cost_usd = 0.05 WHERE source = 'module:aimod:think'",
    );
    const limit = (scope: string, key: string, dailyRub: number | null) =>
      call("PUT", "/usage/limits", { scope, key, dailyRub, periodRub: null });
    expect((await limit("module", "nothing-here", 1)).status).toBe(404);
    expect((await limit("module", "aimod:think", 1)).status).toBe(400);
    expect((await limit("automation", "aimod:think", 1)).status).toBe(200);
    // the module has no limit yet, so only the automation is stopped
    fake.script({ text: "Still fine" });
    expect(await ask("aimod")).toMatchObject({ ok: true });
    const before = chatRequests();
    await call("POST", "/automations/module/aimod/think/run");
    await Bun.sleep(1500);
    expect(chatRequests()).toBe(before);

    expect((await limit("module", "aimod", 1)).status).toBe(200);
    expect(await ask("aimod")).toMatchObject({ ok: false, code: "AI_MODULE_LIMIT_SPENT" });
    const targets = Targets.parse(await (await call("GET", "/usage/targets?days=7")).json());
    expect(targets.modules.find((row) => row.key === "aimod")?.exhausted).toBe("day");

    // the scheduler of the worker warns, a second check beside it could announce a limit twice
    const warned = async (): Promise<number> =>
      (await api.admin.query("SELECT title FROM notification WHERE title LIKE '%100%'")).rows
        .length;
    for (let attempt = 0; attempt < 100 && (await warned()) < 2; attempt += 1) await Bun.sleep(100);
    // a few more passes of the scheduler add nothing
    await Bun.sleep(800);
    expect(await warned()).toBe(2);

    expect((await limit("module", "aimod", null)).status).toBe(200);
    expect((await limit("automation", "aimod:think", null)).status).toBe(200);
  });

  test("past a limit of the hub modules are refused and the chat asks before each request", async () => {
    const budget = (dailyRub: number | null) =>
      call("PUT", "/usage/budget", { period: "month", dailyRub, periodRub: null, runRub: null });
    expect((await budget(1)).status).toBe(200);
    expect(await ask("aimod")).toMatchObject({ ok: false, code: "AI_BUDGET_SPENT" });

    const main = z
      .object({ id: z.string() })
      .parse(await (await call("GET", "/conversations/main")).json());
    const refused = await call("POST", `/conversations/${main.id}/messages`, { text: "Hi" });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({
      code: "AI_BUDGET_CONFIRM_REQUIRED",
      params: { limit: "day" },
    });
    fake.script({ text: "Paid for" }, { text: "A title" });
    const agreed = await call("POST", `/conversations/${main.id}/messages`, {
      text: "Hi",
      overLimit: true,
    });
    expect(agreed.status).toBe(202);
    expect((await budget(null)).status).toBe(200);
  });

  test("hears, looks and draws by the roles voice, vision and image", async () => {
    for (const [role, model] of [
      ["voice", "whisper-acme"],
      ["vision", "model-a"],
      ["image", "image-gen-acme"],
    ]) {
      const set = await call("PUT", `/ai/roles/${role}`, { providerId, model });
      expect(set.status).toBe(200);
    }
    const sound = Buffer.from("not really a recording").toString("base64");
    fake.respond("/audio/transcriptions", { text: "buy milk" });
    expect(await media("aimod", "transcribe", sound)).toEqual({
      ok: true,
      text: "buy milk",
      model: "whisper-acme",
    });
    expect(await media("aiiso", "transcribe", sound)).toMatchObject({ ok: true });
    fake.clearScript();
    fake.script({ text: "A red square" });
    expect(await media("aimod", "describe", sound)).toMatchObject({ text: "A red square" });
    const picture = Buffer.from("picture bytes").toString("base64");
    fake.respond("/images/generations", { data: [{ b64_json: picture }] });
    expect(await media("aimod", "draw", "a red square")).toMatchObject({ text: picture });

    const rows = await api.admin.query(
      "SELECT role, source, prompt_tokens FROM ai_usage WHERE role IN ('voice', 'vision', 'image')",
    );
    expect(rows.rows.map((row) => `${row.role}:${row.source}`).toSorted()).toEqual([
      "image:module:aimod",
      "vision:module:aimod",
      "voice:module:aiiso",
      "voice:module:aimod",
    ]);
    // a provider that reports no usage still takes of the tokens of the day
    expect(rows.rows.every((row) => Number(row.prompt_tokens) > 0)).toBe(true);
    // a recording of 22 bytes is a fraction of a second, a picture a fixed count
    const heard = rows.rows.find((row) => row.role === "voice");
    expect(Number(heard?.prompt_tokens)).toBe(1);
    // the manifest of the isolated module names no image role
    expect(await media("aiiso", "draw", "a cat")).toMatchObject({ ok: false, code: null });
  });

  test("pictures of a day are shared with the assistant and counted before the request", async () => {
    const set = await call("PUT", "/ai/roles/image", {
      providerId,
      model: "image-gen-acme",
      dailyLimit: 1,
    });
    expect(set.status).toBe(200);
    const before = fake.requests.length;
    expect(await media("aimod", "draw", "one more")).toMatchObject({
      ok: false,
      code: "AI_IMAGE_LIMIT_SPENT",
    });
    expect(fake.requests).toHaveLength(before);
  });

  test("lists the calls behind a row of a module, the latest first", async () => {
    const Calls = z.object({
      calls: z.array(z.object({ role: z.string(), automation: z.string().nullable() })),
      older: z.boolean(),
    });
    const listed = Calls.parse(await (await call("GET", "/usage/modules/aimod/calls")).json());
    expect(listed.older).toBe(false);
    expect(listed.calls[0]?.role).toBe("image");
    expect(listed.calls.map((row) => row.automation)).toContain("Подумать");
    const other = Calls.parse(await (await call("GET", "/usage/modules/ai/calls")).json());
    expect(other.calls).toEqual([]);
  });

  test("with AI switched off the call fails with its code and the module keeps working", async () => {
    expect((await call("PUT", "/ai/status", { enabled: false })).status).toBe(200);
    expect(await ask("aimod")).toMatchObject({ ok: false, code: "AI_DISABLED" });
    expect(await ask("aiiso")).toMatchObject({ ok: false, code: "AI_DISABLED" });
  });

  test("the limits of a removed module go with it", async () => {
    for (const [scope, key] of [
      ["module", "aimod"],
      ["automation", "aimod:think"],
      ["module", "aiiso"],
    ]) {
      const set = await call("PUT", "/usage/limits", { scope, key, dailyRub: 5, periodRub: null });
      expect(set.status).toBe(200);
    }
    expect((await call("DELETE", "/modules/packages/aimod")).status).toBe(204);
    const left = await api.admin.query("SELECT key FROM spending_limit ORDER BY key");
    expect(left.rows.map((row) => String(row.key))).toEqual(["aiiso"]);
  });
});
