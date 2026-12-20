import { type Database, runAsSystem } from "@mosaic/core";
import { z } from "zod";

const RowsSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string().nullable(),
    rub: z.coerce.number().nullable(),
    usd: z.coerce.number().nullable(),
    billed: z.coerce.number().nullable(),
    calls: z.coerce.number(),
    unknown: z.coerce.number(),
  }),
);

export interface SpentOn {
  id: string;
  /** null for a chat without a name, e.g. the main conversation */
  title: string | null;
  rub: number;
  usd: number;
  billed: number;
  calls: number;
  unknown: number;
}

const spentRows = (rows: unknown): SpentOn[] =>
  RowsSchema.parse(rows).map((row) => ({
    ...row,
    rub: row.rub ?? 0,
    usd: row.usd ?? 0,
    billed: row.billed ?? 0,
  }));

/** The dearest conversations between two instants; the conversations of jobs are counted with the jobs */
export async function topChats(
  prisma: Database,
  userId: string,
  from: Date,
  to: Date,
  unit: string | null = null,
): Promise<SpentOn[]> {
  return spentRows(
    await runAsSystem(
      () => prisma.$queryRaw<unknown[]>`
        SELECT c.id::text AS id, c.title,
               sum(u.cost_rub) AS rub, sum(u.cost_usd) AS usd, count(*) AS calls,
               sum(u.billed) FILTER (WHERE u.billed_unit = ${unit}) AS billed,
               count(*) FILTER (WHERE u.cost_rub IS NULL) AS unknown
        FROM ai_usage u
        JOIN agent_run r ON u.source = 'run:' || r.id::text
        JOIN conversation c ON c.id = r.conversation_id AND c.kind <> 'job'
        WHERE u.user_id = ${userId}::uuid AND u.created_at >= ${from} AND u.created_at < ${to}
        GROUP BY c.id, c.title
        ORDER BY coalesce(sum(u.billed) FILTER (WHERE u.billed_unit = ${unit}), 0) DESC,
                 coalesce(sum(u.cost_rub), 0) DESC, count(*) DESC
        LIMIT 10`,
    ),
  );
}

/** What the jobs of the agent cost between two instants, the dearest first */
export async function topJobs(
  prisma: Database,
  userId: string,
  from: Date,
  to: Date,
  unit: string | null = null,
): Promise<SpentOn[]> {
  return spentRows(
    await runAsSystem(
      () => prisma.$queryRaw<unknown[]>`
        SELECT j.id::text AS id, j.title,
               sum(u.cost_rub) AS rub, sum(u.cost_usd) AS usd, count(*) AS calls,
               sum(u.billed) FILTER (WHERE u.billed_unit = ${unit}) AS billed,
               count(*) FILTER (WHERE u.cost_rub IS NULL) AS unknown
        FROM ai_usage u JOIN job j ON u.source = 'job:' || j.id::text
        WHERE u.user_id = ${userId}::uuid AND u.created_at >= ${from} AND u.created_at < ${to}
        GROUP BY j.id, j.title
        ORDER BY coalesce(sum(u.billed) FILTER (WHERE u.billed_unit = ${unit}), 0) DESC,
                 coalesce(sum(u.cost_rub), 0) DESC, count(*) DESC
        LIMIT 10`,
    ),
  );
}
