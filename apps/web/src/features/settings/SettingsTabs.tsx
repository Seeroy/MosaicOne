"use client";

import { TAB_LIST_LOOK, TAB_LOOK } from "@mosaic/ui/components/ui/tabs";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { SettingsPageEntry, SettingsPageKey } from "./sections.ts";

/** Tabs that are links: every page keeps its own address */
export function SettingsTabs({
  pages,
  open,
  label,
}: {
  pages: readonly SettingsPageEntry[];
  open: SettingsPageKey;
  /** names the row for assistive technology */
  label: string;
}) {
  const t = useTranslations("settings.tabs");
  return (
    <nav aria-label={label} className={TAB_LIST_LOOK}>
      {pages.map(({ key, icon: Icon }) => (
        <Link
          key={key}
          href={`/settings/${key}`}
          aria-current={key === open ? "page" : undefined}
          {...(key === open && { "data-active": "" })}
          className={TAB_LOOK}
        >
          <Icon weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
