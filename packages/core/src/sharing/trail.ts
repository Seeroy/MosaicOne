import { type AuditSource, recordAudit } from "../audit/audit.ts";
import { RequestContext } from "../context/request-context.ts";
import type { ShareLevel } from "./access.ts";
import type { SharingStore } from "./store.ts";

export type ShareStep =
  | "offer"
  | "accept"
  | "decline"
  | "leave"
  | "revoke"
  | "assistant"
  | "level"
  | "notify"
  | "end";

export interface SharedRow {
  id: string;
  ownerId: string;
  recipientId: string;
  space: string;
  kind: string;
  resourceId: string;
}

export interface TrailEntry {
  grant: SharedRow;
  step: ShareStep;
  /** whose doing it is; null for the hub itself */
  actorId: string | null;
  names: { owner: string; recipient: string };
  title: string | null;
  assistant?: boolean | undefined;
  /** the level the step gave or changed to */
  level?: ShareLevel | undefined;
  notifyOwner?: boolean | undefined;
}

function sourceOfRequest(): AuditSource {
  const store = RequestContext.current();
  if (store?.system || store?.actor?.type === "system") return "system";
  return store?.channel ?? "web";
}

/** both logs get the step: the owner's names the recipient, the recipient's names the owner */
export async function recordShareStep(prisma: SharingStore, entry: TrailEntry): Promise<void> {
  const { grant, step, actorId, names, title } = entry;
  const source = sourceOfRequest();
  const sides = [
    { userId: grant.ownerId, other: names.recipient, otherId: grant.recipientId },
    { userId: grant.recipientId, other: names.owner, otherId: grant.ownerId },
  ];
  for (const { userId, other, otherId } of sides) {
    await recordAudit(prisma, {
      userId,
      action: `share.${step}`,
      category: "sharing",
      source,
      actor: userId === actorId ? "owner" : "system",
      ...(grant.space !== "core" && { moduleId: grant.space }),
      resourceType: "share",
      resourceId: grant.id,
      // the one who is offered something reads no title of the sender's before accepting
      resourceName:
        title === null || (userId === grant.recipientId && (step === "offer" || step === "decline"))
          ? other
          : `${title} · ${other}`,
      details: {
        kind: grant.kind,
        resourceId: grant.resourceId,
        with: other,
        // lets the name become "deleted account" if the other person's account is deleted
        withId: otherId,
        ...(entry.assistant !== undefined && { assistant: entry.assistant }),
        ...(entry.level !== undefined && { level: entry.level }),
        ...(entry.notifyOwner !== undefined && { notifyOwner: entry.notifyOwner }),
      },
      result: "success",
    });
  }
}
