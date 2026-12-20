import {
  type Database,
  loadModuleScope,
  RequestContext,
  runAsSystem,
  runAsUser,
} from "@mosaic/core";
import type { OwnerSettings } from "../auth/owner-settings.ts";

/** the only identity of an update is the verified Telegram id of the sender */
export const telegramOwnerOf = (
  prisma: Database,
  telegramId: bigint,
): Promise<OwnerSettings | null> =>
  runAsSystem(() =>
    prisma.user.findFirst({
      where: { telegramId, blockedAt: null },
      select: { id: true, language: true, timezone: true, role: true },
    }),
  );

/** Runs `work` as the owner behind a Telegram id, on the Telegram channel; `fallback` when there is none */
export async function asTelegramOwner<T>(
  prisma: Database,
  telegramId: bigint,
  fallback: T,
  work: (owner: OwnerSettings) => Promise<T>,
): Promise<T> {
  const owner = await telegramOwnerOf(prisma, telegramId);
  if (!owner) return fallback;
  return runAsUser(owner.id, { type: "user", id: owner.id }, async () => {
    const store = RequestContext.current();
    // the audit log says where a decision came from
    if (store) {
      store.channel = "telegram";
      store.administrator = owner.role === "administrator";
    }
    await loadModuleScope(prisma);
    return work(owner);
  });
}
