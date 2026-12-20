"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { SETTINGS_ENTRIES } from "@/features/settings/settings-search.ts";
import { useSettingsGroups } from "@/features/settings/useSettingsGroups.ts";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import type { PaletteItem } from "./palette-item.ts";

/** The pages of the settings and the single settings on them */
export function useSettingsItems(): readonly PaletteItem[] {
  const t = useTranslations("settings");
  const groups = useSettingsGroups();
  const administrator = useIsAdministrator() === true;
  return useMemo(() => {
    const sections = groups.flatMap((group) => group.sections);
    return sections.flatMap((section) =>
      section.pages.flatMap((page): PaletteItem[] => {
        const path = [t("title"), t(`sections.${section.key}`)];
        if (section.pages.length > 1) path.push(t(`tabs.${page.key}`));
        const place = path.join(" · ");
        const entries = SETTINGS_ENTRIES.filter(
          (entry) => entry.page === page.key && (administrator || !("administrator" in entry)),
        );
        return [
          {
            id: `settings:${page.key}`,
            label: place,
            words: t(`search.pages.${page.key}`),
            group: "settings",
            href: `/settings/${page.key}`,
            icon: page.icon,
          },
          ...entries.map((entry): PaletteItem => ({
            id: `settings:${page.key}:${entry.key}`,
            label: t(`search.entries.${entry.key}.label`),
            words: t(`search.entries.${entry.key}.words`),
            snippet: place,
            group: "settings",
            href: `/settings/${page.key}${"query" in entry ? entry.query : ""}`,
            ...("anchor" in entry && { reveal: entry.anchor }),
            icon: page.icon,
          })),
        ];
      }),
    );
  }, [groups, administrator, t]);
}
