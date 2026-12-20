import { z } from "zod";
import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";
import { ACCOUNT_NAME_FIELDS, accountLabel } from "./names.ts";
import { sendShareNotice } from "./notices.ts";

// an owner who asked to hear of changes gets one notice an hour per grant, counting them

const hourOf = (at: Date): string => at.toISOString().slice(0, 13);

/** called after an editor's write was done and logged; silent unless the owner switched it on for this grant */
export async function tellOwnerOfChange(
  prisma: Database,
  grantId: string,
  recipientId: string,
  now: Date = new Date(),
): Promise<void> {
  await runAsSystem(async () => {
    const row = await prisma.shareGrant.findFirst({
      where: { id: grantId, recipientId, state: "active", notifyOwner: true },
      include: { recipient: { select: ACCOUNT_NAME_FIELDS } },
    });
    if (!row) return;
    const key = `share-changed:${row.id}:${hourOf(now)}`;
    const counted = await prisma.notification.findFirst({
      where: { userId: row.ownerId, source: "core", dedupeKey: key },
      select: { ref: true },
    });
    const before = z.object({ count: z.number() }).safeParse(counted?.ref).data?.count ?? 0;
    await sendShareNotice(prisma, {
      userId: row.ownerId,
      notice: "changed",
      otherName: accountLabel(row.recipient),
      subject: { title: null, kindTitle: { ru: "Общий доступ", en: "Shared access" } },
      grantId: row.id,
      changes: { key, count: before + 1 },
    });
  });
}
