import type { CardView } from "./chat-state.ts";

export type CardUnit =
  | { kind: "single"; card: CardView }
  | { kind: "group"; group: string; cards: CardView[] };

/** Waiting writes of one step share a card until the owner takes it apart */
export function cardUnits(cards: readonly CardView[], split: ReadonlySet<string>): CardUnit[] {
  const members = new Map<string, CardView[]>();
  for (const card of cards) {
    if (card.group === null || split.has(card.group)) continue;
    members.set(card.group, [...(members.get(card.group) ?? []), card]);
  }
  const shown = new Set<string>();
  return cards.flatMap((card): CardUnit[] => {
    const group = card.group;
    const together = group === null ? undefined : members.get(group);
    // the last one left of a group is an ordinary card
    if (group === null || together === undefined || together.length < 2)
      return [{ kind: "single", card }];
    if (shown.has(group)) return [];
    shown.add(group);
    return [{ kind: "group", group, cards: together }];
  });
}
