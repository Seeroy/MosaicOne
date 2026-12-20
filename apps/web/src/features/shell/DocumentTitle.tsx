"use client";

import { titleOf, useTitleState } from "@mosaic/ui/lib/page-title";
import { useCrumb } from "./Crumbs";
import type { ModuleNavItem } from "./useModuleNav.ts";

/** React 19 moves the title into the head */
export function DocumentTitle({ modules }: { modules: readonly ModuleNavItem[] }) {
  const crumb = useCrumb(modules);
  const { item, missed } = useTitleState();
  return <title>{titleOf([item, crumb?.leaf, crumb?.label], missed)}</title>;
}
