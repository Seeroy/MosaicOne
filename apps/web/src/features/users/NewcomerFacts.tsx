"use client";

import { Gauge, Plugs, PuzzlePiece, ShieldCheck } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { NewcomerFact } from "./NewcomerFact";

/** What holds for every new person, whatever the profile */
export function NewcomerFacts() {
  const t = useTranslations("users.newcomer");
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      <NewcomerFact icon={PuzzlePiece} title={t("modules.title")} text={t("modules.text")} />
      <NewcomerFact icon={Plugs} title={t("ai.title")} text={t("ai.text")} />
      <NewcomerFact icon={Gauge} title={t("limits.title")} text={t("limits.text")} />
      <NewcomerFact icon={ShieldCheck} title={t("admin.title")} text={t("admin.text")} />
    </ul>
  );
}
