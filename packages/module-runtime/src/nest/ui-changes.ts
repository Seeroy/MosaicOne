import { EventSubscriber, type HandlesEvents, InjectRedis } from "@mosaic/core";
import type { DomainEvent } from "@mosaic/events";
import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { z } from "zod";

export const UI_CHANGES_CHANNEL = "mosaic:ui-changes";

/** Whose data of which module may have changed; nothing about what changed, the screen asks the api again */
export const UiChangeSchema = z.object({ userId: z.string(), slug: z.string() });
export type UiChange = z.output<typeof UiChangeSchema>;

export async function publishUiChange(redis: Redis, change: UiChange): Promise<void> {
  await redis.publish(UI_CHANGES_CHANNEL, JSON.stringify(change));
}

/** a published event means the module's data changed, so its open screens are told */
@Injectable()
@EventSubscriber({ name: "ui-changes", events: [] })
export class UiChangeSubscriber implements HandlesEvents {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  wants(event: DomainEvent): boolean {
    return event.source !== "core";
  }

  async handle(event: DomainEvent): Promise<void> {
    if (event.source === "core") return;
    await publishUiChange(this.redis, { userId: event.userId, slug: event.source.module });
  }
}
