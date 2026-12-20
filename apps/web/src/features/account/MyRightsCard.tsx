"use client";

import { CheckCircle, MinusCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { RIGHT_SWITCHES } from "@/shared/rights/right-switches.ts";
import { SharedSpend } from "@/shared/rights/SharedSpend";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { MyRightRow } from "./MyRightRow";

/** What the administrator lets this account do; theirs has nothing to list */
export function MyRightsCard() {
  const t = useTranslations("rights");
  const mine = useMyRights();
  if (!mine || mine.administrator) return null;
  const { rights } = mine;

  return (
    <section
      aria-labelledby="rights-title"
      className="bg-surface-solid rounded-card ring-border flex flex-col gap-4 p-5 shadow-sm ring-1"
    >
      <div className="flex flex-col gap-1">
        <h2 id="rights-title" className="text-lg font-semibold">
          {t("mine.title")}
        </h2>
        <p className="text-muted-foreground text-[13px]">{t("mine.text")}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {RIGHT_SWITCHES.map(({ key, icon }) => (
          <MyRightRow
            key={key}
            icon={icon}
            title={t(`switch.${key}.title`)}
            state={t(rights[key] ? "mine.allowed" : "mine.denied")}
            mark={rights[key] ? CheckCircle : MinusCircle}
            allowed={rights[key]}
          />
        ))}
      </ul>
      {rights.shared.models.length > 0 ? (
        <SharedSpend spentRub={mine.sharedSpentRub} capRub={rights.shared.monthlyRub} />
      ) : (
        <p className="text-muted-foreground text-[13px]">{t("mine.noShared")}</p>
      )}
    </section>
  );
}
