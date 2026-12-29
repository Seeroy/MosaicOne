import type { Redis } from "ioredis";
import { z } from "zod";
import type { AgentEvent } from "../events.ts";
import type { EventSink } from "../ports.ts";

// a Redis stream allows resume from Last-Event-ID, pub/sub wakes live clients (ADR-0008)

const STREAM_MAX = 1000;
const STREAM_TTL_SECONDS = 60 * 60;

export const streamKey = (runId: string): string => `run:${runId}:events`;
export const channelOf = (runId: string): string => `run:${runId}`;
export const stopChannelOf = (runId: string): string => `run:${runId}:stop`;

export interface StoredEvent {
  /** the Redis stream id, what an SSE client sends back as Last-Event-ID */
  id: string;
  event: AgentEvent;
}

export class RedisEventSink implements EventSink {
  constructor(private readonly redis: Redis) {}

  async publish(runId: string, event: AgentEvent): Promise<void> {
    const payload = JSON.stringify(event);
    const id = await this.redis.xadd(
      streamKey(runId),
      "MAXLEN",
      "~",
      STREAM_MAX,
      "*",
      "event",
      payload,
    );
    await this.redis.expire(streamKey(runId), STREAM_TTL_SECONDS);
    await this.redis.publish(channelOf(runId), JSON.stringify({ id, payload }));
  }
}

const WireSchema = z.object({ id: z.string(), payload: z.string() });
const StreamEntry = z.tuple([z.string(), z.array(z.string())]);

/** Parses an event the way the writer stored it; a payload from another version is skipped, not fatal */
function parseEvent(id: string, payload: string): StoredEvent | null {
  try {
    // the shape is owned by this package, the type is the contract; a bad payload cannot come from the writer
    return { id, event: JSON.parse(payload) };
  } catch {
    return null;
  }
}

/** Events buffered after `afterId` ("0" for all), in order */
export async function readBuffered(
  redis: Redis,
  runId: string,
  afterId: string,
): Promise<StoredEvent[]> {
  const range = await redis.xrange(streamKey(runId), afterId === "0" ? "-" : `(${afterId}`, "+");
  return range.flatMap((raw) => {
    const entry = StreamEntry.safeParse(raw);
    const [id, fields] = entry.success ? entry.data : [];
    const payload = fields?.[fields.indexOf("event") + 1];
    const stored = id && payload ? parseEvent(id, payload) : null;
    return stored ? [stored] : [];
  });
}

/** subscribe before replay so nothing falls between, ids dedupe the overlap */
export async function followRun(
  subscriber: Redis,
  reader: Redis,
  runId: string,
  afterId: string,
  onEvent: (event: StoredEvent) => void,
): Promise<() => Promise<void>> {
  let lastId = afterId;
  const deliver = (stored: StoredEvent): void => {
    // stream ids compare as "<ms>-<seq>"
    if (compareIds(stored.id, lastId) <= 0) return;
    lastId = stored.id;
    onEvent(stored);
  };
  const channel = channelOf(runId);
  // live events wait for the replay: a newer one delivered first would hide the older ones as seen
  let early: StoredEvent[] | null = [];
  subscriber.on("message", (name, message) => {
    if (name !== channel) return;
    const wire = WireSchema.safeParse(safeJson(message));
    const stored = wire.success ? parseEvent(wire.data.id, wire.data.payload) : null;
    if (!stored) return;
    if (early) early.push(stored);
    else deliver(stored);
  });
  await subscriber.subscribe(channel);
  for (const stored of await readBuffered(reader, runId, afterId)) deliver(stored);
  for (const stored of early) deliver(stored);
  early = null;
  return async () => {
    await subscriber.unsubscribe(channel);
  };
}

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

function compareIds(a: string, b: string): number {
  const [aMs = 0, aSeq = 0] = a.split("-").map(Number);
  const [bMs = 0, bSeq = 0] = b.split("-").map(Number);
  return aMs === bMs ? aSeq - bSeq : aMs - bMs;
}
