"use client";

import { listModuleRegistryOptions, type ModuleRegistryEntry } from "@mosaic/api-client";
import { Cube, type Icon } from "@phosphor-icons/react";
import { resolveIcon } from "@mosaic/ui/lib/icons";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useMemo } from "react";
import { type SectionPlace, sectionPathAt, sectionsOf } from "./module-sections.ts";
import { MODULE_ICON_DRAWINGS } from "./section-icons.ts";

// unknown icon names from the manifest fall back to a cube
export const moduleIcon = (name: string): Icon => resolveIcon(name, Cube);

export type ModuleSection = Omit<SectionPlace, "icon"> & { icon: Icon };

export interface ModuleNavItem {
  slug: string;
  label: string;
  icon: Icon;
  color: string;
  href: `/m/${string}`;
  screens: ModuleRegistryEntry["screens"];
  /** empty unless the module has several screens in the navigation */
  sections: readonly ModuleSection[];
  /** the step the module adds to the tour of the hub */
  tour: ModuleRegistryEntry["tour"];
}

export function currentSection(module: ModuleNavItem, pathname: string): ModuleSection | undefined {
  const path = sectionPathAt(module, pathname);
  return module.sections.find((section) => section.path === path);
}

export function useModuleNav(): ModuleNavItem[] {
  const locale = useLocale();
  const { data } = useQuery(listModuleRegistryOptions());
  return useMemo(
    () =>
      (data?.modules ?? [])
        .filter((module) => module.screens.some((screen) => screen.path === "/"))
        .map((module) => ({
          slug: module.slug,
          label: locale === "en" ? module.name.en : module.name.ru,
          icon: moduleIcon(module.tile.icon),
          color: module.tile.color,
          href: `/m/${module.slug}` as const,
          screens: module.screens,
          tour: module.tour,
          sections: sectionsOf(module.slug, module.screens, locale).map((section) => ({
            ...section,
            icon: MODULE_ICON_DRAWINGS[section.icon],
          })),
        })),
    [data, locale],
  );
}
