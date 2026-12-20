import { AppError, CommonErrors, type Database, type Transaction } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { AgentErrors } from "../errors.ts";
import { BACKGROUND_STATUS } from "../loop/params.ts";
import { silenceEndsPart } from "../parts.ts";
import type { EarlierTalk } from "../talk-tool.ts";

// callers pass the request user's client, so foreign records are simply not found (ADR-0048)

const HOUR_MS = 60 * 60 * 1000;
/** A run or a background job older than this is a leftover of a crash and holds nothing back */
const WORK_WINDOW_MS = HOUR_MS;
/** A card nobody answered for this long is forgotten, as a draft is */
const CARD_WINDOW_MS = 14 * 24 * HOUR_MS;
const EARLIER_LINE_CHARS = 1500;
/** What arrives without being asked: results of jobs and reports of background tasks */
const UNASKED = ["job", "task"];

interface Current {
  id: string;
  userId: string;
  partId: string | null;
  partSince: Date | null;
}

const currentOf = (tx: Transaction, conversationId: string): Promise<Current> =>
  tx.conversation.findUniqueOrThrow({
    where: { id: conversationId },
    select: { id: true, userId: true, partId: true, partSince: true },
  });

/** Writes of one conversation line up behind this, so two messages at once cannot begin two parts */
async function lock(tx: Transaction, conversationId: string): Promise<void> {
  await tx.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
}

/** anything granted "for this conversation" must be dropped here too */
async function resetTalkState(tx: Transaction, conversationId: string): Promise<void> {
  await tx.conversation.update({
    where: { id: conversationId },
    data: { plan: Prisma.DbNull, confirmationLevel: "ask" },
  });
}

async function isRunning(tx: Transaction, conversationId: string, now: Date): Promise<boolean> {
  const running = await tx.agentRun.count({
    where: {
      conversationId,
      status: { in: ["queued", "running"] },
      createdAt: { gt: new Date(now.getTime() - WORK_WINDOW_MS) },
    },
  });
  return running > 0;
}

/** A run is going, a card or a plan of this part waits, or work goes on in the background */
async function isBusy(tx: Transaction, current: Current, now: Date): Promise<boolean> {
  if (await isRunning(tx, current.id, now)) return true;
  if (
    (await tx.backgroundTask.count({ where: { conversationId: current.id, status: "active" } })) > 0
  )
    return true;
  const since = new Date(now.getTime() - CARD_WINDOW_MS);
  const triggers = await tx.message.findMany({
    where: { conversationId: current.id, partId: current.partId, createdAt: { gt: since } },
    select: { id: true },
  });
  if (triggers.length === 0) return false;
  const held = await tx.toolCall.count({
    where: {
      run: { conversationId: current.id, triggerMessageId: { in: triggers.map((row) => row.id) } },
      OR: [
        { status: "pending", createdAt: { gt: since } },
        {
          status: "ok",
          createdAt: { gt: new Date(now.getTime() - WORK_WINDOW_MS) },
          output: { string_contains: BACKGROUND_STATUS },
        },
      ],
    },
  });
  return held > 0;
}

async function beginPart(
  tx: Transaction,
  current: Current,
  reason: "silence" | "manual",
  now: Date,
): Promise<string> {
  const part = await tx.conversationPart.create({
    data: {
      userId: current.userId,
      conversationId: current.id,
      previousId: current.partId,
      reason,
      createdAt: now,
    },
    select: { id: true },
  });
  await tx.conversation.update({
    where: { id: current.id },
    data: { partId: part.id, partSince: null },
  });
  await resetTalkState(tx, current.id);
  return part.id;
}

/** after a long silence a new part starts and unread job results move into it */
export async function partForOwnerMessage(
  tx: Transaction,
  conversationId: string,
  now: Date = new Date(),
): Promise<{ partId: string | null; startedId: string | null }> {
  await lock(tx, conversationId);
  const current = await currentOf(tx, conversationId);
  const same = { partId: current.partId, startedId: null };
  const { newPartAfterHours: afterHours } = await tx.user.findUniqueOrThrow({
    where: { id: current.userId },
    select: { newPartAfterHours: true },
  });
  if (afterHours === null) return same;
  const talk = await tx.message.findFirst({
    where: { conversationId, partId: current.partId, channel: { notIn: UNASKED } },
    orderBy: { id: "desc" },
    select: { id: true, createdAt: true },
  });
  const state = { afterHours, lastTalkAt: talk?.createdAt ?? null, resumedAt: current.partSince };
  if (!talk || !silenceEndsPart(state, now) || (await isBusy(tx, current, now))) return same;
  const partId = await beginPart(tx, current, "silence", now);
  await tx.message.updateMany({
    where: {
      conversationId,
      partId: current.partId,
      channel: { in: UNASKED },
      id: { gt: talk.id },
      createdAt: { gt: new Date(now.getTime() - afterHours * HOUR_MS) },
    },
    data: { partId },
  });
  return { partId, startedId: partId };
}

async function assertIdle(tx: Transaction, conversationId: string, now: Date): Promise<void> {
  if (await isRunning(tx, conversationId, now)) throw new AppError(AgentErrors.CONVERSATION_BUSY);
}

/** "New conversation" by hand; an empty part is already new and nothing happens */
export function startPart(
  prisma: Database,
  conversationId: string,
  now: Date = new Date(),
): Promise<{ partId: string | null; started: boolean }> {
  return prisma.$transaction(async (tx) => {
    await lock(tx, conversationId);
    const current = await currentOf(tx, conversationId);
    const said = await tx.message.count({ where: { conversationId, partId: current.partId } });
    if (said === 0) return { partId: current.partId, started: false };
    await assertIdle(tx, conversationId, now);
    return { partId: await beginPart(tx, current, "manual", now), started: true };
  });
}

/** Makes a part the current one; on the current part it only restarts the count of the silence */
async function moveTo(
  tx: Transaction,
  current: Current,
  partId: string | null,
  now: Date,
): Promise<void> {
  await tx.conversation.update({ where: { id: current.id }, data: { partId, partSince: now } });
  if (partId !== current.partId) await resetTalkState(tx, current.id);
}

/** The part a message belongs to becomes the current one */
export function continuePartOf(
  prisma: Database,
  conversationId: string,
  messageId: string,
  now: Date = new Date(),
): Promise<{ partId: string | null; moved: boolean }> {
  return prisma.$transaction(async (tx) => {
    await lock(tx, conversationId);
    const current = await currentOf(tx, conversationId);
    const message = await tx.message.findFirst({
      where: { id: messageId, conversationId },
      select: { partId: true },
    });
    if (!message) throw new AppError(CommonErrors.NOT_FOUND);
    const moved = message.partId !== current.partId;
    if (moved) await assertIdle(tx, conversationId, now);
    await moveTo(tx, current, message.partId, now);
    return { partId: message.partId, moved };
  });
}

/** A decision on a card carries on the talk the card was made in, whichever part is current by now */
export async function partOfRun(
  tx: Transaction,
  conversationId: string,
  runId: string,
  now: Date = new Date(),
): Promise<string | null> {
  await lock(tx, conversationId);
  const current = await currentOf(tx, conversationId);
  const run = await tx.agentRun.findFirst({
    where: { id: runId, conversationId },
    select: { triggerMessageId: true },
  });
  const trigger =
    run &&
    (await tx.message.findFirst({
      where: { id: run.triggerMessageId, conversationId },
      select: { partId: true },
    }));
  // a card of a job's result waits here although its run belongs to the job
  if (!trigger) return current.partId;
  await moveTo(tx, current, trigger.partId, now);
  return trigger.partId;
}

/** merges the new part back into the previous one */
export function rejoinPreviousPart(
  prisma: Database,
  conversationId: string,
  partId: string,
  now: Date = new Date(),
): Promise<void> {
  return prisma.$transaction(async (tx) => {
    await lock(tx, conversationId);
    const current = await currentOf(tx, conversationId);
    const part = await tx.conversationPart.findFirst({ where: { id: partId, conversationId } });
    if (!part || current.partId !== partId) throw new AppError(AgentErrors.CONVERSATION_PART_MOVED);
    await tx.message.updateMany({
      where: { conversationId, partId },
      data: { partId: part.previousId },
    });
    const kept =
      part.previousId === null
        ? await tx.conversation.findUniqueOrThrow({ where: { id: conversationId } })
        : await tx.conversationPart.findUniqueOrThrow({ where: { id: part.previousId } });
    const toolGroups = [...new Set([...kept.toolGroups, ...part.toolGroups])];
    if (part.previousId !== null)
      await tx.conversationPart.update({ where: { id: part.previousId }, data: { toolGroups } });
    await tx.conversation.update({
      where: { id: conversationId },
      data: {
        partId: part.previousId,
        partSince: now,
        ...(part.previousId === null && { toolGroups }),
      },
    });
    await tx.conversationPart.delete({ where: { id: partId } });
  });
}

const outside = (partId: string | null): Prisma.MessageWhereInput =>
  partId === null
    ? { partId: { not: null } }
    : { OR: [{ partId: null }, { partId: { not: partId } }] };

/** Whether the main conversation has anything the prompt of this part does not hold */
export async function hasEarlierTalk(
  prisma: Database,
  conversationId: string,
  partId: string | null,
  beforeMessageId: string,
): Promise<boolean> {
  const found = await prisma.message.findFirst({
    where: { conversationId, id: { lt: beforeMessageId }, ...outside(partId) },
    select: { id: true },
  });
  return found !== null;
}

/** The other parts of the main conversation, read from the newest back */
export const earlierTalk = (
  prisma: Database,
  conversationId: string,
  partId: string | null,
): EarlierTalk => ({
  async read({ limit, before }) {
    const rows = await prisma.message.findMany({
      where: {
        conversationId,
        channel: { not: "decision" },
        ...(before !== undefined && { id: { lt: before } }),
        ...outside(partId),
      },
      orderBy: { id: "desc" },
      take: limit + 1,
      select: { id: true, role: true, text: true, createdAt: true, partId: true },
    });
    return {
      hasMore: rows.length > limit,
      messages: rows
        .slice(0, limit)
        .toReversed()
        .map((row) => ({
          id: row.id,
          part: row.partId ?? "first",
          role: row.role,
          at: row.createdAt,
          text:
            row.text.length <= EARLIER_LINE_CHARS
              ? row.text
              : `${row.text.slice(0, EARLIER_LINE_CHARS)}...`,
        })),
    };
  },
});
