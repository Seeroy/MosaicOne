"use client";

import { Eye, HardDrives, Plugs, PuzzlePiece } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { HelloCard } from "./HelloCard.tsx";

/** What a person gets and what the one who runs the server can see, before anything is asked of them */
export function HelloStep() {
  const t = useTranslations("onboarding.hello");
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      <HelloCard icon={PuzzlePiece} title={t("modules.title")} text={t("modules.text")} />
      <HelloCard icon={Plugs} title={t("ai.title")} text={t("ai.text")} />
      <HelloCard icon={Eye} title={t("sees.title")} text={t("sees.text")} />
      <HelloCard icon={HardDrives} title={t("server.title")} text={t("server.text")} />
    </ul>
  );
}
