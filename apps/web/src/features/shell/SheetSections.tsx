"use client";

import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { HotCount } from "./HotCount";
import { useModuleCounters } from "./useModuleCounters.ts";
import { currentSection, type ModuleNavItem } from "./useModuleNav.ts";

export function SheetSections({
  module,
  onNavigate,
}: {
  module: ModuleNavItem;
  onNavigate: () => void;
}) {
  const t = useTranslations("nav.sections");
  const pathname = usePathname();
  const counters = useModuleCounters();
  const { slug, label, icon: Icon, color, sections } = module;
  const current = currentSection(module, pathname);
  return (
    <nav
      aria-label={t("of", { name: label })}
      className="bg-surface-solid border-border rounded-control shrink-0 border p-1 shadow-(--elev-card)"
    >
      <p className="flex items-center gap-2 px-2 py-1.5 text-xs font-medium">
        <ModuleTile color={color} className="size-6">
          <Icon weight="duotone" className="size-3.5" />
        </ModuleTile>
        <span className="truncate">{label}</span>
      </p>
      <ul>
        {sections.map((section) => (
          <li key={section.href}>
            <Link
              href={section.href}
              onClick={onNavigate}
              transitionTypes={PAGE_LINK}
              aria-current={current === section ? "page" : undefined}
              className="group rounded-small aria-[current=page]:bg-accent-soft flex min-h-11 items-center gap-3 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <section.icon
                weight="duotone"
                className="text-muted-foreground group-aria-[current=page]:text-accent-text size-4 shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{section.label}</span>
              <HotCount count={counters.section(slug, section.counter)} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
