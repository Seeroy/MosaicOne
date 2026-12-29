import {
  Brain,
  CalendarBlank,
  ChartBar,
  ChatCircle,
  ClockCounterClockwise,
  Files,
  FolderSimple,
  Gear,
  House,
  ListChecks,
  Sun,
  type Icon,
} from "@phosphor-icons/react";
import { isUnder } from "./is-under.ts";

export interface NavEntry {
  key:
    | "home"
    | "chat"
    | "today"
    | "calendar"
    | "projects"
    | "artifacts"
    | "memory"
    | "jobs"
    | "usage"
    | "journal"
    | "settings";
  href:
    | "/"
    | "/chat"
    | "/chats"
    | "/calendar?view=day"
    | "/calendar"
    | "/projects"
    | "/artifacts"
    | "/memory"
    | "/settings"
    | "/settings/jobs"
    | "/settings/usage"
    | "/settings/audit";
  icon: Icon;
}

export const TODAY: NavEntry = { key: "today", href: "/calendar?view=day", icon: Sun };
export const HOME: NavEntry = { key: "home", href: "/", icon: House };
export const CHAT: NavEntry = { key: "chat", href: "/chat", icon: ChatCircle };
export const CALENDAR: NavEntry = { key: "calendar", href: "/calendar", icon: CalendarBlank };
export const SETTINGS: NavEntry = { key: "settings", href: "/settings", icon: Gear };

export const PLATFORM: readonly NavEntry[] = [
  { key: "projects", href: "/projects", icon: FolderSimple },
  { key: "artifacts", href: "/artifacts", icon: Files },
  { key: "memory", href: "/memory", icon: Brain },
];

export const SYSTEM: readonly NavEntry[] = [
  { key: "jobs", href: "/settings/jobs", icon: ListChecks },
  { key: "usage", href: "/settings/usage", icon: ChartBar },
  { key: "journal", href: "/settings/audit", icon: ClockCounterClockwise },
];

export const isChatPath = (pathname: string): boolean =>
  pathname === "/chat" || pathname === "/chats" || pathname.startsWith("/c/");

/** "today" is the day view of the calendar */
export function isEntryActive(entry: NavEntry, pathname: string, view: string | null): boolean {
  switch (entry.key) {
    case "home":
      return pathname === "/";
    case "chat":
      return isChatPath(pathname);
    case "today":
      return pathname === "/calendar" && view === "day";
    case "calendar":
      return isUnder(pathname, "/calendar") && view !== "day";
    case "projects":
    case "artifacts":
    case "memory":
    case "settings":
      return isUnder(pathname, entry.href);
    case "jobs":
    case "usage":
    case "journal":
      // shortcuts into the settings, which are the current entry there
      return false;
    default:
      return entry.key satisfies never;
  }
}
