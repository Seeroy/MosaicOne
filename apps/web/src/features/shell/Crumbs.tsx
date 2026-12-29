"use client";

import { CaretRight } from "@phosphor-icons/react";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useConversations } from "@/features/chats/useConversations.ts";
import { useProjects } from "@/features/projects/useProjects.ts";
import { sectionOf } from "@/features/settings/sections.ts";
import { CALENDAR, CHAT, HOME, isEntryActive, PLATFORM, SETTINGS, TODAY } from "./nav.ts";
import { currentSection, type ModuleNavItem } from "./useModuleNav.ts";
import { isUnder } from "./is-under.ts";

interface Crumb {
  key: string;
  icon: ReactNode;
  label: string;
  /** what is open inside the section */
  leaf?: string | undefined;
  href:
    | "/"
    | "/chat"
    | "/calendar"
    | "/calendar?view=day"
    | "/projects"
    | "/artifacts"
    | "/memory"
    | "/settings"
    | `/m/${string}`
    | "/settings/jobs"
    | "/settings/usage"
    | "/settings/audit"
    | "/chats";
}

export function useCrumb(modules: readonly ModuleNavItem[]): Crumb | null {
  const nav = useTranslations("nav");
  const chats = useTranslations("chats");
  const settings = useTranslations("settings.sections");
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const { conversations } = useConversations();
  const { projects } = useProjects();
  const icon = "text-accent-text size-4 shrink-0";

  const module = modules.find((item) => isUnder(pathname, item.href));
  if (module) {
    const section = currentSection(module, pathname);
    return {
      key: module.slug,
      href: module.href,
      label: module.label,
      // the main section is the module itself, the others are named after it
      leaf: section && section.path !== "/" ? section.label : undefined,
      icon: (
        <ModuleTile color={module.color} className="size-6">
          <module.icon weight="duotone" className="size-3.5" />
        </ModuleTile>
      ),
    };
  }
  const section = sectionOf(pathname);
  const entry = [HOME, CHAT, TODAY, CALENDAR, ...PLATFORM, SETTINGS].find((item) =>
    isEntryActive(item, pathname, view),
  );
  if (!entry) return null;
  const Icon = section?.icon ?? entry.icon;
  const open = conversations.find((chat) => pathname === `/c/${chat.id}`);
  const project = projects.find((item) => pathname === `/projects/${item.id}`);
  return {
    key: section?.key ?? entry.key,
    href: entry.key === "chat" ? "/chats" : entry.href,
    label: nav(entry.key),
    leaf: section
      ? settings(section.key)
      : entry.key === "projects"
        ? project?.title
        : entry.key !== "chat" || pathname === "/chats"
          ? undefined
          : pathname === "/chat"
            ? chats("main")
            : (open?.title ?? chats("untitled")),
    icon: <Icon weight="duotone" className={icon} />,
  };
}

export function Crumbs({ modules }: { modules: readonly ModuleNavItem[] }) {
  const t = useTranslations("nav");
  const crumb = useCrumb(modules);
  if (!crumb) return <div className="flex-1" />;
  return (
    <nav aria-label={t("breadcrumb")} className="flex min-w-0 flex-1 items-center text-[13px]">
      {/* the key replays the animation on section change */}
      <span
        key={crumb.key}
        className="animate-crumb-in flex min-w-0 items-center gap-2 motion-reduce:animate-none"
      >
        <span aria-hidden="true" className="flex">
          {crumb.icon}
        </span>
        {crumb.leaf === undefined ? (
          <span aria-current="page" className="truncate font-semibold">
            {crumb.label}
          </span>
        ) : (
          <>
            <Link
              href={crumb.href}
              className="text-muted-foreground hover:text-foreground rounded-small outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:hidden"
            >
              {crumb.label}
            </Link>
            <CaretRight
              weight="bold"
              className="text-meta size-3 max-sm:hidden"
              aria-hidden="true"
            />
            <span aria-current="page" className="truncate font-semibold">
              {crumb.leaf}
            </span>
          </>
        )}
      </span>
    </nav>
  );
}
