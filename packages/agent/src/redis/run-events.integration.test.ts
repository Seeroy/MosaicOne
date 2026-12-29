import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { leaseTestStack, type TestStack } from "@mosaic/sdk/testing";
import { Redis } from "ioredis";
import { followRun, RedisEventSink } from "./run-events.ts";

let stack: TestStack;
const clients: Redis[] = [];

const client = (): Redis => {
  const redis = new Redis(stack.redisUrl);
  clients.push(redis);
  return redis;
};

beforeAll(async () => {
  stack = await leaseTestStack();
}, 180_000);

afterAll(async () => {
  for (const redis of clients) redis.disconnect();
  await stack?.release();
}, 60_000);

describe("following a run", () => {
  test("an event published while the buffer is read does not hide the earlier ones", async () => {
    const sink = new RedisEventSink(client());
    const runId = crypto.randomUUID();
    await sink.publish(runId, { type: "run.started" });
    await sink.publish(runId, { type: "text", text: "one" });

    const listener = client();
    const reader = client();
    // the buffer answers only after a newer event has reached the subscriber
    const range = reader.xrange.bind(reader);
    Object.assign(reader, {
      xrange: async (key: string, from: string, to: string) => {
        const entries = await range(key, from, to);
        const arrived = new Promise((resolve) => listener.once("message", resolve));
        await sink.publish(runId, { type: "text", text: "two" });
        await arrived;
        return entries;
      },
    });

    const seen: string[] = [];
    const close = await followRun(listener, reader, runId, "0", ({ event }) => {
      seen.push(event.type === "text" ? event.text : event.type);
    });
    expect(seen).toEqual(["run.started", "one", "two"]);
    await close();
  });
});
