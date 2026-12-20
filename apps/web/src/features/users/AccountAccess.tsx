"use client";

import {
  blockAccountMutation,
  type ManagedAccount,
  unblockAccountMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import { LockKey, LockKeyOpen } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { accountName } from "./account-name.ts";
import { DeleteAccountButton } from "./DeleteAccountButton";
import { useRefreshAccounts } from "./useRefreshAccounts";

/** Blocking, letting back in and removing an account with its data */
export function AccountAccess({ account }: { account: ManagedAccount }) {
  const t = useTranslations("users.accounts");
  const refresh = useRefreshAccounts();
  const name = accountName(account);
  const block = useMutation({
    ...blockAccountMutation(),
    meta: { ...INLINE_ERROR, success: t("blockedToast", { name }) },
    onSuccess: refresh,
  });
  const unblock = useMutation({
    ...unblockAccountMutation(),
    meta: { ...INLINE_ERROR, success: t("unblockedToast", { name }) },
    onSuccess: refresh,
  });
  const blocked = account.blockedAt !== null;
  const change = blocked ? unblock : block;
  const send = (): void => change.mutate({ path: { id: account.id } });
  const ask = async (): Promise<void> => {
    const confirmed =
      blocked ||
      (await confirmDialog({
        title: t("blockTitle", { name }),
        description: t("blockText"),
        destructive: true,
      }));
    if (confirmed) send();
  };

  return (
    <div className="border-border mt-auto flex flex-col gap-2 border-t pt-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={blocked ? "outline" : "destructive"}
          size="sm"
          className="self-start"
          loading={change.isPending}
          onClick={() => void ask()}
        >
          {blocked ? (
            <LockKeyOpen weight="bold" aria-hidden="true" />
          ) : (
            <LockKey weight="bold" aria-hidden="true" />
          )}
          {t(blocked ? "unblock" : "block")}
        </Button>
        <DeleteAccountButton account={account} />
      </div>
      {change.isError && <StepUpGate error={change.error} onOpened={send} />}
    </div>
  );
}
