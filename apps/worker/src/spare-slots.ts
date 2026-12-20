/** The most extra slots the waiting runs of one process hold open, so a long outage does not pile runs up */
const MAX_SPARE = 8;

export interface QueueConsumer {
  /** stops taking jobs and resolves once the job it holds is done */
  close(): Promise<void>;
}

/** each waiting run opens one more consumer of the queue, so it blocks no other run */
export class SpareSlots {
  private readonly open = new Map<QueueConsumer, Promise<void> | null>();
  private shut = false;

  constructor(
    private readonly consumer: () => QueueConsumer,
    private readonly log: (message: string) => void,
  ) {}

  /** The returned function gives the slot back */
  lend(): () => void {
    if (this.shut || this.open.size >= MAX_SPARE) return () => undefined;
    const spare = this.consumer();
    this.open.set(spare, null);
    return () => void this.retire(spare);
  }

  async close(): Promise<void> {
    this.shut = true;
    await Promise.all([...this.open.keys()].map((spare) => this.retire(spare)));
  }

  private retire(spare: QueueConsumer): Promise<void> {
    const started = this.open.get(spare);
    if (started === undefined) return Promise.resolve();
    if (started !== null) return started;
    const closing = spare
      .close()
      .catch((error: unknown) => this.log(`a spare run slot did not close: ${String(error)}`))
      .finally(() => this.open.delete(spare));
    const done = closing.then(() => undefined);
    this.open.set(spare, done);
    return done;
  }
}
