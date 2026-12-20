"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { createListeners } from "../../shared/hooks/listeners.ts";
import { readFold, writeFold } from "./module-sections.ts";
import { collapsedCookie, readCollapsed } from "./sidebar-collapsed.ts";
import { paintSidebarWidth, parseSidebarWidth, SIDEBAR_KEY } from "./sidebar-width.ts";
import { storedChoice } from "../../shared/hooks/stored-choice.ts";
import type { ModuleNavItem } from "./useModuleNav.ts";

const collapsing = createListeners();
const pinned = storedChoice("mosaic.nav.pinned");
const folds = storedChoice("mosaic.nav.sections");
const width = storedChoice(SIDEBAR_KEY);

const collapsed = (): boolean => readCollapsed(document.cookie);
export const ServerCollapsed = createContext(false);

export const toggleSidebar = (): void => {
  document.cookie = collapsedCookie(!collapsed());
  collapsing.emit();
};
export function useSidebarCollapsed(): boolean {
  const drawn = useContext(ServerCollapsed);
  return useSyncExternalStore(collapsing.subscribe, collapsed, () => drawn);
}

export const setSidebarWidth = (next: number): void => {
  paintSidebarWidth(next);
  width.write(String(next));
};
export const useSidebarWidth = (): number => parseSidebarWidth(width.use());

export const foldModule = (slug: string, open: boolean): void =>
  folds.write(writeFold(folds.read(), slug, open));
export const useModuleFold = (slug: string): boolean | undefined => readFold(folds.use(), slug);

/** Keeps a module explicitly pinned on this device before account layouts */
export function usePinnedModule(modules: readonly ModuleNavItem[]): ModuleNavItem | undefined {
  const slug = pinned.use();
  return modules.find((module) => module.slug === slug);
}
