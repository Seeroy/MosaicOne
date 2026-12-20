import { artifactRefOf, stillWorking, ToolViewSchema } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import type { Message, ToolCall } from "@mosaic/db";
import { z } from "zod";

const WORKING_FOR_MS = 15 * 60 * 1000;
const RecordSchema = z.record(z.string(), z.unknown());
const AnswerSchema = z.object({ answer: z.string().nullable().catch(null).default(null) });
const UsageSchema = z.object({
  promptTokens: z.number(),
  completionTokens: z.number(),
  costUsd: z.number().nullable(),
  // runs written before the rouble total existed have none: unknown, not zero
  costRub: z.number().nullable().catch(null),
});

const FallbackSchema = z.object({ from: z.string(), to: z.string(), code: z.string() });

const viewNodeOf = (stored: unknown): Record<string, unknown> | null => {
  const parsed = ToolViewSchema.safeParse(stored);
  return parsed.success ? { ...parsed.data.node } : null;
};

const ToolKindSchema = z.enum(["read", "write", "destructive", "plan", "ask"]);

/** a tool call as the history shows it */
const historyCall = (call: ToolCall, now: number) => ({
  id: call.id,
  runId: call.runId,
  name: call.name,
  title: call.title,
  kind: ToolKindSchema.catch("write").parse(call.kind),
  status: call.status,
  // work that went on without anybody waiting; a hub that lost it stops saying so after a while
  working:
    stillWorking(call.status, call.output) &&
    (call.decidedAt ?? call.createdAt).getTime() > now - WORKING_FOR_MS,
  undoable:
    call.status === "ok" &&
    call.reversible &&
    call.undoUntil !== null &&
    call.undoUntil.getTime() > now,
  withoutCard: call.withoutCard,
  artifact: artifactRefOf(call.name, call.output),
  view: viewNodeOf(call.view),
  // a status update of a plan is stored like its card but never asked the owner anything
  card:
    call.preview !== null
      ? {
          preview: RecordSchema.nullable().catch(null).parse(call.preview),
          answer: AnswerSchema.catch({ answer: null }).parse(call.output).answer,
          decidedAt: call.decidedAt,
        }
      : null,
  createdAt: call.createdAt,
});

/** with usage and tool calls, so a reload shows the same lines as the live run */
export async function withRunDetails(
  prisma: Database,
  conversationId: string,
  messages: Message[],
) {
  // a run that stopped at a card without a word has no message of its own, only the one that started it
  const silent = await prisma.agentRun.findMany({
    where: { conversationId, triggerMessageId: { in: messages.map((message) => message.id) } },
    select: { id: true },
  });
  const runIds = [
    ...new Set([
      ...messages.flatMap((message) => (message.runId ? [message.runId] : [])),
      ...silent.map((run) => run.id),
    ]),
  ];
  if (runIds.length === 0)
    return {
      messages: messages.map((message) => ({
        ...message,
        usage: null,
        fallback: null,
        job: null,
      })),
      toolCalls: [],
    };
  const [runs, calls, jobRuns] = await Promise.all([
    prisma.agentRun.findMany({
      where: { id: { in: runIds } },
      select: { id: true, usage: true, fallback: true },
    }),
    prisma.toolCall.findMany({
      where: { runId: { in: runIds } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.jobRun.findMany({
      where: { agentRunId: { in: runIds } },
      select: { id: true, jobId: true, agentRunId: true },
    }),
  ]);
  const jobOf = new Map(
    jobRuns.map((row) => [row.agentRunId, { jobId: row.jobId, jobRunId: row.id }]),
  );
  const usageOf = new Map(runs.map((run) => [run.id, UsageSchema.safeParse(run.usage)]));
  const fallbackOf = new Map(runs.map((run) => [run.id, FallbackSchema.safeParse(run.fallback)]));
  const now = Date.now();
  return {
    messages: messages.map((message) => {
      const parsed =
        message.role === "assistant" && message.runId ? usageOf.get(message.runId) : undefined;
      const spare =
        message.role === "assistant" && message.runId ? fallbackOf.get(message.runId) : undefined;
      const job = message.channel === "job" ? jobOf.get(message.runId) : undefined;
      return {
        ...message,
        usage: parsed?.success ? parsed.data : null,
        fallback: spare?.success ? spare.data : null,
        job: job ?? null,
      };
    }),
    toolCalls: calls.map((call) => historyCall(call, now)),
  };
}
