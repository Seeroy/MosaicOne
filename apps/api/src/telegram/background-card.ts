import { AppError, type Database, recordAudit } from "@mosaic/core";
import {
  BackgroundErrors,
  getTask,
  isFinished,
  pauseTask,
  resumeTask,
  stopTask,
  type TaskRow,
  taskTexts,
  taskView,
} from "@mosaic/jobs";
import type { BackgroundAction, BackgroundCard } from "@mosaic/telegram";
import type { OwnerSettings } from "../auth/owner-settings.ts";

const CONTROL = { pause: pauseTask, resume: resumeTask, stop: stopTask } as const;

/** What the one message of a task says now; called inside the owner's context */
export async function backgroundCard(
  prisma: Database,
  task: TaskRow,
  language: string,
): Promise<BackgroundCard> {
  const texts = taskTexts(language);
  const view = await taskView(prisma, task);
  const money = texts.spent(view.spentRub.toFixed(2), view.budgetRub.toFixed(2));
  const numbers = [
    view.stepsTotal > 0 ? texts.progress(view.stepsDone, view.stepsTotal) : "",
    texts.runs(view.runs, view.maxRuns),
    money,
  ]
    .filter(Boolean)
    .join(", ");
  const state = view.reason ? texts.reasons[view.reason] : texts.state[view.status];
  const body = [
    state,
    numbers,
    view.waiting > 0 ? texts.waiting(view.waiting) : "",
    // the level is changed on the web only, but the owner sees it here too
    view.confirmation === "ask" ? "" : texts.levels[view.confirmation],
  ];
  return {
    taskId: task.id,
    title: task.title,
    body: body.filter(Boolean).join("\n"),
    buttons: isFinished(task) ? [] : [task.status === "paused" ? "resume" : "pause", "stop"],
    path: "/chat",
  };
}

/** A press under the message; a task that has ended meanwhile just shows its end */
export async function controlTask(
  prisma: Database,
  owner: OwnerSettings,
  taskId: string,
  action: BackgroundAction,
): Promise<BackgroundCard | null> {
  const found = await prisma.backgroundTask.findFirst({ where: { id: taskId, userId: owner.id } });
  if (!found) return null;
  try {
    await CONTROL[action](prisma, taskId);
    await recordAudit(prisma, {
      userId: owner.id,
      action: `background_task.${action}`,
      category: "background-tasks",
      source: "telegram",
      actor: "owner",
      resourceType: "background_task",
      resourceId: taskId,
      resourceName: found.title,
      result: "success",
    });
  } catch (error: unknown) {
    if (!(error instanceof AppError && error.code === BackgroundErrors.BACKGROUND_FINISHED))
      throw error;
  }
  return backgroundCard(prisma, await getTask(prisma, taskId), owner.language);
}
