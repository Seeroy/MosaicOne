"use client";

import { useMemo } from "react";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { GROUPS, type SettingsGroup, type SettingsPageKey } from "./sections.ts";

const ADMIN_PAGES: ReadonlySet<SettingsPageKey> = new Set([
  "users",
  "skills",
  "encryption",
  "privacy",
]);

/** What this account has; the pages of the installation appear once the role is known */
export function useSettingsGroups(): readonly SettingsGroup[] {
  const administrator = useIsAdministrator() === true;
  // the administrator has every right, so this alone covers both
  const servers = useMyRights()?.rights.remoteMcp === true;
  return useMemo(() => {
    const shown = (page: SettingsPageKey): boolean =>
      page === "extensions" ? servers : administrator || !ADMIN_PAGES.has(page);
    return GROUPS.map((group): SettingsGroup => ({
      key: group.key,
      sections: group.sections
        .map((section) => ({
          ...section,
          pages: section.pages.filter((page) => shown(page.key)),
        }))
        .filter((section) => section.pages.length > 0),
    }));
  }, [administrator, servers]);
}
