import { moduleRefusal } from "../access/module-access.ts";
import { takeAccountRate } from "../access/rates.ts";
import { LimitErrors } from "../access/limits.ts";
import { readLimits, requireRight } from "../access/rights.ts";
import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import { CommonErrors } from "../errors/error-catalog.ts";
import type { RateLimiter } from "../redis/rate-limiter.ts";
import { CORE_SPACE, ownerMayServe, type ShareLevel } from "./access.ts";
import { ShareErrors } from "./errors.ts";
import { isMutedBy } from "./mutes.ts";
import { ACCOUNT_NAME_FIELDS, accountLabel } from "./names.ts";
import {
  dropUnsentOffer,
  sendShareNotice,
  settleOffer,
  type ShareNotice,
  type ShareSubject,
} from "./notices.ts";
import { recordShareStep, type SharedRow, type ShareStep } from "./trail.ts";

// every write of a grant is here: only the owner gives and takes back, only the recipient answers and leaves

export interface ShareDeps {
  prisma: Database;
  limiter: RateLimiter;
  /** what the thing of a grant is called, asked of whoever keeps it: the core stores no title */
  subject(grant: SharedRow): Promise<ShareSubject>;
}

export interface ShareOffer {
  recipientId: string;
  space: string;
  kind: string;
  resourceId: string;
  assistant: boolean;
  /** read when absent */
  level?: ShareLevel | undefined;
}

const notFound = (): AppError => new AppError(CommonErrors.NOT_FOUND);

const SIDES = {
  owner: { select: ACCOUNT_NAME_FIELDS },
  recipient: { select: ACCOUNT_NAME_FIELDS },
} as const;

async function rowOf(
  prisma: Database,
  where: { id: string; ownerId?: string; recipientId?: string },
) {
  const row = await prisma.shareGrant.findFirst({ where, include: SIDES });
  if (!row) throw notFound();
  return row;
}

type Row = Awaited<ReturnType<typeof rowOf>>;

const namesOf = (row: Row): { owner: string; recipient: string } => ({
  owner: accountLabel(row.owner),
  recipient: accountLabel(row.recipient),
});

interface Step {
  step: ShareStep;
  actorId: string;
  subject: ShareSubject;
  notice?: ShareNotice | undefined;
  assistant?: boolean | undefined;
  level?: ShareLevel | undefined;
  notifyOwner?: boolean | undefined;
}

/** the log of both sides and a notice to the one who did not do it */
async function tell(deps: ShareDeps, row: Row, change: Step): Promise<void> {
  const names = namesOf(row);
  await recordShareStep(deps.prisma, {
    grant: row,
    step: change.step,
    actorId: change.actorId,
    names,
    title: change.subject.title,
    ...(change.assistant !== undefined && { assistant: change.assistant }),
    ...(change.level !== undefined && { level: change.level }),
    ...(change.notifyOwner !== undefined && { notifyOwner: change.notifyOwner }),
  });
  if (!change.notice) return;
  const byOwner = change.actorId === row.ownerId;
  await sendShareNotice(deps.prisma, {
    userId: byOwner ? row.recipientId : row.ownerId,
    notice: change.notice,
    otherName: byOwner ? names.owner : names.recipient,
    subject: change.subject,
    grantId: row.id,
    ...(change.notice === "offered" && { assistant: row.assistant, level: row.level }),
  });
}

const alreadyGiven = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === "P2002";

/** under a lock of the owner, so offers sent at once cannot pass a ceiling together */
async function createWithinLimits(
  deps: ShareDeps,
  ownerId: string,
  offer: ShareOffer,
): Promise<string> {
  const { prisma, limiter } = deps;
  const limits = await readLimits(prisma, ownerId);
  const { recipientId, space, kind, resourceId } = offer;
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${ownerId}, 79))`;
      const same = { recipientId, space, kind, resourceId };
      if ((await tx.shareGrant.count({ where: same })) > 0) {
        throw new AppError(ShareErrors.SHARE_ALREADY_GIVEN);
      }
      if (limits) {
        if ((await tx.shareGrant.count({ where: { ownerId } })) >= limits.sharesGiven) {
          throw new AppError(LimitErrors.SHARES_LIMIT_REACHED, {
            params: { limit: limits.sharesGiven },
          });
        }
        const waiting = await tx.shareGrant.count({ where: { ownerId, state: "offered" } });
        if (waiting >= limits.shareOffersPending) {
          throw new AppError(LimitErrors.SHARE_OFFERS_PENDING_LIMIT, {
            params: { limit: limits.shareOffersPending },
          });
        }
      }
      await takeAccountRate({ prisma, limiter }, ownerId, "offers");
      const created = await tx.shareGrant.create({
        data: { ownerId, ...same, assistant: offer.assistant, level: offer.level ?? "read" },
        select: { id: true },
      });
      return created.id;
    }),
  );
}

/** the caller has made sure the thing is the owner's */
export async function offerShare(
  deps: ShareDeps,
  ownerId: string,
  offer: ShareOffer,
): Promise<string> {
  const { prisma } = deps;
  await requireRight(prisma, ownerId, "sharing");
  if (offer.recipientId === ownerId) throw new AppError(ShareErrors.SHARE_WITH_SELF);
  const recipient = await prisma.user.findFirst({
    where: { id: offer.recipientId, blockedAt: null },
    select: { id: true },
  });
  // a muted sender gets the answer for an account that is not there
  if (!recipient || (await isMutedBy(prisma, offer.recipientId, ownerId))) throw notFound();
  let id: string;
  try {
    id = await createWithinLimits(deps, ownerId, offer);
  } catch (error: unknown) {
    throw alreadyGiven(error) ? new AppError(ShareErrors.SHARE_ALREADY_GIVEN) : error;
  }
  const row = await rowOf(prisma, { id, ownerId });
  await tell(deps, row, {
    step: "offer",
    actorId: ownerId,
    subject: await deps.subject(row),
    notice: "offered",
    assistant: row.assistant,
    level: row.level,
  });
  return id;
}

async function requireAcceptable(prisma: Database, row: Row): Promise<void> {
  const refusal =
    row.space === CORE_SPACE ? null : await moduleRefusal(prisma, row.recipientId, row.space);
  if (refusal) throw refusal;
  const owner = await prisma.user.count({ where: { id: row.ownerId, blockedAt: null } });
  if (owner === 0 || !(await ownerMayServe(prisma, row.ownerId, row.space))) {
    throw new AppError(ShareErrors.SHARE_UNAVAILABLE);
  }
}

export async function acceptShare(
  deps: ShareDeps,
  recipientId: string,
  grantId: string,
): Promise<void> {
  const { prisma } = deps;
  const row = await rowOf(prisma, { id: grantId, recipientId });
  await requireAcceptable(prisma, row);
  const { count } = await prisma.shareGrant.updateMany({
    where: { id: grantId, recipientId, state: "offered" },
    data: { state: "active", acceptedAt: new Date() },
  });
  if (count === 0) throw notFound();
  await settleOffer(prisma, recipientId, grantId);
  await tell(deps, row, {
    step: "accept",
    actorId: recipientId,
    subject: await deps.subject(row),
    notice: "accepted",
  });
}

/** declining, leaving and revoking delete the row, the history of it is the audit log */
async function remove(deps: ShareDeps, row: Row, change: Omit<Step, "subject">): Promise<void> {
  const subject = await deps.subject(row);
  const { count } = await deps.prisma.shareGrant.deleteMany({
    where: { id: row.id, state: row.state },
  });
  // answered or taken back meanwhile: what was asked about is not what is there
  if (count === 0) throw notFound();
  await tell(deps, row, { ...change, subject });
}

export async function declineShare(
  deps: ShareDeps,
  recipientId: string,
  grantId: string,
): Promise<void> {
  const row = await rowOf(deps.prisma, { id: grantId, recipientId });
  if (row.state !== "offered") throw notFound();
  await settleOffer(deps.prisma, recipientId, grantId);
  await remove(deps, row, { step: "decline", actorId: recipientId, notice: "declined" });
}

export async function leaveShare(
  deps: ShareDeps,
  recipientId: string,
  grantId: string,
): Promise<void> {
  const row = await rowOf(deps.prisma, { id: grantId, recipientId });
  if (row.state !== "active") throw notFound();
  await remove(deps, row, { step: "leave", actorId: recipientId, notice: "left" });
}

export async function revokeShare(
  deps: ShareDeps,
  ownerId: string,
  grantId: string,
): Promise<void> {
  const row = await rowOf(deps.prisma, { id: grantId, ownerId });
  const offered = row.state === "offered";
  await remove(deps, row, {
    step: "revoke",
    actorId: ownerId,
    notice: offered ? "withdrawn" : "revoked",
  });
  if (offered) await dropUnsentOffer(deps.prisma, row.recipientId, grantId);
}

/** the owner's switch "the assistant of this person may read it" */
export async function setShareAssistant(
  deps: ShareDeps,
  ownerId: string,
  grantId: string,
  assistant: boolean,
): Promise<void> {
  const row = await rowOf(deps.prisma, { id: grantId, ownerId });
  if (row.assistant === assistant) return;
  await deps.prisma.shareGrant.updateMany({ where: { id: grantId, ownerId }, data: { assistant } });
  await tell(deps, row, {
    step: "assistant",
    actorId: ownerId,
    subject: await deps.subject(row),
    assistant,
  });
}

/** the owner raises a grant to editing or takes it back to reading; the screens read the new level at once */
export async function setShareLevel(
  deps: ShareDeps,
  ownerId: string,
  grantId: string,
  level: ShareLevel,
): Promise<void> {
  const row = await rowOf(deps.prisma, { id: grantId, ownerId });
  if (row.level === level) return;
  await deps.prisma.shareGrant.updateMany({ where: { id: grantId, ownerId }, data: { level } });
  await tell(deps, row, {
    step: "level",
    actorId: ownerId,
    subject: await deps.subject(row),
    level,
    // an offer that was not answered yet shows the new level when it is read, a notice would only repeat it
    ...(row.state === "active" && { notice: level === "write" ? "levelRaised" : "levelLowered" }),
  });
}

/** the owner's switch "tell me when this person changes what lies inside" */
export async function setShareNotifyOwner(
  deps: ShareDeps,
  ownerId: string,
  grantId: string,
  notifyOwner: boolean,
): Promise<void> {
  const row = await rowOf(deps.prisma, { id: grantId, ownerId });
  if (row.notifyOwner === notifyOwner) return;
  await deps.prisma.shareGrant.updateMany({
    where: { id: grantId, ownerId },
    data: { notifyOwner },
  });
  await tell(deps, row, {
    step: "notify",
    actorId: ownerId,
    subject: await deps.subject(row),
    notifyOwner,
  });
}

/** the recipient's own switch "count it in my calendar and my free time"; the owner is not told */
export async function setShareInBrief(
  deps: ShareDeps,
  recipientId: string,
  grantId: string,
  inBrief: boolean,
): Promise<void> {
  const { count } = await deps.prisma.shareGrant.updateMany({
    where: { id: grantId, recipientId, state: "active" },
    data: { inBrief },
  });
  if (count === 0) throw notFound();
}
