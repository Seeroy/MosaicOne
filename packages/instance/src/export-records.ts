import { accountName, type Database, RequestContext, runAsSystem } from "@mosaic/core";
import { type ArchiveFiles, json } from "./export-files.ts";

export async function addSettings(files: ArchiveFiles, prisma: Database): Promise<void> {
  const [automations, budget, limits, themes, home, search, own, modules] = await Promise.all([
    prisma.scheduledFire.findMany({
      select: {
        source: true,
        key: true,
        title: true,
        rrule: true,
        localStart: true,
        timeZone: true,
        pausedAt: true,
      },
    }),
    prisma.budgetLimit.findFirst({
      select: { period: true, dailyRub: true, periodRub: true, runRub: true },
    }),
    prisma.spendingLimit.findMany({
      select: { scope: true, key: true, dailyRub: true, periodRub: true },
    }),
    prisma.theme.findMany({
      orderBy: { createdAt: "asc" },
      select: { name: true, tokens: true },
    }),
    prisma.homeSetting.findFirst({ select: { data: true } }),
    prisma.searchSetting.findFirst({ select: { hidden: true } }),
    prisma.userSetting.findMany({ select: { key: true, value: true } }),
    prisma.moduleUserSetting.findMany({ select: { moduleSlug: true, key: true, value: true } }),
  ]);
  files["settings.json"] = json({
    budget,
    limits,
    automations,
    themes,
    home: home?.data ?? null,
    hiddenFromSearch: search?.hidden ?? [],
    own,
    modules,
  });
}

/** what was given and what was received, with the other person; the things themselves are in the owner's own export */
export async function addShares(files: ArchiveFiles, prisma: Database): Promise<void> {
  const userId = RequestContext.userId();
  const person = { select: { id: true, displayName: true, username: true } } as const;
  const rows = await runAsSystem(() =>
    prisma.shareGrant.findMany({
      where: { OR: [{ ownerId: userId }, { recipientId: userId }] },
      orderBy: { createdAt: "asc" },
      include: { owner: person, recipient: person },
    }),
  );
  const view = (row: (typeof rows)[number], other: typeof row.owner) => ({
    space: row.space,
    kind: row.kind,
    level: row.level,
    state: row.state,
    with: accountName(other),
    since: row.createdAt,
    accepted: row.acceptedAt,
  });
  files["shares.json"] = json({
    given: rows.filter((row) => row.ownerId === userId).map((row) => view(row, row.recipient)),
    received: rows.filter((row) => row.recipientId === userId).map((row) => view(row, row.owner)),
  });
}

export async function addRecords(files: ArchiveFiles, prisma: Database): Promise<void> {
  const [jobs, tasks, drafts, links, notifications, audit] = await Promise.all([
    prisma.job.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.backgroundTask.findMany({
      orderBy: { createdAt: "asc" },
      omit: { leasedAt: true, runId: true, telegramMessageId: true, telegramShown: true },
    }),
    prisma.moduleDraft.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        moduleSlug: true,
        kind: true,
        name: true,
        payload: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.recordLink.findMany({
      orderBy: { createdAt: "asc" },
      select: { aType: true, aId: true, bType: true, bId: true, createdAt: true },
    }),
    prisma.notification.findMany({
      orderBy: { createdAt: "asc" },
      select: { source: true, title: true, body: true, createdAt: true, readAt: true },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        action: true,
        category: true,
        source: true,
        result: true,
        resourceName: true,
        changes: true,
        createdAt: true,
      },
    }),
  ]);
  files["jobs.json"] = json(jobs);
  files["tasks.json"] = json(tasks);
  files["drafts.json"] = json(drafts);
  files["links.json"] = json(links);
  files["notifications.json"] = json(notifications);
  files["audit.json"] = json(audit);
}

export async function addAsks(files: ArchiveFiles, prisma: Database): Promise<void> {
  files["asks.json"] = json({
    settings: await prisma.askSetting.findFirst({ omit: { userId: true } }),
    asked: await prisma.agentAsk.findMany({
      orderBy: { createdAt: "asc" },
      select: { kind: true, key: true, title: true, body: true, status: true, createdAt: true },
    }),
  });
}
