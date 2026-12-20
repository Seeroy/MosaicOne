"use client";

import { CaretDown, MagnifyingGlass, SquaresFour } from "@phosphor-icons/react";
import { Logo, LogoMark } from "@mosaic/ui/components/logo";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { openPalette } from "@/features/command-palette/open-palette.ts";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import {
  CALENDAR,
  CHAT,
  HOME,
  isEntryActive,
  type NavEntry,
  PLATFORM,
  SETTINGS,
  SYSTEM,
  TODAY,
} from "./nav.ts";
import { BudgetMeter } from "./BudgetMeter";
import { HotCount } from "./HotCount";
import { NavLink, rowClass } from "./NavLink";
import { useSidebarCollapsed } from "./shell-choices.ts";
import { SidebarModule } from "./SidebarModule";
import { SidebarModuleFlyout } from "./SidebarModuleFlyout";
import { SidebarResizer } from "./SidebarResizer";
import { UserCard } from "./UserCard";
import { useModuleCounters } from "./useModuleCounters.ts";
import type { ModuleNavItem } from "./useModuleNav.ts";
import { useInBrowser } from "@/shared/hooks/useInBrowser";
import { UpdateMark } from "@/shared/updates/UpdateMark";
import { isUnder } from "./is-under.ts";

const SYSTEM_OPEN = "mosaic.nav.system";

export function Sidebar({
  modules,
  onSignOut,
  signingOut,
}: {
  modules: readonly ModuleNavItem[];
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const inBrowser = useInBrowser();
  const stored = inBrowser && window.localStorage.getItem(SYSTEM_OPEN) === "1";
  const [chosen, setChosen] = useState<boolean | null>(null);
  const systemOpen = chosen ?? stored;
  const collapsed = useSidebarCollapsed();
  const counters = useModuleCounters();
  const label = collapsed ? "sr-only" : "truncate";
  const named = (name: string): string | undefined => (collapsed ? name : undefined);

  const entry = (item: NavEntry) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.key}
        href={item.href}
        active={isEntryActive(item, pathname, view)}
        title={named(t(item.key))}
        tour={`nav-${item.key}`}
      >
        <Icon weight="duotone" className="mx-1 size-5 shrink-0" aria-hidden="true" />
        <span className={label}>{t(item.key)}</span>
        {item.key === "today" && <HotCount count={counters.total} dot={collapsed} />}
        {item.key === "settings" && (
          <UpdateMark
            small={collapsed}
            className={collapsed ? "absolute top-1 right-1.5" : "ml-auto"}
          />
        )}
      </NavLink>
    );
  };
  const heading = "text-meta px-2.5 pt-3 pb-1 text-xs font-medium";

  return (
    <aside
      className={cn(
        "bg-background/70 border-border row-span-2 hidden min-h-0 flex-col border-r py-3 lg:flex",
        // above the header, or it would cover the outer half of the separator
        "relative z-10",
        collapsed ? "px-2" : "px-3",
      )}
    >
      <Link
        href="/"
        aria-label={t("home")}
        className={cn(
          "rounded-control mb-3 px-2 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          collapsed && "flex justify-center px-0",
        )}
      >
        {collapsed ? <LogoMark className="size-7" /> : <Logo />}
      </Link>
      <nav
        aria-label={t("menu")}
        className="-mr-2 flex min-h-0 flex-1 flex-col gap-px overflow-y-auto pr-2 [scrollbar-gutter:stable]"
      >
        {[HOME, CHAT, TODAY, CALENDAR, ...PLATFORM, SETTINGS].map(entry)}
        <button
          type="button"
          onClick={openPalette}
          data-tour="nav-search"
          {...(collapsed && { title: t("search") })}
          className={cn(rowClass(false), "text-left", collapsed && "justify-center px-0")}
        >
          <MagnifyingGlass weight="duotone" className="mx-1 size-5 shrink-0" aria-hidden="true" />
          <span className={cn("flex-1", collapsed && "sr-only")}>{t("search")}</span>
          {!collapsed && (
            <kbd className="border-border text-meta rounded-small border px-1.5 py-0.5 font-mono text-[11px]">
              ⌘K
            </kbd>
          )}
        </button>

        <div data-tour="nav-modules" className="flex shrink-0 flex-col gap-px">
          <h2 className={collapsed ? "border-border mx-2 my-2 border-t" : heading}>
            <span className={cn(collapsed && "sr-only")}>{t("modules")}</span>
          </h2>
          {modules.map((module) => {
            if (!collapsed) return <SidebarModule key={module.slug} module={module} />;
            if (module.sections.length > 0)
              return <SidebarModuleFlyout key={module.slug} module={module} />;
            const { slug, href, label: name, icon: Icon, color } = module;
            return (
              <NavLink
                key={slug}
                href={href}
                active={isUnder(pathname, href)}
                title={name}
                tour={`module:${slug}`}
              >
                <ModuleTile color={color}>
                  <Icon weight="duotone" className="size-4" />
                </ModuleTile>
                <span className="sr-only">{name}</span>
                <HotCount count={counters.of(slug)} dot />
              </NavLink>
            );
          })}
          <NavLink href="/settings/modules" active={false} title={named(t("manage"))}>
            <SquaresFour weight="duotone" className="mx-1 size-5 shrink-0" aria-hidden="true" />
            <span className={label}>{t("manage")}</span>
          </NavLink>
        </div>

        <button
          type="button"
          aria-expanded={systemOpen}
          onClick={() => {
            window.localStorage.setItem(SYSTEM_OPEN, systemOpen ? "0" : "1");
            setChosen(!systemOpen);
          }}
          {...(collapsed && { title: t("system") })}
          className={cn(
            heading,
            "hover:text-foreground flex shrink-0 items-center gap-1.5 rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
            collapsed && "justify-center px-0",
          )}
        >
          <CaretDown
            weight="bold"
            className={cn("size-3 transition-transform", !systemOpen && "-rotate-90")}
            aria-hidden="true"
          />
          <span className={cn(collapsed && "sr-only")}>{t("system")}</span>
        </button>
        {systemOpen && SYSTEM.map(entry)}
      </nav>
      <ModuleSlot
        slot="sidebar.footer"
        props={{ collapsed }}
        className="flex flex-col gap-1.5 px-1 pt-2"
      />
      <div className="pt-1">
        <BudgetMeter compact={collapsed} />
      </div>
      <div className="border-border mt-1 border-t pt-1">
        <UserCard collapsed={collapsed} onSignOut={onSignOut} signingOut={signingOut} />
      </div>
      {!collapsed && <SidebarResizer />}
    </aside>
  );
}
