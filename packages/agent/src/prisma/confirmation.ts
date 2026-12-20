import type { Database } from "@mosaic/core";
import { attachmentsOf } from "@mosaic/media";
import { z } from "zod";
import type { ConfirmationLevel } from "../confirmation.ts";
import { QUOTING_PARTS } from "../reply-notes.ts";

// every query goes through the user-scoped client, so a foreign conversation is simply not found

/** The level the runs of a conversation follow; the conversation of a job always asks */
export async function readConfirmationLevel(
  prisma: Database,
  conversationId: string,
): Promise<ConfirmationLevel> {
  const row = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { kind: true, confirmationLevel: true },
  });
  return !row || row.kind === "job" ? "ask" : row.confirmationLevel;
}

/** The owner's "ask before any write", which only makes the "ask" level stricter */
export async function readAskBeforeWrite(prisma: Database, userId: string): Promise<boolean> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { askBeforeWrite: true },
  });
  return user.askBeforeWrite;
}

/** The owner's "approve plans: softly or always" (spec 6.5) */
export async function readPlanApproval(
  prisma: Database,
  userId: string,
): Promise<"soft" | "always"> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { planApproval: true },
  });
  return user.planApproval;
}

/** Back to asking, to be called whenever a new talk begins; true when the level was another one */
export async function resetConfirmationLevel(
  prisma: Database,
  conversationId: string,
): Promise<boolean> {
  const changed = await prisma.conversation.updateMany({
    where: { id: conversationId, confirmationLevel: { not: "ask" } },
    data: { confirmationLevel: "ask" },
  });
  return changed.count > 0;
}

const Quoting = z.object({ type: z.enum(QUOTING_PARTS) });

export const carriesForeignWords = (parts: unknown): boolean =>
  attachmentsOf(parts).length > 0 ||
  (Array.isArray(parts) && parts.some((part) => Quoting.safeParse(part).success));

/** Matches the messages whose parts quote somebody else's words */
const QUOTING_MESSAGES = QUOTING_PARTS.map((type) => ({ parts: { array_contains: [{ type }] } }));

/** foreign words from files, quotes or tools may be steering the answer (ADR-0047, ADR-0064) */
export async function broughtInSince(
  prisma: Database,
  conversationId: string,
  triggerMessageId: string,
  bringing: readonly string[],
): Promise<boolean> {
  const ownWords = { conversationId, role: "user", channel: { not: "decision" } } as const;
  const own = await prisma.message.findFirst({
    where: { ...ownWords, id: { lte: triggerMessageId } },
    orderBy: { id: "desc" },
    select: { id: true, parts: true, partId: true },
  });
  if (!own) return false;
  const earlier = { ...ownWords, partId: own.partId, id: { lt: own.id } };
  const before = await prisma.message.findFirst({
    where: earlier,
    orderBy: { id: "desc" },
    select: { id: true, parts: true },
  });
  if (carriesForeignWords(own.parts) || (before && carriesForeignWords(before.parts))) return true;
  if ((await prisma.message.count({ where: { ...earlier, OR: QUOTING_MESSAGES } })) > 0)
    return true;
  // the results of jobs and tasks are messages here that carry a run of another conversation
  const reported = await prisma.message.findMany({
    where: {
      conversationId,
      partId: own.partId,
      role: "assistant",
      runId: { not: null },
      id: { lt: own.id, ...(before && { gt: before.id }) },
    },
    select: { runId: true },
  });
  const calls = await prisma.toolCall.count({
    where: {
      OR: [{ name: { in: [...bringing] } }, { broughtContent: true }],
      AND: {
        OR: [
          { run: { conversationId, triggerMessageId: { gte: before?.id ?? own.id } } },
          { runId: { in: reported.flatMap((message) => (message.runId ? [message.runId] : [])) } },
        ],
      },
    },
  });
  return calls > 0;
}

/** Whether the parts of a talk outside the one named quote foreign words, so reading them brings those in */
export async function quotesOutside(
  prisma: Database,
  conversationId: string,
  partId: string | null,
): Promise<boolean> {
  const outside =
    partId === null
      ? { partId: { not: null } }
      : { OR: [{ partId: null }, { partId: { not: partId } }] };
  const found = await prisma.message.count({
    where: { conversationId, role: "user", AND: [outside, { OR: QUOTING_MESSAGES }] },
  });
  return found > 0;
}
