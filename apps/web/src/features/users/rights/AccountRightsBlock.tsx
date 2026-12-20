"use client";

import type { AccountRights, ManagedAccount } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AccountUsage } from "@/shared/rights/AccountUsage";
import { SharedSpend } from "@/shared/rights/SharedSpend";
import { AccountRightsDialog } from "./AccountRightsDialog";
import { RightsSummary } from "./RightsSummary";

export function AccountRightsBlock({
  account,
  rights,
}: {
  account: ManagedAccount;
  rights: AccountRights;
}) {
  const t = useTranslations("users.rights");
  const [open, setOpen] = useState(false);

  return (
    <div className="border-border flex flex-col gap-2 border-t pt-3">
      <RightsSummary rights={rights} />
      {(rights.shared.models.length > 0 || account.sharedSpentRub > 0) && (
        <SharedSpend spentRub={account.sharedSpentRub} capRub={rights.shared.monthlyRub} />
      )}
      <AccountUsage usage={account.usage} rights={rights} />
      <Button size="sm" className="self-start" onClick={() => setOpen(true)}>
        <SlidersHorizontal weight="bold" aria-hidden="true" />
        {t("action")}
      </Button>
      {open && (
        <AccountRightsDialog account={account} rights={rights} onClose={() => setOpen(false)} />
      )}
    </div>
  );
}
