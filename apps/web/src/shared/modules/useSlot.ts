"use client";

import { listModuleRegistryOptions } from "@mosaic/api-client";
import type { SlotName } from "@mosaic/sdk";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { fillingOf, type ModuleFilling } from "./filling";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

export interface SlotEntry {
  /** `<module>:<component or view>`, how the owner's layout names it */
  id: string;
  slug: string;
  name: string;
  filling: ModuleFilling;
}

export function useSlot(slot: SlotName): SlotEntry[] {
  const locale = useLocale();
  const query = useQuery(listModuleRegistryOptions());
  // the server renders no slots, and a late boundary may already have the registry
  const hydrated = useInBrowser();
  const data = hydrated ? query.data : undefined;
  return (data?.modules ?? [])
    .flatMap((module) =>
      module.slots.flatMap((entry) => {
        const filling = entry.slot === slot ? fillingOf(entry, module.bundleUrl) : null;
        if (filling === null) return [];
        const name = filling.kind === "view" ? filling.view : filling.component;
        return [
          {
            order: entry.order,
            id: `${module.slug}:${name}`,
            slug: module.slug,
            name: locale === "en" ? module.name.en : module.name.ru,
            filling,
          },
        ];
      }),
    )
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map(({ id, slug, name, filling }) => ({ id, slug, name, filling }));
}
