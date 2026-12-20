import { type Database, readLimits, runAsSystem, slotsOfOne, type Transaction } from "@mosaic/core";
import { cardReplyOf } from "../card-reply.ts";
import { draftReplyOf } from "../reply-notes.ts";

// a chat holds one run at a time: the oldest unfinished one goes, messages written meanwhile wait (spec 4.2)

const UNFINISHED = ["queued", "running"] as const;

/** how many answers of chats the workers write at once; the queue of the worker is this wide */
export const RUN_SLOTS = 4;

/** a run that is being written, or one a worker has taken and is about to write */
const HELD = [
  { status: "running" as const },
  { status: "queued" as const, heartbeatAt: { not: null } },
];

/** the answers an account may have written at once; further ones wait for their turn (ADR-0078) */
async function runCap(prisma: Database, userId: string): Promise<number> {
  const limits = await readLimits(prisma, userId);
  // whatever an account is given, one slot stays for the others
  const share = await slotsOfOne(prisma, RUN_SLOTS);
  return Math.min(share, limits?.concurrentRuns ?? share);
}

/** A run waiting for its provider holds no slot, up to the account's limit, so waiting opens no endless runs */
async function heldBy(
  prisma: Database | Transaction,
  userId: string,
  cap: number,
  except?: string,
): Promise<number> {
  const mine = {
    userId,
    ...(except !== undefined && { id: { not: except } }),
    conversation: { kind: { in: ["main" as const, "chat" as const] } },
  };
  const held = await prisma.agentRun.count({ where: { ...mine, OR: HELD } });
  const waiting = await prisma.agentRun.count({
    where: { ...mine, status: "running", waiting: true },
  });
  return held - waiting + Math.max(0, waiting - cap);
}

/** told by the worker while a run waits to ask its provider again */
export async function markWaiting(
  prisma: Database,
  runId: string,
  waiting: boolean,
): Promise<void> {
  await runAsSystem(() => prisma.agentRun.updateMany({ where: { id: runId }, data: { waiting } }));
}

/** Whether another run of the conversation has to end before this one may start */
export async function waitsForTurn(
  prisma: Database | Transaction,
  conversationId: string,
  runId: string,
): Promise<boolean> {
  const ahead = await prisma.agentRun.count({
    where: {
      conversationId,
      id: { not: runId },
      OR: [{ status: "running" }, { status: "queued", id: { lt: runId } }],
    },
  });
  return ahead > 0;
}

/** a reply to a card or a draft is about that one thing, so it is answered on its own */
const aboutOneThing = (parts: unknown): boolean =>
  cardReplyOf(parts) !== null || draftReplyOf(parts) !== null;

/** The caller holds the lock of the conversation, which `claimTurn` takes too */
export async function runToJoin(
  tx: Transaction,
  conversationId: string,
  message: { channel: string; partId: string | null; parts: unknown },
): Promise<string | null> {
  const newest = await tx.agentRun.findFirst({
    where: { conversationId, status: { in: [...UNFINISHED] } },
    orderBy: { id: "desc" },
    select: { id: true, status: true, heartbeatAt: true, triggerMessageId: true },
  });
  if (newest?.status !== "queued" || newest.heartbeatAt !== null) return null;
  const first = await tx.message.findFirst({
    where: { id: newest.triggerMessageId },
    select: { runId: true, channel: true, partId: true, parts: true },
  });
  // a run that answers an earlier message again takes nothing new
  if (first?.runId !== newest.id) return null;
  if (first.channel !== message.channel || first.partId !== message.partId) return null;
  return aboutOneThing(first.parts) || aboutOneThing(message.parts) ? null : newest.id;
}

/** Takes the turn of a queued run; false while it has to wait for its chat or for its account */
export async function claimTurn(prisma: Database, runId: string): Promise<boolean> {
  const owner = await runAsSystem(() =>
    prisma.agentRun.findUnique({ where: { id: runId }, select: { userId: true } }),
  );
  if (!owner) return false;
  const cap = await runCap(prisma, owner.userId);
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      // claims of one account line up, so runs side by side cannot all pass under its cap
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${owner.userId}, 80))`;
      const [run] = await tx.$queryRaw<Array<{ conversationId: string; kind: string }>>`
        SELECT c.id AS "conversationId", c.kind::text AS kind
        FROM agent_run r JOIN conversation c ON c.id = r.conversation_id
          JOIN "user" u ON u.id = r.user_id
        WHERE r.id = ${runId}::uuid AND u.blocked_at IS NULL
        FOR UPDATE OF c`;
      if (!run) return false;
      // jobs and tasks start their own runs one at a time
      if (run.kind !== "main" && run.kind !== "chat") return true;
      if (await waitsForTurn(tx, run.conversationId, runId)) return false;
      if ((await heldBy(tx, owner.userId, cap, runId)) >= cap) return false;
      // from here on no further message joins the run
      await tx.$executeRaw`UPDATE agent_run SET heartbeat_at = now(), waiting = false WHERE id = ${runId}::uuid AND status = 'queued'`;
      return true;
    }),
  );
}

interface Waiting {
  id: string;
  userId: string;
}

/** Alternates between accounts, so a long queue of one does not stand before the rest */
export async function runsDue(prisma: Database): Promise<string[]> {
  const rows = await runAsSystem(
    () => prisma.$queryRaw<Waiting[]>`
      SELECT head.id, head.user_id AS "userId" FROM (
        SELECT DISTINCT ON (r.conversation_id) r.id, r.user_id, r.status, r.heartbeat_at
        FROM agent_run r JOIN conversation c ON c.id = r.conversation_id
          JOIN "user" u ON u.id = r.user_id
        WHERE r.status IN ('queued', 'running') AND c.kind IN ('main', 'chat') AND u.blocked_at IS NULL
        ORDER BY r.conversation_id, (r.status = 'running') DESC, r.id
      ) head
      WHERE head.status = 'queued' AND head.heartbeat_at IS NULL
      ORDER BY head.id`,
  );
  const due: Array<{ id: string; turn: number }> = [];
  for (const userId of new Set(rows.map((row) => row.userId))) {
    const cap = await runCap(prisma, userId);
    const held = await runAsSystem(() => heldBy(prisma, userId, cap));
    const room = Math.max(0, cap - held);
    const own = rows.filter((row) => row.userId === userId).slice(0, room);
    due.push(...own.map((row, index) => ({ id: row.id, turn: held + index })));
  }
  return due.toSorted((a, b) => a.turn - b.turn || a.id.localeCompare(b.id)).map((row) => row.id);
}
