"use client";

import {
  type AccountRights,
  listRightsProfilesOptions,
  type ManagedAccount,
  setAccountRightsMutation,
} from "@mosaic/api-client";
import { EditorDialog } from "@mosaic/ui/components/editor-dialog";
import { EditorMark } from "@mosaic/ui/components/editor-mark";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Label } from "@mosaic/ui/components/ui/label";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { accountName } from "../account-name.ts";
import { useRefreshAccounts } from "../useRefreshAccounts";
import { canSaveRights, sameRights } from "./rights-check.ts";
import { RightsFields } from "./RightsFields";

export function AccountRightsDialog({
  account,
  rights,
  onClose,
}: {
  account: ManagedAccount;
  rights: AccountRights;
  onClose: () => void;
}) {
  const t = useTranslations("users.rights");
  const id = useId();
  const refresh = useRefreshAccounts();
  const profiles = useQuery(listRightsProfilesOptions());
  const [draft, setDraft] = useState(rights);
  // a new profile of the picker remounts the fields, which keep typed text of their own
  const [filled, setFilled] = useState(0);
  const name = accountName(account);
  const save = useMutation({
    ...setAccountRightsMutation(),
    meta: { ...INLINE_ERROR, success: t("saved", { name }) },
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  });
  const send = (): void => save.mutate({ path: { id: account.id }, body: { rights: draft } });
  const fill = (profileId: string): void => {
    const found = profiles.data?.items.find((item) => item.id === profileId);
    const next = found?.rights ?? profiles.data?.standard;
    if (!next) return;
    setDraft(next);
    setFilled((count) => count + 1);
  };

  return (
    <EditorDialog
      open
      onClose={onClose}
      mark={
        <EditorMark>
          <SlidersHorizontal weight="duotone" />
        </EditorMark>
      }
      label={t("title")}
      name={name}
      dirty={!sameRights(draft, rights)}
      saving={save.isPending}
      canSave={canSaveRights(draft)}
      onSave={send}
    >
      <h2 className="text-2xl font-semibold tracking-tight">{name}</h2>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{t("fill")}</Label>
        <SelectField
          id={id}
          value={null}
          placeholder={t("fillPlaceholder")}
          onValueChange={fill}
          options={[
            { value: "standard", label: t("standard") },
            ...(profiles.data?.items.map((item) => ({ value: item.id, label: item.name })) ?? []),
          ]}
        />
      </div>
      <RightsFields key={filled} value={draft} onChange={setDraft} />
      {save.isError && <StepUpGate error={save.error} onOpened={send} />}
    </EditorDialog>
  );
}
