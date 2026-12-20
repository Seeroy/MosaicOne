"use client";

import { Bell, type Icon } from "@phosphor-icons/react";
import { useModuleNav } from "@/features/shell/useModuleNav.ts";

export interface SourceLook {
  icon: Icon;
  /** module tile color, the hub itself uses the accent */
  color: string;
  label: string | null;
}

export function useSourceLook(): (source: string) => SourceLook {
  const modules = useModuleNav();
  return (source) => {
    const module = modules.find((item) => `mod:${item.slug}` === source);
    return module
      ? { icon: module.icon, color: module.color, label: module.label }
      : { icon: Bell, color: "core", label: null };
  };
}
