"use client";

import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { cn } from "@mosaic/ui/lib/utils";
import { PushPin } from "@phosphor-icons/react";
import { useLocale, useFormatter, useTranslations } from "next-intl";
import { formatBytes, KIND_ICON } from "./artifact-meta.ts";
import { SourceBadge } from "./SourceBadge";
import { ArtifactTags } from "./ArtifactTags";
import type { ItemProps } from "./item-props.ts";

export function ArtifactRow({ artifact, selected, active, onOpen, onSelect }: ItemProps) {
  const t = useTranslations("artifacts");
  const locale = useLocale();
  const format = useFormatter();
  const Icon = KIND_ICON[artifact.kind];
  return (
    <li
      className={cn(
        "border-border flex min-h-[46px] items-center gap-3 border-b px-3 transition-colors last:border-b-0",
        (selected || active) && "bg-accent-soft",
      )}
    >
      <Checkbox
        checked={selected}
        onCheckedChange={(value) => onSelect(value === true)}
        aria-label={`${t("select")}: ${artifact.title}`}
      />
      <button
        type="button"
        onClick={onOpen}
        className="focus-visible:ring-ring hover:text-accent-text flex min-w-0 flex-1 items-center gap-3 rounded-small py-2 text-left outline-none focus-visible:ring-2"
      >
        <Icon
          weight="duotone"
          className="text-accent-text size-[18px] shrink-0"
          aria-hidden="true"
        />
        <span className="truncate text-sm font-medium">{artifact.title}</span>
        {artifact.pinned && (
          <PushPin
            weight="fill"
            className="text-accent-text size-3.5 shrink-0"
            aria-label={t("pinned")}
          />
        )}
        <ArtifactTags tags={artifact.tags} />
      </button>
      <span className="text-muted-foreground hidden font-mono text-xs sm:inline">
        {t(`kind.${artifact.kind}`)}
      </span>
      <span className="hidden sm:inline">
        <SourceBadge artifact={artifact} />
      </span>
      <span className="text-meta hidden w-16 text-right font-mono text-xs md:inline">
        {formatBytes(artifact.size, locale)}
      </span>
      <time
        dateTime={artifact.updatedAt.toISOString()}
        className="text-meta w-24 text-right font-mono text-xs"
      >
        {format.relativeTime(artifact.updatedAt)}
      </time>
    </li>
  );
}
