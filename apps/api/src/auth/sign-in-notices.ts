import { type Database, recordAudit, runAsSystem } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import { botTexts, format } from "@mosaic/telegram";
import type { Logger } from "@nestjs/common";
import type { ClientInfo } from "./principal.ts";
import { deviceSignature } from "./device.ts";

/** the very first sign-in is not a new device */
export async function isNewDevice(
  prisma: Database,
  userId: string,
  userAgent: string | null,
): Promise<boolean> {
  if (userAgent === null) return false;
  // ended sessions are swept away, so the sign-ins of the audit log remember the older devices
  const earlier = await runAsSystem(async () => {
    const where = { userId };
    const select = { userAgent: true };
    const distinct = ["userAgent" as const];
    const [sessions, logins] = await Promise.all([
      prisma.session.findMany({ where, distinct, select }),
      prisma.auditLog.findMany({ where: { ...where, action: "auth.login" }, distinct, select }),
    ]);
    return [...sessions, ...logins];
  });
  const signature = deviceSignature(userAgent);
  return (
    earlier.length > 0 &&
    !earlier.some((row) => row.userAgent !== null && deviceSignature(row.userAgent) === signature)
  );
}

/** critical, so it reaches Telegram through quiet hours; a failure must not fail the sign-in */
export async function announceNewDevice(
  prisma: Database,
  userId: string,
  client: ClientInfo,
  logger: Logger,
): Promise<void> {
  try {
    const user = await runAsSystem(() =>
      prisma.user.findUnique({ where: { id: userId }, select: { language: true } }),
    );
    const texts = botTexts(toLocale(user?.language));
    await runAsSystem(() =>
      prisma.notification.create({
        data: {
          userId,
          source: "core",
          critical: true,
          title: texts.newDevice.title,
          body: format(texts.newDevice.body, {
            device: client.userAgent ?? texts.unknownDevice,
            ip: client.ip ?? texts.unknownDevice,
          }),
        },
      }),
    );
  } catch (error: unknown) {
    logger.error(`new device notice failed: ${String(error)}`);
  }
}

export function auditLogin(
  prisma: Database,
  userId: string,
  method: "telegram" | "miniapp",
  client: ClientInfo,
) {
  return recordAudit(prisma, {
    userId,
    action: "auth.login",
    category: "auth",
    source: method === "miniapp" ? "miniapp" : "web",
    actor: "owner",
    resourceType: "session",
    details: { method },
    result: "success",
    ip: client.ip,
    userAgent: client.userAgent ?? undefined,
  });
}
