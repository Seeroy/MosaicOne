import { runAsSystem } from "../context/request-context.ts";
import { AppError } from "../errors/app-error.ts";
import { CommonErrors } from "../errors/error-catalog.ts";
import type { Database } from "../db/user-scope.ts";
import { ACCOUNT_NAME_FIELDS, type NamedAccount } from "./names.ts";
import { settleOffer } from "./notices.ts";

/** a sender the account does not want offers from: they are refused as if the account were not there */
export async function isMutedBy(
  prisma: Pick<Database, "shareMute">,
  recipientId: string,
  senderId: string,
): Promise<boolean> {
  const found = await runAsSystem(() =>
    prisma.shareMute.count({ where: { recipientId, senderId } }),
  );
  return found > 0;
}

/** Offers that wait from the sender are taken away with their notices; what was accepted stays */
export async function muteSender(
  prisma: Database,
  recipientId: string,
  senderId: string,
): Promise<void> {
  if (recipientId === senderId) throw new AppError(CommonErrors.NOT_FOUND);
  await runAsSystem(async () => {
    const sender = await prisma.user.count({ where: { id: senderId } });
    if (sender === 0) throw new AppError(CommonErrors.NOT_FOUND);
    await prisma.shareMute.upsert({
      where: { recipientId_senderId: { recipientId, senderId } },
      create: { recipientId, senderId },
      update: {},
    });
    const waiting = await prisma.shareGrant.findMany({
      where: { ownerId: senderId, recipientId, state: "offered" },
      select: { id: true },
    });
    for (const { id } of waiting) {
      await prisma.shareGrant.deleteMany({ where: { id, state: "offered" } });
      await settleOffer(prisma, recipientId, id);
    }
  });
}

export async function unmuteSender(
  prisma: Database,
  recipientId: string,
  senderId: string,
): Promise<void> {
  const { count } = await runAsSystem(() =>
    prisma.shareMute.deleteMany({ where: { recipientId, senderId } }),
  );
  if (count === 0) throw new AppError(CommonErrors.NOT_FOUND);
}

export async function mutedSenders(prisma: Database, recipientId: string): Promise<NamedAccount[]> {
  const rows = await runAsSystem(() =>
    prisma.shareMute.findMany({
      where: { recipientId },
      orderBy: { id: "asc" },
      include: { sender: { select: ACCOUNT_NAME_FIELDS } },
    }),
  );
  return rows.map((row) => row.sender);
}
