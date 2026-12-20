import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { LoginScreen } from "@/features/auth/LoginScreen";
import { getServerSession } from "@/shared/api/server-session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("login");
  return { title: `${t("documentTitle")} · MosaicOne` };
}

export default async function LoginPage() {
  if (await getServerSession()) redirect("/");
  return <LoginScreen />;
}
