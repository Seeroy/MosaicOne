"use client";

import type { ArtifactList } from "@mosaic/api-client";
import { useTranslations } from "next-intl";
import type { ArtifactLayout } from "./ArtifactFilterBar";
import { useArtifactPanel } from "./ArtifactPanelContext";
import { ArtifactRow } from "./ArtifactRow";
import { ArtifactTile } from "./ArtifactTile";

export function ArtifactItems({
  items,
  layout,
  selected,
  onSelect,
}: {
  items: ArtifactList["items"];
  layout: ArtifactLayout;
  selected: ReadonlySet<string>;
  onSelect: (id: string, on: boolean) => void;
}) {
  const t = useTranslations("artifacts");
  const panel = useArtifactPanel();
  const Item = layout === "grid" ? ArtifactTile : ArtifactRow;
  return (
    <ul
      aria-label={t("title")}
      className={
        layout === "grid"
          ? "grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3"
          : "bg-surface-solid border-border overflow-hidden rounded-card border"
      }
    >
      {items.map((item) => (
        <Item
          key={item.id}
          artifact={item}
          selected={selected.has(item.id)}
          active={panel?.openId === item.id}
          onOpen={() => panel?.open(item.id)}
          onSelect={(on) => onSelect(item.id, on)}
        />
      ))}
    </ul>
  );
}
