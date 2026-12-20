import { type Database, runAsSystem } from "@mosaic/core";
import type { RunInput } from "./input.ts";
import { buildStepPrompt } from "./prompt.ts";
import type { OwnedTask } from "./report.ts";

const MINUTE_MS = 60_000;

/** The message and the run of one step, in the hidden conversation of the task */
export function openStep(
  prisma: Database,
  task: OwnedTask,
  step: { input: RunInput; spent: number; now: Date },
): Promise<string> {
  const { input, spent, now } = step;
  const text = buildStepPrompt({
    ...input,
    title: task.title,
    goal: task.goal,
    doneWhen: task.doneWhen,
    notes: task.notes,
    language: task.user.language,
    run: task.runs + 1,
    maxRuns: task.maxRuns,
    minutesLeft: Math.max(1, Math.round((task.deadlineAt.getTime() - now.getTime()) / MINUTE_MS)),
    rubLeft: task.budgetRub.toNumber() - spent,
  });
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      const message = await tx.message.create({
        data: {
          userId: task.userId,
          conversationId: task.workConversationId,
          role: "user",
          channel: "task",
          text,
        },
      });
      const run = await tx.agentRun.create({
        data: {
          userId: task.userId,
          conversationId: task.workConversationId,
          triggerMessageId: message.id,
        },
      });
      await tx.backgroundTask.update({
        where: { id: task.id },
        data: {
          runId: run.id,
          runs: { increment: 1 },
          inputSeenAt: now,
          ...(input.broughtIn !== null && { broughtIn: input.broughtIn }),
        },
      });
      return run.id;
    }),
  );
}
