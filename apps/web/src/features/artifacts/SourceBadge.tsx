"use client";

import type { Artifact } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";

/** Owner's own are plain, agent and module ones are tinted */
export function SourceBadge({ artifact }: { artifact: Artifact }) {
  const t = useTranslations("artifacts");
  const label =
    artifact.source === "module" && artifact.moduleId
      ? artifact.moduleId
      : t(`source.${artifact.source}`);
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px]",
        artifact.source === "owner"
          ? "bg-surface-warm text-muted-foreground"
          : "bg-accent-soft text-accent-text",
      )}
    >
      {label}
    </span>
  );
}
