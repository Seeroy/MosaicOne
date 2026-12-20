"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import { ArrowCounterClockwise, Check, PencilSimple, Plus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { BentoForm } from "@mosaic/ui/components/bento-board";

export function BoardToolbar({
  form,
  editing,
  ready,
  standard,
  onEdit,
  onAdd,
  onReset,
}: {
  form: BentoForm;
  editing: boolean;
  ready: boolean;
  standard: boolean;
  onEdit: (editing: boolean) => void;
  onAdd: () => void;
  onReset: () => void;
}) {
  const t = useTranslations("home.widgets");
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-2",
        editing &&
          "bg-surface-solid border-border rounded-card sticky top-2 z-20 border p-2 shadow-(--elev-raised)",
        !editing && "-mb-1 sm:-mb-2",
      )}
    >
      {editing && (
        <>
          <p className="text-muted-foreground min-w-0 flex-1 px-1 text-[13px]">
            {t(`editing.${form}`)}
          </p>
          <Button variant="ghost" size="sm" disabled={standard} onClick={onReset}>
            <ArrowCounterClockwise weight="bold" />
            {t("reset")}
          </Button>
          <Button variant="secondary" size="sm" onClick={onAdd}>
            <Plus weight="bold" />
            {t("add")}
          </Button>
        </>
      )}
      <Button
        variant={editing ? "primary" : "ghost"}
        size="sm"
        aria-pressed={editing}
        disabled={!ready}
        onClick={() => onEdit(!editing)}
      >
        {editing ? <Check weight="bold" /> : <PencilSimple weight="duotone" />}
        {editing ? t("done") : t("edit")}
      </Button>
    </div>
  );
}
