import type { ReactNode } from "react";
import { getServerAccount } from "@/shared/api/server-session";
import { AdminRequired } from "./AdminRequired";

/** The layout of a screen only the administrator has; others never get its code run */
export async function AdminPage({ children }: { children: ReactNode }) {
  const account = await getServerAccount();
  return account?.role === "administrator" ? <>{children}</> : <AdminRequired />;
}
