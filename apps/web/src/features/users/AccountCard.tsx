"use client";

import type { ManagedAccount } from "@mosaic/api-client";
import { PersonAvatar } from "@mosaic/ui/components/person-avatar";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Card } from "@mosaic/ui/components/ui/card";
import { useFormatter, useTranslations } from "next-intl";
import { AccountAccess } from "./AccountAccess";
import { AccountErrors } from "./AccountErrors";
import { accountName } from "./account-name.ts";
import { AccountSpending } from "./AccountSpending";
import { AccountVolume } from "./AccountVolume";
import { AccountRightsBlock } from "./rights/AccountRightsBlock";

export function AccountCard({ account }: { account: ManagedAccount }) {
  const t = useTranslations("users.accounts");
  const format = useFormatter();
  const administrator = account.role === "administrator";
  const day = (value: Date): string =>
    format.dateTime(value, { day: "numeric", month: "short", year: "numeric" });

  return (
    <li className="flex">
      <Card className="min-w-0 flex-1 gap-4 p-5">
        <div className="flex items-start gap-3">
          <PersonAvatar name={accountName(account)} src={account.avatar} className="size-10" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold">{accountName(account)}</h3>
            {/* without a name or a handle the title already is the number */}
            {(account.name !== null || account.username !== null) && (
              <p className="text-meta truncate font-mono text-xs">
                {account.username !== null && `@${account.username} · `}ID {account.telegramId}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant={administrator ? "default" : "secondary"}>
            {t(`role.${account.role}`)}
          </Badge>
          {account.you && <Badge variant="outline">{t("you")}</Badge>}
          {account.blockedAt !== null && <Badge variant="destructive">{t("blocked")}</Badge>}
        </div>
        <p className="text-muted-foreground text-xs">
          {t("since", { date: day(account.since) })}
          {account.invitedAs ? ` · ${t("invitedAs", { label: account.invitedAs })}` : ""}
          {" · "}
          {account.activeAt === null
            ? t("neverActive")
            : t("active", { date: day(account.activeAt) })}
          {account.blockedAt !== null &&
            ` · ${t("blockedSince", { date: day(account.blockedAt) })}`}
        </p>
        <AccountSpending spend={account.spend} />
        <AccountVolume volume={account.volume} />
        <AccountErrors errors={account.errors} />
        {account.rights && <AccountRightsBlock account={account} rights={account.rights} />}
        {!administrator && <AccountAccess account={account} />}
      </Card>
    </li>
  );
}
