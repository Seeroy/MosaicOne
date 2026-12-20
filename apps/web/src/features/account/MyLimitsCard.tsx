"use client";

import { useTranslations } from "next-intl";
import { AccountUsage } from "@/shared/rights/AccountUsage";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { PaceList } from "./PaceList";

/** How much this account may use and how much of it is gone; the administrator has no limits */
export function MyLimitsCard() {
  const t = useTranslations("rights.myLimits");
  const mine = useMyRights();
  if (!mine || mine.administrator) return null;

  return (
    <section
      aria-labelledby="limits-title"
      className="bg-surface-solid rounded-card ring-border flex flex-col gap-4 p-5 shadow-sm ring-1"
    >
      <div className="flex flex-col gap-1">
        <h2 id="limits-title" className="text-lg font-semibold">
          {t("title")}
        </h2>
        <p className="text-muted-foreground text-[13px]">{t("text")}</p>
      </div>
      <AccountUsage usage={mine.usage} rights={mine.rights} />
      <PaceList limits={mine.rights.limits} />
    </section>
  );
}
