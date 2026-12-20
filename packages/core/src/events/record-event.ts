import type { Prisma } from "@mosaic/db";
import type { Actor, EventDefinition, EventSource } from "@mosaic/events";
import { z } from "zod";
import type { Database, Transaction } from "../db/user-scope.ts";
import { encodeSource } from "./outbox.sql.ts";

export interface EventMeta {
  userId: string;
  actor: Actor;
  source: EventSource;
}

/** Any Prisma client or transaction that can write the outbox */
export type OutboxWriter = Pick<Database | Transaction, "outboxEvent">;

/** Pass the transaction that makes the change, or a crash between them loses the event */
export async function recordEvent<Definition extends EventDefinition>(
  tx: OutboxWriter,
  definition: Definition,
  payload: z.input<Definition["payload"]>,
  meta: EventMeta,
): Promise<string> {
  // the outbox column is JSONB, so a payload that is not plain JSON object fails here instead of in SQL
  const parsed: Prisma.InputJsonValue = z
    .record(z.string(), z.json())
    .parse(definition.payload.parse(payload));
  const row = await tx.outboxEvent.create({
    data: {
      userId: meta.userId,
      type: definition.type,
      version: definition.version,
      source: encodeSource(meta.source),
      actorType: meta.actor.type,
      actorId: meta.actor.type === "system" ? null : meta.actor.id,
      payload: parsed,
    },
    select: { id: true },
  });
  return row.id;
}
