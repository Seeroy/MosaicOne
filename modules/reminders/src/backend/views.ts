import { defineView, type UiNode } from "@mosaic/sdk";
import { z } from "zod";
import type { Reminders } from "./service.ts";

const MAX_ITEMS = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

const momentOf = (iso: string, locale: string, timeZone: string): string =>
  new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));

export function reminderViews(reminders: Reminders) {
  const upcoming = defineView({
    id: "reminders.upcoming",
    title: { ru: "Ближайшие напоминания", en: "Coming reminders" },
    params: z.object({
      days: z.number().int().min(1).max(366).default(7).describe("How far ahead to look"),
      limit: z.number().int().min(1).max(20).default(MAX_ITEMS),
    }),
    widget: { kind: "list", maxItems: MAX_ITEMS },
    load: async ({ params, ctx }) => {
      const until = Date.now() + params.days * DAY_MS;
      const items = (await reminders.listAll(ctx.userId))
        .flatMap((item) =>
          !item.past && item.fireAt !== null && Date.parse(item.fireAt) <= until
            ? [{ ...item, fireAt: item.fireAt }]
            : [],
        )
        .toSorted((a, b) => a.fireAt.localeCompare(b.fireAt))
        .slice(0, params.limit);
      return { items, locale: ctx.locale, timeZone: ctx.timeZone };
    },
    render: ({ items, locale, timeZone }, t): UiNode => ({
      type: "card",
      title: t("view.upcoming.title"),
      children: [
        items.length === 0
          ? { type: "empty", title: t("view.upcoming.empty"), icon: "bell" }
          : {
              type: "list",
              items: items.map((item) => ({
                type: "row",
                title: item.text,
                icon: "bell",
                meta: momentOf(item.fireAt, locale, timeZone),
                to: `/m/reminders/${item.id}`,
                actions: [
                  ...(item.repeats
                    ? []
                    : [
                        {
                          type: "button" as const,
                          label: t("view.done"),
                          action: { tool: "reminders.done", input: { id: item.id } },
                        },
                      ]),
                  {
                    type: "button",
                    label: t("view.later"),
                    action: { tool: "reminders.snooze", input: { id: item.id, minutes: 60 } },
                    variant: "ghost",
                  },
                ],
              })),
            },
      ],
      footer: { type: "link", label: t("view.open"), to: "/m/reminders" },
    }),
  });

  return [upcoming];
}
