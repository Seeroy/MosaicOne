"use client";

import type { AccountRights } from "@mosaic/api-client";
import { useTranslations } from "next-intl";
import { RIGHT_SWITCHES } from "@/shared/rights/right-switches.ts";

/** A set of rights in one line: the packages, what is switched on and the shared keys */
export function RightsSummary({ rights }: { rights: AccountRights }) {
  const t = useTranslations("rights");
  const parts = [
    rights.modules.mode === "chosen"
      ? t("summary.chosen", { count: rights.modules.slugs.length })
      : t(`summary.${rights.modules.mode}`),
    ...RIGHT_SWITCHES.filter(({ key }) => rights[key]).map(({ key }) => t(`switch.${key}.title`)),
    rights.shared.models.length > 0
      ? t("summary.shared", { cap: rights.shared.monthlyRub })
      : t("summary.noShared"),
    t("summary.storage", { size: rights.limits.storageMb }),
  ];
  return <p className="text-meta text-xs">{parts.join(" · ")}</p>;
}
