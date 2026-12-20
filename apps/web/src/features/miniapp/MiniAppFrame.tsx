"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/features/shell/AppShell";
import { MiniAppRoot } from "./MiniAppRoot";
import { MiniAppShell } from "./MiniAppShell";

/** The same cookie in a normal tab gets the web frame back */
export function MiniAppFrame({ children }: { children: ReactNode }) {
  return (
    <MiniAppRoot outside={<AppShell>{children}</AppShell>}>
      <MiniAppShell>{children}</MiniAppShell>
    </MiniAppRoot>
  );
}
