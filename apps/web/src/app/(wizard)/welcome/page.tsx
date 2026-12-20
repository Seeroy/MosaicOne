import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OnboardingScreen } from "@/features/onboarding/OnboardingScreen";
import { WelcomeScreen } from "@/features/onboarding/WelcomeScreen";
import { getServerAccount } from "@/shared/api/server-session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("onboarding");
  return { title: `${t("documentTitle")} · MosaicOne` };
}

export default async function WelcomePage() {
  const account = await getServerAccount();
  return account?.role === "administrator" ? <OnboardingScreen /> : <WelcomeScreen />;
}
