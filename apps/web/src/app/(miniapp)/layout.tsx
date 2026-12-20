import type { ReactNode } from "react";
import { MiniAppRoot } from "@/features/miniapp/MiniAppRoot";
import { MiniAppShell } from "@/features/miniapp/MiniAppShell";
import { LocaleSync } from "@/shared/i18n/LocaleSync";

// no server session check, the cookie appears after the Mini App signs in with initData
export const dynamic = "force-dynamic";

export default function MiniAppLayout({ children }: { children: ReactNode }) {
  return (
    <MiniAppRoot>
      <MiniAppShell>
        <LocaleSync />
        {children}
      </MiniAppShell>
    </MiniAppRoot>
  );
}
