import type { ModuleRegistryEntry } from "@mosaic/api-client";
import { matchScreen } from "../../shared/modules/match-screen.ts";
import { isUnder } from "./is-under.ts";

type Screens = ModuleRegistryEntry["screens"];
type SectionIconName = NonNullable<Screens[number]["nav"]>["icon"];

export interface SectionPlace {
  /** the path of the screen in the manifest */
  path: string;
  href: `/m/${string}`;
  label: string;
  icon: SectionIconName;
  counter: string | undefined;
}

/** A single screen in navigation is the module itself */
export function sectionsOf(slug: string, screens: Screens, locale: string): SectionPlace[] {
  const named = screens.flatMap((screen) =>
    screen.nav ? [{ path: screen.path, nav: screen.nav }] : [],
  );
  if (named.length < 2) return [];
  return named
    .toSorted((a, b) => a.nav.order - b.nav.order)
    .map(({ path, nav }) => ({
      path,
      href: path === "/" ? (`/m/${slug}` as const) : (`/m/${slug}${path}` as const),
      label: locale === "en" ? nav.title.en : nav.title.ru,
      icon: nav.icon,
      counter: nav.counter,
    }));
}

/** Ignores trailing params, so an open item keeps its section active */
export function sectionPathAt(
  module: { href: string; screens: Screens },
  pathname: string,
): string | null {
  if (!isUnder(pathname, module.href)) return null;
  const segments = pathname.slice(module.href.length).split("/").filter(Boolean);
  const found = matchScreen(module.screens, segments);
  if (!found) return null;
  return found.screen.path.replace(/(\/:[^/]+)+$/, "") || "/";
}

/** `tasks=1,notes=0`: modules the owner opened or folded */
export function readFold(stored: string | null, slug: string): boolean | undefined {
  const found = stored?.split(",").find((pair) => pair.startsWith(`${slug}=`));
  return found === undefined ? undefined : found.endsWith("=1");
}

export function writeFold(stored: string | null, slug: string, open: boolean): string {
  const others = (stored ?? "")
    .split(",")
    .filter((pair) => pair !== "" && !pair.startsWith(`${slug}=`));
  return [...others, `${slug}=${open ? "1" : "0"}`].join(",");
}
