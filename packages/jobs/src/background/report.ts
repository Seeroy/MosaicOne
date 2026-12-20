import { countedBySource } from "@mosaic/agent";
import { type Database, recordAudit, runAsSystem } from "@mosaic/core";
import { NOTIFICATION_BODY_CHARS, postToChat } from "../chat-message.ts";
import { usageSourceOf, type TaskRow } from "./service.ts";
import type { TaskReason } from "./schemas.ts";
import { taskTexts } from "./texts.ts";

export interface OwnedTask extends TaskRow {
  user: { language: string; timezone: string };
}

/** The money line of a report: whole roubles hide a cheap task, so two decimals */
const rub = (value: number): string => value.toFixed(2);

async function bodyOf(prisma: Database, task: OwnedTask, reason: TaskReason | null) {
  const texts = taskTexts(task.user.language);
  const [spent, waiting] = await Promise.all([
    countedBySource(prisma, task.userId, usageSourceOf(task.id)),
    runAsSystem(() =>
      prisma.toolCall.count({
        where: {
          userId: task.userId,
          status: "pending",
          run: { conversationId: task.workConversationId },
        },
      }),
    ),
  ]);
  const numbers = [
    task.stepsTotal > 0 ? texts.progress(task.stepsDone, task.stepsTotal) : "",
    texts.spent(rub(spent.rub), rub(task.budgetRub.toNumber())),
  ]
    .filter(Boolean)
    .join(", ");
  const lines = [
    reason === null ? "" : texts.reasons[reason],
    task.summary,
    numbers,
    waiting > 0 ? texts.waiting(waiting) : "",
  ].filter((line) => line !== "");
  return { text: lines.join("\n\n"), waiting };
}

/** A report in the chat the task was started in */
export async function postReport(
  prisma: Database,
  task: OwnedTask,
  report: { heading: string; reason: TaskReason | null; runId: string | null; now: Date },
): Promise<{ text: string; waiting: number }> {
  const body = await bodyOf(prisma, task, report.reason);
  await runAsSystem(async () => {
    await postToChat(
      prisma,
      {
        userId: task.userId,
        conversationId: task.conversationId,
        channel: "task",
        text: `**${report.heading}**\n\n${body.text}`,
        runId: report.runId,
      },
      report.now,
    );
    await prisma.backgroundTask.updateMany({
      where: { id: task.id },
      data: { stepsReported: task.stepsDone, reportedAt: report.now },
    });
  });
  return body;
}

/** A pause or an end: said in the chat, as a notification and in the audit */
export async function announce(
  prisma: Database,
  task: OwnedTask,
  event: {
    status: "paused" | "done" | "stopped";
    reason: TaskReason | null;
    runId: string | null;
    now: Date;
  },
): Promise<void> {
  const texts = taskTexts(task.user.language);
  const heading = texts[event.status](task.title);
  const body = await postReport(prisma, task, { ...event, heading });
  await runAsSystem(() =>
    prisma.notification.create({
      data: {
        userId: task.userId,
        source: "background",
        title: heading,
        body: body.text.slice(0, NOTIFICATION_BODY_CHARS),
        // the type makes the api deliver it with the waiting cards under it (ADR-0031)
        ref: { taskId: task.id, ...(body.waiting > 0 && { type: "task-cards" }) },
      },
    }),
  );
  await recordAudit(prisma, {
    userId: task.userId,
    action: `background_task.${event.status}`,
    category: "background-tasks",
    source: "system",
    actor: "system",
    resourceType: "background_task",
    resourceId: task.id,
    resourceName: task.title,
    details: { reason: event.reason },
    result: "success",
  });
}
