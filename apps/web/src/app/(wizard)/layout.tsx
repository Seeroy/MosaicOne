import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getServerSession } from "@/shared/api/server-session";
import { LocaleSync } from "@/shared/i18n/LocaleSync";

// the wizard needs a session like every screen, but not the frame of the app around it
export const dynamic = "force-dynamic";

export default async function WizardLayout({ children }: { children: ReactNode }) {
  if (!(await getServerSession())) redirect("/login");
  return (
    <>
      <LocaleSync />
      {children}
    </>
  );
}
