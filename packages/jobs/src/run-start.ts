import type { UnattendedOptions } from "@mosaic/agent/executor";
import { type Database, runAsSystem } from "@mosaic/core";
import { createDigestTool } from "./digest.ts";
import { formatOf, type RunWithJob } from "./job-run.ts";
import { buildJobPrompt } from "./prompt.ts";
import { JOB_MAX_STEPS } from "./schemas.ts";
import { createSeenTools } from "./seen.ts";
import { JOB_SOURCE } from "./service.ts";

/** The conversation of kind `job` with the prompt, and the agent run that answers it */
export function openRun(
  prisma: Database,
  row: RunWithJob,
): Promise<{ agentRunId: string; conversationId: string }> {
  const { job } = row;
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.create({
        data: { userId: row.userId, kind: "job", title: job.title },
      });
      const message = await tx.message.create({
        data: {
          userId: row.userId,
          conversationId: conversation.id,
          role: "user",
          channel: "job",
          text: buildJobPrompt({
            title: job.title,
            instruction: job.instruction,
            adjustments: job.adjustments,
            language: row.user.language,
            sources: job.sources,
            format: formatOf(job),
          }),
        },
      });
      const agentRun = await tx.agentRun.create({
        data: {
          userId: row.userId,
          conversationId: conversation.id,
          triggerMessageId: message.id,
        },
      });
      await tx.jobRun.update({ where: { id: row.id }, data: { agentRunId: agentRun.id } });
      return { agentRunId: agentRun.id, conversationId: conversation.id };
    }),
  );
}

export function runOptions(prisma: Database, row: RunWithJob, canNote: boolean): UnattendedOptions {
  const { job } = row;
  const format = formatOf(job);
  return {
    usageSource: `${JOB_SOURCE}:${job.id}`,
    extraTools: [
      ...createSeenTools(prisma, { userId: row.userId, jobId: job.id, jobRunId: row.id }),
      ...(format === "auto" || format === "digest"
        ? [
            createDigestTool({
              jobId: job.id,
              title: job.title,
              language: row.user.language,
              canNote,
            }),
          ]
        : []),
    ],
    role: job.modelRole === "fast" ? "fast" : "chat",
    maxCostRub: job.runBudgetRub?.toNumber() ?? null,
    maxSteps: JOB_MAX_STEPS,
  };
}
