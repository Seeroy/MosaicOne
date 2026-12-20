"use client";

import { Bell } from "@phosphor-icons/react";
import { Popover, PopoverContent, PopoverTrigger } from "@mosaic/ui/components/ui/popover";
import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { InboxPanel } from "./InboxPanel";
import { inbox, useInboxOpen } from "./inbox-store.ts";
import { useNotifications } from "./useNotifications.ts";
import { useInBrowser } from "@/shared/hooks/useInBrowser";

export function InboxBell() {
  const t = useTranslations("notifications");
  const open = useInboxOpen();
  const counted = useNotifications().unread;
  // a late hydrating header already has the count while the server rendered none
  const hydrated = useInBrowser();
  const unread = hydrated ? counted : 0;
  const pathname = usePathname();
  const asked = useSearchParams().has("inbox");

  // links from Telegram or browser push come with `?inbox`
  useEffect(() => {
    if (!asked) return;
    inbox.set(true);
    // change only the URL, so the screen below does not reload
    window.history.replaceState(null, "", pathname);
  }, [asked, pathname]);

  return (
    <Popover open={open} onOpenChange={(next) => inbox.set(next)}>
      <PopoverTrigger
        aria-label={unread > 0 ? `${t("bell")}: ${unread}` : t("bell")}
        title={t("title")}
        className="text-muted-foreground hover:bg-surface-warm hover:text-foreground data-popup-open:bg-accent-soft data-popup-open:text-accent-text relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring lg:size-9"
      >
        <Bell weight="duotone" className="size-5" />
        {unread > 0 && (
          // the key replays the animation on every new notification
          <span
            key={unread}
            aria-hidden="true"
            className="bg-danger ring-background absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[10px] leading-none font-semibold text-background ring-2 motion-safe:animate-pop-in lg:top-0 lg:right-0"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t("title")}
        className="flex max-h-[min(520px,calc(100dvh-80px))] w-[min(400px,calc(100vw-16px))] flex-col overflow-hidden"
      >
        <InboxPanel onNavigate={() => inbox.set(false)} />
      </PopoverContent>
    </Popover>
  );
}
