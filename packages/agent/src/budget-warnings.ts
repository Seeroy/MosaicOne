import { toLocale } from "@mosaic/i18n";
import { type Database, runAsSystem } from "@mosaic/core";
import { z } from "zod";
import { budgetWindows, readBudget, type BudgetWindows } from "./budget.ts";
import { spentBetween } from "./spending-queries.ts";
import { BRIEF_TARGET, LIMIT_SCOPES, type LimitTarget, spentOn } from "./spending-limits.ts";

const WarnedSchema = z.record(z.string(), z.number()).catch({});
const ScopeSchema = z.enum(LIMIT_SCOPES);
const NameSchema = z.object({ name: z.object({ ru: z.string(), en: z.string() }) });

const TEXTS = {
  ru: {
    warn: (what: string, percent: number, spent: string, limit: string): string =>
      `${what}: израсходовано ${percent}% лимита (${spent} из ${limit})`,
    day: "Лимит на день",
    period: "Лимит на период",
    module: (name: string, limit: string): string => `Модуль «${name}», ${limit.toLowerCase()}`,
    automation: (name: string, limit: string): string =>
      `Автоматизация «${name}», ${limit.toLowerCase()}`,
    brief: "Сводки",
    stop: "ИИ-автоматизации остановлены до конца периода, в чате будет запрос подтверждения",
    moduleStop: "Модуль не будет обращаться к модели, пока лимит не обнулится",
    automationStop: "Автоматизация не будет обращаться к модели, пока лимит не обнулится",
  },
  en: {
    warn: (what: string, percent: number, spent: string, limit: string): string =>
      `${what}: ${percent}% of the limit used (${spent} of ${limit})`,
    day: "Daily limit",
    period: "Period limit",
    module: (name: string, limit: string): string => `Module "${name}", ${limit.toLowerCase()}`,
    automation: (name: string, limit: string): string =>
      `Automation "${name}", ${limit.toLowerCase()}`,
    brief: "Briefs",
    stop: "AI automations are stopped until the period ends; the chat will ask before each request",
    moduleStop: "The module will not ask a model until the limit resets",
    automationStop: "The automation will not ask a model until the limit resets",
  },
} as const;

type Texts = (typeof TEXTS)[keyof typeof TEXTS];

const money = (value: number): string => `${value.toFixed(2)} ₽`;

interface Watched {
  userId: string;
  warned: unknown;
  daily: number | null;
  period: number | null;
  /** what the notification calls one of the two limits */
  label(limit: string): string;
  stop: string;
  spent(from: Date, to: Date): Promise<number>;
  save(warned: Record<string, number>): Promise<unknown>;
}

/** Announces the thresholds one limit row has passed and remembers them for the day and the period */
async function announce(
  prisma: Database,
  texts: Texts,
  windows: BudgetWindows,
  watched: Watched,
): Promise<number> {
  const warned = WarnedSchema.parse(watched.warned);
  const next = { ...warned };
  const checks = [
    {
      key: `day:${windows.dayStart.toISOString()}`,
      label: texts.day,
      limit: watched.daily,
      from: windows.dayStart,
      to: windows.dayEnd,
    },
    {
      key: `period:${windows.periodStart.toISOString()}`,
      label: texts.period,
      limit: watched.period,
      from: windows.periodStart,
      to: windows.periodEnd,
    },
  ];
  let made = 0;
  for (const check of checks) {
    const limit = check.limit;
    if (limit === null || limit <= 0) continue;
    const spent = await watched.spent(check.from, check.to);
    const percent = spent >= limit ? 100 : spent >= limit * 0.8 ? 80 : 0;
    if (percent === 0 || (next[check.key] ?? 0) >= percent) continue;
    next[check.key] = percent;
    await runAsSystem(() =>
      prisma.notification.create({
        data: {
          userId: watched.userId,
          source: "core",
          title: texts.warn(watched.label(check.label), percent, money(spent), money(limit)),
          body: percent === 100 ? watched.stop : "",
          // a spent limit is worth waking the owner for, a warning at 80% is not
          critical: percent === 100,
        },
      }),
    );
    made += 1;
  }
  if (JSON.stringify(next) !== JSON.stringify(warned)) {
    // only the keys of the current day and period are kept, the older ones are no longer needed
    const current = new Set(checks.map((check) => check.key));
    await runAsSystem(() =>
      watched.save(Object.fromEntries(Object.entries(next).filter(([key]) => current.has(key)))),
    );
  }
  return made;
}

async function targetName(
  prisma: Database,
  userId: string,
  target: LimitTarget,
  language: "ru" | "en",
): Promise<string> {
  if (target.key === BRIEF_TARGET.key) return TEXTS[language].brief;
  const [slug = "", automation] = target.key.split(":");
  if (automation !== undefined) {
    const row = await runAsSystem(() =>
      prisma.scheduledFire.findFirst({
        where: { userId, source: `automation:${slug}`, key: automation },
        select: { title: true },
      }),
    );
    // one that only runs by hand has no schedule row to take a title from
    return row?.title ?? target.key;
  }
  const row = await prisma.modulePackage.findUnique({
    where: { slug },
    select: { manifest: true },
  });
  const parsed = NameSchema.safeParse(row?.manifest);
  return parsed.success ? parsed.data.name[language] : slug;
}

const Owner = { select: { id: true, timezone: true, language: true, blockedAt: true } } as const;

/** each threshold is announced once per day or period, returns the number of notifications */
export async function checkBudgets(prisma: Database, now: Date = new Date()): Promise<number> {
  const [hub, scoped] = await runAsSystem(() =>
    Promise.all([
      prisma.budgetLimit.findMany({
        where: { OR: [{ dailyRub: { not: null } }, { periodRub: { not: null } }] },
        include: { user: Owner },
      }),
      prisma.spendingLimit.findMany({ include: { user: Owner } }),
    ]),
  );
  let made = 0;
  for (const row of hub) {
    if (row.user.blockedAt) continue;
    const texts = TEXTS[toLocale(row.user.language)];
    const budget = await readBudget(prisma, row.userId);
    made += await announce(prisma, texts, budgetWindows(budget.period, row.user.timezone, now), {
      userId: row.userId,
      warned: row.warned,
      daily: budget.dailyRub,
      period: budget.periodRub,
      label: (limit) => limit,
      stop: texts.stop,
      spent: async (from, to) => (await spentBetween(prisma, row.userId, from, to)).rub,
      save: (warned) => prisma.budgetLimit.update({ where: { id: row.id }, data: { warned } }),
    });
  }
  for (const row of scoped) {
    const scope = ScopeSchema.safeParse(row.scope);
    if (row.user.blockedAt || !scope.success) continue;
    const language = toLocale(row.user.language);
    const texts = TEXTS[language];
    const target: LimitTarget = { scope: scope.data, key: row.key };
    const budget = await readBudget(prisma, row.userId);
    const name = await targetName(prisma, row.userId, target, language);
    made += await announce(prisma, texts, budgetWindows(budget.period, row.user.timezone, now), {
      userId: row.userId,
      warned: row.warned,
      daily: row.dailyRub?.toNumber() ?? null,
      period: row.periodRub?.toNumber() ?? null,
      label: (limit) => texts[target.scope](name, limit),
      stop: target.scope === "module" ? texts.moduleStop : texts.automationStop,
      spent: async (from, to) => (await spentOn(prisma, row.userId, target, from, to)).rub,
      save: (warned) => prisma.spendingLimit.update({ where: { id: row.id }, data: { warned } }),
    });
  }
  return made;
}
