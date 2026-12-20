import { type Database, runAsSystem } from "@mosaic/core";
import { interruptedError } from "../interrupted.ts";
import type { EventSink } from "../ports.ts";

/** how often the worker that holds a run says so */
export const RUN_HEARTBEAT_MS = 10_000;
// a run is given up only after many missed beats, so a busy or briefly cut off worker keeps it
const STALE_BEATS = 9;
// a pass later than this after the one before it follows a sleep or a lost database
const GAP_BEATS = 3;

/** Marks the run as held and renews the mark until the returned function is called */
export async function holdRun(
  prisma: Database,
  runId: string,
  everyMs: number,
  log?: (message: string) => void,
): Promise<() => void> {
  // the clock of the database, so workers whose clocks differ judge each other fairly
  const beat = (): Promise<unknown> =>
    runAsSystem(
      () => prisma.$executeRaw`UPDATE agent_run SET heartbeat_at = now() WHERE id = ${runId}::uuid`,
    );
  await beat();
  const timer = setInterval(() => {
    beat().catch((error: unknown) => log?.(`heartbeat of run ${runId}: ${String(error)}`));
  }, everyMs);
  return () => clearInterval(timer);
}

export interface RunSweeperDeps {
  prisma: Database;
  sink: EventSink;
  heartbeatMs: number;
  log?: ((message: string) => void) | undefined;
}

/** runs of a dead worker become interrupted and are not rerun, safe for every worker to sweep */
export class RunSweeper {
  private timer: ReturnType<typeof setInterval> | undefined;
  private lastPass: number | null = null;
  private running: Promise<number> | null = null;

  constructor(private readonly deps: RunSweeperDeps) {}

  start(): void {
    this.timer = setInterval(() => void this.sweep(), this.deps.heartbeatMs);
    void this.sweep();
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  /** One pass; how many runs it closed */
  sweep(): Promise<number> {
    this.running ??= this.pass()
      .catch((error: unknown) => {
        this.lastPass = null;
        this.deps.log?.(`run sweep failed: ${String(error)}`);
        return 0;
      })
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }

  private async pass(): Promise<number> {
    const { prisma, sink, heartbeatMs } = this.deps;
    const now = Date.now();
    // the first pass after a start or a gap only looks: living runs get to beat before they are judged
    const judging = this.lastPass !== null && now - this.lastPass <= heartbeatMs * GAP_BEATS;
    if (!judging) {
      await runAsSystem(() => prisma.$queryRaw`SELECT 1`);
      this.lastPass = Date.now();
      return 0;
    }
    const staleMs = heartbeatMs * STALE_BEATS;
    // a queued run with an old beat was taken by a worker that died before it started the answer
    const closed = await runAsSystem(
      () =>
        prisma.$queryRaw<Array<{ id: string }>>`
          UPDATE agent_run
          SET status = 'interrupted', error_code = ${interruptedError.code}, finished_at = now()
          WHERE status IN ('queued', 'running')
            AND heartbeat_at < now() - make_interval(secs => ${staleMs / 1000}::float8)
          RETURNING id`,
    );
    this.lastPass = Date.now();
    for (const { id } of closed) {
      this.deps.log?.(`run ${id} was left by a worker that is gone`);
      await sink.publish(id, {
        type: "run.finished",
        status: "interrupted",
        messageText: "",
        error: interruptedError,
      });
    }
    return closed.length;
  }
}
