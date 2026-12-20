"use client";

import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { AiSwitch } from "./AiSwitch";
import { ConversationSection } from "./ConversationSection";
import { InitiativeSection } from "./InitiativeSection";
import { SearchSectionsSection } from "./SearchSectionsSection";
import { VoiceSection } from "./VoiceSection";
import { WriteSection } from "./WriteSection";

export function BehaviourScreen() {
  const t = useTranslations("aiSettings.behaviour");
  return (
    <SettingsPage subtitle={t("subtitle")}>
      <AiSwitch />
      <WriteSection />
      <ConversationSection />
      <VoiceSection />
      <InitiativeSection />
      <SearchSectionsSection />
    </SettingsPage>
  );
}
