import type { Actor, DomainEvent, EventSource } from "@mosaic/events";
import type { Transaction } from "../db/user-scope.ts";

interface OutboxRow {
  id: string;
  user_id: string;
  type: string;
  version: number;
  source: string;
  actor_type: Actor["type"];
  actor_id: string | null;
  payload: unknown;
  occurred_at: Date;
}

const MODULE_PREFIX = "mod:";

export const encodeSource = (source: EventSource): string =>
  source === "core" ? "core" : `${MODULE_PREFIX}${source.module}`;

const decodeSource = (value: string): EventSource =>
  value.startsWith(MODULE_PREFIX) ? { module: value.slice(MODULE_PREFIX.length) } : "core";

const toActor = (row: OutboxRow): Actor =>
  row.actor_type === "system"
    ? { type: "system" }
    : { type: row.actor_type, id: row.actor_id ?? "" };

/** Locks a batch of unpublished events; parallel relays skip each other's rows */
export async function lockUnpublished(tx: Transaction, limit: number): Promise<DomainEvent[]> {
  const rows = await tx.$queryRaw<OutboxRow[]>`
    SELECT id, user_id, type, version, source, actor_type, actor_id, payload, occurred_at
    FROM outbox_event
    WHERE published_at IS NULL
    ORDER BY id
    LIMIT ${limit}
    FOR UPDATE SKIP LOCKED`;
  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    type: row.type,
    version: row.version,
    source: decodeSource(row.source),
    actor: toActor(row),
    occurredAt: row.occurred_at,
    payload: row.payload,
  }));
}

export async function markPublished(tx: Transaction, ids: string[]): Promise<void> {
  await tx.$executeRaw`UPDATE outbox_event SET published_at = now() WHERE id = ANY(${ids}::uuid[])`;
}
