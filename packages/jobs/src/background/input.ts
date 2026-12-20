import { PlanInputSchema, redactSecrets } from "@mosaic/agent";
import { type Database, runAsSystem } from "@mosaic/core";
import { attachmentsOf } from "@mosaic/media";
import { z } from "zod";
import { TASK_CHECKPOINT } from "./tools.ts";
import type { TaskRow } from "./service.ts";

// What reaches a run of a task from outside its notes: the owner's words and decisions, and the cards that wait

const MAX_WORDS = 20;
const MAX_LINE_CHARS = 1500;

const line = (text: string): string => redactSecrets(text).slice(0, MAX_LINE_CHARS);
const json = (value: unknown): string => JSON.stringify(value) ?? "null";
const callText = (call: { name: string; input: unknown }): string =>
  line(`${call.name} ${json(call.input).slice(0, 300)}`);

const Forwarded = z.object({ type: z.literal("forwarded") });
const isForeign = (parts: unknown): boolean =>
  attachmentsOf(parts).length > 0 ||
  (Array.isArray(parts) && parts.some((part) => Forwarded.safeParse(part).success));

export interface RunInput {
  words: string[];
  /** content somebody else wrote is behind the task from now on; null: as it was */
  broughtIn: boolean | null;
  decisions: string[];
  waiting: string[];
  previous: string[];
  interrupted: boolean;
}

export async function gatherInput(prisma: Database, task: TaskRow): Promise<RunInput> {
  return runAsSystem(async () => {
    const calls = { userId: task.userId, run: { conversationId: task.workConversationId } };
    const [words, decided, waiting, last] = await Promise.all([
      prisma.message.findMany({
        where: {
          conversationId: task.conversationId,
          role: "user",
          channel: { notIn: ["decision", "job", "task"] },
          createdAt: { gt: task.inputSeenAt },
        },
        orderBy: { id: "desc" },
        take: MAX_WORDS,
        select: { text: true, parts: true },
      }),
      prisma.toolCall.findMany({
        where: { ...calls, decidedAt: { gt: task.inputSeenAt } },
        orderBy: { decidedAt: "asc" },
      }),
      prisma.toolCall.findMany({
        where: { ...calls, status: "pending" },
        orderBy: { createdAt: "asc" },
      }),
      prisma.agentRun.findFirst({
        where: { conversationId: task.workConversationId },
        orderBy: { id: "desc" },
        include: { toolCalls: { orderBy: { createdAt: "asc" } } },
      }),
    ]);
    return {
      words: words
        .toReversed()
        .map((word) => line(word.text))
        .filter((text) => text !== ""),
      // as in a chat, the flag lasts until the owner writes again (ADR-0047)
      broughtIn: words.length === 0 ? null : words.some((word) => isForeign(word.parts)),
      decisions: decided.flatMap((call) => {
        if (call.status === "declined") return [`declined: ${callText(call)}`];
        if (call.status === "error")
          return [line(`approved, but it failed: ${callText(call)}: ${call.error ?? ""}`)];
        if (call.status !== "ok") return [];
        return [line(`approved and done: ${callText(call)}. Returned: ${json(call.output)}`)];
      }),
      waiting: waiting.map(callText),
      previous: (last?.toolCalls ?? [])
        .filter((call) => call.kind !== "read" && call.name !== TASK_CHECKPOINT)
        .filter((call) => call.kind === "write" || call.kind === "destructive")
        .map((call) => `${call.status}: ${callText(call)}`),
      interrupted: last?.status === "interrupted",
    };
  });
}

export interface Progress {
  done: number;
  total: number;
  /** the run changed something or proposed to, in a way no earlier run did */
  newWrite: boolean;
}

const signatureOf = (call: { name: string; input: unknown }): string =>
  `${call.name} ${json(call.input)}`;

export async function progressOf(
  prisma: Database,
  task: TaskRow,
  runId: string,
): Promise<Progress> {
  return runAsSystem(async () => {
    const [work, writes] = await Promise.all([
      prisma.conversation.findUnique({
        where: { id: task.workConversationId },
        select: { plan: true },
      }),
      prisma.toolCall.findMany({
        where: {
          userId: task.userId,
          kind: { in: ["write", "destructive"] },
          run: { conversationId: task.workConversationId },
        },
        select: { runId: true, name: true, input: true, status: true },
      }),
    ]);
    const plan = PlanInputSchema.safeParse(work?.plan);
    const steps = plan.success ? plan.data.steps : null;
    const earlier = new Set(writes.filter((call) => call.runId !== runId).map(signatureOf));
    return {
      done: steps
        ? steps.filter((step) => step.status === "done" || step.status === "skipped").length
        : task.stepsDone,
      total: steps ? steps.length : task.stepsTotal,
      newWrite: writes.some(
        (call) =>
          call.runId === runId &&
          (call.status === "ok" || call.status === "pending") &&
          !earlier.has(signatureOf(call)),
      ),
    };
  });
}
