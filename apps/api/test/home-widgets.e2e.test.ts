import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let conversationId = "";

const History = z.object({
  toolCalls: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      status: z.string(),
      view: z.record(z.string(), z.unknown()).nullable(),
    }),
  ),
});
const Built = z.object({
  id: z.string(),
  title: z.string(),
  sources: z.array(z.object({ as: z.string(), tool: z.string(), input: z.unknown() })),
});
const Board = z.object({
  wide: z.array(z.object({ id: z.string() })),
  built: z.array(Built.loose()),
});
const Data = z.object({
  node: z.record(z.string(), z.unknown()).nullable(),
  problem: z.object({ code: z.string() }).nullable(),
});

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const board = async () => Board.parse(await (await call("GET", "/home/layout")).json());
const calls = async (name: string) =>
  History.parse(
    await (await call("GET", `/conversations/${conversationId}/messages`)).json(),
  ).toolCalls.filter((item) => item.name === name);

/** Waits for the call of a tool the scripted model makes */
async function made(name: string): Promise<z.output<typeof History>["toolCalls"][number]> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const [found] = await calls(name);
    if (found) return found;
    await Bun.sleep(100);
  }
  throw new Error(`${name} was not called`);
}

async function ask(text: string, tool: string, args: Record<string, unknown>): Promise<void> {
  fake.script({ toolCalls: [{ name: tool, args }] }, { text: "Done" });
  await call("POST", `/conversations/${conversationId}/messages`, { text });
}

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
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
  fake.route("/models", { data: [{ id: "model-a" }] });
  await call("PUT", "/ai/roles/chat", { providerId: provider.id, model: "model-a" });
  conversationId = z
    .object({ id: z.string() })
    .parse(await (await call("GET", "/conversations/main")).json()).id;
}, 240_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("assembled widgets", () => {
  let widgetId = "";

  test("the agent assembles a widget, shows it in the chat and puts it on the screen", async () => {
    await ask("make a widget of my jobs", "home_build_widget", {
      title: "Acme jobs",
      sources: [{ as: "jobs", tool: "jobs_list" }],
      blocks: [{ type: "number", label: "Jobs", value: { from: "jobs.jobs", agg: "count" } }],
    });
    const built = await made("home_build_widget");
    expect(built.status).toBe("ok");
    expect(JSON.stringify(built.view)).toContain("Acme jobs");
    const now = await board();
    widgetId = now.built[0]?.id ?? "";
    expect(now.wide.some((item) => item.id === widgetId)).toBe(true);
  });

  test("the hub computes it without a model", async () => {
    // the answer that follows the call is over before the requests are counted
    await Bun.sleep(1000);
    const asked = fake.requests.length;
    const data = Data.parse(await (await call("GET", `/home/widgets/${widgetId}/data`)).json());
    expect(data.problem).toBeNull();
    expect(JSON.stringify(data.node)).toContain('"value":"0"');
    expect(fake.requests.length).toBe(asked);
    const unknown = "own.018f0000-0000-7000-8000-000000000009";
    expect((await call("GET", `/home/widgets/${unknown}/data`)).status).toBe(404);
  });

  test("a phrase changes it, and Undo brings the earlier one back", async () => {
    await ask("rename it", "home_change_widget", { widgetId, title: "Globex jobs" });
    const changed = await made("home_change_widget");
    expect(changed.status).toBe("ok");
    expect((await board()).built[0]?.title).toBe("Globex jobs");
    expect((await call("POST", `/tool-calls/${changed.id}/undo`)).status).toBe(200);
    expect((await board()).built[0]?.title).toBe("Acme jobs");
  });

  test("a client cannot save a widget that calls a write", async () => {
    const [widget] = (await board()).built;
    const writing = { ...widget, sources: [{ as: "jobs", tool: "jobs_create", input: {} }] };
    const refused = await call("PUT", "/home/layout", { built: [writing] });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ code: "HOME_WIDGET_TOOL_NOT_READ" });
  });

  test("a source that is gone is a state of the widget, and Undo of the build removes it", async () => {
    const [widget] = (await board()).built;
    const gone = { ...widget, sources: [{ as: "jobs", tool: "acme.list", input: {} }] };
    expect((await call("PUT", "/home/layout", { built: [gone] })).status).toBe(200);
    const data = await call("GET", `/home/widgets/${widgetId}/data`);
    expect(data.status).toBe(200);
    expect(Data.parse(await data.json())).toEqual({
      node: null,
      problem: { code: "HOME_WIDGET_SOURCE_UNAVAILABLE" },
    });
    const built = await made("home_build_widget");
    expect((await call("POST", `/tool-calls/${built.id}/undo`)).status).toBe(200);
    expect((await board()).built).toEqual([]);
  });
});
