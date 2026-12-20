import { type Database, runAsSystem } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { utcToLocal, zonedToUtc } from "@mosaic/scheduler";
import { z } from "zod";

export const addDays = (date: string, days: number): string => {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
};

/** assumed price of an unpriced call, otherwise it would never count against a budget; never stored */
const ASSUMED_RUB_PER_1000_TOKENS = 0.2;
const ASSUMED_RUB_PER_CALL = 1;

export const budgetCostOf = (entry: {
  costRub: number | null;
  promptTokens: number;
  completionTokens: number;
}): number => {
  if (entry.costRub !== null) return entry.costRub;
  const tokens = entry.promptTokens + entry.completionTokens;
  return tokens > 0 ? (tokens / 1000) * ASSUMED_RUB_PER_1000_TOKENS : ASSUMED_RUB_PER_CALL;
};

const SpentSchema = z.object({
  rub: z.coerce.number().nullable(),
  usd: z.coerce.number().nullable(),
  calls: z.coerce.number(),
  unknown: z.coerce.number(),
  billed: z.coerce.number().nullable(),
});

export interface Spent {
  rub: number;
  usd: number;
  /** in the provider's own unit, of the calls billed in the asked one */
  billed: number;
  calls: number;
  /** calls whose price (or rate) was unknown: they are in `calls` but add nothing to the sums */
  unknown: number;
}

/** What the owner spent between two instants; an unpriced call is counted apart, never as zero */
export async function spentBetween(
  prisma: Database,
  userId: string,
  from: Date,
  to: Date,
  unit: string | null = null,
): Promise<Spent> {
  const [row] = await runAsSystem(
    () => prisma.$queryRaw<unknown[]>`
      SELECT sum(cost_rub) AS rub, sum(cost_usd) AS usd, count(*) AS calls,
             sum(billed) FILTER (WHERE billed_unit = ${unit}) AS billed,
             count(*) FILTER (WHERE cost_rub IS NULL) AS unknown
      FROM ai_usage
      WHERE user_id = ${userId}::uuid AND created_at >= ${from} AND created_at < ${to}`,
  );
  const parsed = SpentSchema.parse(row);
  return {
    rub: parsed.rub ?? 0,
    usd: parsed.usd ?? 0,
    billed: parsed.billed ?? 0,
    calls: parsed.calls,
    unknown: parsed.unknown,
  };
}

/** What one source (`job:<id>`) cost between two instants; unpriced calls add nothing */
export async function spentBySource(
  prisma: Database,
  userId: string,
  source: string,
  from: Date,
  to: Date,
): Promise<number> {
  const [row] = await runAsSystem(
    () => prisma.$queryRaw<unknown[]>`
      SELECT sum(cost_rub) AS rub, 0 AS usd, 0 AS billed, count(*) AS calls, 0 AS unknown
      FROM ai_usage
      WHERE user_id = ${userId}::uuid AND source = ${source} AND created_at >= ${from} AND created_at < ${to}`,
  );
  return SpentSchema.parse(row).rub ?? 0;
}

const DailySchema = z.array(
  z.object({
    day: z.string(),
    rub: z.coerce.number().nullable(),
    usd: z.coerce.number().nullable(),
    billed: z.coerce.number().nullable(),
    unknown: z.coerce.number(),
  }),
);

export interface DailySpent {
  /** `YYYY-MM-DD` on the wall clock of the owner */
  date: string;
  rub: number;
  usd: number;
  billed: number;
  unknown: number;
}

/** One entry per day of the last `days` days, quiet days as zeros so a chart has no gaps */
export async function dailySpent(
  prisma: Database,
  userId: string,
  timeZone: string,
  days: number,
  now: Date,
  unit: string | null = null,
): Promise<DailySpent[]> {
  const today = utcToLocal(now, timeZone).slice(0, 10);
  const first = addDays(today, -(days - 1));
  const from = zonedToUtc(`${first}T00:00`, timeZone);
  const rows = DailySchema.parse(
    await runAsSystem(
      () => prisma.$queryRaw<unknown[]>`
        SELECT to_char(created_at AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day,
               sum(cost_rub) AS rub, sum(cost_usd) AS usd,
               sum(billed) FILTER (WHERE billed_unit = ${unit}) AS billed,
               count(*) FILTER (WHERE cost_rub IS NULL) AS unknown
        FROM ai_usage
        WHERE user_id = ${userId}::uuid AND created_at >= ${from}
        GROUP BY 1`,
    ),
  );
  const byDay = new Map(rows.map((row) => [row.day, row]));
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(first, index);
    const row = byDay.get(date);
    return {
      date,
      rub: row?.rub ?? 0,
      usd: row?.usd ?? 0,
      billed: row?.billed ?? 0,
      unknown: row?.unknown ?? 0,
    };
  });
}

/** The units providers billed in lately; each is a currency of its own the spending can be looked at in */
export async function billedUnits(prisma: Database, userId: string, from: Date): Promise<string[]> {
  const rows = await runAsSystem(
    () => prisma.$queryRaw<unknown[]>`
      SELECT DISTINCT billed_unit AS unit FROM ai_usage
      WHERE user_id = ${userId}::uuid AND created_at >= ${from} AND billed IS NOT NULL
        AND billed_unit IS NOT NULL
      ORDER BY 1`,
  );
  return z
    .array(z.object({ unit: z.string() }))
    .parse(rows)
    .map((row) => row.unit);
}

export const BREAKDOWNS = ["role", "model", "provider", "source"] as const;
export type Breakdown = (typeof BREAKDOWNS)[number];

// the grouping expression of each view; fixed strings, never built from input
const GROUP_SQL: Record<Breakdown, Prisma.Sql> = {
  role: Prisma.sql`u.role::text`,
  model: Prisma.sql`u.model`,
  provider: Prisma.sql`coalesce(p.name, '—')`,
  source: Prisma.sql`split_part(u.source, ':', 1)`,
};

const BreakdownSchema = z.array(
  z.object({
    key: z.string(),
    rub: z.coerce.number().nullable(),
    usd: z.coerce.number().nullable(),
    billed: z.coerce.number().nullable(),
    calls: z.coerce.number(),
    tokens: z.coerce.number(),
    unknown: z.coerce.number(),
  }),
);

export interface BreakdownRow {
  key: string;
  rub: number;
  usd: number;
  billed: number;
  calls: number;
  tokens: number;
  unknown: number;
}

/** The period's spending cut by one dimension, the dearest first */
export async function breakdownOf(
  prisma: Database,
  userId: string,
  by: Breakdown,
  from: Date,
  to: Date,
  unit: string | null = null,
): Promise<BreakdownRow[]> {
  const rows = BreakdownSchema.parse(
    await runAsSystem(
      () => prisma.$queryRaw<unknown[]>`
        SELECT ${GROUP_SQL[by]} AS key,
               sum(u.cost_rub) AS rub, sum(u.cost_usd) AS usd, count(*) AS calls,
               sum(u.billed) FILTER (WHERE u.billed_unit = ${unit}) AS billed,
               sum(u.prompt_tokens + u.completion_tokens) AS tokens,
               count(*) FILTER (WHERE u.cost_rub IS NULL) AS unknown
        FROM ai_usage u LEFT JOIN ai_provider p ON p.id = u.provider_id
        WHERE u.user_id = ${userId}::uuid AND u.created_at >= ${from} AND u.created_at < ${to}
        GROUP BY 1
        ORDER BY coalesce(sum(u.billed) FILTER (WHERE u.billed_unit = ${unit}), 0) DESC,
                 coalesce(sum(u.cost_rub), 0) DESC, count(*) DESC
        LIMIT 50`,
    ),
  );
  return rows.map((row) => ({
    key: row.key,
    rub: row.rub ?? 0,
    usd: row.usd ?? 0,
    billed: row.billed ?? 0,
    calls: row.calls,
    tokens: row.tokens,
    unknown: row.unknown,
  }));
}

/** What every call of one source ever counted against its budget; `unpriced` says part of it is assumed */
export async function countedBySource(
  prisma: Database,
  userId: string,
  source: string,
): Promise<{ rub: number; unpriced: boolean }> {
  const where = { userId, source };
  const [priced, unpriced] = await runAsSystem(() =>
    Promise.all([
      prisma.aiUsage.aggregate({
        where: { ...where, costRub: { not: null } },
        _sum: { costRub: true },
      }),
      prisma.aiUsage.findMany({
        where: { ...where, costRub: null },
        select: { promptTokens: true, completionTokens: true },
      }),
    ]),
  );
  const assumed = unpriced.reduce((sum, row) => sum + budgetCostOf({ ...row, costRub: null }), 0);
  return { rub: (priced._sum.costRub?.toNumber() ?? 0) + assumed, unpriced: unpriced.length > 0 };
}
