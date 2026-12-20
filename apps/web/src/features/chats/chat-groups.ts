export type ChatAge = "today" | "yesterday" | "week" | "earlier";

const AGES = ["today", "yesterday", "week", "earlier"] as const satisfies readonly ChatAge[];

const midnight = (date: Date): number =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** Calendar days of the browser, a week is the last seven */
export function ageOf(updatedAt: Date, now: Date): ChatAge {
  const days = Math.round((midnight(now) - midnight(updatedAt)) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return days < 7 ? "week" : "earlier";
}

export interface ChatGroup<Item> {
  key: "pinned" | ChatAge;
  items: Item[];
}

/** The main conversation and the pinned chats on top, the rest by the day of their last message */
export function groupChats<
  Item extends { kind: "main" | "chat"; pinned: boolean; updatedAt: Date },
>(conversations: readonly Item[], now: Date): ChatGroup<Item>[] {
  const main = conversations.filter((item) => item.kind === "main");
  const pinned = conversations.filter((item) => item.kind !== "main" && item.pinned);
  const others = conversations.filter((item) => item.kind !== "main" && !item.pinned);
  return [
    { key: "pinned" as const, items: [...main, ...pinned] },
    ...AGES.map((age) => ({
      key: age,
      items: others.filter((item) => ageOf(item.updatedAt, now) === age),
    })),
  ].filter((group) => group.items.length > 0);
}
