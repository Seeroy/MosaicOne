import { MESSAGE_LIMIT, splitMessage } from "./markdown.ts";

/** Telegram answered 429: the wait it asks for, so the stream backs off instead of hammering the same edit */
export class RateLimited extends Error {
  constructor(readonly retryAfterMs: number) {
    super(`rate limited, retry after ${retryAfterMs} ms`);
  }
}

/** One message in a chat as the stream sees it; the markdown goes in, the transport decides how it is shown */
export interface LiveTransport {
  send(markdown: string, options: { stopButton: boolean }): Promise<number>;
  edit(messageId: number, markdown: string, options: { stopButton: boolean }): Promise<void>;
}

export interface LiveReplyOptions {
  /** the least time between two edits of one message; Telegram allows about one a second per chat */
  intervalMs?: number;
  /** the longest last message the transport takes; while streaming a message is always a short one */
  finalLimit?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  /** an edit that failed for a reason other than the rate limit; the stream goes on, the final edit decides */
  onError?: (error: unknown) => void;
}

const DEFAULT_INTERVAL_MS = 1200;
const FINAL_ATTEMPTS = 6;
const CUT = "...";

/** edits are throttled and wait out rate limits, long text is split only at the end */
export class LiveReply {
  private readonly intervalMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private latest = "";
  private shown = "";
  private lastEditAt = 0;
  private blockedUntil = 0;
  private pump: Promise<void> | null = null;
  private closed = false;

  private constructor(
    private readonly transport: LiveTransport,
    private readonly messageId: number,
    private readonly options: LiveReplyOptions,
  ) {
    this.intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS;
    this.sleep =
      options.sleep ?? ((ms): Promise<void> => new Promise((done) => setTimeout(done, ms)));
    this.now = options.now ?? ((): number => Date.now());
  }

  /** Sends the placeholder the stream will edit, with its stop button */
  static async start(
    transport: LiveTransport,
    placeholder: string,
    options: LiveReplyOptions = {},
  ): Promise<LiveReply> {
    const id = await transport.send(placeholder, { stopButton: true });
    const reply = new LiveReply(transport, id, options);
    reply.shown = placeholder;
    reply.latest = placeholder;
    return reply;
  }

  get id(): number {
    return this.messageId;
  }

  /** The whole answer so far, not a delta */
  update(markdown: string): void {
    if (this.closed || markdown === this.latest) return;
    this.latest = markdown;
    this.pump ??= this.run().finally(() => {
      this.pump = null;
    });
  }

  /** Resolves when no edit is running or waiting */
  async idle(): Promise<void> {
    await this.pump;
  }

  private view(markdown: string): string {
    return markdown.length > MESSAGE_LIMIT
      ? `${markdown.slice(0, MESSAGE_LIMIT - CUT.length)}${CUT}`
      : markdown;
  }

  private async run(): Promise<void> {
    while (!this.closed && this.latest !== this.shown) {
      const wait = Math.max(this.lastEditAt + this.intervalMs, this.blockedUntil) - this.now();
      if (wait > 0) await this.sleep(wait);
      if (this.closed) return;
      const text = this.latest;
      this.lastEditAt = this.now();
      try {
        await this.transport.edit(this.messageId, this.view(text), { stopButton: true });
        this.shown = text;
      } catch (error: unknown) {
        if (error instanceof RateLimited) this.blockedUntil = this.now() + error.retryAfterMs;
        else {
          this.options.onError?.(error);
          // not retried: the next chunk brings newer text, and finish() makes the last edit anyway
          this.shown = text;
        }
      }
    }
  }

  /** waits for the running edit, then drops the stop button and sends the overflow */
  async finish(markdown: string): Promise<void> {
    this.closed = true;
    await this.pump;
    const [first = "", ...rest] = splitMessage(markdown, this.options.finalLimit);
    await this.withBackoff(() => this.transport.edit(this.messageId, first, { stopButton: false }));
    for (const part of rest) {
      await this.withBackoff(() => this.transport.send(part, { stopButton: false }));
    }
  }

  private async withBackoff<T>(call: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await call();
      } catch (error: unknown) {
        if (!(error instanceof RateLimited) || attempt >= FINAL_ATTEMPTS) throw error;
        await this.sleep(error.retryAfterMs);
      }
    }
  }
}
