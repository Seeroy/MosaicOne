import { runAsSystem } from "../context/request-context.ts";
import { ACCOUNT_NAME_FIELDS, accountLabel } from "./names.ts";
import { dropUnsentOffer, sendShareNotice, type ShareWords } from "./notices.ts";
import { recordShareStep } from "./trail.ts";
import type { SharingStore } from "./store.ts";

// what happens to grants when the thing they name goes away: deleted data, a removed package

export interface EndedShares {
  /** whose account lets go; absent for a package removed from the hub */
  accountId?: string | undefined;
  /** one space only; absent: every one */
  space?: string | undefined;
  /** kinds of the space an update no longer declares */
  kinds?: readonly string[] | undefined;
  /** one thing of those kinds, when it is deleted */
  resourceId?: string | undefined;
}

const THING: ShareWords = { ru: "Общие данные удалены", en: "The shared data was deleted" };

/** how many other people lose access, for a confirmation to say before anything is deleted */
export async function peopleLosingAccess(
  prisma: Pick<SharingStore, "shareGrant">,
  ownerId: string,
  space?: string,
): Promise<number> {
  const rows = await prisma.shareGrant.findMany({
    where: { ownerId, state: "active", ...(space !== undefined && { space }) },
    distinct: ["recipientId"],
    select: { recipientId: true },
  });
  return rows.length;
}

/** grants given are on what went away; `received` also gives up what others gave this account */
export async function endShares(
  prisma: SharingStore,
  { accountId, space, kinds, resourceId }: EndedShares,
  options: { received?: boolean } = {},
): Promise<number> {
  const within = {
    ...(space !== undefined && { space }),
    ...(kinds !== undefined && { kind: { in: [...kinds] } }),
    ...(resourceId !== undefined && { resourceId }),
  };
  const sides =
    accountId === undefined
      ? [{}]
      : [{ ownerId: accountId }, ...(options.received ? [{ recipientId: accountId }] : [])];
  const include = {
    owner: { select: ACCOUNT_NAME_FIELDS },
    recipient: { select: ACCOUNT_NAME_FIELDS },
  } as const;
  return runAsSystem(async () => {
    const rows = await prisma.shareGrant.findMany({
      where: { ...within, OR: sides },
      include,
    });
    for (const row of rows) {
      const { count } = await prisma.shareGrant.deleteMany({ where: { id: row.id } });
      if (count === 0) continue;
      const names = { owner: accountLabel(row.owner), recipient: accountLabel(row.recipient) };
      await recordShareStep(prisma, {
        grant: row,
        step: "end",
        actorId: accountId ?? null,
        names,
        title: null,
      });
      await dropUnsentOffer(prisma, row.recipientId, row.id);
      const gaveUp = accountId === row.recipientId;
      await sendShareNotice(prisma, {
        userId: gaveUp ? row.ownerId : row.recipientId,
        notice: "ended",
        otherName: gaveUp ? names.recipient : names.owner,
        subject: { title: null, kindTitle: THING },
        grantId: row.id,
      });
    }
    return rows.length;
  });
}

/** an update made a kind show more: whoever gave access to a thing of it hears of that */
export async function tellOwnersWidened(
  prisma: SharingStore,
  space: string,
  kind: { kind: string; title: ShareWords },
): Promise<void> {
  await runAsSystem(async () => {
    const rows = await prisma.shareGrant.findMany({
      where: { space, kind: kind.kind },
      include: { recipient: { select: ACCOUNT_NAME_FIELDS } },
    });
    for (const row of rows) {
      await sendShareNotice(prisma, {
        userId: row.ownerId,
        notice: "widened",
        otherName: accountLabel(row.recipient),
        subject: { title: null, kindTitle: kind.title },
        grantId: row.id,
      });
    }
  });
}
