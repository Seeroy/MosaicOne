"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import type { PaletteItem } from "./palette-item.ts";

export function PaletteList({
  items,
  active,
  onActive,
  onChoose,
}: {
  items: readonly PaletteItem[];
  active: number;
  onActive: (index: number) => void;
  onChoose: (item: PaletteItem) => void;
}) {
  const t = useTranslations("palette");
  return (
    <ul id="palette-list" role="listbox" className="max-h-80 overflow-y-auto p-1.5">
      {items.length === 0 && (
        <li role="presentation" className="text-muted-foreground px-3 py-6 text-center text-sm">
          {t("nothing")}
        </li>
      )}
      {items.map((item, index) => (
        <li
          key={item.id}
          id={`palette-option-${index}`}
          role="option"
          aria-selected={index === active}
        >
          <button
            type="button"
            // focus stays in the field, arrows move through options
            tabIndex={-1}
            onMouseMove={() => onActive(index)}
            onClick={() => onChoose(item)}
            className={cn(
              "rounded-control flex w-full items-center gap-3 px-3 py-2 text-left text-sm",
              index === active && "bg-accent-soft text-accent-text",
            )}
          >
            <item.icon weight="duotone" className="size-4 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{item.label}</span>
              {item.snippet !== undefined && (
                <span className="text-muted-foreground block truncate text-xs">{item.snippet}</span>
              )}
            </span>
            <span className="text-muted-foreground text-xs">
              {item.from ?? t(`groups.${item.group}`)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
