"use client";

import { logoutMutation } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, Suspense, useEffect, ViewTransition } from "react";
import { leaveHub } from "@/shared/api/leave-hub.ts";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FreshnessNote } from "@/shared/freshness/FreshnessNote";
import { TopProgress } from "@/shared/navigation/TopProgress";
import { PAGE_CHANGE } from "@/shared/navigation/transitions";
import { DocumentTitle } from "./DocumentTitle";
import { CommandPalette } from "@/features/command-palette/CommandPalette";
import { NotificationsLive } from "@/features/notifications/NotificationsLive";
import { useFirstRun } from "@/features/onboarding/useFirstRun.ts";
import { ThemeReport } from "@/features/privacy/ThemeReport";
import { TourHost } from "@/features/tour/TourHost";
import { BotBlockedBanner } from "@/features/telegram-reach/BotBlockedBanner";
import { TimeZoneOffer } from "@/features/time-zone/TimeZoneOffer";
import { Header } from "./Header";
import { TabBar } from "./MobileNav";
import { isChatPath } from "./nav.ts";
import { Sidebar } from "./Sidebar";
import { useSidebarCollapsed } from "./shell-choices.ts";
import { useGoKeys } from "./useGoKeys.ts";
import { useModuleNav } from "./useModuleNav.ts";
import { ShellChatColumn } from "./ShellChatColumn.tsx";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useMutation({ ...logoutMutation(), meta: QUIET_SUCCESS });
  const modules = useModuleNav();
  // the first run goes to the wizard, later nobody is forced there
  const firstRunDone = useFirstRun();
  useEffect(() => {
    if (firstRunDone === false) router.replace("/welcome");
  }, [firstRunDone, router]);

  const nav = useTranslations("nav");
  useGoKeys();
  const collapsed = useSidebarCollapsed();
  const signOut = (): void => {
    // if sign out fails the session is alive, so stay and show why
    logout.mutate({}, { onSuccess: () => leaveHub("/login") });
  };
  // the chat list is its own screen there, a column would repeat it
  const withChats = isChatPath(pathname) && pathname !== "/chats";

  return (
    <div
      className={cn(
        "relative grid h-dvh overflow-clip grid-cols-[minmax(0,1fr)] grid-rows-[52px_minmax(0,1fr)]",
        // the owner's width, capped by the window the way sidebarMax does it
        collapsed
          ? "lg:grid-cols-[64px_minmax(0,1fr)]"
          : "lg:grid-cols-[min(var(--sidebar-width,248px),max(248px,28vw))_minmax(0,1fr)]",
      )}
    >
      {/* lets keyboard users skip the sidebar and header */}
      <a
        href="#content"
        className="bg-surface-solid rounded-control focus-visible:ring-ring sr-only z-[70] px-4 py-2 text-sm font-medium shadow-(--elev-raised) outline-none focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus-visible:ring-2"
      >
        {nav("skip")}
      </a>
      <Suspense>
        <Sidebar modules={modules} onSignOut={signOut} signingOut={logout.isPending} />
        <Header modules={modules} />
      </Suspense>
      <div className="flex min-h-0 min-w-0">
        {withChats && <ShellChatColumn />}
        <main
          id="content"
          tabIndex={-1}
          className="flex min-h-0 min-w-0 flex-1 flex-col outline-none"
        >
          <FreshnessNote />
          <BotBlockedBanner />
          <TimeZoneOffer />
          <ViewTransition default="none" update={PAGE_CHANGE}>
            <div data-tabbar-room className="min-h-0 flex-1">
              {children}
            </div>
          </ViewTransition>
        </main>
      </div>
      <Suspense>
        <TabBar modules={modules} onSignOut={signOut} />
      </Suspense>
      <Suspense>
        <DocumentTitle modules={modules} />
      </Suspense>
      <NotificationsLive />
      <CommandPalette />
      <TourHost />
      <ThemeReport />
      <Suspense>
        <TopProgress />
      </Suspense>
    </div>
  );
}
