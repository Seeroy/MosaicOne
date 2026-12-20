import { runsDue } from "@mosaic/agent/run-queue";
import type { Database } from "@mosaic/core";
import { Queue } from "bullmq";

export interface RunDispatcherOptions {
  prisma: Database;
  redisUrl: string;
  queue: string;
  intervalMs: number;
  log(message: string): void;
}

/** Puts a run that waited for its turn back into the queue once the run before it has ended */
export class RunDispatcher {
  private readonly queue: Queue;
  private timer: ReturnType<typeof setInterval> | undefined;
  private passing: Promise<void> | null = null;
  private again = false;

  constructor(private readonly options: RunDispatcherOptions) {
    this.queue = new Queue(options.queue, { connection: { url: options.redisUrl } });
  }

  start(): void {
    this.timer = setInterval(() => void this.dispatch(), this.options.intervalMs);
    void this.dispatch();
  }

  /** a call during a pass asks for one more, so a run that ended meanwhile is not left to the timer */
  dispatch(): Promise<void> {
    if (this.passing) {
      this.again = true;
      return this.passing;
    }
    this.passing = this.pass()
      .catch((error: unknown) => this.options.log(`waiting runs were not queued: ${String(error)}`))
      .finally(() => {
        this.passing = null;
        if (!this.again || !this.timer) return;
        this.again = false;
        void this.dispatch();
      });
    return this.passing;
  }

  async stop(): Promise<void> {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.passing;
    await this.queue.close();
  }

  private async pass(): Promise<void> {
    for (const runId of await runsDue(this.options.prisma)) {
      // a job that failed keeps its id, which would swallow the new one
      const kept = await this.queue.getJob(runId);
      if (kept && (await kept.isFailed())) await kept.remove();
      await this.queue.add(
        "run",
        { runId },
        { jobId: runId, removeOnComplete: true, removeOnFail: 100 },
      );
    }
  }
}
