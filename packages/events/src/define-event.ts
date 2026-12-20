import { z } from "zod";

export const ActorSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("user"), id: z.uuid() }),
  z.object({ type: z.literal("token"), id: z.uuid() }),
  z.object({ type: z.literal("system") }),
]);

export type Actor = z.output<typeof ActorSchema>;

/** Where an event was raised: the core or an installed module, by slug */
export const EventSourceSchema = z.union([
  z.literal("core"),
  z.object({ module: z.string().regex(/^[a-z][a-z0-9-]*$/) }),
]);

export type EventSource = z.output<typeof EventSourceSchema>;

export interface EventDefinition<
  Type extends string = string,
  Payload extends z.ZodType = z.ZodType,
> {
  readonly type: Type;
  /** bump on breaking payload changes and keep the old definition until its events are drained */
  readonly version: number;
  readonly payload: Payload;
}

/** What subscribers receive; `payload` is already parsed by the definition schema */
export interface DomainEvent<Payload = unknown> {
  id: string;
  type: string;
  version: number;
  userId: string;
  actor: Actor;
  source: EventSource;
  occurredAt: Date;
  payload: Payload;
}

export type PayloadOf<Definition extends EventDefinition> = z.output<Definition["payload"]>;

export function defineEvent<const Type extends string, Payload extends z.ZodType>(
  type: Type,
  version: number,
  payload: Payload,
): EventDefinition<Type, Payload> {
  if (!/^[a-z]+(\.[a-z_]+)+$/.test(type)) {
    throw new Error(`Event type ${type} must look like "module.action"`);
  }
  if (!Number.isInteger(version) || version < 1) {
    throw new Error(`Event ${type} needs a positive integer version`);
  }
  return { type, version, payload };
}

/** Narrows an incoming event to a definition and validates its payload */
export function isEvent<Definition extends EventDefinition>(
  event: DomainEvent,
  definition: Definition,
): event is DomainEvent<PayloadOf<Definition>> {
  if (event.type !== definition.type || event.version !== definition.version) return false;
  const parsed = definition.payload.safeParse(event.payload);
  if (!parsed.success) {
    throw new Error(`Event ${event.id} (${event.type} v${event.version}) has an invalid payload`, {
      cause: parsed.error,
    });
  }
  event.payload = parsed.data;
  return true;
}
