import { JOB_DIGEST, viewOf } from "@mosaic/agent";
import type { ArtifactService } from "@mosaic/artifacts";
import type { ExecuteResult, UnattendedOptions } from "@mosaic/agent/executor";
import { type Database, runAsSystem } from "@mosaic/core";
import type { AgentRun } from "@mosaic/db";
import { toLocale } from "@mosaic/i18n";
import { renderText } from "@mosaic/renderer";
import { z } from "zod";
import { deliverResult } from "./delivery.ts";
import { NOTE_TOOL } from "./digest.ts";
import { JobErrors } from "./errors.ts";
import { finishRun, loadRun, notifyOwner, type RunWithJob } from "./job-run.ts";
import { limitReached } from "./run-limits.ts";
import { openRun, runOptions } from "./run-start.ts";
import { type LimitReason, RUN_TEXTS } from "./runner-texts.ts";
import { FAILURES_TO_PAUSE, NO_UPDATE } from "./schemas.ts";
import { pruneSeen, releaseSeen } from "./seen.ts";
import { JOB_SOURCE, type JobRow } from "./service.ts";

/** What the runner needs from the agent: the executor of the worker satisfies it as is */
export interface JobAgentExecutor {
  execute(runId: string, signal: AbortSignal, options: UnattendedOptions): Promise<ExecuteResult>;
}

export interface JobRunnerDeps {
  prisma: Database;
  executor: JobAgentExecutor;
  /** where a job that delivers a file puts it; without it the result goes as text */
  artifacts?: Pick<ArtifactService, "create"> | undefined;
  /** whether the hub has a tool of this name, so a digest offers only buttons that work */
  hasTool?: ((name: string) => boolean) | undefined;
  now?: (() => Date) | undefined;
  log?: ((message: string) => void) | undefined;
}

const UsageSchema = z.object({
  promptTokens: z.number(),
  completionTokens: z.number(),
  costUsd: z.number().nullable().catch(null),
  costRub: z.number().nullable().catch(null),
});

interface Measured {
  steps: number;
  promptTokens: number;
  completionTokens: number;
  costRub: number | null;
  costUsd: number | null;
  drafts: number;
  finishedAt: Date;
}

/** a run gets reading tools only (ADR-0015) */
export class JobRunner {
  constructor(private readonly deps: JobRunnerDeps) {}

  private now(): Date {
    return (this.deps.now ?? ((): Date => new Date()))();
  }

  /** `jobRunId` is a run already claimed as running by the poller */
  async run(jobRunId: string, signal: AbortSignal): Promise<void> {
    const { prisma, executor } = this.deps;
    const row = await loadRun(prisma, jobRunId);
    if (!row || row.status !== "running") return;
    const { job } = row;
    const now = this.now();

    const blocked = await limitReached(prisma, row, now);
    if (blocked !== null) {
      await this.skip(row, blocked, now);
      return;
    }
    if (job.status === "paused" && row.trigger === "schedule") {
      await finishRun(this.deps.prisma, row.id, {
        status: "skipped",
        reason: "paused",
        finishedAt: now,
      });
      return;
    }

    await runAsSystem(() => pruneSeen(prisma, job.id, now));
    const { agentRunId, conversationId } = await openRun(prisma, row);

    let outcome: ExecuteResult = { overBudget: false };
    try {
      outcome = await executor.execute(
        agentRunId,
        signal,
        runOptions(prisma, row, this.deps.hasTool?.(NOTE_TOOL) ?? false),
      );
    } catch (error: unknown) {
      this.deps.log?.(`job run ${row.id} crashed: ${String(error)}`);
    }
    await this.settle(row, agentRunId, conversationId, outcome.overBudget, signal.aborted);
  }

  private async skip(row: RunWithJob, reason: LimitReason, now: Date): Promise<void> {
    const { prisma } = this.deps;
    // told once per reason: a daily job that hits a monthly limit must not message every morning
    const previous = await runAsSystem(() =>
      prisma.jobRun.findFirst({
        where: { jobId: row.jobId, id: { not: row.id }, status: { not: "queued" } },
        orderBy: { createdAt: "desc" },
        select: { reason: true },
      }),
    );
    if (previous?.reason !== reason) {
      const texts = RUN_TEXTS[toLocale(row.user.language)];
      await notifyOwner(
        this.deps.prisma,
        row,
        texts.limit(row.job.title, texts.reasons[reason]),
        "",
      );
    }
    // the run is marked last: whoever sees it settled can already see what the owner was told
    await finishRun(this.deps.prisma, row.id, { status: "skipped", reason, finishedAt: now });
  }

  private async readOutcome(
    agentRunId: string,
    conversationId: string,
  ): Promise<{
    status: AgentRun["status"];
    errorCode: string | null;
    errorDetail: string | null;
    reply: string;
    measured: Measured;
  }> {
    const { prisma } = this.deps;
    const agentRun = await runAsSystem(() =>
      prisma.agentRun.findUniqueOrThrow({ where: { id: agentRunId } }),
    );
    const usage = UsageSchema.safeParse(agentRun.usage);
    const drafts = await runAsSystem(() =>
      prisma.toolCall.count({ where: { runId: agentRunId, status: "pending" } }),
    );
    const answer = await runAsSystem(() =>
      prisma.message.findFirst({
        where: { conversationId, role: "assistant" },
        orderBy: { id: "desc" },
        select: { text: true },
      }),
    );
    const reply = answer?.text.trim() ?? "";
    const measured = {
      steps: agentRun.steps,
      promptTokens: usage.success ? usage.data.promptTokens : 0,
      completionTokens: usage.success ? usage.data.completionTokens : 0,
      costRub: usage.success ? usage.data.costRub : null,
      costUsd: usage.success ? usage.data.costUsd : null,
      drafts,
      finishedAt: this.now(),
    };
    const { status, errorCode, errorDetail } = agentRun;
    return { status, errorCode, errorDetail, reply, measured };
  }

  private async settle(
    row: RunWithJob,
    agentRunId: string,
    conversationId: string,
    overBudget: boolean,
    aborted: boolean,
  ): Promise<void> {
    const { prisma } = this.deps;
    const { job } = row;
    const texts = RUN_TEXTS[toLocale(row.user.language)];
    const agentRun = await this.readOutcome(agentRunId, conversationId);
    const { reply, measured } = agentRun;

    if (overBudget) {
      await runAsSystem(() => releaseSeen(prisma, row.id));
      await notifyOwner(
        this.deps.prisma,
        row,
        texts.overRun(job.title, String(job.runBudgetRub?.toNumber() ?? "")),
        texts.overRunBody,
      );
      await finishRun(this.deps.prisma, row.id, {
        ...measured,
        status: "stopped",
        reason: "run_budget",
        result: reply,
      });
      return;
    }
    if (aborted || agentRun.status === "stopped" || agentRun.status === "interrupted") {
      await runAsSystem(() => releaseSeen(prisma, row.id));
      await finishRun(this.deps.prisma, row.id, {
        ...measured,
        status: "failed",
        errorCode: JobErrors.JOB_INTERRUPTED,
        result: reply,
      });
      return;
    }
    if (agentRun.status === "failed" || agentRun.status === "running") {
      await runAsSystem(() => releaseSeen(prisma, row.id));
      await this.countFailure(row);
      await finishRun(this.deps.prisma, row.id, {
        ...measured,
        status: "failed",
        errorCode: agentRun.errorCode ?? "INTERNAL",
        errorDetail: agentRun.errorDetail,
      });
      return;
    }

    const digest = await this.digestText(agentRunId);
    const nothingNew = digest === "" && (reply === "" || reply.startsWith(NO_UPDATE));
    const quiet = nothingNew && measured.drafts === 0;
    if (!quiet) {
      await deliverResult({ ...this.deps, now: () => this.now() }, row, {
        agentRunId,
        reply: nothingNew ? "" : reply,
        drafts: measured.drafts,
        digest,
      });
    }
    await runAsSystem(() =>
      prisma.job.update({ where: { id: job.id }, data: { consecutiveFailures: 0 } }),
    );
    await finishRun(this.deps.prisma, row.id, {
      ...measured,
      status: "completed",
      ...(quiet && { reason: "nothing_new" }),
      result: nothingNew ? "" : [reply, digest].filter(Boolean).join("\n\n"),
    });
  }

  /** The digest of the run as plain lines, for the places that cannot draw a view; empty without one */
  private async digestText(agentRunId: string): Promise<string> {
    const call = await runAsSystem(() =>
      this.deps.prisma.toolCall.findFirst({
        where: { runId: agentRunId, name: JOB_DIGEST, status: "ok" },
        orderBy: { createdAt: "desc" },
        select: { view: true },
      }),
    );
    const view = call ? viewOf(JOB_DIGEST, { view: call.view }) : null;
    return view ? renderText(view.node) : "";
  }

  private async countFailure(row: RunWithJob): Promise<void> {
    const { prisma } = this.deps;
    const job: JobRow = await runAsSystem(() =>
      prisma.job.update({
        where: { id: row.jobId },
        data: { consecutiveFailures: { increment: 1 } },
      }),
    );
    if (job.consecutiveFailures < FAILURES_TO_PAUSE || job.status === "paused") return;
    const now = this.now();
    await runAsSystem(async () => {
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "paused", pauseReason: "failures" },
      });
      await prisma.scheduledFire.updateMany({
        where: { source: JOB_SOURCE, key: job.id },
        data: { pausedAt: now },
      });
    });
    const texts = RUN_TEXTS[toLocale(row.user.language)];
    await notifyOwner(this.deps.prisma, row, texts.paused(job.title), texts.pausedBody);
  }
}
