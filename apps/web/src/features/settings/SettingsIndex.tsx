"use client";

import { CaretRight } from "@phosphor-icons/react";
import { ListCard } from "@mosaic/ui/components/list-card";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { PageSection } from "@mosaic/ui/components/page-section";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { SectionUpdateMark } from "./SectionUpdateMark";
import { useSettingsGroups } from "./useSettingsGroups.ts";

/** Every section as a list; wider screens have the column of sections, so they go on to the first one */
export function SettingsIndex() {
  const t = useTranslations("settings");
  const router = useRouter();
  const groups = useSettingsGroups();
  // the width at which the column of sections appears
  const wide = useMediaQuery("(min-width: 768px)");
  useEffect(() => {
    if (wide) router.replace("/settings/account");
  }, [wide, router]);

  return (
    <Page className="md:hidden">
      <PageHeader title={t("title")} />
      {groups.map((group) => (
        <PageSection key={group.key} title={t(`groups.${group.key}`)}>
          <ListCard>
            {group.sections.map(({ key, icon: Icon, pages }) => {
              const first = pages[0];
              if (!first) return null;
              return (
                <Link
                  key={key}
                  href={`/settings/${first.key}`}
                  className="hover:bg-surface-warm focus-visible:ring-ring flex min-h-14 items-center gap-3.5 px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                >
                  <Icon
                    weight="duotone"
                    className="text-accent-text size-[22px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium">{t(`sections.${key}`)}</span>
                    {pages.length > 1 && (
                      <span className="text-muted-foreground block truncate text-[13px]">
                        {pages.map((page) => t(`tabs.${page.key}`)).join(" · ")}
                      </span>
                    )}
                  </span>
                  <SectionUpdateMark section={key} />
                  <CaretRight weight="bold" className="text-meta size-3.5" aria-hidden="true" />
                </Link>
              );
            })}
          </ListCard>
        </PageSection>
      ))}
    </Page>
  );
}
