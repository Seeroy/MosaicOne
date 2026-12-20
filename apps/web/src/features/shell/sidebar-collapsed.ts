// a cookie, not local storage: the server draws the first screen with it
export const SIDEBAR_COLLAPSED_COOKIE = "mosaic.nav.collapsed";
const YEAR_SECONDS = 365 * 24 * 60 * 60;

export function readCollapsed(cookies: string): boolean {
  return cookies.split("; ").includes(`${SIDEBAR_COLLAPSED_COOKIE}=1`);
}

export const collapsedCookie = (collapsed: boolean): string =>
  `${SIDEBAR_COLLAPSED_COOKIE}=${collapsed ? "1" : "0"}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
