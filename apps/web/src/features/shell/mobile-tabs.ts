import { Bell, ChatsCircle, type Icon } from "@phosphor-icons/react";
import type { Route } from "next";
import { tabOf } from "../../shared/telegram/paths.ts";
import { isUnder } from "./is-under.ts";
import { CALENDAR, CHAT, HOME, PLATFORM, SETTINGS, TODAY } from "./nav.ts";

export const MOBILE_TAB_LIMIT = 5;
export const MINI_DEFAULTS = ["home", "chat", "calendar"] as const;

export interface MobileTab {
  id: string;
  href: Route | `/m/${string}`;
  label: string;
  icon: Icon;
  slug?: string;
  counter?: string;
}

const CORE_TABS = [
  HOME,
  CHAT,
  { key: "allChats", href: "/chats", icon: ChatsCircle },
  CALENDAR,
  TODAY,
  { key: "notifications", href: "/notifications", icon: Bell },
  ...PLATFORM,
  SETTINGS,
] as const;

type CoreKey = (typeof CORE_TABS)[number]["key"];

export function coreMobileTabs(
  frame: "web" | "miniapp",
  label: (key: CoreKey) => string,
): MobileTab[] {
  return CORE_TABS.map(({ key, href, icon }) => ({
    id: key === "allChats" ? "chats" : key,
    href: frame === "miniapp" && key === "chat" ? "/tma" : href,
    label: label(key),
    icon,
  }));
}

export function shownTabs(
  available: readonly MobileTab[],
  saved: readonly string[] | null | undefined,
  defaults: readonly string[],
): MobileTab[] {
  const byId = new Map(available.map((tab) => [tab.id, tab]));
  const shown = [...new Set(saved ?? defaults)]
    .flatMap((id) => {
      const tab = byId.get(id);
      return tab ? [tab] : [];
    })
    .slice(0, MOBILE_TAB_LIMIT);
  const home = byId.get("home");
  return shown.length === 0 && home ? [home] : shown;
}

export function activeMobileTab(
  tabs: readonly MobileTab[],
  pathname: string,
  view: string | null,
): number {
  const matches = (id: string) => tabs.findIndex((tab) => tab.id === id);
  const known = tabOf(pathname);
  // "More" lives under /tma, which would otherwise read as the chat
  if (known === "/tma/more") return -1;
  if (known === "/") return matches("home");
  if (known === "/tma") return matches("chat");
  if (known === "/chats") return matches("chats");
  if (known === "/calendar") {
    const day = view === "day" ? matches("today") : -1;
    return day >= 0 ? day : matches("calendar");
  }
  const exact = tabs.findIndex(({ href }) => href === pathname);
  if (exact >= 0) return exact;
  // A named section wins over the root tab of the same installed module
  const closest = tabs
    .filter(({ href }) => isUnder(pathname, href))
    .toSorted((a, b) => b.href.length - a.href.length)[0];
  return closest ? tabs.indexOf(closest) : -1;
}

export function moveTab(ids: readonly string[], index: number, step: -1 | 1): string[] {
  const other = index + step;
  const item = ids[index];
  if (item === undefined || other < 0 || other >= ids.length) return [...ids];
  return ids.toSpliced(index, 1).toSpliced(other, 0, item);
}
