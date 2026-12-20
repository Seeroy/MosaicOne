"use client";

import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Popover, PopoverContent, PopoverTrigger } from "@mosaic/ui/components/ui/popover";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { HotCount } from "./HotCount";
import { rowClass } from "./NavLink";
import { SectionLink } from "./SectionLink";
import { useModuleCounters } from "./useModuleCounters.ts";
import { currentSection, type ModuleNavItem } from "./useModuleNav.ts";
import { isUnder } from "./is-under.ts";

export function SidebarModuleFlyout({ module }: { module: ModuleNavItem }) {
  const t = useTranslations("nav.sections");
  const pathname = usePathname();
  const counters = useModuleCounters();
  const [open, setOpen] = useState(false);
  const { slug, href, label, icon: Icon, color, sections } = module;
  const inside = isUnder(pathname, href);
  const current = currentSection(module, pathname);
  const close = (): void => setOpen(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        openOnHover
        data-tour={`nav-sections module:${slug}`}
        delay={120}
        aria-label={t("of", { name: label })}
        {...(inside && { "aria-current": "true" as const })}
        className={cn(rowClass(inside), "relative w-full justify-center px-0")}
      >
        <ModuleTile color={color}>
          <Icon weight="duotone" className="size-4" />
        </ModuleTile>
        <HotCount count={counters.of(slug)} dot />
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={10}
        className="flex w-56 flex-col p-1.5"
      >
        <Link
          href={href}
          onClick={close}
          transitionTypes={PAGE_LINK}
          className="rounded-small hover:bg-surface-warm truncate px-2.5 py-1.5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {label}
        </Link>
        <nav aria-label={t("of", { name: label })} className="flex flex-col gap-px">
          {sections.map((section) => (
            <SectionLink
              key={section.href}
              section={section}
              active={current === section}
              count={counters.section(slug, section.counter)}
              onClick={close}
            />
          ))}
        </nav>
      </PopoverContent>
    </Popover>
  );
}
