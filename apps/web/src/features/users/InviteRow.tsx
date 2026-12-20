"use client";

import { type Invite, revokeInviteMutation } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import { Prohibit, Ticket } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useRefreshAccounts } from "./useRefreshAccounts";

export function InviteRow({ invite }: { invite: Invite }) {
  const t = useTranslations("users.invites");
  const format = useFormatter();
  const refresh = useRefreshAccounts();
  const revoke = useMutation({
    ...revokeInviteMutation(),
    meta: { success: t("revoked") },
    onSuccess: refresh,
  });
  const name = invite.label || t("unnamed");
  const ask = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: t("revokeTitle", { name }),
      description: t("revokeText"),
      destructive: true,
    });
    if (confirmed) revoke.mutate({ path: { id: invite.id } });
  };

  return (
    <li className="border-border flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0">
      <span className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center">
        <Ticket weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-meta text-xs">
          <span className="font-mono">{invite.prefix}...</span>
          {" · "}
          {invite.profileName !== null && `${invite.profileName} · `}
          {t("used", { uses: invite.uses, max: invite.maxUses })}
          {" · "}
          {t("until", {
            date: format.dateTime(new Date(invite.expiresAt), {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }),
          })}
        </p>
      </div>
      <Badge variant={invite.state === "active" ? "secondary" : "outline"}>
        {t(`state.${invite.state}`)}
      </Badge>
      {invite.state === "active" && (
        <Button variant="ghost" size="sm" loading={revoke.isPending} onClick={() => void ask()}>
          <Prohibit weight="bold" aria-hidden="true" />
          {t("revoke")}
        </Button>
      )}
    </li>
  );
}
