"use client";

import type { LinkedRecord } from "@mosaic/api-client";
import { useLeaveEditor } from "@mosaic/ui/components/editor-dialog";
import { RecordLine } from "@mosaic/ui/components/links/record-line";
import { Button } from "@mosaic/ui/components/ui/button";
import { X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { isAppPath } from "@/shared/navigation/app-path";
import { useLocalized } from "./useLocalized.ts";

/** One linked record: opens its card, or says why it cannot, and can always be unlinked */
export function LinkedRow({ item, onUnlink }: { item: LinkedRecord; onUnlink: () => void }) {
  const t = useTranslations("links");
  const localized = useLocalized();
  const leave = useLeaveEditor();
  const router = useRouter();

  const shown = (): Omit<Parameters<typeof RecordLine>[0], "trailing"> => {
    switch (item.state) {
      case "ok": {
        const { path, title } = item;
        const kind = localized(item.kind.title);
        return {
          color: item.kind.tile.color,
          icon: item.kind.icon,
          title,
          subtitle: item.subtitle === undefined ? kind : `${kind} · ${item.subtitle}`,
          faded: item.muted,
          ...(path !== null &&
            isAppPath(path) && {
              label: t("open", { title }),
              onOpen: () => leave(() => router.push(path)),
            }),
        };
      }
      case "gone":
        return {
          color: "core",
          icon: item.kind.icon,
          title: t("gone"),
          subtitle: localized(item.kind.title),
          faded: true,
        };
      case "unavailable":
        return {
          color: "core",
          icon: "warning-circle",
          title: t("unavailable"),
          subtitle: t("unavailableHint"),
          faded: true,
        };
      default:
        return item satisfies never;
    }
  };

  const line = shown();
  return (
    <RecordLine
      {...line}
      trailing={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("unlink", { title: line.title })}
          onClick={onUnlink}
        >
          <X />
        </Button>
      }
    />
  );
}
