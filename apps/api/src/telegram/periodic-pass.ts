/** A pass on a timer; a pass that is still going is joined, not doubled */
export class PeriodicPass {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running: Promise<void> | null = null;

  constructor(
    private readonly pass: (now: Date) => Promise<void>,
    private readonly onError: (error: unknown) => void,
  ) {}

  every(ms: number): void {
    this.timer = setInterval(() => void this.run(), ms);
  }

  run(now: Date = new Date()): Promise<void> {
    this.running ??= this.pass(now)
      .catch(this.onError)
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }
}
