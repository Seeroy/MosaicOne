import { AppError } from "@mosaic/core";
import { Injectable } from "@nestjs/common";
import { StreamErrors } from "./stream.errors.ts";

/** open live streams one account may hold in this process, each one costs a socket and memory */
const MAX_STREAMS_PER_ACCOUNT = 8;

/** Counts the open streams of each account; a stream gives its slot back once, however it ends */
@Injectable()
export class StreamSlots {
  private readonly open = new Map<string, number>();

  /** throws a 429 at the ceiling; call the returned function when the stream ends */
  acquire(userId: string): () => void {
    const count = this.open.get(userId) ?? 0;
    if (count >= MAX_STREAMS_PER_ACCOUNT) throw new AppError(StreamErrors.STREAM_LIMIT_REACHED);
    this.open.set(userId, count + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const left = (this.open.get(userId) ?? 1) - 1;
      if (left <= 0) this.open.delete(userId);
      else this.open.set(userId, left);
    };
  }

  openOf(userId: string): number {
    return this.open.get(userId) ?? 0;
  }
}
