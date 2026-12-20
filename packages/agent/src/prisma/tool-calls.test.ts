import { describe, expect, test } from "bun:test";
import { createScopedClient, type Database } from "@mosaic/core";
import { PrismaToolCalls } from "./tool-calls.ts";

// What the audit log keeps of a write the agent made, by where its run came from

interface Logged {
  source: string;
  actor: string;
  action: string;
  resourceName: string;
  details: Record<string, unknown>;
  error: string | null;
}

async function audited(options: {
  channel: string;
  withoutCard?: boolean;
  input?: unknown;
  error?: string | null;
}): Promise<Logged> {
  const logged: Logged[] = [];
  const row = {
    id: "row1",
    userId: "u1",
    runId: "run1",
    callId: "call1",
    name: "ping.record",
    title: "t",
    kind: "write",
    input: options.input ?? { text: "buy milk", token: "sk-abcdefghijklmnopqrstuvwxyz" },
    output: null,
    status: options.error ? "error" : "ok",
    preview: null,
    view: null,
    error: options.error ?? null,
    reversible: false,
    undoUntil: null,
    withoutCard: options.withoutCard ?? false,
    broughtContent: false,
    step: 1,
  };
  const fakes: Record<string, unknown> = {
    toolCall: { update: async () => row },
    agentRun: { findUnique: async () => ({ triggerMessageId: "m1" }) },
    message: { findUnique: async () => ({ channel: options.channel }) },
    auditLog: {
      create: async ({ data }: { data: Logged }) => {
        logged.push(data);
      },
    },
  };
  // a client that never connects, with the few delegates this test reads replaced
  const prisma: Database = new Proxy(createScopedClient("postgresql://tests@localhost:1/tests"), {
    get: (target, property, receiver) =>
      typeof property === "string" && property in fakes
        ? fakes[property]
        : Reflect.get(target, property, receiver),
  });
  await new PrismaToolCalls(prisma).update("row1", { status: "ok" });
  const [entry] = logged;
  if (!entry) throw new Error("nothing was logged");
  return entry;
}

describe("the audit entry of an agent write", () => {
  test("a chat run is the assistant's act, from the chat", async () => {
    const entry = await audited({ channel: "web" });
    expect(entry).toMatchObject({ actor: "agent", source: "agent", action: "tool.ping.record" });
    expect(entry.details).toEqual({ kind: "write", runId: "run1", via: "chat" });
  });

  test("a run of a job and a run of the bot are told apart", async () => {
    expect((await audited({ channel: "job" })).details["via"]).toBe("job");
    expect((await audited({ channel: "job" })).source).toBe("automation");
    expect((await audited({ channel: "telegram" })).details["via"]).toBe("bot");
    expect((await audited({ channel: "telegram" })).source).toBe("telegram");
  });

  test("a write that ran without a card says so", async () => {
    const entry = await audited({ channel: "web", withoutCard: true });
    expect(entry.details["withoutCard"]).toBe(true);
  });

  test("neither the arguments nor a secret in them reach the entry", async () => {
    const entry = await audited({
      channel: "web",
      error: "failed with sk-abcdefghijklmnopqrstuvwxyz",
    });
    const text = JSON.stringify(entry);
    expect(text).not.toContain("sk-abcdefghijklmnopqrstuvwxyz");
    expect(entry.details).not.toHaveProperty("input");
  });
});
