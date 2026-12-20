import { SHUTDOWN_REASON } from "@mosaic/agent";
import { type Database, runAsSystem, slotsOfOne } from "@mosaic/core";
import type { BackgroundRunner, StepAbort } from "./runner.ts";

export interface BackgroundPollerOptions {
  prisma: Database;
  runner: BackgroundRunner;
  /** how often due tasks are looked for and held leases are renewed */
  intervalMs: number;
  /** tasks with a run going at once in this process */
  concurrency: number;
  now?: (() => Date) | undefined;
  log?: ((message: string) => void) | undefined;
}

/** A lease not renewed for this long belongs to a worker that is gone */
export const LEASE_STALE_MS = 60_000;

/** `background_task` is the queue, leased with `FOR UPDATE SKIP LOCKED` so one task never runs twice */
export class BackgroundPoller {
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly active = new Map<string, AbortController>();
  private polling = false;
  private stopped = false;

  constructor(private readonly options: BackgroundPollerOptions) {}

  private now(): Date {
    return (this.options.now ?? ((): Date => new Date()))();
  }

  start(): void {
    this.timer = setInterval(() => void this.poll(), this.options.intervalMs);
    void this.poll();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    for (const controller of this.active.values()) controller.abort(SHUTDOWN_REASON);
    while (this.active.size > 0) await new Promise((resolve) => setTimeout(resolve, 25));
  }

  /** One pass; how many runs it started */
  async poll(): Promise<number> {
    if (this.polling || this.stopped) return 0;
    this.polling = true;
    try {
      await this.watch();
      await this.options.runner.resumeWhenAiReturns();
      const room = this.options.concurrency - this.active.size;
      if (room <= 0) return 0;
      const now = this.now();
      const stale = new Date(now.getTime() - LEASE_STALE_MS);
      const share = await slotsOfOne(this.options.prisma, this.options.concurrency);
      // `turn` counts what the account already runs, so accounts alternate and none takes every slot
      const claimed = await runAsSystem(
        () =>
          this.options.prisma.$queryRaw<Array<{ id: string }>>`
            WITH busy AS (
              SELECT user_id, count(*) AS runs FROM background_task
              WHERE status = 'active' AND leased_at >= ${stale} GROUP BY user_id),
            queue AS (
              SELECT t.id, t.next_run_at, coalesce(b.runs, 0)
                  + row_number() OVER (PARTITION BY t.user_id ORDER BY t.next_run_at) AS turn
              FROM background_task t LEFT JOIN busy b ON b.user_id = t.user_id
              WHERE t.status = 'active' AND t.next_run_at <= ${now}
                AND t.user_id NOT IN (SELECT id FROM "user" WHERE blocked_at IS NOT NULL)
                AND (t.leased_at IS NULL OR t.leased_at < ${stale}))
            UPDATE background_task SET leased_at = ${now}
            WHERE id IN (
              SELECT t.id FROM background_task t JOIN queue q ON q.id = t.id
              WHERE (t.leased_at IS NULL OR t.leased_at < ${stale}) AND q.turn <= ${share}
              ORDER BY q.turn, q.next_run_at LIMIT ${room} FOR UPDATE OF t SKIP LOCKED)
            RETURNING id`,
      );
      for (const { id } of claimed) this.launch(id);
      return claimed.length;
    } catch (error: unknown) {
      this.options.log?.(
        `background poll failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return 0;
    } finally {
      this.polling = false;
    }
  }

  /** Renews the leases of the runs going here and cuts those the owner paused or stopped */
  private async watch(): Promise<void> {
    if (this.active.size === 0) return;
    const ids = [...this.active.keys()];
    const rows = await runAsSystem(async () => {
      await this.options.prisma.backgroundTask.updateMany({
        // a step that ended meanwhile has given its lease up, renewing it would hold the task for nobody
        where: { id: { in: ids }, leasedAt: { not: null } },
        data: { leasedAt: this.now() },
      });
      return this.options.prisma.backgroundTask.findMany({
        where: { id: { in: ids }, status: "active", user: { blockedAt: null } },
        select: { id: true },
      });
    });
    const going = new Set(rows.map((row) => row.id));
    for (const [id, controller] of this.active)
      if (!going.has(id)) controller.abort("owner" satisfies StepAbort);
  }

  private launch(taskId: string): void {
    // a claim of a task that already runs here would mean the lease was lost; the run going is the one that counts
    if (this.active.has(taskId)) return;
    const controller = new AbortController();
    this.active.set(taskId, controller);
    void this.options.runner
      .step(taskId, controller.signal)
      .catch((error: unknown) =>
        this.options.log?.(`background task ${taskId} failed: ${String(error)}`),
      )
      .finally(() => this.active.delete(taskId));
  }
}
