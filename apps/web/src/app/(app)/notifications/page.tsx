import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { InboxPanel } from "@/features/notifications/InboxPanel";
import { MINI_APP_COOKIE } from "@/shared/telegram/paths.ts";

/** The web has the bell popover, the Mini App its own tab */
export default async function NotificationsPage() {
  if (!(await cookies()).has(MINI_APP_COOKIE)) redirect("/?inbox=1");
  return <InboxPanel className="mx-auto h-full w-full max-w-[1080px]" />;
}
