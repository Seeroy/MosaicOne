import { type Database, runAsSystem } from "@mosaic/core";

/** The Telegram ids of every account that may talk to the bot */
export async function activeTelegramIds(prisma: Database): Promise<bigint[]> {
  const users = await runAsSystem(() =>
    prisma.user.findMany({ where: { blockedAt: null }, select: { telegramId: true } }),
  );
  return users.map((user) => user.telegramId);
}

/** the accounts that may not have every module, so their command menu is their own */
export function ordinaryAccounts(
  prisma: Database,
  userId?: string,
): Promise<Array<{ id: string; telegramId: bigint }>> {
  return runAsSystem(() =>
    prisma.user.findMany({
      where: { blockedAt: null, role: "user", ...(userId !== undefined && { id: userId }) },
      select: { id: true, telegramId: true },
    }),
  );
}
