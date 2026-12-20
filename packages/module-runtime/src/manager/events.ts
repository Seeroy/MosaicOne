import type { DomainEvent } from "@mosaic/events";
import type { JsonObject, ModuleEvent } from "@mosaic/sdk";
import { z } from "zod";
import type { ModuleContribution } from "../contributions.ts";
import type { ModuleInstance } from "../instance.ts";

const JsonPayload: z.ZodType<JsonObject> = z.record(z.string(), z.json());

/** a bare type for a core event, `<module id>/<type>` for a module's */
function subscriptionKey(
  contributions: ReadonlyMap<string, ModuleContribution>,
  event: DomainEvent,
): string | null {
  if (event.source === "core") return event.type;
  const publisher = contributions.get(event.source.module);
  return publisher ? `${publisher.id}/${event.type}` : null;
}

export function hasSubscriber(
  contributions: ReadonlyMap<string, ModuleContribution>,
  event: DomainEvent,
): boolean {
  const key = subscriptionKey(contributions, event);
  return (
    key !== null &&
    [...contributions.values()].some((contribution) => contribution.subscriptions.includes(key))
  );
}

export async function deliverToSubscribers(
  contributions: ReadonlyMap<string, ModuleContribution>,
  active: (slug: string) => ModuleInstance,
  event: DomainEvent,
  /** packages that do nothing for the user of the event hear nothing of it */
  hidden: ReadonlySet<string>,
): Promise<string[]> {
  const key = subscriptionKey(contributions, event);
  if (key === null) return [];
  const delivered: ModuleEvent = {
    id: event.id,
    type: event.type,
    userId: event.userId,
    source: key.includes("/") ? key.slice(0, key.indexOf("/")) : "core",
    occurredAt: event.occurredAt.toISOString(),
    payload: JsonPayload.parse(event.payload),
  };
  const reached: string[] = [];
  const inOrder = [...contributions.values()].toSorted((a, b) => a.slug.localeCompare(b.slug));
  for (const contribution of inOrder) {
    if (hidden.has(contribution.slug) || !contribution.subscriptions.includes(key)) continue;
    await active(contribution.slug).deliverEvent(key, delivered);
    reached.push(contribution.slug);
  }
  return reached;
}
