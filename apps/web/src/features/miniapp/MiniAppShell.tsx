"use client";

import { DotsThreeOutline } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, Suspense, useEffect, ViewTransition } from "react";
import { markOpened } from "@/features/miniapp/launch.ts";
import { useFirstRun } from "@/features/onboarding/useFirstRun.ts";
import { ThemeReport } from "@/features/privacy/ThemeReport";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { TourHost } from "@/features/tour/TourHost";
import { BotBlockedBanner } from "@/features/telegram-reach/BotBlockedBanner";
import { TimeZoneOffer } from "@/features/time-zone/TimeZoneOffer";
import { NotificationsLive } from "@/features/notifications/NotificationsLive";
import { useNotifications } from "@/features/notifications/useNotifications.ts";
import { FreshnessNote } from "@/shared/freshness/FreshnessNote";
import { isMiniAppRoot } from "@/shared/telegram/paths.ts";
import { FloatingTabBar } from "@/shared/tabbar/FloatingTabBar";
import { tabClass } from "@/shared/tabbar/tab-class.ts";
import { UpdateMark } from "@/shared/updates/UpdateMark";
import { TopProgress } from "@/shared/navigation/TopProgress";
import { PAGE_CHANGE, PAGE_LINK } from "@/shared/navigation/transitions";
import { useBackButton } from "@/shared/telegram/useMiniApp";

import { activeMobileTab } from "@/features/shell/mobile-tabs.ts";
import { MobileTabLinks } from "@/features/shell/MobileTabLinks";
import { useMobileTabs } from "@/features/shell/useMobileTabs.ts";
import { useModuleNav } from "@/features/shell/useModuleNav.ts";

export function MiniAppShell({ children }: { children: ReactNode }) {
  const t = useTranslations("miniApp.tabs");
  const pathname = usePathname();
  const router = useRouter();
  const { unread } = useNotifications();
  const view = useSearchParams().get("view");
  const { tabs, showLabels } = useMobileTabs("miniapp", useModuleNav());
  const active = activeMobileTab(tabs, pathname, view);
  const moreActive = active < 0;
  const root = isMiniAppRoot(pathname) || tabs.some(({ href }) => href === pathname);
  useBackButton(root ? null : router.back);
  // a launch that lands elsewhere must not redirect a later press on the chat
  useEffect(() => {
    if (pathname !== "/tma") markOpened();
  }, [pathname]);
  // somebody who just joined starts with their first run; the wizard of the installation stays on the web
  const administrator = useIsAdministrator();
  const firstRunDone = useFirstRun();
  useEffect(() => {
    if (administrator === false && firstRunDone === false) router.replace("/welcome");
  }, [administrator, firstRunDone, router]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <title>MosaicOne</title>
      <ThemeReport />
      <NotificationsLive />
      <FreshnessNote />
      <BotBlockedBanner />
      <TimeZoneOffer />
      <main data-tabbar-room className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <ViewTransition
          name="miniapp-page"
          default="none"
          update={PAGE_CHANGE}
          share={PAGE_CHANGE}
          enter={PAGE_CHANGE}
          exit={PAGE_CHANGE}
        >
          <div key={pathname} className="miniapp-page flex min-h-0 flex-1 flex-col">
            {children}
          </div>
        </ViewTransition>
      </main>
      <FloatingTabBar
        frame="miniapp"
        label={t("label")}
        tour="miniapp-tabs"
        count={tabs.length + 1}
        active={moreActive ? tabs.length : active}
      >
        <MobileTabLinks tabs={tabs} active={active} unread={unread} showLabels={showLabels} />
        <Link
          href="/tma/more"
          transitionTypes={PAGE_LINK}
          data-tour="nav-more"
          aria-current={pathname === "/tma/more" ? "page" : undefined}
          className={tabClass(moreActive)}
        >
          <DotsThreeOutline
            weight={moreActive ? "fill" : "duotone"}
            className="size-5"
            aria-hidden="true"
          />
          <span className={showLabels ? undefined : "sr-only"}>{t("more")}</span>
          {unread > 0 && !tabs.some(({ id }) => id === "notifications") && (
            <span
              className="bg-primary absolute top-2 left-1/2 ml-2 size-1.5 rounded-full"
              aria-hidden="true"
            />
          )}
          <UpdateMark small className="absolute top-1 right-2" />
        </Link>
      </FloatingTabBar>
      <TourHost />
      <Suspense>
        <TopProgress />
      </Suspense>
    </div>
  );
}
