import { AgentErrors } from "@mosaic/agent";
import { lastOfTalk } from "@mosaic/agent/talk-order";
import { AppError, type Database } from "@mosaic/core";

/** the last answer and the run behind it, or a refusal when it cannot be made again */
export async function regenerationOf(prisma: Database, conversationId: string) {
  const last = await lastOfTalk(prisma, conversationId);
  if (!last || (last.role === "assistant" && last.runId === null))
    throw new AppError(AgentErrors.REGENERATE_NOT_ALLOWED);
  // a run that failed before it answered is tried again for the same message of the owner
  const unanswered = last.role === "user";
  const previous = await prisma.agentRun.findFirst({
    where: unanswered ? { conversationId } : { id: last.runId ?? "", conversationId },
    orderBy: { id: "desc" },
    include: { toolCalls: { select: { kind: true, status: true } } },
  });
  if (
    !previous ||
    (unanswered &&
      ((previous.status !== "failed" && previous.status !== "interrupted") ||
        !(await askedWith(prisma, previous.triggerMessageId, last))))
  )
    throw new AppError(AgentErrors.REGENERATE_NOT_ALLOWED);
  // a second run would repeat what the first did
  const wrote = previous.toolCalls.some(
    (call) =>
      (call.kind === "write" || call.kind === "destructive") &&
      (call.status === "ok" || call.status === "pending"),
  );
  if (wrote) throw new AppError(AgentErrors.REGENERATE_NOT_ALLOWED);
  const running = await prisma.agentRun.count({
    where: { conversationId, status: { in: ["queued", "running"] } },
  });
  if (running > 0) throw new AppError(AgentErrors.REGENERATE_NOT_ALLOWED);
  return { last, previous, unanswered };
}

/** whether the message is the one that started a run or was collected with it */
export async function askedWith(
  prisma: Database,
  triggerMessageId: string,
  message: { id: string; runId: string | null },
): Promise<boolean> {
  if (message.id === triggerMessageId) return true;
  const trigger = await prisma.message.findFirst({
    where: { id: triggerMessageId },
    select: { runId: true },
  });
  return trigger?.runId != null && trigger.runId === message.runId;
}
