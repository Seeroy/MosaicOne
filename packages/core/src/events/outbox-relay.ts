import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import type { Database } from "../db/user-scope.ts";
import { Client } from "pg";
import { InjectPrisma } from "../db/db.module.ts";
import { EVENT_BUS_OPTIONS, type EventBusOptions } from "./event-bus.options.ts";
import { EventRoutes } from "./event-routes.ts";
import { lockUnpublished, markPublished } from "./outbox.sql.ts";

const BATCH_SIZE = 100;

/** Moves committed outbox rows into subscriber queues; safe to run in several workers */
@Injectable()
export class OutboxRelay implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(OutboxRelay.name);
  private listener: Client | undefined;
  private running = false;
  private loop: Promise<void> | undefined;
  private wake: (() => void) | undefined;
  // a notification that comes during a batch finds nobody to wake, so it is kept
  private notified = false;

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly routes: EventRoutes,
    @Inject(EVENT_BUS_OPTIONS) private readonly options: EventBusOptions,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    this.running = true;
    await this.listen();
    this.loop = this.run();
  }

  async onApplicationShutdown(): Promise<void> {
    this.running = false;
    this.wake?.();
    await this.loop;
    await this.listener?.end();
  }

  /** Publishes one batch and returns how many events it moved */
  async relayBatch(): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const events = await lockUnpublished(tx, BATCH_SIZE);
      if (events.length === 0) return 0;
      await this.routes.dispatch(events);
      await markPublished(
        tx,
        events.map((event) => event.id),
      );
      return events.length;
    });
  }

  private async run(): Promise<void> {
    while (this.running) {
      this.notified = false;
      try {
        if ((await this.relayBatch()) === BATCH_SIZE) continue;
      } catch (error) {
        this.logger.error(
          "outbox relay batch failed",
          error instanceof Error ? error.stack : error,
        );
      }
      await this.idle();
    }
  }

  private idle(): Promise<void> {
    // shutdown may fire while a batch runs, when there is no waiter to wake yet
    if (!this.running || this.notified) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(done, this.options.pollIntervalMs ?? 5_000);
      function done(): void {
        clearTimeout(timer);
        resolve();
      }
      this.wake = done;
    });
  }

  private reconnect(): void {
    this.listen().catch((error: unknown) => {
      this.logger.warn(`outbox listener reconnect failed: ${String(error)}`);
      if (this.running) setTimeout(() => this.reconnect(), 5_000);
    });
  }

  private async listen(): Promise<void> {
    const client = new Client({ connectionString: this.options.databaseUrl });
    client.on("notification", () => {
      this.notified = true;
      this.wake?.();
    });
    client.on("error", (error) => {
      // the poll keeps events flowing while the listener is gone
      this.logger.warn(`outbox listener lost: ${error.message}`);
      this.listener = undefined;
      if (this.running) setTimeout(() => this.reconnect(), 5_000);
    });
    await client.connect();
    await client.query("LISTEN outbox_event");
    this.listener = client;
  }
}
