"use client";

import { File as FileIcon, WarningCircle, X } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { formatSize } from "./attachments.ts";
import type { PendingFile } from "./useAttachments.ts";

export function AttachmentChips({
  files,
  onRemove,
}: {
  files: readonly PendingFile[];
  onRemove: (key: string) => void;
}) {
  const t = useTranslations("chat");
  const problemText = (code: string): string => {
    switch (code) {
      case "tooLarge":
      case "ATTACHMENT_TOO_LARGE":
        return t("attach.tooLarge");
      case "tooMany":
      case "TOO_MANY_ATTACHMENTS":
        return t("attach.tooMany");
      case "empty":
      case "ATTACHMENT_UNREADABLE":
        return t("attach.unreadable");
      case "ATTACHMENT_TYPE_NOT_ALLOWED":
        return t("attach.notAllowed");
      default:
        return t("attach.failed");
    }
  };

  return (
    <ul className="flex flex-wrap gap-2 px-1" aria-label={t("attach.list")}>
      {files.map((item) => (
        <li
          key={item.key}
          className={cn(
            "border-border bg-surface-solid flex max-w-56 items-center gap-2 rounded-small border py-1 pr-1 pl-1",
            item.state === "failed" && "border-destructive/60",
          )}
        >
          {item.preview ? (
            // local object URL, nothing for the image optimizer
            // oxlint-disable-next-line nextjs/no-img-element
            <img src={item.preview} alt="" className="size-9 shrink-0 rounded-[6px] object-cover" />
          ) : (
            <span className="bg-surface-warm grid size-9 shrink-0 place-items-center rounded-[6px]">
              {item.state === "failed" ? (
                <WarningCircle
                  weight="duotone"
                  className="text-destructive size-4"
                  aria-hidden="true"
                />
              ) : (
                <FileIcon weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
              )}
            </span>
          )}
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] leading-tight">{item.name}</span>
            <span
              className={cn(
                "truncate font-mono text-[11px] leading-tight",
                item.state === "failed" ? "text-destructive" : "text-meta",
              )}
              role={item.state === "failed" ? "alert" : undefined}
            >
              {item.state === "uploading"
                ? t("attach.uploading")
                : item.state === "failed"
                  ? problemText(item.failure ?? "")
                  : formatSize(item.size)}
            </span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0 pointer-coarse:size-10"
            aria-label={t("attach.remove", { name: item.name })}
            onClick={() => onRemove(item.key)}
          >
            <X weight="bold" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
