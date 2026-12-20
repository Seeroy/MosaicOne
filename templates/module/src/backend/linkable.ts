import { type LinkableKind, uuidsOf } from "@mosaic/sdk";
import type { ItemsStore } from "./items-store.ts";

/** What the owner may link to records of any module, through the "Linked" block and the agent */
export function linkableItems(store: ItemsStore): LinkableKind {
  return {
    entity: "item",
    title: { ru: "Дело", en: "Thing" },
    icon: "check-circle",
    resolve: ({ userId, ids }) => store.byIds(userId, uuidsOf(ids)),
    // no words: the newest ones
    search: ({ userId, query, limit }) => store.find(userId, query, limit),
  };
}
