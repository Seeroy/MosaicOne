"use client";

import {
  type AccountRights,
  createRightsProfileMutation,
  type RightsProfile,
  updateRightsProfileMutation,
} from "@mosaic/api-client";
import { EditorDialog, editorTitle } from "@mosaic/ui/components/editor-dialog";
import { EditorMark } from "@mosaic/ui/components/editor-mark";
import { IdentificationBadge } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepUpGate } from "@/features/modules/StepUpGate";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { useRefreshAccounts } from "../useRefreshAccounts";
import { canSaveRights, sameRights } from "./rights-check.ts";
import { RightsFields } from "./RightsFields";

/** A named set of rights; without `profile` it is a new one, started from `start` */
export function ProfileDialog({
  profile,
  start,
  onClose,
}: {
  profile: RightsProfile | null;
  start: AccountRights;
  onClose: () => void;
}) {
  const t = useTranslations("users.profiles");
  const refresh = useRefreshAccounts();
  const [name, setName] = useState(profile?.name ?? "");
  const [draft, setDraft] = useState(profile?.rights ?? start);
  const options = {
    meta: { ...INLINE_ERROR, success: t("saved") },
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  };
  const create = useMutation({ ...createRightsProfileMutation(), ...options });
  const update = useMutation({ ...updateRightsProfileMutation(), ...options });
  const save = profile ? update : create;
  const send = (): void => {
    const body = { name: name.trim(), rights: draft };
    if (profile) update.mutate({ path: { id: profile.id }, body });
    else create.mutate({ body });
  };

  return (
    <EditorDialog
      open
      onClose={onClose}
      mark={
        <EditorMark>
          <IdentificationBadge weight="duotone" />
        </EditorMark>
      }
      label={t("label")}
      name={name}
      dirty={name !== (profile?.name ?? "") || !sameRights(draft, profile?.rights ?? start)}
      saving={save.isPending}
      canSave={name.trim() !== "" && canSaveRights(draft)}
      onSave={send}
    >
      <input
        className={editorTitle}
        aria-label={t("name")}
        placeholder={t("namePlaceholder")}
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <RightsFields value={draft} onChange={setDraft} />
      {save.isError && <StepUpGate error={save.error} onOpened={send} />}
    </EditorDialog>
  );
}
