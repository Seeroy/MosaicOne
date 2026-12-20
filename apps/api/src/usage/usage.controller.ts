import {
  BREAKDOWNS,
  billedUnits,
  breakdownOf,
  type BudgetSettings,
  budgetWindows,
  dailySpent,
  exhaustedLimit,
  forecast,
  topChats,
  topJobs,
  readBudget,
  spentBetween,
  writeBudget,
} from "@mosaic/agent";
import {
  AppError,
  Audit,
  CommonErrors,
  type Database,
  diffChanges,
  Endpoint,
  InjectPrisma,
  RequestContext,
} from "@mosaic/core";
import { Body, Controller, Get, Put, Query, Param } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import {
  SpendingLimitSchema,
  ModuleCallsSchema,
  TargetsSchema,
} from "./spending-targets.schemas.ts";
import { SpendingTargets } from "./spending-targets.service.ts";

const MoneySchema = z.object({
  rub: z.number(),
  usd: z.number(),
  /** in the provider's own unit: what the calls billed in the asked `unit` cost, zero without one */
  billed: z.number(),
  /** calls whose price was unknown: they are counted but add nothing, so the sum is "at least" */
  unknown: z.number().int(),
});

const SummarySchema = z
  .object({
    today: MoneySchema,
    period: MoneySchema,
    periodStart: z.date(),
    periodEnd: z.date(),
    forecastRub: z.number().nullable(),
    forecastUsd: z.number().nullable(),
    forecastBilled: z.number().nullable(),
    /** the units providers billed in lately: the spending can be asked for in any of them */
    units: z.array(z.string()),
    /** when the period limit runs out at the current pace */
    exhaustedAt: z.date().nullable(),
    dailyLimitRub: z.number().nullable(),
    periodLimitRub: z.number().nullable(),
    /** the limit that is used up now: AI automations and jobs do not start until it is over */
    exhausted: z.enum(["day", "period"]).nullable(),
    days: z.array(
      z.object({
        date: z.string(),
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        unknown: z.number().int(),
      }),
    ),
  })
  .meta({ id: "UsageSummary" });

const BreakdownRowSchema = z.object({
  key: z.string(),
  rub: z.number(),
  usd: z.number(),
  billed: z.number(),
  calls: z.number().int(),
  tokens: z.number().int(),
  unknown: z.number().int(),
});

const BreakdownSchema = z
  .object({ by: z.enum(BREAKDOWNS), rows: z.array(BreakdownRowSchema) })
  .meta({ id: "UsageBreakdown" });

const SpentOnSchema = z.object({
  id: z.uuid(),
  title: z.string().nullable(),
  rub: z.number(),
  usd: z.number(),
  billed: z.number(),
  calls: z.number().int(),
  unknown: z.number().int(),
});

const TopSchema = z
  .object({ chats: z.array(SpentOnSchema), jobs: z.array(SpentOnSchema) })
  .meta({ id: "UsageTop" });

const BudgetSchema = z
  .object({
    period: z.enum(["month", "rolling30"]),
    dailyRub: z.number().min(0).nullable(),
    periodRub: z.number().min(0).nullable(),
    /** the most one answer in a chat may cost; null: no limit of its own */
    runRub: z.number().min(0.01).nullable(),
  })
  .meta({ id: "Budget" });

const ModuleSlug = z.string().regex(/^[a-z][a-z0-9-]{1,30}$/);

const RangeQuery = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
  /** a unit a provider bills in; fills the `billed` sums */
  unit: z.string().max(20).optional(),
});
const BreakdownQuery = RangeQuery.extend({ by: z.enum(BREAKDOWNS).default("model") });

@TokenSection("usage")
@Controller("usage")
export class UsageController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly spendingTargets: SpendingTargets,
  ) {}

  private async timeZone(): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { id: RequestContext.userId() } });
    if (!user) throw new AppError(CommonErrors.NOT_FOUND);
    return user.timezone;
  }

  @Get("summary")
  @Endpoint({
    operationId: "getUsageSummary",
    summary: "Spending today and in the budget period, a forecast and a daily series",
    response: SummarySchema,
  })
  async summary(
    @Query({ schema: RangeQuery }) query: z.output<typeof RangeQuery>,
  ): Promise<z.output<typeof SummarySchema>> {
    const userId = RequestContext.userId();
    const [zone, budget] = await Promise.all([this.timeZone(), readBudget(this.prisma, userId)]);
    const now = new Date();
    const windows = budgetWindows(budget.period, zone, now);
    const unit = query.unit ?? null;
    const since = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const [today, period, days, units] = await Promise.all([
      spentBetween(this.prisma, userId, windows.dayStart, windows.dayEnd, unit),
      spentBetween(this.prisma, userId, windows.periodStart, windows.periodEnd, unit),
      dailySpent(this.prisma, userId, zone, query.days, now, unit),
      billedUnits(this.prisma, userId, since),
    ]);
    const projected = forecast(period.rub, windows, now, budget.periodRub);
    return {
      today: { rub: today.rub, usd: today.usd, billed: today.billed, unknown: today.unknown },
      period: { rub: period.rub, usd: period.usd, billed: period.billed, unknown: period.unknown },
      periodStart: windows.periodStart,
      periodEnd: windows.periodEnd,
      forecastRub: projected.rub,
      forecastUsd: forecast(period.usd, windows, now, null).rub,
      forecastBilled: forecast(period.billed, windows, now, null).rub,
      units,
      exhaustedAt: projected.exhaustedAt,
      dailyLimitRub: budget.dailyRub,
      periodLimitRub: budget.periodRub,
      exhausted: await exhaustedLimit(this.prisma, userId, zone, now),
      days,
    };
  }

  @TokenSection("chats")
  @Get("top")
  @Endpoint({
    operationId: "getUsageTop",
    summary: "The dearest chats and jobs of the last days",
    response: TopSchema,
  })
  async top(
    @Query({ schema: RangeQuery }) query: z.output<typeof RangeQuery>,
  ): Promise<z.output<typeof TopSchema>> {
    const userId = RequestContext.userId();
    const now = new Date();
    const from = new Date(now.getTime() - query.days * 24 * 60 * 60 * 1000);
    const [chats, jobs] = await Promise.all([
      topChats(this.prisma, userId, from, now, query.unit),
      topJobs(this.prisma, userId, from, now, query.unit),
    ]);
    return { chats, jobs };
  }

  @Get("breakdown")
  @Endpoint({
    operationId: "getUsageBreakdown",
    summary: "The spending of the last days cut by role, model, provider or source",
    response: BreakdownSchema,
  })
  async breakdown(
    @Query({ schema: BreakdownQuery }) query: z.output<typeof BreakdownQuery>,
  ): Promise<z.output<typeof BreakdownSchema>> {
    const now = new Date();
    const from = new Date(now.getTime() - query.days * 24 * 60 * 60 * 1000);
    return {
      by: query.by,
      rows: await breakdownOf(
        this.prisma,
        RequestContext.userId(),
        query.by,
        from,
        now,
        query.unit,
      ),
    };
  }

  @Get("targets")
  @Endpoint({
    operationId: "getUsageTargets",
    summary: "What modules and automations spent in the last days and the limits of their own",
    response: TargetsSchema,
  })
  targets(
    @Query({ schema: RangeQuery }) query: z.output<typeof RangeQuery>,
  ): Promise<z.output<typeof TargetsSchema>> {
    return this.spendingTargets.list(query.days, query.unit ?? null);
  }

  @Get("modules/:slug/calls")
  @Endpoint({
    operationId: "getModuleCalls",
    summary: "The latest model calls of one module",
    response: ModuleCallsSchema,
  })
  moduleCalls(
    @Param("slug", { schema: ModuleSlug }) slug: string,
    @Query({ schema: RangeQuery }) query: z.output<typeof RangeQuery>,
  ): Promise<z.output<typeof ModuleCallsSchema>> {
    return this.spendingTargets.calls(slug, query.days, query.unit ?? null);
  }

  @Audit({ action: "budget.limit.update", category: "budget", resourceType: "spending_limit" })
  @Put("limits")
  @Endpoint({
    operationId: "setSpendingLimit",
    summary: "Set the limits of one module or automation in roubles; both empty removes them",
    response: SpendingLimitSchema,
    errors: [CommonErrors.NOT_FOUND],
  })
  setLimit(
    @Body({ schema: SpendingLimitSchema }) body: z.output<typeof SpendingLimitSchema>,
  ): Promise<z.output<typeof SpendingLimitSchema>> {
    return this.spendingTargets.save(body);
  }

  @Get("budget")
  @Endpoint({ operationId: "getBudget", summary: "The spending limits", response: BudgetSchema })
  budget(): Promise<BudgetSettings> {
    return readBudget(this.prisma, RequestContext.userId());
  }

  @Audit({ action: "budget.update", category: "budget", resourceType: "budget" })
  @Put("budget")
  @Endpoint({
    operationId: "setBudget",
    summary: "Set the daily, period and per answer limits in roubles; null removes a limit",
    response: BudgetSchema,
  })
  async setBudget(
    @Body({ schema: BudgetSchema }) body: z.output<typeof BudgetSchema>,
  ): Promise<BudgetSettings> {
    const userId = RequestContext.userId();
    const before = await readBudget(this.prisma, userId);
    await writeBudget(this.prisma, userId, body);
    RequestContext.auditNote({ changes: diffChanges({ ...before }, { ...body }) });
    return body;
  }
}
