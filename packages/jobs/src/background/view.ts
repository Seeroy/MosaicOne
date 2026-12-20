import { type ConfirmationLevel, countedBySource, type Plan, PlanInputSchema } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import type { ToolCall } from "@mosaic/db";
import type { TaskReason } from "./schemas.ts";
import { pendingOf, reasonOf, type TaskRow, usageSourceOf } from "./service.ts";

const WRITES_SHOWN = 50;

export interface TaskView {
  id: string;
  conversationId: string;
  title: string;
  goal: string;
  doneWhen: string;
  status: TaskRow["status"];
  reason: TaskReason | null;
  confirmation: ConfirmationLevel;
  budgetRub: number;
  /** what counts against the limit, an assumed price included */
  spentRub: number;
  unpriced: boolean;
  timeLimitMinutes: number;
  deadlineAt: Date;
  maxRuns: number;
  runs: number;
  reportEveryMinutes: number;
  stepsDone: number;
  stepsTotal: number;
  summary: string;
  /** a run is going right now */
  working: boolean;
  /** cards of the task that wait for the owner */
  waiting: number;
  createdAt: Date;
  finishedAt: Date | null;
}

export async function taskView(prisma: Database, task: TaskRow): Promise<TaskView> {
  const [spent, waiting] = await Promise.all([
    countedBySource(prisma, task.userId, usageSourceOf(task.id)),
    prisma.toolCall.count({ where: { userId: task.userId, ...pendingOf(task) } }),
  ]);
  return {
    id: task.id,
    conversationId: task.conversationId,
    title: task.title,
    goal: task.goal,
    doneWhen: task.doneWhen,
    status: task.status,
    reason: reasonOf(task),
    confirmation: task.confirmationLevel,
    budgetRub: task.budgetRub.toNumber(),
    spentRub: spent.rub,
    unpriced: spent.unpriced,
    timeLimitMinutes: task.timeLimitMinutes,
    deadlineAt: task.deadlineAt,
    maxRuns: task.maxRuns,
    runs: task.runs,
    reportEveryMinutes: task.reportEveryMinutes,
    stepsDone: task.stepsDone,
    stepsTotal: task.stepsTotal,
    summary: task.summary,
    working: task.status === "active" && task.runId !== null,
    waiting,
    createdAt: task.createdAt,
    finishedAt: task.finishedAt,
  };
}

export interface TaskWrite {
  id: string;
  name: string;
  title: string;
  status: ToolCall["status"];
  undoable: boolean;
  withoutCard: boolean;
  createdAt: Date;
}

export interface TaskDetail {
  notes: string;
  plan: Plan["steps"];
  /** what the runs changed or propose to, newest first */
  writes: TaskWrite[];
}

export async function taskDetail(
  prisma: Database,
  task: TaskRow,
  now: Date = new Date(),
): Promise<TaskDetail> {
  const [work, calls] = await Promise.all([
    prisma.conversation.findUnique({
      where: { id: task.workConversationId },
      select: { plan: true },
    }),
    prisma.toolCall.findMany({
      where: {
        userId: task.userId,
        kind: { in: ["write", "destructive"] },
        run: { conversationId: task.workConversationId },
      },
      orderBy: { createdAt: "desc" },
      take: WRITES_SHOWN,
    }),
  ]);
  const plan = PlanInputSchema.safeParse(work?.plan);
  return {
    notes: task.notes,
    plan: plan.success ? plan.data.steps : [],
    writes: calls.map((call) => ({
      id: call.id,
      name: call.name,
      title: call.title,
      status: call.status,
      undoable:
        call.status === "ok" &&
        call.reversible &&
        call.undoUntil !== null &&
        call.undoUntil.getTime() > now.getTime(),
      withoutCard: call.withoutCard,
      createdAt: call.createdAt,
    })),
  };
}
