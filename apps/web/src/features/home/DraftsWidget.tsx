"use client";

import { useTranslations } from "next-intl";
import { AskList } from "@/features/asks/AskList";
import { ModuleDraftList } from "@/features/module-drafts/ModuleDraftList";
import { DraftBanner } from "./DraftBanner";

/** While editing the board it is a placeholder, so no key can confirm a draft */
export function DraftsWidget({ editing }: { editing: boolean }) {
  const t = useTranslations("home.widgets");
  if (editing) return <p className="text-muted-foreground px-1 text-sm">{t("draftsHint")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <DraftBanner />
      <ModuleDraftList mainButton />
      <AskList />
    </div>
  );
}
