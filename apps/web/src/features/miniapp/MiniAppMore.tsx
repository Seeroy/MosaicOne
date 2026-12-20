"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import { Card } from "@mosaic/ui/components/ui/card";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { coreMobileTabs } from "@/features/shell/mobile-tabs.ts";
import { AccountLink } from "@/features/shell/AccountLink";
import { useModuleCounters } from "@/features/shell/useModuleCounters.ts";
import { useModuleNav } from "@/features/shell/useModuleNav.ts";
import { UpdateMark } from "@/shared/updates/UpdateMark";
import { MiniAppRow } from "./MiniAppRow";

export function MiniAppMore() {
  const t = useTranslations("nav");
  const modules = useModuleNav();
  const counters = useModuleCounters();
  return (
    <div className="p-4">
      <h1 className="mb-3 text-xl font-semibold">{t("more")}</h1>
      <Card className="mb-3 gap-0 p-1">
        <nav aria-label={t("menu")} className="flex flex-col">
          {coreMobileTabs("miniapp", t).map(({ id, href, label, icon }) => (
            <MiniAppRow
              key={id}
              href={href}
              label={label}
              icon={icon}
              mark={id === "settings" && <UpdateMark />}
            />
          ))}
          <MiniAppRow
            href="/settings/appearance#mobile-navigation"
            label={t("customizeMobile")}
            icon={SlidersHorizontal}
          />
        </nav>
      </Card>
      <AccountLink className="mb-3" />
      {modules.length > 0 && (
        <Card className="gap-0 p-1">
          <nav aria-label={t("modules")} className="flex flex-col">
            {modules.map(({ slug, href, label, icon, sections }) => (
              <Fragment key={slug}>
                <MiniAppRow href={href} label={label} icon={icon} />
                {sections.map((section) => (
                  <MiniAppRow
                    key={section.href}
                    href={section.href}
                    label={section.label}
                    icon={section.icon}
                    count={counters.section(slug, section.counter)}
                    nested
                  />
                ))}
              </Fragment>
            ))}
          </nav>
        </Card>
      )}
    </div>
  );
}
