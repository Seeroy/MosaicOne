import type { Route } from "next";
import { isAppPath } from "../navigation/app-path.ts";

/** Set by the Mini App frame, so that the server renders the other screens in the same frame */
export const MINI_APP_COOKIE = "mosaic_miniapp";

/** The screens the tab bar leads to; anything deeper shows the native back button */
const MINI_APP_ROOTS = ["/", "/tma", "/chats", "/calendar", "/notifications", "/tma/more"] as const;

export const isMiniAppRoot = (pathname: string): boolean =>
  MINI_APP_ROOTS.some((root) => root === pathname);

/** Only paths inside the app, never another origin */
export function appPathOf(next: unknown): Route | null {
  if (typeof next !== "string" || next === "/tma") return null;
  return isAppPath(next) ? next : null;
}

export type MiniAppTab = (typeof MINI_APP_ROOTS)[number];

/** null for screens under "More" */
export function tabOf(pathname: string): MiniAppTab | null {
  if (pathname === "/") return "/";
  // the main conversation has a different URL in the Mini App
  if (pathname === "/tma" || pathname === "/chat") return "/tma";
  if (pathname === "/chats" || pathname.startsWith("/c/") || pathname.startsWith("/projects/")) {
    return "/chats";
  }
  if (
    pathname === "/calendar" ||
    pathname.startsWith("/calendar/") ||
    pathname === "/tma/calendar"
  ) {
    return "/calendar";
  }
  if (pathname === "/notifications") return "/notifications";
  if (pathname === "/tma/more") return "/tma/more";
  return null;
}
