"use client";

import Link from "next/link";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { tabClass } from "@/shared/tabbar/tab-class.ts";
import { UpdateMark } from "@/shared/updates/UpdateMark";
import { HotCount } from "./HotCount";
import type { MobileTab } from "./mobile-tabs.ts";
import { useModuleCounters } from "./useModuleCounters.ts";

export function MobileTabLinks({
  tabs,
  active,
  unread,
  showLabels,
}: {
  tabs: readonly MobileTab[];
  active: number;
  unread: number;
  showLabels: boolean;
}) {
  const counters = useModuleCounters();
  const hasChat = tabs.some((tab) => tab.id === "chat");
  return tabs.map(({ href, id, label, icon: Icon, slug, counter }, index) => {
    const here = index === active;
    const target = slug ? `module:${slug}` : id === "chats" && !hasChat ? "nav-chat" : `nav-${id}`;
    return (
      <Link
        key={id}
        href={href}
        data-tour={target}
        transitionTypes={PAGE_LINK}
        aria-current={here ? "page" : undefined}
        className={tabClass(here)}
      >
        <Icon weight={here ? "fill" : "duotone"} className="size-5" aria-hidden="true" />
        <span className={showLabels ? "max-w-full truncate px-0.5" : "sr-only"}>{label}</span>
        {slug && (
          <HotCount
            count={counter ? counters.section(slug, counter) : counters.of(slug)}
            dot
            className="top-2 right-[calc(50%-16px)]"
          />
        )}
        {id === "settings" && <UpdateMark small className="absolute top-1 left-1/2 ml-2" />}
        {id === "notifications" && unread > 0 && (
          <span className="bg-primary text-primary-foreground absolute top-0.5 left-1/2 ml-2 grid min-w-4 place-items-center rounded-full px-1 font-mono text-[10px] leading-4">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    );
  });
}
