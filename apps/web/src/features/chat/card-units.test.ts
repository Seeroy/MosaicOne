import { describe, expect, test } from "bun:test";
import { cardUnits } from "./card-units.ts";
import type { CardView } from "./chat-state.ts";

const card = (toolCallId: string, group: string | null): CardView => ({
  toolCallId,
  callId: "",
  name: "memory_write",
  title: toolCallId,
  kind: "write",
  preview: null,
  group,
});

const shape = (cards: CardView[], split: string[] = []): string[] =>
  cardUnits(cards, new Set(split)).map((unit) =>
    unit.kind === "single"
      ? unit.card.toolCallId
      : unit.cards.map((item) => item.toolCallId).join("+"),
  );

describe("cardUnits", () => {
  test("puts the writes of one step on one card", () => {
    const cards = [card("a", "r:1"), card("b", null), card("c", "r:1"), card("d", "r:2")];
    expect(shape(cards)).toEqual(["a+c", "b", "d"]);
  });

  test("shows them one by one once the group is taken apart", () => {
    expect(shape([card("a", "r:1"), card("b", "r:1")], ["r:1"])).toEqual(["a", "b"]);
  });
});
