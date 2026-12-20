import { type DynamicModule, Module } from "@nestjs/common";
import { DiscoveryModule } from "@nestjs/core";
import { EVENT_BUS_OPTIONS, type EventBusOptions } from "./event-bus.options.ts";
import { EventRoutes } from "./event-routes.ts";
import { OutboxRelay } from "./outbox-relay.ts";

/** Worker side of the event bus: the outbox relay plus a queue per subscriber */
@Module({})
export class EventBusModule {
  static forRoot(options: EventBusOptions): DynamicModule {
    return {
      module: EventBusModule,
      imports: [DiscoveryModule],
      providers: [{ provide: EVENT_BUS_OPTIONS, useValue: options }, EventRoutes, OutboxRelay],
      exports: [OutboxRelay],
    };
  }
}
