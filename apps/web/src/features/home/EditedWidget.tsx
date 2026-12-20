"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import type { BentoSize } from "@mosaic/ui/lib/bento";
import { cn } from "@mosaic/ui/lib/utils";
import { X } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { BoardWidget } from "./useBoardWidgets";
import { WidgetMenu } from "./WidgetMenu";

export function EditedWidget({
  widget,
  handle,
  size,
  columns,
  first,
  last,
  onStep,
  onResize,
  onRemove,
  onChange,
}: {
  widget: BoardWidget;
  handle: ReactNode;
  size: BentoSize;
  columns: number;
  first: boolean;
  last: boolean;
  onStep: (by: -1 | 1) => void;
  onResize: (size: BentoSize) => void;
  onRemove: () => void;
  onChange?: (() => void) | undefined;
}) {
  const t = useTranslations("home.widgets");
  return (
    <div className="border-primary/60 bg-surface-warm/60 flex min-h-0 grow flex-col gap-2 rounded-[28px] border border-dashed p-2">
      <div className="flex items-center">
        {handle}
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{widget.title}</h2>
        <WidgetMenu
          name={widget.title}
          size={size}
          columns={columns}
          first={first}
          last={last}
          onStep={onStep}
          onResize={onResize}
          onChange={onChange}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          className="pointer-coarse:size-11"
          aria-label={t("remove", { name: widget.title })}
          onClick={onRemove}
        >
          <X weight="bold" />
        </Button>
      </div>
      <div
        inert
        className={cn(
          "pointer-events-none flex min-h-0 grow flex-col overflow-hidden opacity-60 select-none *:grow [&>[data-mosaic-package]>*]:grow",
          // tall widgets are clipped, so the board stays easy to arrange
          size.h === 0 && "max-h-52",
        )}
      >
        {widget.render(true)}
      </div>
    </div>
  );
}
