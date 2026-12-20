import { type AgentEvent, artifactRefOf } from "@mosaic/agent";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import type { Database } from "@mosaic/core";
import type { ChatEvent } from "@mosaic/telegram";
import { z } from "zod";
import { pendingEvent, toChatEvent } from "./chat-events.ts";

const ParamsSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

/** The events of an ended run read back from what it stored, for when its stream has expired */
export async function replayRun(prisma: Database, runId: string): Promise<ChatEvent[]> {
  const run = await prisma.agentRun.findFirst({
    where: { id: runId },
    include: { toolCalls: { orderBy: { createdAt: "asc" } } },
  });
  if (!run || run.status === "queued" || run.status === "running") return [];
  const answer = await prisma.message.findFirst({
    where: { runId, role: "assistant" },
    orderBy: { id: "desc" },
    select: { text: true },
  });
  const events: ChatEvent[] = [];
  for (const call of new PrismaToolCalls(prisma).viewRows(run.toolCalls)) {
    if (call.status === "pending") {
      if (call.kind !== "read") events.push(pendingEvent(call));
      continue;
    }
    if (call.status !== "ok") continue;
    const artifact = artifactRefOf(call.name, call.output);
    const finished: AgentEvent = {
      type: "tool.finished",
      callId: call.callId,
      toolCallId: call.id,
      name: call.name,
      title: call.title,
      ok: true,
      undoable: call.reversible && call.undoUntil !== null && call.undoUntil > new Date(),
      withoutCard: call.withoutCard,
      ...(artifact && { artifact }),
      ...(call.view && {
        view: call.view.node,
        ...(call.view.widget && { widget: call.view.widget.kind }),
      }),
    };
    const event = toChatEvent(finished, runId);
    if (event) events.push(event);
  }
  const params = ParamsSchema.safeParse(run.errorParams).data;
  const ended = toChatEvent(
    {
      type: "run.finished",
      status: run.status,
      messageText: answer?.text ?? "",
      ...(run.errorCode !== null && { error: { code: run.errorCode, ...(params && { params }) } }),
    },
    runId,
  );
  if (ended) events.push(ended);
  return events;
}
