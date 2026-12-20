"use client";

import type { ReactNode } from "react";
import { ServerCollapsed } from "./shell-choices.ts";

/** Hands the shell what the server read from the cookie, so the first paint matches the choice */
export function SidebarCollapsedProvider({
  collapsed,
  children,
}: {
  collapsed: boolean;
  children: ReactNode;
}) {
  return <ServerCollapsed value={collapsed}>{children}</ServerCollapsed>;
}
