import { type Database, runAsSystem } from "@mosaic/core";
import { budgetWindows, readBudget } from "./budget.ts";

/** What a limit of its own may stand on besides the whole hub */
export const LIMIT_SCOPES = ["module", "automation"] as const;
export type LimitScope = (typeof LIMIT_SCOPES)[number];

export interface LimitTarget {
  scope: LimitScope;
  /** a module: its slug; an automation: `<slug>:<key>`, or `core:brief` for the line over the briefs */
  key: string;
}

export const BRIEF_TARGET: LimitTarget = { scope: "automation", key: "core:brief" };

export const moduleTarget = (slug: string): LimitTarget => ({ scope: "module", key: slug });

export const automationTarget = (slug: string, automation: string): LimitTarget => ({
  scope: "automation",
  key: `${slug}:${automation}`,
});

/** The `ai_usage.source` of a model call of a module, inside one of its automations or outside */
export const moduleUsageSource = (slug: string, automation?: string): string =>
  automation === undefined ? `module:${slug}` : `module:${slug}:${automation}`;

export const BRIEF_USAGE_SOURCE = "automation:brief";

/** The targets a source of `ai_usage` counts towards: a call in an automation counts for its module too */
export function targetsOfSource(source: string): LimitTarget[] {
  if (source === BRIEF_USAGE_SOURCE) return [BRIEF_TARGET];
  const [kind, slug, automation] = source.split(":");
  if (kind !== "module" || !slug) return [];
  return automation === undefined
    ? [moduleTarget(slug)]
    : [moduleTarget(slug), automationTarget(slug, automation)];
}

/** Which rows of `ai_usage` a target answers for */
function sourcesOf(target: LimitTarget): Array<{ source: string | { startsWith: string } }> {
  if (target.scope === "module") {
    const own = moduleUsageSource(target.key);
    return [{ source: own }, { source: { startsWith: `${own}:` } }];
  }
  if (target.key === BRIEF_TARGET.key) return [{ source: BRIEF_USAGE_SOURCE }];
  return [{ source: `module:${target.key}` }];
}

export interface TargetSpent {
  /** unpriced calls add nothing here, as with the limits of the hub */
  rub: number;
  tokens: number;
}

export async function spentOn(
  prisma: Database,
  userId: string,
  target: LimitTarget,
  from: Date,
  to: Date,
): Promise<TargetSpent> {
  const sum = await runAsSystem(() =>
    prisma.aiUsage.aggregate({
      where: { userId, createdAt: { gte: from, lt: to }, OR: sourcesOf(target) },
      _sum: { costRub: true, promptTokens: true, completionTokens: true },
    }),
  );
  return {
    rub: sum._sum.costRub?.toNumber() ?? 0,
    tokens: (sum._sum.promptTokens ?? 0) + (sum._sum.completionTokens ?? 0),
  };
}

interface LimitAmounts {
  dailyRub: number | null;
  periodRub: number | null;
}

export interface ScopedLimit extends LimitTarget, LimitAmounts {}

const isScope = (value: string): value is LimitScope =>
  LIMIT_SCOPES.some((scope) => scope === value);

export async function readScopedLimits(prisma: Database, userId: string): Promise<ScopedLimit[]> {
  const rows = await runAsSystem(() => prisma.spendingLimit.findMany({ where: { userId } }));
  return rows.flatMap((row) =>
    isScope(row.scope)
      ? [
          {
            scope: row.scope,
            key: row.key,
            dailyRub: row.dailyRub?.toNumber() ?? null,
            periodRub: row.periodRub?.toNumber() ?? null,
          },
        ]
      : [],
  );
}

/** Both amounts empty removes the limit */
export async function writeScopedLimit(
  prisma: Database,
  userId: string,
  limit: ScopedLimit,
): Promise<void> {
  const { scope, key, dailyRub, periodRub } = limit;
  if (dailyRub === null && periodRub === null) {
    await runAsSystem(() => prisma.spendingLimit.deleteMany({ where: { userId, scope, key } }));
    return;
  }
  // new amounts start a clean slate of warnings
  const data = { dailyRub, periodRub, warned: {} };
  await runAsSystem(() =>
    prisma.spendingLimit.upsert({
      where: { userId_scope_key: { userId, scope, key } },
      create: { userId, scope, key, ...data },
      update: data,
    }),
  );
}

/** a package reinstalled under the same slug starts without them */
export async function removeModuleLimits(
  prisma: Pick<Database, "spendingLimit">,
  slug: string,
): Promise<void> {
  await runAsSystem(() =>
    prisma.spendingLimit.deleteMany({
      where: {
        OR: [
          { scope: "module", key: slug },
          { scope: "automation", key: { startsWith: `${slug}:` } },
        ],
      },
    }),
  );
}

export type SpentLimit = "day" | "period";

/** Which limit of the target is used up right now, the day's first; null without a limit */
export async function exhaustedTarget(
  prisma: Database,
  userId: string,
  timeZone: string,
  target: LimitTarget,
  now: Date = new Date(),
): Promise<SpentLimit | null> {
  const row = await runAsSystem(() =>
    prisma.spendingLimit.findUnique({
      where: { userId_scope_key: { userId, scope: target.scope, key: target.key } },
    }),
  );
  if (!row) return null;
  const budget = await readBudget(prisma, userId);
  const windows = budgetWindows(budget.period, timeZone, now);
  const checks = [
    { kind: "day", limit: row.dailyRub, from: windows.dayStart, to: windows.dayEnd },
    { kind: "period", limit: row.periodRub, from: windows.periodStart, to: windows.periodEnd },
  ] as const;
  for (const check of checks) {
    const limit = check.limit?.toNumber() ?? 0;
    if (limit <= 0) continue;
    if ((await spentOn(prisma, userId, target, check.from, check.to)).rub >= limit) {
      return check.kind;
    }
  }
  return null;
}
