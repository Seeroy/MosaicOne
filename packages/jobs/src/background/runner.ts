import { countedBySource, interruptedError, SHUTDOWN_REASON } from "@mosaic/agent";
import { aiUnavailableReason } from "@mosaic/agent/ai-state";
import type { Confirmation } from "@mosaic/agent";
import type { ExecuteResult } from "@mosaic/agent/executor";
import { type Database, runAsSystem } from "@mosaic/core";
import type { JobAgentExecutor } from "../runner.ts";
import { gatherInput, progressOf } from "./input.ts";
import { announce, type OwnedTask, postReport } from "./report.ts";
import {
  STALLS_TO_PAUSE,
  TASK_FAILURES_TO_PAUSE,
  TASK_RUN_STEPS,
  TASK_RUN_TIMEOUT_MS,
  type TaskReason,
} from "./schemas.ts";
import { expireQuestions, resumedData, usageSourceOf } from "./service.ts";
import { openStep } from "./step.ts";
import { createCheckpointTool } from "./tools.ts";

/** Why the signal of a step fired: the worker is closing, or the owner paused or stopped the task */
export type StepAbort = typeof SHUTDOWN_REASON | "owner";

export interface BackgroundRunnerDeps {
  prisma: Database;
  executor: JobAgentExecutor;
  /** the breath between two runs of one task */
  gapMs?: number | undefined;
  runTimeoutMs?: number | undefined;
  now?: (() => Date) | undefined;
  log?: ((message: string) => void) | undefined;
}

const DEFAULT_GAP_MS = 5_000;
// a failed run waits longer each time, so a short outage of a provider does not use up the three tries
const FAILURE_BACKOFF_MS = 60_000;
const MINUTE_MS = 60_000;

type Limit = Extract<TaskReason, "budget" | "time" | "runs">;

/** all state of the chain is in the database, so a restart goes on where it was (ADR-0051) */
export class BackgroundRunner {
  constructor(private readonly deps: BackgroundRunnerDeps) {}

  private now(): Date {
    return (this.deps.now ?? ((): Date => new Date()))();
  }

  private load(taskId: string): Promise<OwnedTask | null> {
    return runAsSystem(() =>
      this.deps.prisma.backgroundTask.findUnique({
        where: { id: taskId },
        include: { user: { select: { language: true, timezone: true } } },
      }),
    );
  }

  /** `taskId` is a task whose lease the caller holds; the lease is given up when this returns */
  async step(taskId: string, signal: AbortSignal): Promise<void> {
    try {
      const task = await this.ready(taskId);
      if (task) await this.run(task, signal);
    } finally {
      await this.update(taskId, { leasedAt: null });
    }
  }

  /** The task when another run of it may start; ends or pauses it otherwise */
  private async ready(taskId: string): Promise<OwnedTask | null> {
    let task = await this.load(taskId);
    if (!task || task.status !== "active") return null;
    if (task.runId !== null) await this.abandon(task.runId, task.id);
    if (task.waitingCalls.length > 0) {
      if ((await this.stillWaiting(task.waitingCalls)) > 0) {
        await this.pause(task, "decision", null);
        return null;
      }
      await this.update(task.id, { waitingCalls: [] });
    }
    task = await this.load(taskId);
    if (!task) return null;
    // the agent said it was done and the worker stopped before it could be written down
    if (task.claimedDone) {
      await this.finish(task, "done", null, null);
      return null;
    }
    const limit = await this.limitReached(task);
    if (limit !== null) {
      await this.finish(task, "stopped", limit, null);
      return null;
    }
    const { userId, user } = task;
    const unavailable = await runAsSystem(() =>
      aiUnavailableReason(this.deps.prisma, userId, user.timezone, this.now()),
    );
    if (unavailable !== null) {
      await this.pause(task, "ai_unavailable", null);
      return null;
    }
    return task;
  }

  private async spent(task: OwnedTask): Promise<number> {
    return (await countedBySource(this.deps.prisma, task.userId, usageSourceOf(task.id))).rub;
  }

  private async limitReached(task: OwnedTask): Promise<Limit | null> {
    if ((await this.spent(task)) >= task.budgetRub.toNumber()) return "budget";
    if (this.now() >= task.deadlineAt) return "time";
    return task.runs >= task.maxRuns ? "runs" : null;
  }

  /** A run left behind by a worker that is gone: it is closed, and the next one is told it was cut short */
  private async abandon(runId: string, taskId: string): Promise<void> {
    await runAsSystem(() =>
      this.deps.prisma.agentRun.updateMany({
        where: { id: runId, status: { in: ["queued", "running", "stopped"] } },
        data: { status: "interrupted", errorCode: interruptedError.code, finishedAt: this.now() },
      }),
    );
    await this.update(taskId, { runId: null });
  }

  /** The policy of the runs of a task: its own level, read anew at every write */
  private async confirmationOf(taskId: string): Promise<Confirmation> {
    const current = await this.load(taskId);
    return {
      level: async () => {
        const task = await this.load(taskId);
        return task?.status === "active" ? task.confirmationLevel : "ask";
      },
      broughtIn: current?.broughtIn ?? true,
      bringing: () => this.update(taskId, { broughtIn: true }),
    };
  }

  private async run(task: OwnedTask, signal: AbortSignal): Promise<void> {
    const { prisma, executor } = this.deps;
    const spent = await this.spent(task);
    const input = await gatherInput(prisma, task);
    const runId = await openStep(prisma, task, { input, spent, now: this.now() });
    let outcome: ExecuteResult = { overBudget: false };
    try {
      outcome = await executor.execute(
        runId,
        AbortSignal.any([
          signal,
          AbortSignal.timeout(this.deps.runTimeoutMs ?? TASK_RUN_TIMEOUT_MS),
        ]),
        {
          usageSource: usageSourceOf(task.id),
          maxCostRub: task.budgetRub.toNumber() - spent,
          maxSteps: TASK_RUN_STEPS,
          extraTools: [createCheckpointTool(prisma, task.id)],
          home: { conversationId: task.conversationId, about: `${task.goal}\n${task.doneWhen}` },
          task: {
            confirmation: await this.confirmationOf(task.id),
            // written at once, so a restart in the middle of the run still waits for the card
            held: async ({ toolCallId, waits }) => {
              if (waits) await this.update(task.id, { waitingCalls: { push: toolCallId } });
            },
          },
        },
      );
    } catch (error: unknown) {
      this.deps.log?.(`background task ${task.id} crashed: ${String(error)}`);
    }
    // a closing worker leaves the run as it is: the next one finds it and carries on
    if (signal.aborted && signal.reason === SHUTDOWN_REASON) return;
    const cut = signal.aborted && signal.reason === ("owner" satisfies StepAbort);
    await this.settle(task.id, runId, { overBudget: outcome.overBudget, cut });
  }

  private async settle(
    taskId: string,
    runId: string,
    /** `cut`: the owner paused the task while the run went, even if they resumed it since */
    end: { overBudget: boolean; cut: boolean },
  ): Promise<void> {
    const { prisma } = this.deps;
    const before = await this.load(taskId);
    if (!before) return;
    const run = await runAsSystem(() =>
      prisma.agentRun.findUniqueOrThrow({ where: { id: runId } }),
    );
    const progress = await progressOf(prisma, before, runId);
    const gap = this.deps.gapMs ?? DEFAULT_GAP_MS;
    const now = this.now();
    await this.update(taskId, {
      runId: null,
      stepsDone: progress.done,
      stepsTotal: progress.total,
      nextRunAt: new Date(now.getTime() + gap),
    });
    const task = await this.load(taskId);
    if (!task) return;
    // the owner paused or stopped it while it ran: nothing more is said
    if (task.status !== "active") {
      if (task.status === "stopped") await runAsSystem(() => expireQuestions(prisma, task, now));
      return;
    }

    if (end.overBudget || (await this.spent(task)) >= task.budgetRub.toNumber())
      return this.finish(task, "stopped", "budget", runId);
    const failed = !end.cut && run.status !== "completed" && run.status !== "awaiting_confirmation";
    const failedRuns = failed ? task.failedRuns + 1 : 0;
    await this.update(taskId, {
      failedRuns,
      ...(failed && { nextRunAt: new Date(now.getTime() + gap + failedRuns * FAILURE_BACKOFF_MS) }),
    });
    if (failedRuns >= TASK_FAILURES_TO_PAUSE) return this.pause(task, "failures", runId);
    if (task.waitingCalls.length > 0) {
      if ((await this.stillWaiting(task.waitingCalls)) > 0) {
        await this.update(taskId, { claimedDone: false });
        return this.pause(task, "decision", runId);
      }
      // decided while the run was still going
      await this.update(taskId, { waitingCalls: [], claimedDone: false });
      return;
    }
    if (!failed) {
      if (task.claimedDone) return this.finish(task, "done", null, runId);
      const moved = progress.done > before.stepsDone || progress.newWrite;
      const planned = before.stepsTotal === 0 && progress.total > 0;
      const stalledRuns = moved || planned ? 0 : task.stalledRuns + 1;
      await this.update(taskId, { stalledRuns });
      if (stalledRuns >= STALLS_TO_PAUSE) return this.pause(task, "no_progress", runId);
    }
    const limit = await this.limitReached(task);
    if (limit !== null) return this.finish(task, "stopped", limit, runId);
    await this.reportStep(task, runId);
  }

  /** A report when a step closed, and not more often than the owner asked for */
  private async reportStep(task: OwnedTask, runId: string): Promise<void> {
    if (task.stepsDone <= task.stepsReported) return;
    const now = this.now();
    const since = task.reportedAt ? now.getTime() - task.reportedAt.getTime() : Infinity;
    if (since < task.reportEveryMinutes * MINUTE_MS) return;
    await postReport(this.deps.prisma, task, { heading: task.title, reason: null, runId, now });
  }

  private stillWaiting(ids: string[]): Promise<number> {
    return runAsSystem(() =>
      this.deps.prisma.toolCall.count({ where: { id: { in: ids }, status: "pending" } }),
    );
  }

  private async pause(task: OwnedTask, reason: TaskReason, runId: string | null): Promise<void> {
    const now = this.now();
    const paused = await runAsSystem(() =>
      this.deps.prisma.backgroundTask.updateMany({
        where: { id: task.id, status: "active" },
        data: { status: "paused", reason, pausedAt: now },
      }),
    );
    if (paused.count === 0) return;
    await announce(this.deps.prisma, task, { status: "paused", reason, runId, now });
  }

  private async finish(
    task: OwnedTask,
    status: "done" | "stopped",
    reason: TaskReason | null,
    runId: string | null,
  ): Promise<void> {
    const now = this.now();
    const ended = await runAsSystem(async () => {
      const changed = await this.deps.prisma.backgroundTask.updateMany({
        where: { id: task.id, status: "active" },
        data: { status, reason, finishedAt: now, waitingCalls: [] },
      });
      if (changed.count > 0) await expireQuestions(this.deps.prisma, task, now);
      return changed.count > 0;
    });
    if (!ended) return;
    await announce(this.deps.prisma, task, { status, reason, runId, now });
  }

  /** A task waiting for the model to come back goes on by itself */
  async resumeWhenAiReturns(): Promise<void> {
    const { prisma } = this.deps;
    const waiting = await runAsSystem(() =>
      prisma.backgroundTask.findMany({
        where: { status: "paused", reason: "ai_unavailable" },
        include: { user: { select: { timezone: true } } },
      }),
    );
    for (const task of waiting) {
      const now = this.now();
      await runAsSystem(async () => {
        if (await aiUnavailableReason(prisma, task.userId, task.user.timezone, now)) return;
        await prisma.backgroundTask.updateMany({
          where: { id: task.id, status: "paused", reason: "ai_unavailable" },
          data: resumedData(task, now),
        });
      });
    }
  }

  private update(
    taskId: string,
    data: Parameters<Database["backgroundTask"]["updateMany"]>[0]["data"],
  ): Promise<void> {
    return runAsSystem(async () => {
      await this.deps.prisma.backgroundTask.updateMany({ where: { id: taskId }, data });
    });
  }
}
