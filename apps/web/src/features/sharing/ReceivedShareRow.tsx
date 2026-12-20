"use client";

import type { ReceivedShare } from "@mosaic/api-client";
import { confirmDialog } from "@mosaic/ui/modals";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { PersonAvatar } from "@mosaic/ui/components/person-avatar";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowSquareOut, Check, ShareNetwork, SignOut, X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { MuteSenderButton } from "./MuteSenderButton";
import { useShareActions } from "./useShareActions";

/** One thing another person opened to this account: an offer to answer, or access to use or give up */
export function ReceivedShareRow({ share }: { share: ReceivedShare }) {
  const t = useTranslations("sharing");
  const locale = useLanguage();
  const actions = useShareActions();
  const title = share.title ?? t("untitled");
  const offered = share.state === "offered";

  const leave = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: t("leaveConfirm", { title }),
      confirmLabel: t("leave"),
      destructive: true,
    });
    if (confirmed) actions.leave.mutate({ path: { id: share.id } });
  };

  return (
    <li className="bg-surface-solid border-border rounded-control flex flex-col gap-3 border p-3.5 shadow-sm">
      <div className="flex items-start gap-3.5">
        <span className="bg-accent-soft text-accent-text rounded-small grid size-10 shrink-0 place-items-center">
          <ShareNetwork weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-snug font-medium">{title}</p>
          <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug">
            {share.kindTitle[locale]} ·{" "}
            <span className="inline-flex items-center gap-1 align-bottom">
              <PersonAvatar
                name={share.owner.name}
                src={share.owner.avatar}
                className="size-4 text-[8px]"
              />
              {t("from", { name: share.owner.name })}
            </span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{t(share.level === "write" ? "canEdit" : "readOnly")}</Badge>
            {offered && <Badge variant="secondary">{t("waiting")}</Badge>}
            {!offered && (
              <Badge variant="outline">
                {share.assistant ? t("assistantSeen") : t("assistantHidden")}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {offered ? (
            <>
              <Button
                size="sm"
                loading={actions.accept.isPending}
                onClick={() => actions.accept.mutate({ path: { id: share.id } })}
              >
                <Check weight="bold" aria-hidden="true" />
                {t("accept")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                loading={actions.decline.isPending}
                onClick={() => actions.decline.mutate({ path: { id: share.id } })}
              >
                <X weight="bold" aria-hidden="true" />
                {t("decline")}
              </Button>
            </>
          ) : (
            <>
              {!share.suspended && (
                <Button
                  size="sm"
                  variant="secondary"
                  render={
                    <Link href={share.space === "core" ? "/calendar" : `/m/${share.space}`} />
                  }
                >
                  <ArrowSquareOut weight="bold" aria-hidden="true" />
                  {t("open")}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => void leave()}>
                <SignOut weight="bold" aria-hidden="true" />
                {t("leave")}
              </Button>
            </>
          )}
        </div>
      </div>
      {offered && <MuteSenderButton sender={share.owner} />}
      {share.suspended && <NoteBox tone="warn">{t("suspended")}</NoteBox>}
    </li>
  );
}
