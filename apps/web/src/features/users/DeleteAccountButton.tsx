"use client";

import { deleteAccountMutation, type ManagedAccount } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { promptDialog } from "@mosaic/ui/modals";
import { Trash } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { accountName, deleteWord } from "./account-name.ts";
import { useRefreshAccounts } from "./useRefreshAccounts";

/** The administrator removes an account: its name is typed in a window, then the second-factor code if it is on */
export function DeleteAccountButton({ account }: { account: ManagedAccount }) {
  const t = useTranslations("users.accounts");
  const refresh = useRefreshAccounts();
  const name = accountName(account);
  const [typed, setTyped] = useState("");
  const remove = useMutation({
    ...deleteAccountMutation(),
    meta: { ...INLINE_ERROR, success: t("deletedToast", { name }) },
    onSuccess: refresh,
  });
  const send = (confirm: string): void =>
    remove.mutate({ path: { id: account.id }, body: { confirm } });
  const ask = async (): Promise<void> => {
    const answer = await promptDialog({
      title: t("deleteTitle", { name }),
      label: t("deleteText", { word: deleteWord(account) }),
      placeholder: t("deleteLabel"),
      confirmLabel: t("deleteConfirm"),
    });
    if (answer === null) return;
    setTyped(answer);
    send(answer);
  };

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        size="sm"
        className="text-destructive self-start"
        loading={remove.isPending}
        onClick={() => void ask()}
      >
        <Trash weight="bold" aria-hidden="true" />
        {t("delete")}
      </Button>
      {remove.isError && <StepUpGate error={remove.error} onOpened={() => send(typed)} />}
    </div>
  );
}
