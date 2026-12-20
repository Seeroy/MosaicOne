import { type Database, runAsSystem } from "@mosaic/core";
import { z } from "zod";

const RowsSchema = z.array(
  z.object({
    source: z.string(),
    rub: z.coerce.number().nullable(),
    usd: z.coerce.number().nullable(),
    billed: z.coerce.number().nullable(),
    calls: z.coerce.number(),
    tokens: z.coerce.number(),
    unknown: z.coerce.number(),
  }),
);

export interface SourceSpent {
  /** the whole `ai_usage.source` */
  source: string;
  rub: number;
  usd: number;
  billed: number;
  calls: number;
  tokens: number;
  unknown: number;
}

/** What modules and automations spent between two instants, one row per source */
export async function spentByModuleSources(
  prisma: Database,
  userId: string,
  from: Date,
  to: Date,
  unit: string | null = null,
): Promise<SourceSpent[]> {
  const rows = RowsSchema.parse(
    await runAsSystem(
      () => prisma.$queryRaw<unknown[]>`
        SELECT source, sum(cost_rub) AS rub, sum(cost_usd) AS usd,
               sum(billed) FILTER (WHERE billed_unit = ${unit}) AS billed,
               count(*) AS calls, sum(prompt_tokens + completion_tokens) AS tokens,
               count(*) FILTER (WHERE cost_rub IS NULL) AS unknown
        FROM ai_usage
        WHERE user_id = ${userId}::uuid AND created_at >= ${from} AND created_at < ${to}
          AND (source LIKE 'module:%' OR source LIKE 'automation:%')
        GROUP BY source`,
    ),
  );
  return rows.map((row) => ({
    source: row.source,
    rub: row.rub ?? 0,
    usd: row.usd ?? 0,
    billed: row.billed ?? 0,
    calls: row.calls,
    tokens: row.tokens,
    unknown: row.unknown,
  }));
}
