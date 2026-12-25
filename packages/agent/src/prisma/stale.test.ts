import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createScopedClient, type Database, runAsSystem } from "@mosaic/core";
import { type HubStack, startHubStack } from "@mosaic/db/testing";
import { expireStale, STALE_AFTER_MS } from "./stale.ts";

let stack: HubStack;
let prisma: Database;

beforeAll(async () => {
  stack = await startHubStack();
  prisma = createScopedClient(stack.databaseUrl);
}, 120_000);

afterAll(async () => {
  await prisma.$disconnect();
  await stack.release();
});

const PLAN = { steps: [{ text: "look", action: "read", status: "pending" }] };

async function talk(userId: string, age: number) {
  const createdAt = new Date(Date.now() - age);
  const conversation = await prisma.conversation.create({
    data: { userId, kind: "chat", plan: PLAN },
  });
  const run = await prisma.agentRun.create({
    data: { userId, conversationId: conversation.id, triggerMessageId: userId, createdAt },
  });
  const call = await prisma.toolCall.create({
    data: {
      userId,
      runId: run.id,
      callId: "c1",
      name: "notes.create",
      kind: "write",
      input: {},
      status: "pending",
      createdAt,
    },
  });
  return { conversation: conversation.id, call: call.id };
}

describe("what nobody came back to", () => {
  test("is dropped after a day, and fresh work stays", async () => {
    await runAsSystem(async () => {
      const user = await prisma.user.create({ data: { telegramId: 1n } });
      const old = await talk(user.id, STALE_AFTER_MS + 60_000);
      const fresh = await talk(user.id, 60_000);

      expect(await expireStale(prisma)).toEqual({ cards: 1, plans: 1 });

      const status = async (id: string) =>
        (await prisma.toolCall.findUniqueOrThrow({ where: { id } })).status;
      const plan = async (id: string) =>
        (await prisma.conversation.findUniqueOrThrow({ where: { id } })).plan;
      expect(await status(old.call)).toBe("expired");
      expect(await status(fresh.call)).toBe("pending");
      expect(await plan(old.conversation)).toBeNull();
      expect(await plan(fresh.conversation)).toEqual(PLAN);
    });
  });
});
