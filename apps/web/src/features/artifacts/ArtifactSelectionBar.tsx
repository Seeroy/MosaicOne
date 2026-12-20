"use client";

import type { BulkArtifactsBody } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  ArrowCounterClockwise,
  DownloadSimple,
  PushPin,
  PushPinSlash,
  Tag,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { archiveHref } from "./artifact-meta.ts";

export function ArtifactSelectionBar({
  ids,
  trashed,
  busy,
  onRun,
  onPurge,
  onTag,
  onTrash,
  onClear,
}: {
  ids: string[];
  trashed: boolean;
  busy: boolean;
  onRun: (body: BulkArtifactsBody) => void;
  onPurge: () => void;
  onTag: () => void;
  onTrash: () => void;
  onClear: () => void;
}) {
  const t = useTranslations("artifacts");
  return (
    <div
      role="toolbar"
      aria-label={t("selected", { count: ids.length })}
      className="bg-surface-solid border-border-strong sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-control border p-2 shadow-(--elev-raised)"
    >
      <span className="px-2 text-sm font-medium">{t("selected", { count: ids.length })}</span>
      {trashed ? (
        <>
          <Button size="sm" loading={busy} onClick={() => onRun({ action: "restore", ids })}>
            <ArrowCounterClockwise weight="duotone" />
            {t("restore")}
          </Button>
          <Button variant="destructive" size="sm" onClick={onPurge}>
            <Trash weight="duotone" />
            {t("purge")}
          </Button>
        </>
      ) : (
        <>
          <Button size="sm" onClick={() => onRun({ action: "pin", ids })}>
            <PushPin weight="duotone" />
            {t("pin")}
          </Button>
          <Button size="sm" onClick={() => onRun({ action: "unpin", ids })}>
            <PushPinSlash weight="bold" aria-hidden="true" />
            {t("unpin")}
          </Button>
          <Button size="sm" onClick={onTag}>
            <Tag weight="duotone" />
            {t("addTag")}
          </Button>
          <Button size="sm" render={<a href={archiveHref(ids)} download />}>
            <DownloadSimple weight="duotone" />
            {t("downloadZip")}
          </Button>
          <Button variant="destructive" size="sm" loading={busy} onClick={onTrash}>
            <Trash weight="duotone" />
            {t("trash")}
          </Button>
        </>
      )}
      <Button variant="ghost" size="sm" className="ml-auto" onClick={onClear}>
        <X weight="bold" aria-hidden="true" />
        {t("clearSelection")}
      </Button>
    </div>
  );
}
