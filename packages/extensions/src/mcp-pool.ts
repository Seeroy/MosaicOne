import type { McpConnection } from "./mcp-client.ts";

const IDLE_MS = 5 * 60 * 1000;
const SWEEP_MS = 30 * 1000;

interface Entry {
  /** changes with the settings of the server, so an old connection is not reused after them */
  signature: string;
  connection: Promise<McpConnection>;
  busy: number;
  usedAt: number;
  /** the other side is gone: the next call starts over */
  lost: boolean;
}

async function markLost(entry: Entry): Promise<void> {
  try {
    await (
      await entry.connection
    ).lost;
    entry.lost = true;
  } catch {
    // a connection that never opened is dropped by the call that awaited it
  }
}

/** Connections of a process: opened by the first call, closed after a while without one */
export class McpPool {
  private readonly entries = new Map<string, Entry>();
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly idleMs: number = IDLE_MS) {}

  async use<Result>(
    id: string,
    signature: string,
    open: () => Promise<McpConnection>,
    work: (connection: McpConnection) => Promise<Result>,
  ): Promise<Result> {
    let entry = this.entries.get(id);
    if (entry && (entry.signature !== signature || entry.lost)) {
      this.drop(id);
      entry = undefined;
    }
    if (!entry) {
      const fresh = { signature, connection: open(), busy: 0, usedAt: Date.now(), lost: false };
      void markLost(fresh);
      entry = fresh;
      this.entries.set(id, entry);
      this.startSweeping();
    }
    entry.busy += 1;
    try {
      return await work(await entry.connection);
    } catch (error: unknown) {
      // a broken connection is not kept: the next call starts over
      if (this.entries.get(id) === entry) this.drop(id);
      throw error;
    } finally {
      entry.busy -= 1;
      entry.usedAt = Date.now();
    }
  }

  drop(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    this.entries.delete(id);
    entry.connection.then((connection) => connection.close()).catch(() => undefined);
  }

  sweep(now: number = Date.now()): void {
    for (const [id, entry] of this.entries) {
      if (entry.busy === 0 && now - entry.usedAt >= this.idleMs) this.drop(id);
    }
  }

  get size(): number {
    return this.entries.size;
  }

  private startSweeping(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.sweep(), SWEEP_MS);
    this.timer.unref();
  }

  async close(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    const open = [...this.entries.values()];
    this.entries.clear();
    await Promise.allSettled(open.map(async (entry) => (await entry.connection).close()));
  }
}
