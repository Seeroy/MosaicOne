import type { ReactNode } from "react";
import { SettingsNav } from "@/features/settings/SettingsNav";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full">
      <SettingsNav />
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}
