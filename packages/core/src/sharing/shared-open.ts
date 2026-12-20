import type { Prisma } from "@mosaic/db";
import type { Database } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import { CORE_SPACE, type LiveShare, liveShares } from "./access.ts";
import { shareOpening } from "./entry.ts";
import { ShareErrors } from "./errors.ts";
import type { SharedAccess } from "./shared-scope.ts";

// what the core itself keeps and shares (a calendar) is opened here, with the same gates a module has (ADR-0079)

/** what the person or the assistant may use right now; nothing when the entry opens nothing */
export async function receivedOfCore(
  prisma: Database,
  userId: string,
  kind: string,
  options: { inBrief?: boolean } = {},
): Promise<LiveShare[]> {
  const entry = shareOpening();
  if (!entry) return [];
  const found = await liveShares(prisma, userId, {
    space: CORE_SPACE,
    kind,
    ...(entry.assistant && { assistant: true }),
    ...(options.inBrief && { inBrief: true }),
  });
  if (found.length > 0 && entry.seen) entry.seen.opened = true;
  return found;
}

/** the grant as the scoping of the models reads it */
export const accessOfShare = (userId: string, share: LiveShare): SharedAccess => ({
  grantId: share.grantId,
  recipientId: userId,
  ownerId: share.ownerId,
  ownerName: share.ownerName,
  resourceId: share.resourceId,
  level: share.level,
});

/** one received thing for reading or writing; null when nobody shared it with this account, or not any more */
export async function openOfCore(
  prisma: Database,
  userId: string,
  target: { kind: string; resourceId: string; write: boolean },
): Promise<SharedAccess | null> {
  const found = (await receivedOfCore(prisma, userId, target.kind)).find(
    (share) => share.resourceId === target.resourceId,
  );
  if (!found) return null;
  if (target.write && !(shareOpening()?.write === true && found.level === "write")) {
    throw new AppError(ShareErrors.SHARE_READ_ONLY);
  }
  return accessOfShare(userId, found);
}

/** A writer's words come back in the owner's reads, so the writes after such a read keep their cards */
export async function noteSharedWriters(
  prisma: Pick<Database, "shareGrant">,
  where: Prisma.ShareGrantWhereInput,
): Promise<void> {
  const seen = shareOpening()?.seen;
  if (!seen || seen.opened) return;
  const writers = await prisma.shareGrant.count({
    where: { ...where, level: "write", state: "active" },
  });
  if (writers > 0) seen.opened = true;
}
