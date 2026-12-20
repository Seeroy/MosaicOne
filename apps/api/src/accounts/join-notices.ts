import { type Database, recordAudit, runAsSystem } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import { botTexts, format, type Newcomer } from "@mosaic/telegram";
import type { Logger } from "@nestjs/common";

export interface JoinOrigin {
  source: "telegram" | "miniapp";
  ip: string | null;
  userAgent: string | null;
}

export interface Joined {
  userId: string;
  newcomer: Newcomer;
  invite: { id: string; label: string; createdBy: string };
}

/** The new account and the administrator who invited it both see what happened */
export async function announceJoin(
  prisma: Database,
  { userId, newcomer, invite }: Joined,
  origin: JoinOrigin,
  logger: Logger,
): Promise<void> {
  const name = newcomer.name || newcomer.telegramId.toString();
  const from = {
    ip: origin.ip,
    ...(origin.userAgent !== null && { userAgent: origin.userAgent }),
  };
  await recordAudit(prisma, {
    userId,
    action: "auth.register",
    category: "auth",
    source: origin.source,
    actor: "owner",
    resourceType: "account",
    resourceId: userId,
    result: "success",
    ...from,
  });
  await recordAudit(prisma, {
    userId: invite.createdBy,
    action: "account.join",
    category: "account",
    source: origin.source,
    actor: "system",
    resourceType: "account",
    resourceId: userId,
    resourceName: name,
    result: "success",
  });
  try {
    await runAsSystem(async () => {
      const admin = await prisma.user.findUnique({
        where: { id: invite.createdBy },
        select: { language: true },
      });
      const texts = botTexts(toLocale(admin?.language)).newAccount;
      await prisma.notification.create({
        data: {
          userId: invite.createdBy,
          source: "core",
          title: texts.title,
          body: format(texts.body, { name, invite: invite.label || texts.unnamed }),
        },
      });
    });
  } catch (error: unknown) {
    // the account exists by now, a lost notice must not undo that for the person
    logger.error(`notice of a new account failed: ${String(error)}`);
  }
}
