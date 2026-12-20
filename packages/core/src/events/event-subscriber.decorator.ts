import { DiscoveryService } from "@nestjs/core";
import type { DomainEvent, EventDefinition } from "@mosaic/events";

export interface EventSubscriberOptions {
  /** lowercase, becomes the queue `events.<name>`; never rename it while events are in flight */
  name: string;
  events: readonly EventDefinition[];
  concurrency?: number;
}

/** Implemented by classes marked with @EventSubscriber; must be idempotent per event id */
export interface HandlesEvents {
  handle(event: DomainEvent): Promise<void>;
  /** for subscribers whose interest changes at runtime; asked before every enqueue, so keep it cheap */
  wants?(event: DomainEvent): boolean;
}

export const EventSubscriber = DiscoveryService.createDecorator<EventSubscriberOptions>();
