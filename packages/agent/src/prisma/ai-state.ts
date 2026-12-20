import { toLocale } from "@mosaic/i18n";
import type { AiRole } from "@mosaic/ai";
import { type Database, readUserSetting, RequestContext, writeUserSetting } from "@mosaic/core";
import { exhaustedLimit } from "../budget.ts";
import { roleSource, sharedCapSpent } from "./shared-ai.ts";
import { z } from "zod";

// The AI switch of a user, whether it can be used at all, and what happens to a model that is gone

const DISABLED_KEY = "ai.disabled";

export const readAiDisabled = (prisma: Database, userId: string): Promise<boolean> =>
  readUserSetting(prisma, userId, DISABLED_KEY, z.boolean(), false);

export const writeAiDisabled = (
  prisma: Database,
  userId: string,
  disabled: boolean,
): Promise<void> => writeUserSetting(prisma, userId, DISABLED_KEY, disabled);

export type AiUnavailableReason =
  | "disabled"
  | "not_configured"
  | "limit_day"
  | "limit_period"
  | "limit_shared";

/** Why the model cannot be asked right now, null when it can; a spent limit is reported last */
export async function aiUnavailableReason(
  prisma: Database,
  userId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<AiUnavailableReason | null> {
  if (await readAiDisabled(prisma, userId)) return "disabled";
  const source = await roleSource(prisma, userId, "chat");
  if (source === null) return "not_configured";
  if (source.kind === "shared" && (await sharedCapSpent(prisma, userId))) return "limit_shared";
  const exhausted = await exhaustedLimit(prisma, userId, timeZone, now);
  if (exhausted === null) return null;
  return exhausted === "day" ? "limit_day" : "limit_period";
}

interface ModelChoice {
  providerId: string;
  model: string;
}

const TEXTS = {
  ru: {
    switched: (role: string, gone: string, now: string): string =>
      `Модель ${gone} пропала у провайдера: роль «${role}» теперь отвечает ${now}`,
    body: "Проверьте цепочку моделей в настройках ИИ",
  },
  en: {
    switched: (role: string, gone: string, now: string): string =>
      `The provider no longer has ${gone}: the role "${role}" now uses ${now}`,
    body: "Check the chain of models in the AI settings",
  },
} as const;

/** the spare takes over the role of a model gone at the provider, no-op if the role changed meanwhile */
export async function replaceGoneModel(
  prisma: Database,
  role: AiRole,
  gone: ModelChoice,
  replacement: ModelChoice,
): Promise<boolean> {
  const userId = RequestContext.userId();
  const replaced = await prisma.$transaction(async (tx) => {
    const assignment = await tx.aiAssignment.findFirst({ where: { role } });
    if (assignment?.providerId !== gone.providerId || assignment.model !== gone.model) return false;
    const fallbacks = await tx.aiFallback.findMany({
      where: { role },
      orderBy: { position: "asc" },
    });
    const spare = fallbacks.find(
      (row) => row.providerId === replacement.providerId && row.model === replacement.model,
    );
    if (!spare) return false;
    await tx.aiAssignment.update({
      where: { id: assignment.id },
      data: {
        providerId: spare.providerId,
        model: spare.model,
        detected: spare.detected ?? {},
        // switches and prices belonged to the model that is gone
        overrides: {},
        thinking: null,
        priceInputPerM: null,
        priceCachedPerM: null,
        priceOutputPerM: null,
        pricePerMinute: null,
        priceCurrency: "USD",
      },
    });
    await tx.aiFallback.deleteMany({ where: { role } });
    const rest = fallbacks.filter((row) => row.id !== spare.id);
    for (const [index, row] of rest.entries()) {
      await tx.aiFallback.create({
        data: {
          userId,
          role,
          position: index + 1,
          providerId: row.providerId,
          model: row.model,
          detected: row.detected ?? {},
        },
      });
    }
    return true;
  });
  if (!replaced) return false;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { language: true } });
  const texts = TEXTS[toLocale(user?.language)];
  await prisma.notification.create({
    data: {
      userId,
      source: "core",
      title: texts.switched(role, gone.model, replacement.model),
      body: texts.body,
    },
  });
  return true;
}
