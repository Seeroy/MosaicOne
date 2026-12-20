import type { ConfirmationLevel, Plan } from "@mosaic/agent";
import { AppError, CommonErrors, type Database, readLimits, toJson } from "@mosaic/core";
import type { BackgroundTask, Prisma } from "@mosaic/db";
import { BackgroundErrors } from "./errors.ts";
import {
  MAX_UNFINISHED_TASKS,
  type TaskFields,
  type TaskReason,
  TaskReasonSchema,
  titleOfGoal,
} from "./schemas.ts";

// Every query here takes the client of the caller: a request is scoped to its user, so a foreign task is a 404

/** The `ai_usage.source` of a task is `background:<id>`; also the source of its notifications */
export const BACKGROUND_SOURCE = "background";
export const usageSourceOf = (taskId: string): string => `${BACKGROUND_SOURCE}:${taskId}`;

export type TaskRow = BackgroundTask;

const MINUTE_MS = 60_000;
const FINISHED_SHOWN_MS = 24 * 60 * MINUTE_MS;
const FINISHED_LISTED = 30;
const UNFINISHED = ["active", "paused"] as const;

export const isFinished = (task: Pick<TaskRow, "status">): boolean =>
  task.status === "done" || task.status === "stopped";

export const reasonOf = (task: Pick<TaskRow, "reason">): TaskReason | null =>
  TaskReasonSchema.nullable().catch(null).parse(task.reason);

export interface NewTask {
  userId: string;
  /** the chat the task was started in and reports to; never the conversation of a job */
  conversationId: string;
  fields: TaskFields;
  level?: ConfirmationLevel | undefined;
  /** content somebody else wrote is behind the request */
  broughtIn?: boolean | undefined;
  now?: Date | undefined;
}

export async function createTask(prisma: Database, input: NewTask): Promise<TaskRow> {
  const { userId, conversationId, fields } = input;
  const now = input.now ?? new Date();
  const home = await prisma.conversation.findFirst({
    where: { id: conversationId, kind: { not: "job" } },
    select: { id: true },
  });
  if (!home) throw new AppError(CommonErrors.NOT_FOUND);
  const title = fields.title ?? titleOfGoal(fields.goal);
  const plan: Plan | null =
    fields.steps && fields.steps.length > 0
      ? { steps: fields.steps.map((text) => ({ text, action: "read", status: "pending" })) }
      : null;
  const limits = await readLimits(prisma, userId);
  const limit = Math.min(MAX_UNFINISHED_TASKS, limits?.backgroundTasks ?? MAX_UNFINISHED_TASKS);
  return prisma.$transaction(async (tx) => {
    // starts of one account line up here, whichever chats they come from
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 82))`;
    await tx.conversation.update({ where: { id: home.id }, data: { updatedAt: now } });
    const unfinished = await tx.backgroundTask.count({
      where: { userId, status: { in: [...UNFINISHED] } },
    });
    if (unfinished >= limit)
      throw new AppError(BackgroundErrors.BACKGROUND_LIMIT_REACHED, { params: { limit } });
    const work = await tx.conversation.create({
      data: { userId, kind: "job", title, ...(plan && { plan: toJson(plan) }) },
      select: { id: true },
    });
    return tx.backgroundTask.create({
      data: {
        userId,
        conversationId: home.id,
        workConversationId: work.id,
        title,
        goal: fields.goal,
        doneWhen: fields.doneWhen,
        budgetRub: fields.budgetRub,
        timeLimitMinutes: fields.timeLimitMinutes,
        maxRuns: fields.maxRuns,
        reportEveryMinutes: fields.reportEveryMinutes,
        deadlineAt: new Date(now.getTime() + fields.timeLimitMinutes * MINUTE_MS),
        confirmationLevel: input.level ?? "ask",
        broughtIn: input.broughtIn ?? false,
        stepsTotal: plan?.steps.length ?? 0,
        nextRunAt: now,
        inputSeenAt: now,
        createdAt: now,
      },
    });
  });
}

export async function getTask(prisma: Database, taskId: string): Promise<TaskRow> {
  const task = await prisma.backgroundTask.findUnique({ where: { id: taskId } });
  if (!task) throw new AppError(CommonErrors.NOT_FOUND);
  return task;
}

/** The unfinished tasks and those that ended lately, newest first; with `finished` every ended one instead */
export function listTasks(
  prisma: Database,
  filter: { conversationId?: string | undefined; finished?: boolean | undefined } = {},
  now: Date = new Date(),
): Promise<TaskRow[]> {
  const home = filter.conversationId === undefined ? {} : { conversationId: filter.conversationId };
  if (filter.finished)
    return prisma.backgroundTask.findMany({
      where: { ...home, status: { in: ["done", "stopped"] } },
      orderBy: { finishedAt: "desc" },
      take: FINISHED_LISTED,
    });
  return prisma.backgroundTask.findMany({
    where: {
      ...home,
      OR: [
        { status: { in: [...UNFINISHED] } },
        { finishedAt: { gt: new Date(now.getTime() - FINISHED_SHOWN_MS) } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
}

/** The cards of a task that wait for the owner */
export const pendingOf = (task: TaskRow): Prisma.ToolCallWhereInput => ({
  status: "pending" as const,
  run: { conversationId: task.workConversationId },
});

/** A question or a plan nobody will carry on with is not left waiting */
export async function expireQuestions(prisma: Database, task: TaskRow, now: Date): Promise<void> {
  await prisma.toolCall.updateMany({
    where: { userId: task.userId, kind: { in: ["ask", "plan"] }, ...pendingOf(task) },
    data: { status: "expired", decidedAt: now },
  });
}

export async function pauseTask(
  prisma: Database,
  taskId: string,
  now: Date = new Date(),
): Promise<TaskRow> {
  const task = await getTask(prisma, taskId);
  if (isFinished(task)) throw new AppError(BackgroundErrors.BACKGROUND_FINISHED);
  await prisma.backgroundTask.updateMany({
    where: { id: taskId, status: { in: [...UNFINISHED] } },
    data: { status: "paused", reason: "owner", pausedAt: task.pausedAt ?? now },
  });
  return getTask(prisma, taskId);
}

/** The time spent on pause is given back, and the counts that led to the pause start anew */
export const resumedData = (
  task: TaskRow,
  now: Date,
): Prisma.BackgroundTaskUpdateManyMutationInput => ({
  status: "active" as const,
  reason: null,
  pausedAt: null,
  deadlineAt: new Date(
    task.deadlineAt.getTime() + (task.pausedAt ? now.getTime() - task.pausedAt.getTime() : 0),
  ),
  stalledRuns: 0,
  failedRuns: 0,
  waitingCalls: [],
  nextRunAt: now,
});

export async function resumeTask(
  prisma: Database,
  taskId: string,
  now: Date = new Date(),
): Promise<TaskRow> {
  const task = await getTask(prisma, taskId);
  if (isFinished(task)) throw new AppError(BackgroundErrors.BACKGROUND_FINISHED);
  if (task.status === "paused")
    await prisma.backgroundTask.updateMany({
      where: { id: taskId, status: "paused" },
      data: resumedData(task, now),
    });
  return getTask(prisma, taskId);
}

export async function stopTask(
  prisma: Database,
  taskId: string,
  now: Date = new Date(),
): Promise<TaskRow> {
  const task = await getTask(prisma, taskId);
  const stopped = await prisma.backgroundTask.updateMany({
    where: { id: taskId, status: { in: [...UNFINISHED] } },
    data: { status: "stopped", reason: "owner", finishedAt: now, waitingCalls: [] },
  });
  if (stopped.count === 0) throw new AppError(BackgroundErrors.BACKGROUND_FINISHED);
  await expireQuestions(prisma, task, now);
  return getTask(prisma, taskId);
}

/** The owner's own switch (ADR-0047): reached from a session of the web only, never from a tool or a message */
export async function setTaskLevel(
  prisma: Database,
  taskId: string,
  level: ConfirmationLevel,
): Promise<{ task: TaskRow; before: ConfirmationLevel }> {
  const task = await getTask(prisma, taskId);
  if (isFinished(task)) throw new AppError(BackgroundErrors.BACKGROUND_FINISHED);
  await prisma.backgroundTask.updateMany({
    where: { id: taskId },
    data: { confirmationLevel: level },
  });
  return { task: await getTask(prisma, taskId), before: task.confirmationLevel };
}

/** true for a run of a task: the next run reads the decision instead of an answer in its conversation */
export async function cardDecided(
  prisma: Database,
  runId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const run = await prisma.agentRun.findUnique({
    where: { id: runId },
    select: { conversationId: true },
  });
  const task =
    run &&
    (await prisma.backgroundTask.findFirst({ where: { workConversationId: run.conversationId } }));
  if (!task) return false;
  if (task.status !== "paused" || task.reason !== "decision") return true;
  const open = await prisma.toolCall.count({
    where: { id: { in: task.waitingCalls }, status: "pending" },
  });
  if (open === 0)
    await prisma.backgroundTask.updateMany({
      where: { id: task.id, status: "paused", reason: "decision" },
      data: resumedData(task, now),
    });
  return true;
}

/** The hidden conversations of the tasks that report into a chat: their waiting cards are shown there */
export async function workConversationsOf(
  prisma: Database,
  conversationId: string,
): Promise<string[]> {
  const rows = await prisma.backgroundTask.findMany({
    where: { conversationId },
    select: { workConversationId: true },
  });
  return rows.map((row) => row.workConversationId);
}
