import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import { CommonErrors } from "../errors/error-catalog.ts";

/** Asked of the database each time, so a role taken away holds at once in every process */
export async function isAdministrator(prisma: Database, userId: string): Promise<boolean> {
  const found = await runAsSystem(() =>
    prisma.user.count({ where: { id: userId, role: "administrator", blockedAt: null } }),
  );
  return found > 0;
}

export async function requireAdministrator(prisma: Database, userId: string): Promise<void> {
  if (!(await isAdministrator(prisma, userId))) throw new AppError(CommonErrors.ADMIN_REQUIRED);
}

/** The first administrator by age, the one the installation writes to about itself */
export function findAdministrator(
  prisma: Database,
): Promise<{ id: string; telegramId: bigint; language: string; timezone: string } | null> {
  return runAsSystem(() =>
    prisma.user.findFirst({
      where: { role: "administrator", blockedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, telegramId: true, language: true, timezone: true },
    }),
  );
}
