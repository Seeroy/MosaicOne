"use client";

import { MagnifyingGlass, SignOut, SlidersHorizontal, SquaresFour } from "@phosphor-icons/react";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { openPalette } from "@/features/command-palette/open-palette.ts";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { ThemeToggle } from "@/shared/theme/ThemeToggle";
import { AccountLink } from "./AccountLink";
import { BudgetMeter } from "./BudgetMeter";
import { HotCount } from "./HotCount";
import { SheetSections } from "./SheetSections";
import { useModuleCounters } from "./useModuleCounters.ts";
import { isEntryActive, SYSTEM } from "./nav.ts";
import { activeMobileTab, coreMobileTabs, type MobileTab } from "./mobile-tabs.ts";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { UpdateMark } from "@/shared/updates/UpdateMark";
import type { ModuleNavItem } from "./useModuleNav.ts";
import { isUnder } from "./is-under.ts";

const CARD =
  "bg-surface-solid border-border shadow-(--elev-card) rounded-control border outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:border-primary";

export function MoreSheet({
  open,
  onOpenChange,
  modules,
  onSignOut,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modules: readonly ModuleNavItem[];
  onSignOut: () => void;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const counters = useModuleCounters();
  const close = (): void => onOpenChange(false);
  const shortcuts = coreMobileTabs("web", t);
  const active = activeMobileTab(shortcuts, pathname, view);

  const card = (item: MobileTab, here: boolean) => {
    const Icon = item.icon;
    return (
      <Link
        key={item.id}
        href={item.href}
        onClick={close}
        transitionTypes={PAGE_LINK}
        aria-current={here ? "page" : undefined}
        className={`${CARD} group flex min-h-12 items-center gap-3 px-3 text-sm`}
      >
        <Icon
          weight="duotone"
          className="text-muted-foreground group-aria-[current=page]:text-accent-text size-5 shrink-0"
          aria-hidden="true"
        />
        <span className="truncate">{item.label}</span>
        {item.id === "settings" && <UpdateMark className="ml-auto" />}
      </Link>
    );
  };
  const heading = "text-meta px-1 text-xs font-medium";

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="top-auto bottom-0 flex max-h-[85dvh] max-w-full translate-y-0 flex-col gap-3 overflow-y-auto rounded-b-none pb-[calc(1rem+env(safe-area-inset-bottom))] sm:max-w-md">
        <DialogTitle>{t("more")}</DialogTitle>
        <div className="grid grid-cols-2 gap-2">
          {shortcuts.map((item, index) => card(item, index === active))}
        </div>
        <Link
          href="/settings/appearance#mobile-navigation"
          onClick={close}
          className={`${CARD} flex min-h-12 items-center gap-3 px-3 text-sm`}
        >
          <SlidersHorizontal
            weight="duotone"
            className="text-muted-foreground size-5"
            aria-hidden="true"
          />
          {t("customizeMobile")}
        </Link>
        <AccountLink onNavigate={close} />
        <Button
          variant="outline"
          className="h-12 justify-start"
          onClick={() => {
            close();
            openPalette();
          }}
        >
          <MagnifyingGlass weight="duotone" />
          {t("search")}
        </Button>

        <h2 className={heading}>{t("modules")}</h2>
        <div className="grid grid-cols-3 gap-2">
          {modules.map(({ slug, href, label, icon: Icon, color }) => {
            const look = `${CARD} relative flex min-h-20 min-w-0 flex-col items-center justify-center gap-1.5 px-1 text-xs`;
            const tile = (
              <>
                <ModuleTile color={color} className="size-9">
                  <Icon weight="duotone" className="size-5" />
                </ModuleTile>
                <span className="max-w-full truncate">{label}</span>
              </>
            );
            return (
              <Link
                key={href}
                href={href}
                onClick={close}
                transitionTypes={PAGE_LINK}
                aria-current={isUnder(pathname, href) ? "page" : undefined}
                className={look}
              >
                {tile}
                <HotCount count={counters.of(slug)} className="absolute top-1.5 right-2" />
              </Link>
            );
          })}
          <Link
            href="/settings/modules"
            onClick={close}
            transitionTypes={PAGE_LINK}
            className={`${CARD} text-muted-foreground flex min-h-20 min-w-0 flex-col items-center justify-center gap-1.5 px-1 text-xs`}
          >
            <SquaresFour weight="duotone" className="size-6" aria-hidden="true" />
            <span className="max-w-full truncate">{t("manage")}</span>
          </Link>
        </div>
        {modules
          .filter((module) => module.sections.length > 0)
          .map((module) => (
            <SheetSections key={module.slug} module={module} onNavigate={close} />
          ))}

        <h2 className={heading}>{t("system")}</h2>
        <div className="grid grid-cols-2 gap-2">
          {SYSTEM.map((item) =>
            card(
              { ...item, id: item.key, label: t(item.key) },
              isEntryActive(item, pathname, view),
            ),
          )}
        </div>

        <ModuleSlot slot="sidebar.footer" className="flex flex-col gap-1.5" />
        <BudgetMeter onNavigate={close} />
        <div className="flex items-center justify-between gap-2">
          <ThemeToggle />
          <Button variant="ghost" onClick={onSignOut}>
            <SignOut weight="duotone" />
            {t("logout")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
