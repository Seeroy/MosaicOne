import type { UiNode } from "./node-types.ts";
import { childrenOf } from "./tree.ts";

/** A card told in a line, for a list of several */
export interface Headline {
  title: string;
  sub: string | null;
  /** the figures of the card, in its order */
  facts: string[];
}

function factsOf(node: UiNode): string[] {
  switch (node.type) {
    case "stat":
      return [`${node.label}: ${node.value}`];
    case "kv":
      return node.items.map((item) => `${item.label}: ${item.value}`);
    case "text":
      return node.text === "" ? [] : [node.text];
    default:
      return [];
  }
}

/** `title` names a card that has no title of its own */
export function headlineOf(node: UiNode, title: string): Headline {
  if (node.type !== "card" && node.type !== "page")
    return { title, sub: null, facts: factsOf(node) };
  return { title: node.title, sub: node.sub ?? null, facts: childrenOf(node).flatMap(factsOf) };
}
