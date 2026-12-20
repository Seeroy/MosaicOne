import type { PendingToolCalls } from "@mosaic/api-client";
import type { CardView } from "./chat-state.ts";
import { PreviewSchema } from "./events.ts";

/** Live and stored pending cards, without duplicates and the ones just decided */
export function pendingCards(
  live: readonly CardView[],
  calls: PendingToolCalls["toolCalls"],
  resolved: ReadonlySet<string>,
): CardView[] {
  const stored = calls.flatMap((call): CardView[] => {
    if (call.kind === "read" || call.status !== "pending") return [];
    return [
      {
        toolCallId: call.id,
        callId: "",
        name: call.name,
        title: call.title,
        kind: call.kind,
        preview: PreviewSchema.nullable().catch(null).parse(call.preview),
        group: call.group,
      },
    ];
  });
  const seen = new Set<string>();
  return [...live, ...stored].filter((card) => {
    if (resolved.has(card.toolCallId) || seen.has(card.toolCallId)) return false;
    seen.add(card.toolCallId);
    return true;
  });
}
