"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useCrumb } from "./Crumbs";
import type { ModuleNavItem } from "./useModuleNav.ts";

export interface ScreenContext {
  path: string;
  label: string;
  dismiss(): void;
}

/** The owner can remove it until another screen opens */
export function useScreenContext(modules: readonly ModuleNavItem[]): ScreenContext | null {
  const t = useTranslations("header");
  const pathname = usePathname();
  const crumb = useCrumb(modules);
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (!crumb || dismissed === pathname) return null;
  const item = pathname.startsWith("/m/") && pathname.split("/").length > 3;
  const name = crumb.leaf ?? crumb.label;
  return {
    path: pathname,
    label: item ? t("context.item", { section: name }) : name,
    dismiss: () => setDismissed(pathname),
  };
}
