"use client";

import type { AccountRights, AccountUsage as Usage } from "@mosaic/api-client";
import { Briefcase, Coins, Robot } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { StorageMeter } from "./StorageMeter";
import { UsageMeter } from "./UsageMeter";

const MIB = 1024 * 1024;

/** what is used up bit by bit, against what the account is given */
export function AccountUsage({ usage, rights }: { usage: Usage; rights: AccountRights }) {
  const t = useTranslations("rights.usage");
  const format = useFormatter();
  const { limits, shared } = rights;
  const amount = (used: number, limit: number): string =>
    t("of", { used: format.number(used), limit: format.number(limit) });

  const reached = (used: number, limit: number): string | undefined =>
    used >= limit ? t("reached") : undefined;

  return (
    <div className="flex flex-col gap-3">
      <StorageMeter
        storage={usage.storage}
        quota={usage.storage.quotaBytes ?? limits.storageMb * MIB}
      />
      <UsageMeter
        icon={Briefcase}
        title={t("jobs")}
        amount={amount(usage.jobs, limits.jobs)}
        used={usage.jobs}
        limit={limits.jobs}
        note={reached(usage.jobs, limits.jobs)}
      />
      <UsageMeter
        icon={Robot}
        title={t("backgroundTasks")}
        amount={amount(usage.backgroundTasks, limits.backgroundTasks)}
        used={usage.backgroundTasks}
        limit={limits.backgroundTasks}
        note={reached(usage.backgroundTasks, limits.backgroundTasks)}
      />
      {shared.models.length > 0 && (
        <UsageMeter
          icon={Coins}
          title={t("tokens")}
          amount={t("of", {
            used: format.number(usage.sharedSpentTokens, { notation: "compact" }),
            limit: format.number(shared.monthlyTokens, { notation: "compact" }),
          })}
          used={usage.sharedSpentTokens}
          limit={shared.monthlyTokens}
          note={reached(usage.sharedSpentTokens, shared.monthlyTokens)}
        />
      )}
    </div>
  );
}
