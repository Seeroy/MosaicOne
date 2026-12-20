"use client";

import { listSharesGivenOptions } from "@mosaic/api-client";
import { NoteBox } from "@mosaic/ui/components/note-box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { GivenShareRow } from "./GivenShareRow";
import { SharePeoplePicker } from "./SharePeoplePicker";
import type { ShareTarget } from "./share-target";

/** what the level the owner may pick means for this kind, in a line */
function noteOf(
  target: ShareTarget,
): "dialog.editNote" | "dialog.editNoteList" | "dialog.editNoteCalendar" | "dialog.readOnlyNote" {
  if (!target.writable) return "dialog.readOnlyNote";
  if (target.kind === "calendar") return "dialog.editNoteCalendar";
  return target.kind === "list" ? "dialog.editNoteList" : "dialog.editNote";
}

/** Who has access to one thing, and whom to offer it to; reading only, taken back at any time */
export function ShareDialog({
  target,
  open,
  onClose,
}: {
  target: ShareTarget;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("sharing");
  const given = useQuery({
    ...listSharesGivenOptions({
      query: { space: target.space, kind: target.kind, resourceId: target.id },
    }),
    enabled: open,
  });
  const items = given.data?.items ?? [];

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("dialog.title", { title: target.title })}</DialogTitle>
          <DialogDescription>{t("dialog.description")}</DialogDescription>
        </DialogHeader>
        <NoteBox>{t(noteOf(target))}</NoteBox>
        <section className="flex flex-col gap-2" aria-labelledby="share-who">
          <h3 id="share-who" className="text-[15px] font-semibold">
            {t("dialog.who")}
          </h3>
          <FailureNotice error={given.error} />
          {given.isSuccess && items.length === 0 && (
            <p className="text-muted-foreground text-sm">{t("dialog.nobody")}</p>
          )}
          <ul className="flex flex-col gap-2">
            {items.map((share) => (
              <GivenShareRow
                key={share.id}
                share={share}
                withThing={false}
                canRaise={target.writable === true}
              />
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2" aria-labelledby="share-add">
          <h3 id="share-add" className="text-[15px] font-semibold">
            {t("dialog.add")}
          </h3>
          <SharePeoplePicker target={target} taken={new Set(items.map((i) => i.recipient.id))} />
        </section>
      </DialogContent>
    </Dialog>
  );
}
