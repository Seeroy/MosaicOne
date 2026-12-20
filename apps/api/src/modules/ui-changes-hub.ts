import { InjectRedis } from "@mosaic/core";
import { UI_CHANGES_CHANNEL, UiChangeSchema } from "@mosaic/module-runtime";
import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import type { Redis } from "ioredis";

type Listener = (slug: string) => void;

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** One Redis subscriber per process; streams of the same account share it and are told in memory */
@Injectable()
export class UiChangesHub implements OnModuleDestroy {
  private readonly listeners = new Map<string, Set<Listener>>();
  private connection: Redis | undefined;
  private ready: Promise<void> | undefined;

  constructor(@InjectRedis() private readonly redis: Redis) {}

  /** resolves once nothing published from here on can be lost; the returned function unsubscribes */
  async subscribe(userId: string, listener: Listener): Promise<() => void> {
    const set = this.listeners.get(userId) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(userId, set);
    const off = (): void => {
      set.delete(listener);
      if (set.size === 0 && this.listeners.get(userId) === set) this.listeners.delete(userId);
    };
    try {
      await this.connect();
    } catch (error: unknown) {
      off();
      throw error;
    }
    return off;
  }

  onModuleDestroy(): void {
    this.connection?.disconnect();
    this.connection = undefined;
    this.ready = undefined;
  }

  private connect(): Promise<void> {
    if (this.ready) return this.ready;
    const connection = this.redis.duplicate();
    this.connection = connection;
    connection.on("message", (_channel, message) => {
      const change = UiChangeSchema.safeParse(safeJson(message));
      if (!change.success) return;
      for (const listener of this.listeners.get(change.data.userId) ?? [])
        listener(change.data.slug);
    });
    const ready = connection.subscribe(UI_CHANGES_CHANNEL).then(() => undefined);
    this.ready = ready;
    // a failed subscription is retried by the next stream on a fresh connection
    ready.catch(() => {
      connection.disconnect();
      if (this.connection === connection) {
        this.connection = undefined;
        this.ready = undefined;
      }
    });
    return ready;
  }
}
