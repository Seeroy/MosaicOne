import { type Database, runAsSystem } from "@mosaic/core";
import { utcToLocal, zonedToUtc } from "@mosaic/scheduler";
import { z } from "zod";
import { addDays, spentBetween } from "./spending-queries.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

const PeriodSchema = z.enum(["month", "rolling30"]);
export type BudgetPeriod = z.infer<typeof PeriodSchema>;

export interface BudgetWindows {
  dayStart: Date;
  dayEnd: Date;
  periodStart: Date;
  periodEnd: Date;
}

/** The day and the budget period that contain `now`, on the wall clock of the owner */
export function budgetWindows(period: BudgetPeriod, timeZone: string, now: Date): BudgetWindows {
  const today = utcToLocal(now, timeZone).slice(0, 10);
  const dayStart = zonedToUtc(`${today}T00:00`, timeZone);
  const dayEnd = zonedToUtc(`${addDays(today, 1)}T00:00`, timeZone);
  if (period === "rolling30") {
    return { dayStart, dayEnd, periodStart: new Date(now.getTime() - 30 * DAY_MS), periodEnd: now };
  }
  const monthFirst = `${today.slice(0, 8)}01`;
  const next = new Date(`${monthFirst}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return {
    dayStart,
    dayEnd,
    periodStart: zonedToUtc(`${monthFirst}T00:00`, timeZone),
    periodEnd: zonedToUtc(`${next.toISOString().slice(0, 10)}T00:00`, timeZone),
  };
}

export interface Forecast {
  /** what the period will cost at the pace so far; null before there is any pace to speak of */
  rub: number | null;
  /** when a limit runs out at that pace, null without a limit or when it does not run out */
  exhaustedAt: Date | null;
}

/** A straight line through the spending so far: crude on purpose, the screen says "at this pace" */
export function forecast(
  spentRub: number,
  windows: Pick<BudgetWindows, "periodStart" | "periodEnd">,
  now: Date,
  limitRub: number | null,
): Forecast {
  const elapsed = now.getTime() - windows.periodStart.getTime();
  // the first hours of a period say nothing about the rest of it
  if (elapsed < 3 * 60 * 60 * 1000 || spentRub <= 0) return { rub: null, exhaustedAt: null };
  const perMs = spentRub / elapsed;
  const total = windows.periodEnd.getTime() - windows.periodStart.getTime();
  const rub = perMs * total;
  const exhaustedAt =
    limitRub !== null && limitRub > spentRub && rub > limitRub
      ? new Date(now.getTime() + (limitRub - spentRub) / perMs)
      : null;
  return { rub, exhaustedAt };
}

export interface BudgetSettings {
  period: BudgetPeriod;
  dailyRub: number | null;
  periodRub: number | null;
  /** the most one answer in a chat may cost; null: no limit of its own */
  runRub: number | null;
}

export async function readBudget(prisma: Database, userId: string): Promise<BudgetSettings> {
  const row = await runAsSystem(() => prisma.budgetLimit.findUnique({ where: { userId } }));
  return {
    period: PeriodSchema.catch("month").parse(row?.period),
    dailyRub: row?.dailyRub?.toNumber() ?? null,
    periodRub: row?.periodRub?.toNumber() ?? null,
    runRub: row?.runRub?.toNumber() ?? null,
  };
}

export async function writeBudget(
  prisma: Database,
  userId: string,
  settings: BudgetSettings,
): Promise<void> {
  const data = {
    period: settings.period,
    dailyRub: settings.dailyRub,
    periodRub: settings.periodRub,
    runRub: settings.runRub,
    // new limits start a clean slate of warnings
    warned: {},
  };
  await runAsSystem(() =>
    prisma.budgetLimit.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    }),
  );
}

/** day limit first; automations stop with it, a chat answer only asks for confirmation */
export async function exhaustedLimit(
  prisma: Database,
  userId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<"day" | "period" | null> {
  const budget = await readBudget(prisma, userId);
  const windows = budgetWindows(budget.period, timeZone, now);
  if (budget.dailyRub !== null && budget.dailyRub > 0) {
    const day = await spentBetween(prisma, userId, windows.dayStart, windows.dayEnd);
    if (day.rub >= budget.dailyRub) return "day";
  }
  if (budget.periodRub !== null && budget.periodRub > 0) {
    const period = await spentBetween(prisma, userId, windows.periodStart, windows.periodEnd);
    if (period.rub >= budget.periodRub) return "period";
  }
  return null;
}
