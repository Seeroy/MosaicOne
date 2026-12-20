import { recordAudit } from "../audit/audit.ts";
import { RequestContext } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import { CommonErrors } from "../errors/error-catalog.ts";
import type { RateLimiter } from "../redis/rate-limiter.ts";
import type { SharedAccess } from "./shared-scope.ts";

/** writes into what one grant opened per minute, so one editor cannot flood an owner's events and notices */
export const GRANT_WRITES_PER_MINUTE = 120;

export async function takeGrantWrite(limiter: RateLimiter, grantId: string): Promise<void> {
  const hit = await limiter.hit(
    { name: "share:write", max: GRANT_WRITES_PER_MINUTE, windowSeconds: 60 },
    grantId,
  );
  if (hit.allowed) return;
  throw new AppError(CommonErrors.RATE_LIMITED, {
    params: { limit: GRANT_WRITES_PER_MINUTE, retryAfterSeconds: hit.retryAfterSeconds },
  });
}

export interface SharedWrite {
  action: string;
  category: string;
  resourceType: string;
  resourceId: string;
  resourceName: string;
  /** how the recipient is called to the owner */
  recipientName: string;
}

/** the line of the owner's log for a write of a recipient; the recipient's own line names the owner */
export async function recordSharedWrite(
  prisma: Pick<Database, "auditLog">,
  access: SharedAccess,
  write: SharedWrite,
): Promise<void> {
  const store = RequestContext.current();
  await recordAudit(prisma, {
    userId: access.ownerId,
    action: write.action,
    category: write.category,
    source: store?.channel ?? "web",
    actor: "system",
    resourceType: write.resourceType,
    resourceId: write.resourceId,
    resourceName: write.resourceName,
    details: {
      by: write.recipientName,
      byId: access.recipientId,
      shared: access.resourceId,
    },
    result: "success",
  });
}
