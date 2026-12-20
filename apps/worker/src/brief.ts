import { askBriefLine, type BriefLineDeps, briefLinePossible } from "@mosaic/agent/brief-line";
import { calendarBrief } from "@mosaic/calendar";
import { type Database, redact, runAsSystem, runAsUser } from "@mosaic/core";
import type { BriefEdition, BriefRequest, BriefSection } from "@mosaic/sdk";
import { type JobContext, type JobResult, utcToLocal } from "@mosaic/scheduler";
import { Logger } from "@nestjs/common";

interface Edition {
  edition: BriefEdition;
  key: string;
  time: string;
  /** the evening one is off until the owner turns it on (docs/spec.md 9.2) */
  paused: boolean;
  /** the title of the schedule row, shown in "Automations" */
  title: string;
  texts: Record<"ru" | "en", string>;
}

export const BRIEFS: readonly Edition[] = [
  {
    edition: "morning",
    key: "brief.morning",
    time: "08:30",
    paused: false,
    title: "Morning brief",
    texts: { ru: "Утренняя сводка", en: "Morning brief" },
  },
  {
    edition: "evening",
    key: "brief.evening",
    time: "21:00",
    paused: true,
    title: "Evening brief",
    texts: { ru: "Вечерняя сводка", en: "Evening brief" },
  },
];

const MAX_BUTTONS = 4;
/** How long a brief waits for the line of the model before Telegram gets it without one */
const LINE_WAIT_MS = 45_000;
const LINE_TIMEOUT_MS = 20_000;

const titleOf = (brief: Edition, language: string): string =>
  language === "en" ? brief.texts.en : brief.texts.ru;

/** The brief fires inside the transaction of the tick; the journal entry is written after it */
export interface BriefRun {
  userId: string;
  key: string;
  title: string;
  empty: boolean;
}

export const briefRun = (brief: Edition, context: JobContext, result: JobResult): BriefRun => ({
  userId: context.userId,
  key: brief.key,
  title: titleOf(brief, context.language),
  empty: result === null,
});

export async function journalBriefs(prisma: Database, runs: readonly BriefRun[]): Promise<void> {
  for (const run of runs) {
    const now = new Date();
    await runAsSystem(() =>
      prisma.automationRun.create({
        data: {
          userId: run.userId,
          source: "core",
          key: run.key,
          title: run.title,
          trigger: "schedule",
          status: "completed",
          reason: run.empty ? "empty" : null,
          startedAt: now,
          finishedAt: now,
        },
      }),
    );
  }
}

/** What the brief needs from the module runtime */
export interface BriefSource {
  briefSections(request: BriefRequest): Promise<Array<BriefSection & { slug: string }>>;
}

/** a failing calendar costs its block and not the brief, like a failing module */
async function coreSections(prisma: Database, request: BriefRequest): Promise<BriefSection[]> {
  try {
    return await calendarBrief(prisma, request);
  } catch (error: unknown) {
    const reason = redact(error instanceof Error ? error.message : String(error));
    new Logger("Brief").warn(`calendar block failed: ${reason}`);
    return [];
  }
}

/** no model involved, works with AI off (docs/spec.md 6.12); an empty day sends nothing */
export async function composeBrief(
  prisma: Database,
  source: BriefSource,
  brief: Edition,
  context: JobContext,
): Promise<JobResult> {
  const date = utcToLocal(context.now, context.timeZone).slice(0, 10);
  const request: BriefRequest = {
    userId: context.userId,
    edition: brief.edition,
    date,
    timeZone: context.timeZone,
    locale: context.language,
  };
  // the evening talk calls this with the reach of the tick, which is every account
  const sections = await runAsUser(context.userId, { type: "system" }, async () => [
    ...(await coreSections(prisma, request)),
    ...(await source.briefSections(request)),
  ]);
  if (sections.length === 0) return null;
  const body = sections
    .map((section) => [section.title, ...section.lines.map((line) => `• ${line}`)].join("\n"))
    .join("\n\n");
  const actions = sections.flatMap((section) => section.actions ?? []).slice(0, MAX_BUTTONS);
  return {
    title: titleOf(brief, context.language),
    body,
    ...(actions.length > 0 && { actions: JSON.parse(JSON.stringify(actions)) }),
  };
}

export interface PendingLine {
  notificationId: string;
  userId: string;
  edition: BriefEdition;
  language: string;
  body: string;
}

/** the line of the model is asked for after the tick */
export async function holdForLine(
  deps: BriefLineDeps,
  brief: Edition,
  context: JobContext,
  result: JobResult,
  pending: PendingLine[],
): Promise<JobResult> {
  if (result === null) return null;
  if (!(await briefLinePossible(deps, context.userId, context.timeZone))) return result;
  const notificationId = result.id ?? crypto.randomUUID();
  pending.push({
    notificationId,
    userId: context.userId,
    edition: brief.edition,
    language: context.language,
    body: result.body,
  });
  return { ...result, id: notificationId, deliverAfter: new Date(Date.now() + LINE_WAIT_MS) };
}

/** a failing model costs only the line, never the brief */
export async function addBriefLine(
  deps: BriefLineDeps,
  item: PendingLine,
  warn: (message: string) => void,
): Promise<void> {
  let line: string | null = null;
  try {
    line = await askBriefLine(deps, item.userId, item, AbortSignal.timeout(LINE_TIMEOUT_MS));
  } catch (error: unknown) {
    warn(`brief line failed: ${redact(error instanceof Error ? error.message : String(error))}`);
  }
  await runAsSystem(async () => {
    const row = await deps.prisma.notification.findUnique({
      where: { id: item.notificationId },
      select: { body: true },
    });
    if (!row) return;
    // one that has already gone out stays as it was sent
    await deps.prisma.notification.updateMany({
      where: { id: item.notificationId, deliveredAt: null },
      data: { deliverAfter: null, ...(line !== null && { body: `${line}\n\n${row.body}` }) },
    });
  });
}
