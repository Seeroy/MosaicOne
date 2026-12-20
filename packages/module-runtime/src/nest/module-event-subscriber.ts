import { EventSubscriber, type HandlesEvents, InjectRedis } from "@mosaic/core";
import type { DomainEvent } from "@mosaic/events";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { ModuleManager } from "../manager.ts";
import { publishUiChange } from "./ui-changes.ts";

/** lists no event types because they depend on what is installed, jobs only for subscribed events */
@Injectable()
@EventSubscriber({ name: "modules", events: [] })
export class ModuleEventSubscriber implements HandlesEvents {
  constructor(
    private readonly manager: ModuleManager,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  wants(event: DomainEvent): boolean {
    return this.manager.wantsEvent(event);
  }

  async handle(event: DomainEvent): Promise<void> {
    // a module that reacted to the event may show something new on its screens now
    for (const slug of await this.manager.deliverEvent(event)) {
      await publishUiChange(this.redis, { userId: event.userId, slug });
    }
  }
}
