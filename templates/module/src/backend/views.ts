import { defineView, type UiNode } from "@mosaic/sdk";
import { z } from "zod";
import type { ItemsStore } from "./items-store.ts";

const MAX_SHOWN = 5;

/** A view is the same UI schema in the chat, in Telegram and on the home screen */
export function itemViews(store: ItemsStore) {
  const latest = defineView({
    id: "template.latest",
    title: { ru: "Последнее в списке", en: "Latest on the list" },
    params: z.object({ limit: z.number().int().min(1).max(20).default(MAX_SHOWN) }),
    widget: { kind: "list", maxItems: MAX_SHOWN },
    load: async ({ params, ctx }) => ({ items: await store.list(ctx.userId, params.limit) }),
    render: ({ items }, t): UiNode => ({
      type: "card",
      title: t("view.title"),
      children: [
        items.length === 0
          ? { type: "empty", title: t("view.empty"), icon: "note" }
          : {
              type: "list",
              items: items.map((item) => ({
                type: "row",
                title: item.title,
                to: `/m/template/${item.id}`,
              })),
            },
      ],
      footer: { type: "link", label: t("view.open"), to: "/m/template" },
    }),
  });

  return [latest];
}
