import { toLocale } from "@mosaic/i18n";
import {
  BRIEF_TARGET,
  budgetWindows,
  type LimitScope,
  type LimitTarget,
  moduleUsageSource,
  readBudget,
  readScopedLimits,
  type ScopedLimit,
  type SourceSpent,
  spentByModuleSources,
  spentOn,
  targetsOfSource,
  writeScopedLimit,
} from "@mosaic/agent";
import {
  AppError,
  CommonErrors,
  type Database,
  diffChanges,
  InjectPrisma,
  RequestContext,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { ManifestSchema, type Manifest } from "@mosaic/sdk";
import { Injectable } from "@nestjs/common";
import type { SpendingTarget } from "./spending-targets.schemas.ts";

interface Named {
  target: LimitTarget;
  title: string;
  moduleName: string | null;
  dailyTokens: number | null;
}

const LISTED_CALLS = 100;

const BRIEF_TITLE = { ru: "Строка ИИ в сводках", en: "AI line of the briefs" } as const;

const idOf = (target: LimitTarget): string => `${target.scope}/${target.key}`;

const isUsedUp = (limitRub: number | null, rub: number): boolean =>
  limitRub !== null && limitRub > 0 && rub >= limitRub;

const sumOf = (rows: readonly SourceSpent[]) =>
  rows.reduce(
    (sum, row) => ({
      rub: sum.rub + row.rub,
      usd: sum.usd + row.usd,
      billed: sum.billed + row.billed,
      calls: sum.calls + row.calls,
      tokens: sum.tokens + row.tokens,
      unknown: sum.unknown + row.unknown,
    }),
    { rub: 0, usd: 0, billed: 0, calls: 0, tokens: 0, unknown: 0 },
  );

@Injectable()
export class SpendingTargets {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  async list(days: number, unit: string | null) {
    const userId = RequestContext.userId();
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { language: true, timezone: true },
    });
    const language = toLocale(user.language);
    const now = new Date();
    const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const [spent, limits, manifests, budget] = await Promise.all([
      spentByModuleSources(this.prisma, userId, from, now, unit),
      readScopedLimits(this.prisma, userId),
      this.manifests(),
      readBudget(this.prisma, userId),
    ]);
    const windows = budgetWindows(budget.period, user.timezone, now);
    const spentOf = new Map<string, SourceSpent[]>();
    const seen = new Map<string, LimitTarget>();
    for (const row of spent) {
      for (const target of targetsOfSource(row.source)) {
        seen.set(idOf(target), target);
        spentOf.set(idOf(target), [...(spentOf.get(idOf(target)) ?? []), row]);
      }
    }
    // a row for whatever may spend, so a limit can be set before the first call
    for (const manifest of manifests.values()) {
      if (!manifest.permissions.ai) continue;
      const target = { scope: "module", key: manifest.slug } as const;
      seen.set(idOf(target), target);
    }
    for (const automation of this.modules.automations()) {
      if (!automation.usesAi) continue;
      const target = { scope: "automation", key: `${automation.slug}:${automation.key}` } as const;
      seen.set(idOf(target), target);
    }
    seen.set(idOf(BRIEF_TARGET), BRIEF_TARGET);
    for (const limit of limits) seen.set(idOf(limit), { scope: limit.scope, key: limit.key });

    const rows = await Promise.all(
      [...seen.values()].map(async (target) => {
        const named = this.named(target, manifests, language);
        const limit = limits.find((item) => idOf(item) === idOf(target));
        const [today, period] = await Promise.all([
          spentOn(this.prisma, userId, target, windows.dayStart, windows.dayEnd),
          spentOn(this.prisma, userId, target, windows.periodStart, windows.periodEnd),
        ]);
        return {
          scope: target.scope,
          view: this.view(named, sumOf(spentOf.get(idOf(target)) ?? []), limit, today, period),
        };
      }),
    );
    const of = (scope: LimitScope): SpendingTarget[] =>
      rows
        .filter((row) => row.scope === scope)
        .map((row) => row.view)
        .toSorted((a, b) => b.rub - a.rub || a.title.localeCompare(b.title));
    return { modules: of("module"), automations: of("automation") };
  }

  /** automations included; the history of a removed module stays readable */
  async calls(slug: string, days: number, unit: string | null) {
    const userId = RequestContext.userId();
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { language: true },
    });
    const language = toLocale(user.language);
    const own = moduleUsageSource(slug);
    const rows = await this.prisma.aiUsage.findMany({
      where: {
        createdAt: { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
        OR: [{ source: own }, { source: { startsWith: `${own}:` } }],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: LISTED_CALLS + 1,
    });
    const automations = this.modules.contribution(slug)?.automations ?? [];
    return {
      calls: rows.slice(0, LISTED_CALLS).map((row) => {
        const key = row.source === own ? null : row.source.slice(own.length + 1);
        const known = automations.find((item) => item.key === key);
        return {
          id: row.id,
          createdAt: row.createdAt,
          automation: known?.title[language] ?? key,
          role: row.role,
          model: row.model,
          tokens: row.promptTokens + row.completionTokens,
          rub: row.costRub?.toNumber() ?? 0,
          usd: row.costUsd?.toNumber() ?? 0,
          billed: row.billedUnit === unit ? (row.billed?.toNumber() ?? 0) : 0,
          unknown: row.costRub === null,
        };
      }),
      older: rows.length > LISTED_CALLS,
    };
  }

  async save(limit: ScopedLimit): Promise<ScopedLimit> {
    const userId = RequestContext.userId();
    const before = (await readScopedLimits(this.prisma, userId)).find(
      (item) => idOf(item) === idOf(limit),
    );
    // a limit can always be changed or removed; a new one needs something that exists
    if (!before && limit.key !== BRIEF_TARGET.key) {
      const slug = limit.key.split(":")[0] ?? "";
      if (!(await this.manifests()).has(slug)) throw new AppError(CommonErrors.NOT_FOUND);
    }
    await writeScopedLimit(this.prisma, userId, limit);
    RequestContext.auditNote({
      resourceName: limit.key,
      changes: diffChanges(
        { dailyRub: before?.dailyRub ?? null, periodRub: before?.periodRub ?? null },
        { dailyRub: limit.dailyRub, periodRub: limit.periodRub },
      ),
    });
    return limit;
  }

  private async manifests(): Promise<Map<string, Manifest>> {
    const rows = await this.prisma.modulePackage.findMany({ select: { manifest: true } });
    return new Map(
      rows.flatMap((row) => {
        const parsed = ManifestSchema.safeParse(row.manifest);
        return parsed.success ? [[parsed.data.slug, parsed.data] as const] : [];
      }),
    );
  }

  private named(
    target: LimitTarget,
    manifests: ReadonlyMap<string, Manifest>,
    language: "ru" | "en",
  ): Named {
    if (target.key === BRIEF_TARGET.key) {
      return { target, title: BRIEF_TITLE[language], moduleName: null, dailyTokens: null };
    }
    const [slug = "", key] = target.key.split(":");
    const manifest = manifests.get(slug);
    const moduleName = manifest?.name[language] ?? slug;
    if (key === undefined) {
      const dailyTokens = manifest?.permissions.ai?.dailyTokens ?? null;
      return { target, title: moduleName, moduleName: null, dailyTokens };
    }
    const automation = this.modules
      .contribution(slug)
      ?.automations.find((item) => item.key === key);
    return { target, title: automation?.title[language] ?? key, moduleName, dailyTokens: null };
  }

  private view(
    named: Named,
    sum: ReturnType<typeof sumOf>,
    limit: ScopedLimit | undefined,
    today: { rub: number; tokens: number },
    period: { rub: number },
  ): SpendingTarget {
    const dailyLimitRub = limit?.dailyRub ?? null;
    const periodLimitRub = limit?.periodRub ?? null;
    return {
      key: named.target.key,
      title: named.title,
      moduleName: named.moduleName,
      ...sum,
      dailyLimitRub,
      periodLimitRub,
      todayRub: today.rub,
      periodRub: period.rub,
      exhausted: isUsedUp(dailyLimitRub, today.rub)
        ? "day"
        : isUsedUp(periodLimitRub, period.rub)
          ? "period"
          : null,
      dailyTokens: named.dailyTokens,
      tokensToday: named.dailyTokens === null ? null : today.tokens,
    };
  }
}
