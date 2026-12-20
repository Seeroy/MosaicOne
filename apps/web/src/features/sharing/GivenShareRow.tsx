"use client";

import { PersonAvatar } from "@mosaic/ui/components/person-avatar";
import type { GivenShare } from "@mosaic/api-client";
import { confirmDialog } from "@mosaic/ui/modals";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowUUpLeft, ShareNetwork, UserMinus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { GivenShareControls } from "./GivenShareControls";
import { useShareActions } from "./useShareActions";

/** One person who has access to a thing of this account, or who was offered it */
export function GivenShareRow({
  share,
  withThing = true,
  canRaise = true,
}: {
  share: GivenShare;
  /** the kind lets the other side change it, so a reader may be raised to an editor */
  canRaise?: boolean;
  /** the dialog of one thing already says which it is */
  withThing?: boolean;
}) {
  const t = useTranslations("sharing");
  const locale = useLanguage();
  const actions = useShareActions();
  const offered = share.state === "offered";
  const title = share.title ?? t("untitled");

  const revoke = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: t(offered ? "withdrawConfirm" : "revokeConfirm", { name: share.recipient.name }),
      confirmLabel: t(offered ? "withdraw" : "revoke"),
      destructive: true,
    });
    if (confirmed) actions.revoke.mutate({ path: { id: share.id } });
  };

  return (
    <li className="bg-surface-solid border-border rounded-control flex flex-wrap items-center gap-3 border px-3.5 py-3 shadow-sm">
      {withThing && (
        <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
          <ShareNetwork weight="duotone" className="size-5" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-[15px] leading-snug font-medium">
          <PersonAvatar
            name={share.recipient.name}
            src={share.recipient.avatar}
            className="size-5 text-[10px]"
          />
          <span className="truncate">{share.recipient.name}</span>
        </p>
        <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug">
          {withThing ? `${share.kindTitle[locale]} «${title}» · ` : ""}
          {offered ? t("waiting") : t(share.level === "write" ? "canEdit" : "readOnly")}
        </p>
      </div>
      {offered && <Badge variant="secondary">{t("waiting")}</Badge>}
      <Button size="sm" variant="ghost" onClick={() => void revoke()}>
        {offered ? (
          <ArrowUUpLeft weight="bold" aria-hidden="true" />
        ) : (
          <UserMinus weight="bold" aria-hidden="true" />
        )}
        {t(offered ? "withdraw" : "revoke")}
      </Button>
      <GivenShareControls share={share} canRaise={canRaise} />
    </li>
  );
}
