import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { DiscoveryService } from "@nestjs/core";
import type { DomainEvent } from "@mosaic/events";
import { type JobsOptions, Queue, Worker } from "bullmq";
import { EVENT_BUS_OPTIONS, type EventBusOptions } from "./event-bus.options.ts";
import { EventSubscriber, type HandlesEvents } from "./event-subscriber.decorator.ts";

const JOB_OPTIONS: JobsOptions = {
  attempts: 10,
  backoff: { type: "exponential", delay: 1_000 },
  // completed jobs are kept a day so a re-published event hits the same jobId and is skipped
  removeOnComplete: { age: 24 * 60 * 60 },
  // failed jobs stay a week as the dead letter list in Bull Board
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

const revive = (event: DomainEvent): DomainEvent => ({
  ...event,
  occurredAt: new Date(event.occurredAt),
});

/** Discovers @EventSubscriber classes and runs one BullMQ queue and worker per subscriber */
@Injectable()
export class EventRoutes implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(EventRoutes.name);
  private readonly queues = new Map<string, Queue<DomainEvent>>();
  private readonly workers: Worker<DomainEvent>[] = [];
  private readonly subscribersByEvent = new Map<string, string[]>();
  private readonly dynamic = new Map<string, (event: DomainEvent) => boolean>();

  constructor(
    private readonly discovery: DiscoveryService,
    @Inject(EVENT_BUS_OPTIONS) private readonly options: EventBusOptions,
  ) {}

  onModuleInit(): void {
    const connection = { url: this.options.redisUrl };
    for (const wrapper of this.discovery.getProviders({ metadataKey: EventSubscriber.KEY })) {
      const subscriber = this.discovery.getMetadataByDecorator(EventSubscriber, wrapper);
      const instance = wrapper.instance as HandlesEvents | undefined;
      if (!subscriber || !instance) continue;
      if (!/^[a-z][a-z0-9-]*$/.test(subscriber.name)) {
        throw new Error(`Subscriber name ${subscriber.name} must be lowercase`);
      }
      if (this.queues.has(subscriber.name)) {
        throw new Error(`Two subscribers are named ${subscriber.name}`);
      }

      const queueName = `events.${subscriber.name}`;
      this.queues.set(subscriber.name, new Queue(queueName, { connection }));
      this.workers.push(
        new Worker<DomainEvent>(queueName, (job) => instance.handle(revive(job.data)), {
          connection,
          concurrency: subscriber.concurrency ?? 5,
        }),
      );
      const wants = instance.wants;
      if (subscriber.events.length === 0 && wants) {
        this.dynamic.set(subscriber.name, (event) => wants.call(instance, event));
      }
      for (const definition of subscriber.events) {
        const key = `${definition.type}@${definition.version}`;
        this.subscribersByEvent.set(key, [
          ...(this.subscribersByEvent.get(key) ?? []),
          subscriber.name,
        ]);
      }
      this.logger.log(
        `subscriber ${subscriber.name}: ${subscriber.events.map((e) => e.type).join(", ")}`,
      );
    }
  }

  /** Enqueues each event for every subscriber of its type and version */
  async dispatch(events: readonly DomainEvent[]): Promise<void> {
    const jobs = new Map<string, Array<{ name: string; data: DomainEvent; opts: JobsOptions }>>();
    for (const event of events) {
      const direct = this.subscribersByEvent.get(`${event.type}@${event.version}`) ?? [];
      const chosen = [...this.dynamic].flatMap(([name, wants]) => (wants(event) ? [name] : []));
      for (const subscriber of [...direct, ...chosen]) {
        jobs.set(subscriber, [
          ...(jobs.get(subscriber) ?? []),
          {
            name: event.type,
            data: event,
            opts: { ...JOB_OPTIONS, jobId: `${event.id}-${subscriber}` },
          },
        ]);
      }
    }
    await Promise.all(
      [...jobs].map(([subscriber, batch]) => this.queues.get(subscriber)?.addBulk(batch)),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.close()));
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
  }
}
