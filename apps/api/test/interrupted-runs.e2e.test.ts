import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { Redis } from "ioredis";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

// short marks: a run is given up 1.8 s after the last one
const HEARTBEAT_MS = 200;

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let conversationId = "";

const Sent = z.object({ messageId: z.string(), runId: z.string() });
const Messages = z.object({
  activeRunId: z.string().nullable(),
  interruptedRunId: z.string().nullable(),
});
const Run = z.object({ status: z.string(), errorCode: z.string().nullable() });

const call = apiCall(
  () => api.base,
  () => cookie,
);

const send = async (text: string): Promise<z.output<typeof Sent>> =>
  Sent.parse(
    await (await call("POST", `/api/conversations/${conversationId}/messages`, { text })).json(),
  );

const runOf = async (runId: string): Promise<z.output<typeof Run>> =>
  Run.parse(await (await call("GET", `/api/runs/${runId}`)).json());

const listed = async (): Promise<z.output<typeof Messages>> =>
  Messages.parse(await (await call("GET", `/api/conversations/${conversationId}/messages`)).json());

async function until(condition: () => boolean | Promise<boolean>, what: string): Promise<void> {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (await condition()) return;
    await Bun.sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true, runHeartbeatMs: HEARTBEAT_MS });
  cookie = await signIn(api);
  const provider = z.object({ id: z.string() }).parse(
    await (
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  );
  fake.route("/models", { data: [{ id: "model-a" }] });
  await call("PUT", "/api/ai/roles/chat", { providerId: provider.id, model: "model-a" });
  conversationId = z
    .object({ id: z.string() })
    .parse(await (await call("GET", "/api/conversations/main")).json()).id;
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("runs left behind", () => {
  test("a long run that is alive keeps going", async () => {
    fake.script({ text: "a slow but living answer", chunkDelayMs: 600 });
    const { runId } = await send("take your time");
    await until(async () => (await runOf(runId)).status !== "queued", "the start");
    await until(async () => (await runOf(runId)).status !== "running", "the end");
    expect(await runOf(runId)).toMatchObject({ status: "completed" });
  });

  test("a run whose worker is gone is interrupted, told to Telegram and can be asked again", async () => {
    fake.script({ text: "lost" });
    const { runId, messageId } = await send("what was it");
    await until(async () => (await runOf(runId)).status === "completed", "the answer");
    api.telegram.clear();
    // the stream of a run cut short holds no end of it before the sweep
    const redis = new Redis(api.redisUrl);
    await redis.del(`run:${runId}:events`);
    redis.disconnect();
    // as a crash leaves it: still running, no answer, nobody renewing the mark
    await api.admin.query("DELETE FROM message WHERE run_id = $1 AND role = 'assistant'", [runId]);
    await api.admin.query(
      `UPDATE agent_run SET status = 'running', finished_at = NULL, telegram_waits = true,
         heartbeat_at = now() - interval '1 hour' WHERE id = $1`,
      [runId],
    );
    await until(async () => (await runOf(runId)).status === "interrupted", "the interruption");
    expect(await runOf(runId)).toMatchObject({ errorCode: "AGENT_RUN_INTERRUPTED" });
    expect(await listed()).toEqual({ activeRunId: null, interruptedRunId: runId });

    const told = () =>
      api.telegram.calls.filter((item) => JSON.stringify(item).includes(`rg:${runId}`));
    await until(() => told().length > 0, "the word to Telegram");
    await Bun.sleep(3500);
    expect(told()).toHaveLength(1);

    fake.script({ text: "second time lucky" });
    const again = Sent.parse(
      await (await call("POST", `/api/conversations/${conversationId}/regenerate`, {})).json(),
    );
    expect(again.messageId).toBe(messageId);
    await until(async () => (await runOf(again.runId)).status === "completed", "the retry");
    expect((await listed()).interruptedRunId).toBeNull();
  });

  test("a worker closed by a deploy leaves its run interrupted, not stopped", async () => {
    fake.script({ text: "this one is cut in the middle of writing", chunkDelayMs: 700 });
    const { runId } = await send("a long story");
    await until(async () => (await runOf(runId)).status === "running", "the start");
    await api.stopWorker();
    expect(await runOf(runId)).toMatchObject({
      status: "interrupted",
      errorCode: "AGENT_RUN_INTERRUPTED",
    });
  });
});
