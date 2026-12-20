import { type Database, runAsSystem } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { BATCH } from "./batch.ts";

export interface PendingNotification {
  id: string;
  userId: string;
  telegramId: bigint;
  /** the language of the owner's profile */
  language: string;
  title: string;
  body: string;
  /** passes quiet hours; also the sign of a message that is not for snoozing (a security notice) */
  critical: boolean;
  /** passes quiet hours and focus as well, but stays an ordinary message: an explicit reminder */
  urgent: boolean;
  /** "mod:<slug>", "core", "job": who made it, set by the core and never by a module */
  source: string;
  /** what the notification points at, as its maker stored it */
  ref: Prisma.JsonValue;
  /** the buttons its maker asked for */
  actions: Prisma.JsonValue;
  /** the Telegram message an earlier version of this notification became, to be edited */
  telegramMessageId: number | null;
  /** names the version that was claimed: a row rewritten meanwhile is still to be sent */
  createdAt: Date;
  /** this one is the last time it is tried */
  lastAttempt: boolean;
}

/** `ref.type` values whose Telegram message has buttons from live data, only the bot process sends them (ADR-0031) */
export const INTERACTIVE_REF_TYPES = [
  "draft",
  "job-result",
  "task-cards",
  "run-cards",
  "ask",
  "artifact",
] as const;

export interface ClaimFilter {
  /** `plain` leaves the interactive ones alone, `interactive` takes only them; absent takes everything */
  kind?: "plain" | "interactive" | undefined;
  /** only the critical and urgent ones, which may use a fallback channel */
  pressingOnly?: boolean | undefined;
  /** only the notifications of these users, for a channel that reaches nobody else */
  userIds?: readonly string[] | undefined;
}

const MAX_DELIVERY_ATTEMPTS = 5;

/** Counts the attempt before the send, so delivery is at-least-once and gives up after a few tries */
export async function claimUndelivered(
  prisma: Database,
  now: Date = new Date(),
  filter: ClaimFilter = {},
): Promise<PendingNotification[]> {
  const interactive = Prisma.sql`coalesce(n.ref->>'type', '') IN (${Prisma.join([...INTERACTIVE_REF_TYPES])})`;
  const kind =
    filter.kind === undefined
      ? Prisma.empty
      : filter.kind === "interactive"
        ? Prisma.sql`AND ${interactive}`
        : Prisma.sql`AND NOT (${interactive})`;
  const pressing = Prisma.sql`(n.critical OR n.urgent)`;
  const only = filter.pressingOnly ? Prisma.sql`AND ${pressing}` : Prisma.empty;
  if (filter.userIds?.length === 0) return [];
  const users = filter.userIds
    ? Prisma.sql`AND n.user_id IN (${Prisma.join(filter.userIds.map((id) => Prisma.sql`${id}::uuid`))})`
    : Prisma.empty;
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      // quiet hours and focus hold a notification back without spending an attempt; a pressing one ignores both
      const waiting = Prisma.sql`
        SELECT n.id, n.created_at,
          row_number() OVER (PARTITION BY n.user_id ORDER BY n.created_at) AS turn
        FROM notification n
        JOIN "user" u ON u.id = n.user_id
        LEFT JOIN notification_setting s ON s.user_id = n.user_id
        WHERE n.delivered_at IS NULL AND n.attempts < ${MAX_DELIVERY_ATTEMPTS}
          AND u.blocked_at IS NULL
          AND n.created_at > ${new Date(now.getTime() - 24 * 60 * 60 * 1000)}
          ${kind}
          ${only}
          ${users}
          AND (n.deliver_after IS NULL OR n.deliver_after <= ${now})
          -- a question of the hub and drafts of modules wait while Telegram still shows an answer, but never for long (ADR-0064)
          AND (
            coalesce(n.ref->>'type', '') NOT IN ('ask', 'draft') OR n.created_at <= ${new Date(now.getTime() - 15 * 60 * 1000)}
            OR NOT EXISTS (
              SELECT 1 FROM agent_run r
              WHERE r.user_id = n.user_id AND r.telegram_waits
                AND (r.finished_at IS NULL OR r.finished_at > ${new Date(now.getTime() - 60 * 1000)})
            )
          )
          AND (${pressing} OR NOT EXISTS (
            SELECT 1 FROM notification_hold h
            WHERE h.user_id = n.user_id AND h.source <> n.source AND h.until > ${now}
          ))
          AND (
            ${pressing} OR s.id IS NULL OR (
              (s.focus_until IS NULL OR s.focus_until <= ${now})
              AND NOT (
                s.quiet_enabled AND (
                  CASE WHEN s.quiet_from::time <= s.quiet_to::time
                    THEN (${now}::timestamptz AT TIME ZONE u.timezone)::time >= s.quiet_from::time
                      AND (${now}::timestamptz AT TIME ZONE u.timezone)::time < s.quiet_to::time
                    ELSE (${now}::timestamptz AT TIME ZONE u.timezone)::time >= s.quiet_from::time
                      OR (${now}::timestamptz AT TIME ZONE u.timezone)::time < s.quiet_to::time
                  END
                )
              )
            )
          )`;
      // the batch goes round the accounts: one with a long queue does not hold the others back
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        WITH waiting AS (${waiting})
        SELECT n.id FROM notification n JOIN waiting w ON w.id = n.id
        WHERE n.delivered_at IS NULL AND n.attempts < ${MAX_DELIVERY_ATTEMPTS}
        ORDER BY w.turn, w.created_at
        LIMIT ${BATCH}
        FOR UPDATE OF n SKIP LOCKED`;
      if (rows.length === 0) return [];
      const ids = rows.map((row) => row.id);
      await tx.notification.updateMany({
        where: { id: { in: ids } },
        data: { attempts: { increment: 1 } },
      });
      const claimed = await tx.notification.findMany({
        where: { id: { in: ids } },
        include: { user: { select: { telegramId: true, language: true } } },
      });
      // sent in the order they were chosen, so the accounts alternate on the way out too
      const inTurn = claimed.toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      return inTurn.map((row) => ({
        id: row.id,
        userId: row.userId,
        telegramId: row.user.telegramId,
        language: row.user.language,
        title: row.title,
        body: row.body,
        critical: row.critical,
        urgent: row.urgent,
        source: row.source,
        ref: row.ref,
        actions: row.actions,
        telegramMessageId: row.telegramMessageId === null ? null : Number(row.telegramMessageId),
        createdAt: row.createdAt,
        lastAttempt: row.attempts >= MAX_DELIVERY_ATTEMPTS,
      }));
    }),
  );
}

export async function markDelivered(
  prisma: Database,
  id: string,
  now: Date = new Date(),
  sent: { version?: Date | undefined; messageId?: number | undefined } = {},
): Promise<void> {
  await runAsSystem(async () => {
    if (sent.messageId !== undefined)
      await prisma.notification.updateMany({
        where: { id },
        data: { telegramMessageId: BigInt(sent.messageId) },
      });
    await prisma.notification.updateMany({
      where: { id, deliveredAt: null, ...(sent.version && { createdAt: sent.version }) },
      data: { deliveredAt: now },
    });
  });
}
