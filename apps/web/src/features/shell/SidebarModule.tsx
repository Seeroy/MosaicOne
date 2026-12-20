"use client";

import { CaretDown } from "@phosphor-icons/react";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { HotCount } from "./HotCount";
import { NavLink } from "./NavLink";
import { SectionLink } from "./SectionLink";
import { foldModule, useModuleFold } from "./shell-choices.ts";
import { useModuleCounters } from "./useModuleCounters.ts";
import { currentSection, type ModuleNavItem } from "./useModuleNav.ts";
import { isUnder } from "./is-under.ts";

export function SidebarModule({ module }: { module: ModuleNavItem }) {
  const t = useTranslations("nav.sections");
  const pathname = usePathname();
  const counters = useModuleCounters();
  const fold = useModuleFold(module.slug);
  const list = useId();
  const { slug, href, label, icon: Icon, color, sections } = module;
  const inside = isUnder(pathname, href);
  const foldable = sections.length > 0;
  // until the owner chooses, the current module is open
  const open = foldable && (fold ?? inside);
  const current = open ? currentSection(module, pathname) : undefined;
  // counts under the tile are more precise than the one on it
  const counted = open && sections.some((item) => counters.section(slug, item.counter) > 0);
  const toggle = t(open ? "hide" : "show", { name: label });

  const row = (
    <NavLink
      href={href}
      tour={`module:${slug}`}
      active={inside && !current}
      // every row leaves room for the caret, so the counts stand in one column
      className={cn("pr-10", current && "text-foreground font-medium")}
    >
      <ModuleTile color={color}>
        <Icon weight="duotone" className="size-4" />
      </ModuleTile>
      <span className="truncate">{label}</span>
      {!counted && <HotCount count={counters.of(slug)} />}
    </NavLink>
  );
  if (!foldable) return row;
  return (
    <div data-tour="nav-sections" className="flex shrink-0 flex-col gap-px">
      <div className="group/module relative flex flex-col">
        {row}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={list}
          aria-label={toggle}
          title={toggle}
          onClick={() => foldModule(slug, !open)}
          className={cn(
            "text-meta hover:text-foreground hover:bg-surface-warm rounded-small absolute top-[3px] right-[3px] grid size-7 place-items-center outline-none focus-visible:ring-2 focus-visible:ring-ring",
            // a folded caret waits for the pointer or the keyboard, and stays where there is no hover
            !open &&
              "opacity-0 group-hover/module:opacity-100 group-has-[:focus-visible]/module:opacity-100 [@media(hover:none)]:opacity-100",
          )}
        >
          <CaretDown
            weight="bold"
            className={cn(
              "size-3 transition-transform motion-reduce:transition-none",
              !open && "-rotate-90",
            )}
            aria-hidden="true"
          />
        </button>
      </div>
      {/* the line starts at the middle of the tile */}
      <ul
        id={list}
        hidden={!open}
        className="border-border mb-1 ml-6 flex flex-col gap-px border-l pl-2"
      >
        {sections.map((section) => (
          <li key={section.href} className="flex flex-col">
            <SectionLink
              section={section}
              active={current === section}
              count={counters.section(slug, section.counter)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
