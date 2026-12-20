import { type Database, findAdministrator, recordAudit, runAsSystem } from "@mosaic/core";
import type { Logger } from "@nestjs/common";

export type Administrator = NonNullable<Awaited<ReturnType<typeof findAdministrator>>>;

/** `OWNER_TELEGRAM_ID` appoints the first administrator and decides nothing once there is one (ADR-0074) */
export async function appointFirstAdministrator(
  prisma: Database,
  telegramId: bigint,
  logger: Logger,
): Promise<Administrator> {
  const standing = await findAdministrator(prisma);
  if (standing) return standing;
  const appointed = await runAsSystem(() =>
    prisma.user.upsert({
      where: { telegramId },
      create: { telegramId, role: "administrator" },
      update: { role: "administrator", blockedAt: null },
      select: { id: true, telegramId: true, language: true, timezone: true },
    }),
  );
  logger.log(`user ${appointed.id} is the first administrator`);
  await recordAudit(prisma, {
    userId: appointed.id,
    action: "auth.appoint-administrator",
    category: "auth",
    source: "system",
    actor: "system",
    resourceType: "user",
    resourceId: appointed.id,
    result: "success",
  });
  return appointed;
}
