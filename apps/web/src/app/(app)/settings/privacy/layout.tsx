import type { ReactNode } from "react";
import { AdminPage } from "@/shared/access/AdminPage";

export default function Layout({ children }: { children: ReactNode }) {
  return <AdminPage>{children}</AdminPage>;
}
