"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SectionUpdateMark } from "./SectionUpdateMark";
import { sectionOf } from "./sections.ts";
import { useSettingsGroups } from "./useSettingsGroups.ts";

/** The column of sections; on a phone the list at /settings stands in for it */
export function SettingsNav() {
  const t = useTranslations("settings");
  const pathname = usePathname();
  const open = sectionOf(pathname)?.key;
  const groups = useSettingsGroups();
  return (
    <nav
      aria-label={t("title")}
      data-tour="settings-nav"
      className="border-border hidden w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r p-3 pb-[max(0.75rem,var(--tabbar-space))] md:flex"
    >
      {groups.map((group) => (
        <section
          key={group.key}
          aria-labelledby={`settings-${group.key}`}
          className="flex flex-col gap-0.5"
        >
          <h2 id={`settings-${group.key}`} className="text-meta px-3 pt-1 pb-1 text-xs font-medium">
            {t(`groups.${group.key}`)}
          </h2>
          {group.sections.map(({ key, icon: Icon, pages }) => {
            const first = pages[0];
            if (!first) return null;
            const href = `/settings/${first.key}` as const;
            const here = pathname === href ? "page" : "true";
            return (
              <Link
                key={key}
                href={href}
                aria-current={open === key ? here : undefined}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-2.5 rounded-control px-3 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  open === key
                    ? "bg-accent-soft text-accent-text font-medium"
                    : "text-muted-foreground hover:bg-surface-warm hover:text-foreground",
                )}
              >
                <Icon weight="duotone" className="size-[18px] shrink-0" aria-hidden="true" />
                {t(`sections.${key}`)}
                <SectionUpdateMark section={key} className="ml-auto" />
              </Link>
            );
          })}
        </section>
      ))}
    </nav>
  );
}
