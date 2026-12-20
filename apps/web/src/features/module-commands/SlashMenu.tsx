"use client";

import type { ModuleCommand } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { CommandTile } from "./CommandTile";
import type { SlashMenuState } from "./useSlashMenu.ts";

/** Floats above the field it belongs to, whose parent has to be positioned */
export function SlashMenu({
  menu,
  onPick,
}: {
  menu: SlashMenuState;
  onPick: (command: ModuleCommand) => void;
}) {
  const t = useTranslations("moduleCommands");
  const locale = useLanguage();
  if (!menu.open) return null;
  return (
    <div className="bg-surface-solid border-border-strong rounded-card absolute inset-x-0 bottom-full z-30 mb-2 overflow-hidden border shadow-(--elev-raised)">
      <ul
        id={menu.listId}
        role="listbox"
        aria-label={t("title")}
        className="max-h-[min(18rem,40dvh)] overflow-y-auto p-1.5"
      >
        {menu.matches.map((item, index) => (
          <li
            key={item.command}
            id={menu.optionId(index)}
            role="option"
            aria-selected={index === menu.active}
          >
            <button
              type="button"
              // the field keeps the focus, or a press would close the list before it lands
              tabIndex={-1}
              onPointerDown={(event) => event.preventDefault()}
              onMouseMove={() => menu.onHover(index)}
              onClick={() => onPick(item)}
              className={cn(
                "rounded-control flex w-full items-center gap-3 px-2.5 py-1.5 text-left text-sm pointer-coarse:py-2.5",
                index === menu.active && "bg-accent-soft",
              )}
            >
              <CommandTile command={item} />
              <span className="min-w-0 flex-1">
                <span className="text-accent-text block truncate font-mono text-[13px]">
                  /{item.command}
                </span>
                <span className="text-muted-foreground block truncate text-xs">
                  {item.description[locale]}
                </span>
              </span>
              <span className="text-meta shrink-0 text-xs max-sm:hidden">
                {item.module.name[locale]}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="border-border text-meta border-t px-4 py-1.5 text-[11px] pointer-coarse:hidden">
        {t("keys")}
      </p>
    </div>
  );
}
