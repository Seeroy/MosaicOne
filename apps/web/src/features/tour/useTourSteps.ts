"use client";

import {
  getAccountOptions,
  getAiStatusOptions,
  listModuleRegistryOptions,
} from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useModuleNav } from "@/features/shell/useModuleNav.ts";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { useMiniApp } from "@/shared/telegram/useMiniApp";
import { type TourStep, tourSteps } from "./steps.ts";

/** null until known which parts the hub has */
export function useTourSteps(): readonly TourStep[] | null {
  const locale = useLanguage();
  const miniApp = useMiniApp() !== null;
  const modules = useModuleNav();
  const registry = useQuery(listModuleRegistryOptions());
  const ai = useQuery(getAiStatusOptions());
  const account = useQuery(getAccountOptions());
  if (registry.isPending || ai.isPending || account.isPending) return null;
  return tourSteps({
    miniApp,
    ai: ai.data !== undefined && ai.data.enabled && ai.data.reason !== "not_configured",
    bot: account.data?.bot === true,
    miniAppOn: account.data?.miniApp === true,
    modules: modules.map(({ slug, icon, color, sections, tour }) => ({
      slug,
      icon,
      color,
      sections: sections.length > 0,
      step: tour
        ? {
            title: tour.title[locale],
            text: tour.text[locale],
            path: tour.path,
            target: tour.target ?? null,
          }
        : null,
    })),
  });
}
