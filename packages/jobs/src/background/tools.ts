import { toLocale } from "@mosaic/i18n";
import { type CoreTool, defineCoreTool, WEB_TOOL_NAMES, grouped } from "@mosaic/agent";
import { broughtInSince } from "@mosaic/agent/confirmation";
import { AppError, CommonErrors, type Database } from "@mosaic/core";
import { z } from "zod";
import { MAX_NOTES_CHARS, MAX_SUMMARY_CHARS, TaskFieldsSchema, titleOfGoal } from "./schemas.ts";
import { createTask, listTasks, reasonOf } from "./service.ts";
import { taskView } from "./view.ts";

export const TASK_START = "task_start";
export const TASK_LIST = "task_list";
export const TASK_CHECKPOINT = "task_checkpoint";

const LABELS = {
  ru: {
    task: "Фоновая задача",
    goal: "Что сделать",
    done: "Готово, когда",
    plan: "План",
    budget: "Лимит денег",
    time: "Лимит времени",
    runs: "Запусков не больше",
    report: "Отчёты не чаще",
    minutes: "мин",
    hours: "ч",
  },
  en: {
    task: "Background task",
    goal: "Goal",
    done: "Done when",
    plan: "Plan",
    budget: "Money limit",
    time: "Time limit",
    runs: "Runs at most",
    report: "Reports at most every",
    minutes: "min",
    hours: "h",
  },
} as const;

type Labels = (typeof LABELS)[keyof typeof LABELS];

const duration = (minutes: number, labels: Labels): string =>
  minutes % 60 === 0 ? `${minutes / 60} ${labels.hours}` : `${minutes} ${labels.minutes}`;

/** The tools that bring content somebody else wrote, as far as the stored calls tell */
async function bringingNames(prisma: Database): Promise<string[]> {
  const mcp = await prisma.toolCall.findMany({
    where: { name: { startsWith: "mcp_" }, kind: "read" },
    distinct: ["name"],
    select: { name: true },
  });
  return [
    ...WEB_TOOL_NAMES,
    "read_attachment",
    "artifact_read",
    "artifact_search",
    ...mcp.map((call) => call.name),
  ];
}

/** Where the task of a decided card belongs, and whether somebody else's words led to it */
async function originOf(
  prisma: Database,
  runId: string | undefined,
): Promise<{ conversationId: string; broughtIn: boolean }> {
  const run =
    runId === undefined
      ? null
      : await prisma.agentRun.findUnique({
          where: { id: runId },
          select: { conversationId: true, triggerMessageId: true },
        });
  if (!run) {
    const main = await prisma.conversation.findFirst({
      where: { kind: "main" },
      select: { id: true },
    });
    if (!main) throw new AppError(CommonErrors.NOT_FOUND);
    return { conversationId: main.id, broughtIn: false };
  }
  return {
    conversationId: run.conversationId,
    broughtIn: await broughtInSince(
      prisma,
      run.conversationId,
      run.triggerMessageId,
      await bringingNames(prisma),
    ),
  };
}

/** only answers to the owner get these, so a task cannot start another one (ADR-0051) */
export function createBackgroundTools(prisma: Database): CoreTool[] {
  const start = defineCoreTool({
    name: TASK_START,
    label: { ru: "Фоновая задача", en: "Background task" },
    about: ({ title, goal }) => title ?? titleOfGoal(goal),
    description:
      "Start a background task when the owner asks to do something long on your own, in the background, while they are away. You then work on it in a chain of short runs and report into this chat. Describe the goal completely in `goal` (a later run sees only that and its own notes) and say in `doneWhen` how to tell it is done. A money limit in roubles and a time limit in minutes are mandatory: take them from the owner's words, otherwise propose modest ones. The owner always confirms with a card. For work that repeats on a schedule use jobs_create instead; for something you can finish right now just do it.",
    kind: "write",
    alwaysAsks: true,
    input: TaskFieldsSchema,
    preview: async (input, context) => {
      const labels = LABELS[toLocale(context.locale)];
      return {
        kind: "properties",
        rows: [
          { label: labels.task, value: input.title ?? titleOfGoal(input.goal) },
          { label: labels.goal, value: input.goal },
          { label: labels.done, value: input.doneWhen },
          ...(input.steps && input.steps.length > 0
            ? [{ label: labels.plan, value: input.steps.join("; ") }]
            : []),
          { label: labels.budget, value: `${input.budgetRub} ₽` },
          { label: labels.time, value: duration(input.timeLimitMinutes, labels) },
          { label: labels.runs, value: String(input.maxRuns) },
          { label: labels.report, value: duration(input.reportEveryMinutes, labels) },
        ],
      };
    },
    run: async (input, context) => {
      const origin = await originOf(prisma, context.runId);
      const task = await createTask(prisma, { userId: context.userId, fields: input, ...origin });
      return { id: task.id, title: task.title, status: task.status };
    },
  });

  const list = defineCoreTool({
    name: TASK_LIST,
    label: { ru: "Список фоновых задач", en: "List background tasks" },
    description:
      "List the background tasks that are going on or ended in the last day: state, progress, money spent and the last report. Use it when the owner asks how a task goes, and before starting one, to avoid a duplicate. Pausing, stopping and the confirmation level are the owner's buttons, not yours.",
    kind: "read",
    input: z.object({}),
    run: async () => {
      const tasks = await listTasks(prisma);
      return {
        tasks: await Promise.all(
          tasks.map(async (task) => {
            const view = await taskView(prisma, task);
            return {
              id: view.id,
              title: view.title,
              goal: view.goal,
              status: view.status,
              reason: reasonOf(task),
              steps: `${view.stepsDone}/${view.stepsTotal}`,
              runs: `${view.runs}/${view.maxRuns}`,
              spentRub: view.spentRub,
              budgetRub: view.budgetRub,
              waitingCards: view.waiting,
              lastReport: view.summary,
            };
          }),
        ),
      };
    },
  });

  return grouped("jobs", [start, list]);
}

const CheckpointInput = z.object({
  /** everything the next run needs: findings, ids, links, what is left; replaces the earlier notes */
  notes: z.string().trim().max(MAX_NOTES_CHARS),
  /** a few lines for the owner about what this run achieved, in their language */
  report: z.string().trim().max(MAX_SUMMARY_CHARS),
  /** true only when the done criterion is met */
  done: z.boolean().default(false),
});

/** changes only the state of the task, so it needs no confirmation */
export function createCheckpointTool(prisma: Database, taskId: string): CoreTool {
  return defineCoreTool({
    name: TASK_CHECKPOINT,
    label: { ru: "Сохраняю ход задачи", en: "Save the progress of the task" },
    about: () => null,
    description:
      "Save the state of this background task before you finish the run. `notes` replace the earlier ones and are all the next run knows besides the plan; `report` is what the owner reads; set `done` only when the done criterion is met.",
    kind: "read",
    input: CheckpointInput,
    run: async ({ notes, report, done }) => {
      await prisma.backgroundTask.update({
        where: { id: taskId },
        data: { notes, summary: report, claimedDone: done },
      });
      return { ok: true };
    },
  });
}
