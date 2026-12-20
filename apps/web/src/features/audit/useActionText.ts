"use client";

import { type AuditEntry, listModuleRegistryOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useMessages, useTranslations } from "next-intl";
import { z } from "zod";
import { moduleIcon } from "@/features/shell/useModuleNav.ts";
import { actionName } from "./audit-view.ts";

const Known = z.object({ audit: z.object({ actions: z.record(z.string(), z.string()) }) });
const Areas = z.object({ audit: z.object({ areas: z.record(z.string(), z.string()) }) });

export function useActionText() {
  const t = useTranslations("audit");
  const locale = useLocale();
  const messages = useMessages();
  const { data } = useQuery(listModuleRegistryOptions());
  const actions = Known.safeParse(messages).data?.audit.actions ?? {};
  const areas = Areas.safeParse(messages).data?.audit.areas ?? {};

  const moduleOf = (id: string | null) => {
    const found = data?.modules.find((item) => item.slug === id || item.id === id);
    if (!found) return null;
    return {
      name: locale === "en" ? found.name.en : found.name.ru,
      color: found.tile.color,
      icon: moduleIcon(found.tile.icon),
    };
  };
  const area = (category: string): string => areas[category] ?? category;

  const title = (entry: Pick<AuditEntry, "action" | "category" | "moduleId">): string => {
    const name = actionName(entry.action, (key) => key in actions);
    switch (name.kind) {
      case "known":
        return actions[name.key] ?? entry.action;
      case "verb":
        return `${t(`verbs.${name.verb}`)} · ${moduleOf(name.module)?.name ?? name.module}`;
      case "route":
        return `${t(`route.${name.method}`)} · ${moduleOf(entry.moduleId)?.name ?? area(entry.category)}`;
      case "raw":
        return entry.action;
      default:
        return name satisfies never;
    }
  };

  return { title, moduleOf, area };
}
