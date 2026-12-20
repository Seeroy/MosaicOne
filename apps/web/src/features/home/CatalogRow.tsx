"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Plus, Trash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { BoardWidget } from "./useBoardWidgets";

export function CatalogRow({
  widget,
  placed,
  onAdd,
  onDelete,
}: {
  widget: BoardWidget;
  placed: boolean;
  onAdd: () => void;
  /** only the owner's own widgets can be deleted for good */
  onDelete: (() => void) | null;
}) {
  const t = useTranslations("home.widgets");
  return (
    <li className="flex min-h-11 items-center gap-3">
      <span className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center">
        <widget.icon weight="duotone" className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{widget.title}</span>
      {onDelete && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-11"
          aria-label={t("delete", { name: widget.title })}
          onClick={onDelete}
        >
          <Trash weight="duotone" />
        </Button>
      )}
      {placed ? (
        <span className="text-muted-foreground shrink-0 text-xs">{t("onScreen")}</span>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="pointer-coarse:h-11"
          aria-label={t("addNamed", { name: widget.title })}
          onClick={onAdd}
        >
          <Plus weight="bold" />
          {t("addShort")}
        </Button>
      )}
    </li>
  );
}
