import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { MiniAppFrame } from "@/features/miniapp/MiniAppFrame";
import { AppShell } from "@/features/shell/AppShell";
import { SIDEBAR_COLLAPSED_COOKIE } from "@/features/shell/sidebar-collapsed.ts";
import { SidebarCollapsedProvider } from "@/features/shell/SidebarCollapsedProvider";
import { getServerSession } from "@/shared/api/server-session";
import { LocaleSync } from "@/shared/i18n/LocaleSync";
import { ActiveThemeStyle } from "@/shared/theme/ActiveThemeStyle";
import { MINI_APP_COOKIE } from "@/shared/telegram/paths.ts";

// every screen inside the group needs a session; the api checks again on each call
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const miniApp = jar.has(MINI_APP_COOKIE);
  // inside Telegram there is no sign-in screen: the Mini App signs in again from its own root
  if (!(await getServerSession())) redirect(miniApp ? "/tma" : "/login");
  const Frame = miniApp ? MiniAppFrame : AppShell;
  return (
    <SidebarCollapsedProvider collapsed={jar.get(SIDEBAR_COLLAPSED_COOKIE)?.value === "1"}>
      <Frame>
        <LocaleSync />
        <ActiveThemeStyle />
        {children}
      </Frame>
    </SidebarCollapsedProvider>
  );
}
