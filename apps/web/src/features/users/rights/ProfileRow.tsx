"use client";

import { deleteRightsProfileMutation, type RightsProfile } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import { IdentificationBadge, PencilSimple, Trash } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRefreshAccounts } from "../useRefreshAccounts";
import { RightsSummary } from "./RightsSummary";

export function ProfileRow({ profile, onOpen }: { profile: RightsProfile; onOpen: () => void }) {
  const t = useTranslations("users.profiles");
  const refresh = useRefreshAccounts();
  const remove = useMutation({
    ...deleteRightsProfileMutation(),
    meta: { success: t("removed") },
    onSuccess: refresh,
  });
  const ask = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: t("removeTitle", { name: profile.name }),
      description: t("removeText"),
      destructive: true,
    });
    if (confirmed) remove.mutate({ path: { id: profile.id } });
  };

  return (
    <li className="border-border flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0">
      <span className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center">
        <IdentificationBadge weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
        <p className="truncate text-sm font-medium">{profile.name}</p>
        <RightsSummary rights={profile.rights} />
      </div>
      <Button variant="ghost" size="sm" onClick={onOpen}>
        <PencilSimple weight="bold" aria-hidden="true" />
        {t("edit")}
      </Button>
      <Button variant="ghost" size="sm" loading={remove.isPending} onClick={() => void ask()}>
        <Trash weight="bold" aria-hidden="true" />
        {t("remove")}
      </Button>
    </li>
  );
}
