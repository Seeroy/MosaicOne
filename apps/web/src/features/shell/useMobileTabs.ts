"use client";

import { getMobileNavigationOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { coreMobileTabs, MINI_DEFAULTS, shownTabs, type MobileTab } from "./mobile-tabs.ts";
import { usePinnedModule } from "./shell-choices.ts";
import type { ModuleNavItem } from "./useModuleNav.ts";

export function useMobileTabs(frame: "web" | "miniapp", modules: readonly ModuleNavItem[]) {
  const t = useTranslations("nav");
  const preference = useQuery(getMobileNavigationOptions());
  const pinned = usePinnedModule(modules);
  const core = coreMobileTabs(frame, t);
  const available: MobileTab[] = [
    ...core,
    ...modules.flatMap((module) => [
      {
        id: `module:${module.slug}`,
        href: module.href,
        label: module.label,
        icon: module.icon,
        slug: module.slug,
      },
      ...module.sections
        .filter((section) => section.path !== "/")
        .map((section) => ({
          id: `section:${module.slug}${section.path}`,
          href: section.href,
          label: t("mobileSection", { module: module.label, section: section.label }),
          icon: section.icon,
          slug: module.slug,
          ...(section.counter && { counter: section.counter }),
        })),
    ]),
  ];
  const defaults =
    frame === "miniapp"
      ? MINI_DEFAULTS
      : ["home", "chats", "calendar", ...(pinned ? [`module:${pinned.slug}`] : [])];
  return {
    preference,
    available,
    tabs: shownTabs(available, preference.data?.tabs, defaults),
    showLabels: preference.data?.showLabels ?? true,
  };
}
