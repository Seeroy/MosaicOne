import { describe, expect, test } from "bun:test";
import { LiveReply, type LiveReplyOptions, RateLimited } from "./stream.ts";

interface Shown {
  text: string;
  stopButton: boolean;
}

/** A chat that records what was shown and runs on a clock that only moves when the stream sleeps */
class LiveLines {
  readonly edits: Shown[] = [];
  readonly sent: Shown[] = [];
  readonly sleeps: number[] = [];
  private clock = 0;
  private failures: Array<{ left: number; error: Error }> = [];

  failEdits(times: number, error: Error): void {
    this.failures.push({ left: times, error });
  }

  start(options: LiveReplyOptions): Promise<LiveReply> {
    return LiveReply.start(
      {
        send: async (text, { stopButton }) => {
          this.sent.push({ text, stopButton });
          return 1;
        },
        edit: async (_id, text, { stopButton }) => {
          const failure = this.failures.find((item) => item.left > 0);
          if (failure) {
            failure.left -= 1;
            throw failure.error;
          }
          this.edits.push({ text, stopButton });
        },
      },
      "...",
      {
        ...options,
        now: () => this.clock,
        sleep: async (ms) => {
          this.sleeps.push(ms);
          this.clock += ms;
        },
      },
    );
  }

  settle(reply: LiveReply): Promise<void> {
    return reply.idle();
  }
}

describe("LiveReply", () => {
  test("edits at most once per interval and the last text wins", async () => {
    const lines = new LiveLines();
    const reply = await lines.start({ intervalMs: 1000 });
    reply.update("a");
    reply.update("ab");
    reply.update("abc");
    await reply.finish("abc!");
    // the stream edit carries the newest text seen when it ran, the final edit the whole answer
    expect(lines.edits.at(-1)).toEqual({ text: "abc!", stopButton: false });
    expect(lines.edits.filter((edit) => edit.stopButton).length).toBeLessThanOrEqual(2);
  });

  test("a 429 on a stream edit waits for the time Telegram asked", async () => {
    const lines = new LiveLines();
    lines.failEdits(1, new RateLimited(5000));
    const reply = await lines.start({ intervalMs: 100 });
    reply.update("first");
    await lines.settle(reply);
    expect(lines.sleeps).toContain(5000);
    expect(lines.edits.some((edit) => edit.text === "first" && edit.stopButton)).toBe(true);
  });

  test("the final edit is retried through a rate limit", async () => {
    const lines = new LiveLines();
    const reply = await lines.start({ intervalMs: 100 });
    lines.failEdits(2, new RateLimited(1500));
    await reply.finish("done");
    expect(lines.sleeps.filter((ms) => ms === 1500)).toHaveLength(2);
    expect(lines.edits.at(-1)).toEqual({ text: "done", stopButton: false });
  });

  test("a long answer is shown cut while streaming and split at the end", async () => {
    const lines = new LiveLines();
    const reply = await lines.start({ intervalMs: 10 });
    const long = `${"line of text\n".repeat(500)}end`;
    reply.update(long);
    await lines.settle(reply);
    expect(lines.edits[0]?.text.length).toBeLessThanOrEqual(4000);
    await reply.finish(long);
    expect(lines.sent.length).toBeGreaterThanOrEqual(1);
    expect(lines.sent.at(-1)?.text.endsWith("end")).toBe(true);
    for (const part of lines.sent) expect(part.text.length).toBeLessThanOrEqual(4000);
  });

  test("another failure does not stop the stream", async () => {
    const lines = new LiveLines();
    const errors: unknown[] = [];
    lines.failEdits(1, new Error("boom"));
    const reply = await lines.start({ intervalMs: 10, onError: (error) => errors.push(error) });
    reply.update("one");
    await lines.settle(reply);
    reply.update("two");
    await lines.settle(reply);
    expect(errors).toHaveLength(1);
    expect(lines.edits.at(-1)?.text).toBe("two");
  });
});
