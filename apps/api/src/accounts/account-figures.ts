import { type Database, runAsSystem } from "@mosaic/core";

const RECENT_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_CODES = 5;
// only codes of the catalogue go out, whatever else a column may hold
const ERROR_CODE = /^[A-Z][A-Z0-9_]{2,60}$/;

export interface AccountFigures {
  activeAt: Date | null;
  spend: { recentRub: number; totalRub: number; unpricedCalls: number };
  volume: { chats: number; messages: number; files: number; storageBytes: number; jobs: number };
  /** the most frequent first */
  errors: Array<{ code: string; count: number }>;
}

const blank = (): AccountFigures => ({
  activeAt: null,
  spend: { recentRub: 0, totalRub: 0, unpricedCalls: 0 },
  volume: { chats: 0, messages: 0, files: 0, storageBytes: 0, jobs: 0 },
  errors: [],
});

const later = (a: Date | null, b: Date | null): Date | null => (!a || (b && b > a) ? b : a);

/** No query here selects a title, a text or a file name: the administrator sees only figures (ADR-0074) */
export function readAccountFigures(
  prisma: Database,
  now: Date = new Date(),
): Promise<(userId: string) => AccountFigures> {
  const since = new Date(now.getTime() - RECENT_DAYS * DAY_MS);
  const by = ["userId" as const];
  const byCode = ["userId" as const, "errorCode" as const];
  const failed = { errorCode: { not: null }, createdAt: { gt: since } };
  return runAsSystem(async () => {
    const [total, recent, unpriced, chats, messages, files, bytes, jobs, sessions, runs] =
      await Promise.all([
        prisma.aiUsage.groupBy({ by, _sum: { costRub: true } }),
        prisma.aiUsage.groupBy({
          by,
          where: { createdAt: { gt: since } },
          _sum: { costRub: true },
        }),
        prisma.aiUsage.groupBy({
          by,
          where: { createdAt: { gt: since }, costRub: null },
          _count: { _all: true },
        }),
        prisma.conversation.groupBy({
          by,
          where: { kind: { in: ["main", "chat"] } },
          _count: { _all: true },
        }),
        prisma.message.groupBy({ by, _count: { _all: true } }),
        prisma.artifact.groupBy({
          by,
          where: { deletedAt: null, memoryPath: null },
          _count: { _all: true },
        }),
        prisma.artifactVersion.groupBy({ by, _sum: { size: true } }),
        prisma.job.groupBy({ by, _count: { _all: true } }),
        prisma.session.groupBy({ by, _max: { lastSeenAt: true } }),
        prisma.agentRun.groupBy({ by, _max: { createdAt: true } }),
      ]);
    const [runErrors, jobErrors] = await Promise.all([
      prisma.agentRun.groupBy({ by: byCode, where: failed, _count: { _all: true } }),
      prisma.jobRun.groupBy({ by: byCode, where: failed, _count: { _all: true } }),
    ]);

    const figures = new Map<string, AccountFigures>();
    const of = (userId: string): AccountFigures => {
      const found = figures.get(userId) ?? blank();
      figures.set(userId, found);
      return found;
    };
    for (const row of total) of(row.userId).spend.totalRub = Number(row._sum.costRub ?? 0);
    for (const row of recent) of(row.userId).spend.recentRub = Number(row._sum.costRub ?? 0);
    for (const row of unpriced) of(row.userId).spend.unpricedCalls = row._count._all;
    for (const row of chats) of(row.userId).volume.chats = row._count._all;
    for (const row of messages) of(row.userId).volume.messages = row._count._all;
    for (const row of files) of(row.userId).volume.files = row._count._all;
    for (const row of bytes) of(row.userId).volume.storageBytes = row._sum.size ?? 0;
    for (const row of jobs) of(row.userId).volume.jobs = row._count._all;
    for (const row of sessions)
      of(row.userId).activeAt = later(of(row.userId).activeAt, row._max.lastSeenAt);
    for (const row of runs)
      of(row.userId).activeAt = later(of(row.userId).activeAt, row._max.createdAt);

    const codes = new Map<string, Map<string, number>>();
    for (const row of [...runErrors, ...jobErrors]) {
      if (!row.errorCode || !ERROR_CODE.test(row.errorCode)) continue;
      const own = codes.get(row.userId) ?? new Map<string, number>();
      own.set(row.errorCode, (own.get(row.errorCode) ?? 0) + row._count._all);
      codes.set(row.userId, own);
    }
    for (const [userId, own] of codes)
      of(userId).errors = [...own]
        .map(([code, count]) => ({ code, count }))
        .toSorted((a, b) => b.count - a.count || a.code.localeCompare(b.code))
        .slice(0, MAX_CODES);

    return (userId: string) => figures.get(userId) ?? blank();
  });
}
