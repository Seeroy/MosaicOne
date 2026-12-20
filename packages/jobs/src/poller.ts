import { SHUTDOWN_REASON } from "@mosaic/agent";
import { type Database, runAsSystem, slotsOfOne } from "@mosaic/core";
import { JobErrors } from "./errors.ts";
import { resumeDue } from "./service.ts";
import type { JobRunner } from "./runner.ts";

export interface JobPollerOptions {
  prisma: Database;
  runner: JobRunner;
  /** how often queued runs are looked for */
  intervalMs: number;
  /** runs going at once in this process */
  concurrency: number;
  log?: ((message: string) => void) | undefined;
}

/** A run still "running" after this long belongs to a worker that is gone */
const STUCK_AFTER_MS = 30 * 60 * 1000;

/** `job_run` is the queue, claimed with `FOR UPDATE SKIP LOCKED`, so queued runs survive a restart */
export class JobPoller {
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly active = new Map<string, AbortController>();
  private polling = false;
  private stopped = false;

  constructor(private readonly options: JobPollerOptions) {}

  start(): void {
    this.timer = setInterval(() => void this.poll(), this.options.intervalMs);
    void this.poll();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    for (const controller of this.active.values()) controller.abort(SHUTDOWN_REASON);
    // an aborted run still writes its outcome, so the shutdown waits for it
    while (this.active.size > 0) await new Promise((resolve) => setTimeout(resolve, 25));
  }

  /** One pass: ends the pauses that are due, frees stuck runs, then starts as many queued ones as there is room for */
  async poll(): Promise<number> {
    if (this.polling || this.stopped) return 0;
    this.polling = true;
    try {
      await resumeDue(this.options.prisma);
      await this.releaseStuck();
      const room = this.options.concurrency - this.active.size;
      if (room <= 0) return 0;
      const share = await slotsOfOne(this.options.prisma, this.options.concurrency);
      // `turn` counts what the account already runs, so accounts alternate and none takes every slot
      const claimed = await runAsSystem(
        () =>
          this.options.prisma.$queryRaw<Array<{ id: string }>>`
            WITH busy AS (
              SELECT user_id, count(*) AS runs FROM job_run WHERE status = 'running' GROUP BY user_id),
            queue AS (
              SELECT r.id, r.created_at, coalesce(b.runs, 0)
                  + row_number() OVER (PARTITION BY r.user_id ORDER BY r.created_at) AS turn
              FROM job_run r LEFT JOIN busy b ON b.user_id = r.user_id
              WHERE r.status = 'queued'
                AND r.user_id NOT IN (SELECT id FROM "user" WHERE blocked_at IS NOT NULL))
            UPDATE job_run SET status = 'running', started_at = now()
            WHERE id IN (
              SELECT j.id FROM job_run j JOIN queue q ON q.id = j.id
              WHERE j.status = 'queued' AND q.turn <= ${share}
              ORDER BY q.turn, q.created_at LIMIT ${room} FOR UPDATE OF j SKIP LOCKED)
            RETURNING id`,
      );
      for (const { id } of claimed) this.launch(id);
      return claimed.length;
    } catch (error: unknown) {
      this.options.log?.(
        `job poll failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    } finally {
      this.polling = false;
    }
  }

  private launch(jobRunId: string): void {
    const controller = new AbortController();
    this.active.set(jobRunId, controller);
    void this.options.runner
      .run(jobRunId, controller.signal)
      .catch((error: unknown) => this.options.log?.(`job run ${jobRunId} failed: ${String(error)}`))
      .finally(() => this.active.delete(jobRunId));
  }

  private async releaseStuck(): Promise<void> {
    const cutoff = new Date(Date.now() - STUCK_AFTER_MS);
    await runAsSystem(() =>
      this.options.prisma.jobRun.updateMany({
        where: {
          status: "running",
          startedAt: { lt: cutoff },
          id: { notIn: [...this.active.keys()] },
        },
        data: { status: "failed", errorCode: JobErrors.JOB_INTERRUPTED, finishedAt: new Date() },
      }),
    );
  }
}
