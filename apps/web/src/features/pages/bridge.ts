import { z } from "zod";

// the only channel to an untrusted sandboxed page, it may only name listed operations (ADR-0055)

export const BRIDGE_LIMITS = {
  /** characters of one message of a page */
  messageChars: 20_000,
  /** characters of one saved value, as JSON; the api counts bytes and has the last word */
  valueChars: 16_384,
  /** how deep a message may nest */
  depth: 32,
  windowMs: 10_000,
  requests: 60,
  writes: 20,
  inFlight: 8,
  /** the data is not asked again sooner */
  dataFreshMs: 15_000,
} as const;

const Id = z.number().int().nonnegative().max(2_147_483_647);
const Key = z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/);

const MessageSchema = z.discriminatedUnion("op", [
  z.strictObject({ id: Id, op: z.literal("data"), name: z.string().max(21) }),
  z.strictObject({ id: Id, op: z.literal("storage.get"), key: Key }),
  z.strictObject({ id: Id, op: z.literal("storage.set"), key: Key, value: z.json() }),
  z.strictObject({ id: Id, op: z.literal("storage.remove"), key: Key }),
  z.strictObject({ id: Id, op: z.literal("storage.keys") }),
]);

type PageMessage = z.output<typeof MessageSchema>;

export type BridgeFailure =
  | "invalid"
  | "not_allowed"
  | "rate_limited"
  | "too_large"
  | "storage_full"
  | "access_changed"
  | "unavailable";

/** What a backend throws; only this word ever reaches the page */
export class BridgeError extends Error {
  constructor(readonly failure: BridgeFailure) {
    super(failure);
    this.name = "BridgeError";
  }
}

export interface PageBackend {
  /** null without data access, takes nothing so the page cannot choose what is read */
  data: (() => Promise<Record<string, unknown>>) | null;
  load(): Promise<Record<string, unknown>>;
  save(key: string, value: unknown): Promise<void>;
  forget(key: string): Promise<void>;
}

export interface BridgeOptions {
  backend: PageBackend;
  /** the names of data the owner allowed this frame */
  allowed: ReadonlySet<string>;
  now?: () => number;
}

const failureOf = (error: unknown): BridgeFailure =>
  error instanceof BridgeError ? error.failure : "unavailable";

const idOf = (value: unknown): number | null => {
  const parsed = z.object({ id: Id }).safeParse(value);
  return parsed.success ? parsed.data.id : null;
};

// zod recurses over the value, a short message can nest deeper than the stack
function nestsWithin(value: unknown, left: number): boolean {
  if (typeof value !== "object" || value === null) return true;
  return left > 0 && Object.values(value).every((inner) => nestsWithin(inner, left - 1));
}

function parseJson(text: string): unknown {
  try {
    const value: unknown = JSON.parse(text);
    return value;
  } catch {
    return null;
  }
}

const reply = (id: number, body: { ok: true; result: unknown } | { ok: false; error: string }) =>
  JSON.stringify({ id, ...body });

/** Answers one raw message of a page with the text to send back; null when there is nobody to answer */
export function createPageBridge(options: BridgeOptions): (raw: unknown) => Promise<string | null> {
  const { backend, allowed } = options;
  const now = options.now ?? Date.now;
  let seen: number[] = [];
  let written: number[] = [];
  let running = 0;
  let kept: Promise<Map<string, unknown>> | null = null;
  let data: { at: number; answer: Promise<Record<string, unknown>> } | null = null;
  let writing: Promise<unknown> = Promise.resolve();

  const recent = (times: number[]): number[] =>
    times.filter((at) => now() - at < BRIDGE_LIMITS.windowMs);

  const stored = (): Promise<Map<string, unknown>> => {
    kept ??= backend.load().then(
      (entries) => new Map(Object.entries(entries)),
      (error: unknown) => {
        kept = null;
        throw error;
      },
    );
    return kept;
  };

  const readData = (): Promise<Record<string, unknown>> => {
    const read = backend.data;
    if (!read) return Promise.reject(new BridgeError("not_allowed"));
    if (data && now() - data.at < BRIDGE_LIMITS.dataFreshMs) return data.answer;
    const answer = read();
    const fresh = { at: now(), answer };
    data = fresh;
    answer.catch(() => {
      if (data === fresh) data = null;
    });
    return answer;
  };

  // writes keep the page order
  const inOrder = (write: () => Promise<void>): Promise<void> => {
    written = recent(written);
    if (written.length >= BRIDGE_LIMITS.writes)
      return Promise.reject(new BridgeError("rate_limited"));
    written.push(now());
    const next = writing.then(write);
    writing = next.catch(() => undefined);
    return next;
  };

  const answer = async (message: PageMessage): Promise<unknown> => {
    switch (message.op) {
      case "data": {
        if (!allowed.has(message.name)) throw new BridgeError("not_allowed");
        const all = await readData();
        return Object.hasOwn(all, message.name) ? all[message.name] : null;
      }
      case "storage.get":
        return (await stored()).get(message.key) ?? null;
      case "storage.keys":
        return [...(await stored()).keys()];
      case "storage.set": {
        if (JSON.stringify(message.value).length > BRIDGE_LIMITS.valueChars)
          throw new BridgeError("too_large");
        await inOrder(async () => {
          await backend.save(message.key, message.value);
          (await stored()).set(message.key, message.value);
        });
        return null;
      }
      case "storage.remove":
        await inOrder(async () => {
          await backend.forget(message.key);
          (await stored()).delete(message.key);
        });
        return null;
      default:
        return message satisfies never;
    }
  };

  return async (raw) => {
    seen = recent(seen);
    const flooded = seen.length >= BRIDGE_LIMITS.requests || running >= BRIDGE_LIMITS.inFlight;
    // rejected messages count toward the limit too, so a flood cannot grow the list
    if (!flooded) seen.push(now());
    // only strings are read, a cloned object could be any size
    if (typeof raw !== "string" || raw.length > BRIDGE_LIMITS.messageChars) return null;
    const value = parseJson(raw);
    const id = idOf(value);
    if (id === null) return null;
    if (flooded) return reply(id, { ok: false, error: "rate_limited" });
    if (!nestsWithin(value, BRIDGE_LIMITS.depth)) return reply(id, { ok: false, error: "invalid" });
    const message = MessageSchema.safeParse(value);
    if (!message.success) return reply(id, { ok: false, error: "invalid" });
    running += 1;
    try {
      return reply(id, { ok: true, result: await answer(message.data) });
    } catch (error: unknown) {
      return reply(id, { ok: false, error: failureOf(error) });
    } finally {
      running -= 1;
    }
  };
}

const ConnectSchema = z.strictObject({ mosaic: z.literal("connect"), nonce: z.string() });

/** Whether this is the first message of the frame that just got its document */
export function isConnect(
  event: { source: unknown; origin: string; data: unknown },
  frame: unknown,
  nonce: string,
): boolean {
  // an opaque origin reports "null", a page with an origin is not ours
  if (frame === null || event.source !== frame || event.origin !== "null") return false;
  const parsed = ConnectSchema.safeParse(event.data);
  return parsed.success && parsed.data.nonce === nonce;
}
