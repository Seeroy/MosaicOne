"use client";

import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { cn } from "@mosaic/ui/lib/utils";
import { PushPin } from "@phosphor-icons/react";
import { useLocale, useFormatter, useTranslations } from "next-intl";
import { downloadHref, formatBytes, KIND_ICON } from "./artifact-meta.ts";
import { SourceBadge } from "./SourceBadge";
import { ArtifactTags } from "./ArtifactTags";
import type { ItemProps } from "./item-props.ts";

export function ArtifactTile({ artifact, selected, active, onOpen, onSelect }: ItemProps) {
  const t = useTranslations("artifacts");
  const locale = useLocale();
  const format = useFormatter();
  const Icon = KIND_ICON[artifact.kind];
  const raster = artifact.kind === "image" && artifact.mime !== "image/svg+xml";
  return (
    <li
      className={cn(
        "bg-surface-solid border-border relative flex flex-col overflow-hidden rounded-card border transition-colors",
        (selected || active) && "border-primary/60",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={artifact.title}
        className="focus-visible:ring-ring flex flex-col text-left outline-none focus-visible:ring-2"
      >
        <span className="bg-surface-warm grid h-28 place-items-center overflow-hidden">
          {raster ? (
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              src={downloadHref(artifact.id)}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          ) : (
            <Icon weight="duotone" className="text-accent-text size-9" aria-hidden="true" />
          )}
        </span>
        <span className="flex flex-col gap-1 p-3">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-medium">{artifact.title}</span>
            {artifact.pinned && (
              <PushPin
                weight="fill"
                className="text-accent-text size-3.5 shrink-0"
                aria-label={t("pinned")}
              />
            )}
          </span>
          <span className="text-muted-foreground font-mono text-xs">
            {t(`kind.${artifact.kind}`)} · {t("version", { n: artifact.version })} ·{" "}
            {formatBytes(artifact.size, locale)}
          </span>
          <span className="flex items-center gap-2">
            <SourceBadge artifact={artifact} />
            <time
              dateTime={artifact.updatedAt.toISOString()}
              className="text-meta font-mono text-[11px]"
            >
              {format.relativeTime(artifact.updatedAt)}
            </time>
          </span>
          <ArtifactTags tags={artifact.tags} />
          {artifact.snippet && (
            <span className="text-muted-foreground line-clamp-2 text-xs">{artifact.snippet}</span>
          )}
        </span>
      </button>
      <span className="absolute top-2 left-2 rounded-small bg-surface-solid/80 p-1 backdrop-blur-sm">
        <Checkbox
          checked={selected}
          onCheckedChange={(value) => onSelect(value === true)}
          aria-label={`${t("select")}: ${artifact.title}`}
        />
      </span>
    </li>
  );
}
