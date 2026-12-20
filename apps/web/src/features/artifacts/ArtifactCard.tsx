"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { KIND_ICON, type ArtifactKind } from "./artifact-meta.ts";
import { useArtifactPanel } from "./ArtifactPanelContext";

export function ArtifactCard({
  artifact,
}: {
  artifact: { id: string; title: string; kind: ArtifactKind; version: number };
}) {
  const t = useTranslations();
  const panel = useArtifactPanel();
  const Icon = KIND_ICON[artifact.kind];
  const active = panel?.openId === artifact.id;
  const body = (
    <>
      <span className="bg-surface-warm grid size-10 shrink-0 place-items-center rounded-small">
        <Icon weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="truncate text-sm font-medium">{artifact.title}</span>
        <span className="text-muted-foreground font-mono text-xs">
          {t("chat.artifactMeta", {
            kind: t(`artifacts.kind.${artifact.kind}`),
            version: artifact.version,
          })}
        </span>
      </span>
      <span className="text-accent-text shrink-0 text-[13px]">{t("chat.artifactOpen")}</span>
    </>
  );
  const className = cn(
    "border-border bg-surface-solid hover:bg-surface-warm focus-visible:ring-ring flex h-14 w-full items-center gap-3 rounded-control border px-3 outline-none transition-colors focus-visible:ring-2",
    active && "border-primary/60",
  );
  // outside a chat with a panel the card links to the library
  return panel ? (
    <button
      type="button"
      onClick={() => panel.open(artifact.id)}
      aria-pressed={active}
      className={className}
    >
      {body}
    </button>
  ) : (
    <Link href={`/artifacts?open=${artifact.id}`} className={className}>
      {body}
    </Link>
  );
}
