"use client";

import { DotsThreeCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useNotifications } from "@/features/notifications/useNotifications.ts";
import { FloatingTabBar } from "@/shared/tabbar/FloatingTabBar";
import { tabClass } from "@/shared/tabbar/tab-class.ts";
import { UpdateMark } from "@/shared/updates/UpdateMark";
import { activeMobileTab } from "./mobile-tabs.ts";
import { MobileTabLinks } from "./MobileTabLinks";
import { MoreSheet } from "./MoreSheet";
import { useMobileTabs } from "./useMobileTabs.ts";
import type { ModuleNavItem } from "./useModuleNav.ts";

export function TabBar({
  modules,
  onSignOut,
}: {
  modules: readonly ModuleNavItem[];
  onSignOut: () => void;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const [more, setMore] = useState(false);
  const { unread } = useNotifications();
  const { tabs, showLabels } = useMobileTabs("web", modules);
  const active = activeMobileTab(tabs, pathname, view);
  const moreActive = more || active < 0;

  return (
    <>
      <FloatingTabBar
        frame="web"
        label={t("menu")}
        count={tabs.length + 1}
        active={moreActive ? tabs.length : active}
        className="lg:hidden"
      >
        <MobileTabLinks
          tabs={tabs}
          active={more ? -1 : active}
          unread={unread}
          showLabels={showLabels}
        />
        <button
          type="button"
          data-tour="nav-more"
          aria-haspopup="dialog"
          aria-expanded={more}
          onClick={() => setMore(true)}
          className={tabClass(moreActive)}
        >
          <DotsThreeCircle
            weight={moreActive ? "fill" : "duotone"}
            className="size-5"
            aria-hidden="true"
          />
          <span className={showLabels ? undefined : "sr-only"}>{t("more")}</span>
          <UpdateMark small className="absolute top-1 left-1/2 ml-2" />
        </button>
      </FloatingTabBar>
      <MoreSheet open={more} onOpenChange={setMore} modules={modules} onSignOut={onSignOut} />
    </>
  );
}
