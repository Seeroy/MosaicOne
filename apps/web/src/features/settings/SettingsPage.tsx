"use client";

import { CaretLeft } from "@phosphor-icons/react";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { sectionOf, settingsPageOf } from "./sections.ts";
import { SettingsTabs } from "./SettingsTabs";
import { useSettingsGroups } from "./useSettingsGroups.ts";

/** A page of the settings under the name and the tabs of its section */
export function SettingsPage({
  subtitle,
  actions,
  children,
}: {
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("settings");
  const pathname = usePathname();
  const groups = useSettingsGroups();
  const open = settingsPageOf(pathname);
  const section = sectionOf(pathname);
  const pages =
    groups.flatMap((group) => group.sections).find((item) => item.key === section?.key)?.pages ??
    [];
  const title = section ? t(`sections.${section.key}`) : t("title");

  return (
    <Page>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Link
            href="/settings"
            data-tour="settings-back"
            className="text-muted-foreground hover:text-foreground rounded-small inline-flex min-h-9 items-center gap-1.5 self-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          >
            <CaretLeft weight="bold" className="size-3.5" aria-hidden="true" />
            {t("title")}
          </Link>
          <PageHeader title={title} subtitle={subtitle} actions={actions} />
        </div>
        {open && pages.length > 1 && <SettingsTabs pages={pages} open={open} label={title} />}
      </div>
      {children}
    </Page>
  );
}
